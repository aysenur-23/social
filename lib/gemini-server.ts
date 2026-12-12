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

function attachTransientRetry(client: GoogleGenAI): GoogleGenAI {
  const originalGenerateContent = client.models.generateContent.bind(client.models);
  client.models.generateContent = (async (
    ...args: Parameters<typeof originalGenerateContent>
  ) => {
    try {
      return await originalGenerateContent(...args);
    } catch (firstErr) {
      if (!isTransientGeminiError(firstErr)) {
        throw firstErr;
      }
      await new Promise((resolve) => setTimeout(resolve, 850));
      return await originalGenerateContent(...args);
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
      })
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
      })
    );
  }
  return cachedTtsClient;
}

export function formatGeminiError(err: unknown): { status: number; message: string } {
  const msg = err instanceof Error ? err.message : String(err);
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
