import { GoogleGenAI } from "@google/genai";

let cachedClient: GoogleGenAI | null = null;
let cachedTtsClient: GoogleGenAI | null = null;

function requireGeminiApiKey(): string {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      "GEMINI_API_KEY sunucu ortamında tanımlı değil. Lütfen sunucu ortam değişkenlerini kontrol edin."
    );
  }
  return apiKey;
}

function isTransientGeminiError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes("503") ||
    msg.includes("504") ||
    msg.includes("UNAVAILABLE") ||
    msg.includes("DEADLINE_EXCEEDED") ||
    msg.includes("429") ||
    msg.includes("RESOURCE_EXHAUSTED") ||
    msg.includes("ECONNRESET") ||
    msg.includes("ETIMEDOUT") ||
    msg.includes("fetch failed")
  );
}

type GenerateContentParams = Parameters<GoogleGenAI["models"]["generateContent"]>[0];

// GEMINI_TEXT_MODEL, when set, replaces the model named in every text request
// (the routes ask for "gemini-4-hydrogen"). Leave it unset to use the routes' model.
const TEXT_MODEL_OVERRIDE = process.env.GEMINI_TEXT_MODEL?.trim() || null;
// Text models tried in order when the requested one is overloaded (503) or out of
// quota. Comma-separated GEMINI_FALLBACK_MODELS (or GEMINI_FALLBACK_MODEL) overrides
// the list; set it to "" to disable fallbacks.
const TEXT_FALLBACK_MODELS = (
  process.env.GEMINI_FALLBACK_MODELS ??
  process.env.GEMINI_FALLBACK_MODEL ??
  "gemini-4-helium,gemini-3.8-flash"
)
  .split(",")
  .map((model) => model.trim())
  .filter(Boolean);
const MODEL_COOLDOWN_MS = 2 * 60 * 1000;
const SEARCH_COOLDOWN_MS = 10 * 60 * 1000;

// Models that just failed with a transient error are skipped for a while, so
// later requests do not wait on them again (an overloaded model can take ~30 s
// to answer 503).
const modelUnavailableUntil = new Map<string, number>();
let searchQuotaBlockedUntil = 0;

function shortGeminiError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  const match = msg.match(/"code":\s*(\d+)[\s\S]*?"status":\s*"(\w+)"/);
  return match ? `${match[1]} ${match[2]}` : msg.slice(0, 200);
}

function isQuotaError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return msg.includes("429") || msg.includes("RESOURCE_EXHAUSTED");
}

function hasGoogleSearchTool(params: GenerateContentParams): boolean {
  return Boolean(params.config?.tools?.some((tool) => "googleSearch" in (tool as object)));
}

function withoutGoogleSearch(params: GenerateContentParams): GenerateContentParams {
  const tools = (params.config?.tools ?? []).filter(
    (tool) => !("googleSearch" in (tool as object))
  );
  const config = { ...params.config };
  if (tools.length > 0) {
    config.tools = tools;
  } else {
    delete config.tools;
  }
  return { ...params, config };
}

/**
 * Wraps generateContent so a single overloaded model or a missing Google Search
 * grounding quota does not take the whole feature down:
 *  - 429 on a request with googleSearch → retry once without googleSearch
 *    (the API key's plan may have no search grounding quota),
 *  - transient error → switch to the next untried fallback model at once
 *    (retrying an overloaded model first only doubles the wait), and retry the
 *    same model once only when no fallback is left.
 */
