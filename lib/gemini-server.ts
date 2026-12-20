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

// Model used for every text request in place of the one the route names (the
// routes ask for "gemini-4-hydrogen", which is often overloaded and can hang).
// GEMINI_TEXT_MODEL picks another model; set it to "" to use the routes' model.
const DEFAULT_TEXT_MODEL = "gemini-4-helium";
const TEXT_MODEL_OVERRIDE =
  process.env.GEMINI_TEXT_MODEL === undefined
    ? DEFAULT_TEXT_MODEL
    : process.env.GEMINI_TEXT_MODEL.trim() || null;
// Text models tried in order when the requested one is overloaded (503), out of
// quota or too slow; the model already in use is skipped. hydrogen comes last as
// it often hangs. Comma-separated GEMINI_FALLBACK_MODELS (or GEMINI_FALLBACK_MODEL)
// overrides the list; set it to "" to disable fallbacks.
const TEXT_FALLBACK_MODELS = (
  process.env.GEMINI_FALLBACK_MODELS ??
  process.env.GEMINI_FALLBACK_MODEL ??
  "gemini-4-helium,gemini-3.8-flash,gemini-4-hydrogen"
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

// A Gemini request can hang for minutes when the service is overloaded. Each
// attempt is cut off after ATTEMPT_TIMEOUT_MS (then the next fallback model is
// tried), and one generateContent call never runs longer than CALL_BUDGET_MS.
// A caller can pass config.abortSignal to set a tighter deadline of its own.
const ATTEMPT_TIMEOUT_MS = Number(process.env.GEMINI_ATTEMPT_TIMEOUT_MS) || 50_000;
const CALL_BUDGET_MS = Number(process.env.GEMINI_CALL_BUDGET_MS) || 90_000;
const MIN_ATTEMPT_MS = 5_000;

export class GeminiTimeoutError extends Error {
  constructor() {
    super("Gemini request exceeded its time limit.");
    this.name = "GeminiTimeoutError";
  }
}

/** Every model the request could use ran out of its daily (free tier) quota. */
export class GeminiDailyQuotaError extends Error {
  constructor() {
    super("Gemini daily request quota exhausted for the available models.");
    this.name = "GeminiDailyQuotaError";
  }
}

function isDailyQuotaError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (msg.includes("429") || msg.includes("RESOURCE_EXHAUSTED")) && msg.includes("PerDay");
}

/** The wait the API asks for in a 429 ("retryDelay": "35508s"), in ms. */
function retryDelayMs(err: unknown): number {
  const msg = err instanceof Error ? err.message : String(err);
  const match = msg.match(/"retryDelay":\s*"(\d+(?:\.\d+)?)s"/);
  return match ? Number(match[1]) * 1000 : 0;
}

function isAbortError(err: unknown): boolean {
  const name =
    typeof err === "object" && err !== null && "name" in err
      ? String((err as { name?: unknown }).name)
      : "";
  return name === "AbortError" || name === "TimeoutError";
}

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
 *    same model once only when no fallback is left,
 *  - an attempt that runs past ATTEMPT_TIMEOUT_MS counts as a transient error;
 *    once CALL_BUDGET_MS or the caller's abortSignal runs out, GeminiTimeoutError.
 */
function attachTransientRetry(
  client: GoogleGenAI,
  options: { fallbackModels?: string[]; modelOverride?: string | null } = {}
): GoogleGenAI {
  const originalGenerateContent = client.models.generateContent.bind(client.models);
  client.models.generateContent = (async (params: GenerateContentParams) => {
    const startedAt = Date.now();
    const callerSignal = params.config?.abortSignal;
    let request = options.modelOverride
      ? { ...params, model: options.modelOverride }
      : params;
    const candidates = [...new Set([request.model, ...(options.fallbackModels ?? [])])];
    const tried = new Set<string>();
    let retriedSameModel = false;
    // When a model was skipped for its daily quota, report that rather than the
    // last model's error: it is the cause the user can act on.
    let dailyQuotaHit = false;
    const giveUp = (err: unknown) => (dailyQuotaHit ? new GeminiDailyQuotaError() : err);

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
      const remainingMs = CALL_BUDGET_MS - (Date.now() - startedAt);
      if (callerSignal?.aborted || remainingMs < MIN_ATTEMPT_MS) {
        throw giveUp(new GeminiTimeoutError());
      }
      const attemptSignal = AbortSignal.timeout(Math.min(ATTEMPT_TIMEOUT_MS, remainingMs));
      const signal = callerSignal
        ? AbortSignal.any([callerSignal, attemptSignal])
        : attemptSignal;
      tried.add(request.model);
      try {
        return await originalGenerateContent({
          ...request,
          config: { ...request.config, abortSignal: signal },
        });
      } catch (err) {
        if (isAbortError(err)) {
          if (callerSignal?.aborted) {
            throw giveUp(new GeminiTimeoutError());
          }
          const nextModel = candidates.find((model) => !tried.has(model));
          if (!nextModel) {
            throw giveUp(new GeminiTimeoutError());
          }
          console.warn(
            `[gemini] ${request.model} did not answer in time; falling back to ${nextModel}.`
          );
          modelUnavailableUntil.set(request.model, Date.now() + MODEL_COOLDOWN_MS);
          request = { ...request, model: nextModel };
          continue;
        }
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
        const dailyQuota = isDailyQuotaError(err);
        if (dailyQuota) {
          dailyQuotaHit = true;
        }
        // A daily quota lasts until the API's retryDelay (often hours): skip the
        // model until then instead of asking it again every couple of minutes.
        modelUnavailableUntil.set(
          request.model,
          Date.now() + Math.max(MODEL_COOLDOWN_MS, dailyQuota ? retryDelayMs(err) : 0)
        );
        const nextModel = candidates.find((model) => !tried.has(model));
        if (nextModel) {
          console.warn(
            `[gemini] ${request.model} unavailable (${shortGeminiError(err)}${dailyQuota ? ", daily quota" : ""}); falling back to ${nextModel}.`
          );
          request = { ...request, model: nextModel };
          continue;
        }
        if (!retriedSameModel && !dailyQuota) {
          retriedSameModel = true;
          await new Promise((resolve) => setTimeout(resolve, 850));
          continue;
        }
        throw giveUp(err);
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
  if (err instanceof GeminiDailyQuotaError || isDailyQuotaError(err)) {
    return {
      status: 429,
      message:
        "Gemini API anahtarının günlük ücretsiz kullanım kotası doldu. Kota her gün yenilenir; hemen devam etmek için Google AI Studio'da anahtarın projesine faturalandırma ekleyin.",
    };
  }
  if (err instanceof GeminiTimeoutError || isAbortError(err)) {
    return {
      status: 504,
      message:
        "Yapay zeka servisi zamanında yanıt vermedi (şu an yoğun olabilir). Lütfen birkaç saniye sonra tekrar deneyin.",
    };
  }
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