function attachTransientRetry(
  client: GoogleGenAI,
  options: { fallbackModels?: string[]; modelOverride?: string | null } = {}
): GoogleGenAI {
  const originalGenerateContent = client.models.generateContent.bind(client.models);
  client.models.generateContent = (async (params: GenerateContentParams) => {
    let request = options.modelOverride
      ? { ...params, model: options.modelOverride }
      : params;
    const candidates = [...new Set([request.model, ...(options.fallbackModels ?? [])])];
    const tried = new Set<string>();
    let retriedSameModel = false;

    if (Date.now() < searchQuotaBlockedUntil && hasGoogleSearchTool(request)) {
      request = withoutGoogleSearch(request);
    }
    const now = Date.now();
    const firstAvailable = candidates.find(
      (model) => (modelUnavailableUntil.get(model) ?? 0) <= now
    );
    if (firstAvailable && firstAvailable !== request.model) {
      request = { ...request, model: firstAvailable };
    }

    for (;;) {
      tried.add(request.model);
      try {
        return await originalGenerateContent(request);
      } catch (err) {
        if (isQuotaError(err) && hasGoogleSearchTool(request)) {
          console.warn(
            `[gemini] Google Search grounding unavailable (${shortGeminiError(err)}); retrying without googleSearch.`
          );
          searchQuotaBlockedUntil = Date.now() + SEARCH_COOLDOWN_MS;
          request = withoutGoogleSearch(request);
          continue;
        }
        if (!isTransientGeminiError(err)) {
          throw err;
        }
        const nextModel = candidates.find((model) => !tried.has(model));
        if (nextModel) {
          console.warn(
            `[gemini] ${request.model} unavailable (${shortGeminiError(err)}); falling back to ${nextModel}.`
          );
          modelUnavailableUntil.set(request.model, Date.now() + MODEL_COOLDOWN_MS);
          request = { ...request, model: nextModel };
          continue;
        }
        if (!retriedSameModel) {
          retriedSameModel = true;
          await new Promise((resolve) => setTimeout(resolve, 850));
          continue;
        }
        throw err;
      }
    }
  }) as typeof client.models.generateContent;
  return client;
}

export function getGeminiServerClient(): GoogleGenAI {
  const apiKey = requireGeminiApiKey();
  if (!cachedClient) {
    cachedClient = attachTransientRetry(
      new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            "User-Agent": "aistudio-build",
          },
        },
      }),
      { fallbackModels: TEXT_FALLBACK_MODELS, modelOverride: TEXT_MODEL_OVERRIDE }
    );
  }
  return cachedClient;
}

/**
 * Dedicated v1beta client for Gemini 3.8 TTS models (speechMetadata & speechConfig
 * require apiVersion: "v1beta" when using @google/genai >= 3.0.0).
 */
export function getGeminiTtsServerClient(): GoogleGenAI {
  const apiKey = requireGeminiApiKey();
  if (!cachedTtsClient) {
    cachedTtsClient = attachTransientRetry(
      new GoogleGenAI({
        apiKey,
        apiVersion: "v1beta",
        httpOptions: {
          headers: {
            "User-Agent": "aistudio-build",
          },
        },
      }) // no fallback or override: a text model cannot stand in for TTS
    );
  }
  return cachedTtsClient;
}

export function formatGeminiError(err: unknown): { status: number; message: string } {
  const msg = err instanceof Error ? err.message : String(err);
  console.error(`[gemini] request failed: ${msg.slice(0, 500)}`);
  if (
    msg.includes("403") ||
    msg.includes("PERMISSION_DENIED") ||
    msg.includes("API_KEY_INVALID")
  ) {
    return {
      status: 403,
      message:
        "Yapay zeka API anahtarı yetkisi doğrulanamadı. Lütfen Ayarlar > Gizli Anahtarlar bölümünü kontrol edin.",
    };
  }
  if (msg.includes("429") || msg.includes("RESOURCE_EXHAUSTED")) {
    return {
      status: 429,
      message:
        "Yapay zeka servisi şu an yoğun. Kısa bir süre bekleyip tekrar deneyin.",
    };
  }
  if (msg.includes("503") || msg.includes("UNAVAILABLE") || msg.includes("DEADLINE_EXCEEDED")) {
    return {
      status: 503,
      message:
        "Yapay zeka servisi geçici olarak yanıt veremedi. Lütfen birkaç saniye sonra tekrar deneyin.",
    };
  }
  if (msg.includes("404") || msg.includes("NOT_FOUND")) {
    return {
      status: 404,
      message:
        "İstenen yapay zeka modeli bulunamadı. Lütfen model yapılandırmasını kontrol edin.",
    };
  }
  if (msg.includes("400") || msg.includes("INVALID_ARGUMENT")) {
    return {
      status: 400,
      message:
        "Gönderilen istek parametreleri geçersiz. Lütfen metni kısaltıp veya sadeleştirip tekrar deneyin.",
    };
  }
  return {
    status: 500,
    message: msg || "Yapay zeka servisinde beklenmeyen bir hata oluştu.",
  };
}
