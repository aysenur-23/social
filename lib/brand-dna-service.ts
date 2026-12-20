import { Type, ThinkingLevel } from "@google/genai";
import { getGeminiServerClient } from "@/lib/gemini-server";
import {
  clampStr,
  type AudienceProfile,
  type ContentFormat,
  type WeeklyRecommendation,
} from "@/lib/types";

export interface BrandDnaRecommendationDraft {
  title: string;
  format: ContentFormat;
  hookIdea: string;
  hookType: string;
  rationale: string;
  targetGoal: string;
  suggestedSlot: string;
}

export interface BrandDnaExtraction {
  analyzedSummary: string;
  name: string;
  instagramHandle: string;
  category: string;
  brandPositioning: string;
  productSummary: string;
  softwareInfo: string;
  contentStrategySummary: string;
  contentPillars: string;
  recommendedHookType: string;
  recommendedFormat: ContentFormat;
  brandColors: string[];
  audienceProfile: AudienceProfile;
  styleSummary: string;
  approvedTraits: string[];
  avoidTraits: string[];
  weeklyRecommendations: BrandDnaRecommendationDraft[];
}

export interface BrandDnaServiceResult {
  url: string;
  extractedAt: string;
  data: BrandDnaExtraction;
}

export class BrandDnaServiceError extends Error {
  status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = "BrandDnaServiceError";
    this.status = status;
  }
}

const DEFAULT_EDITORIAL_PALETTE = ["#111110", "#F7F5F0", "#D97706", "#57554E"];

/** Total time allowed for the two Gemini calls of one URL analysis. */
const BRAND_DNA_DEADLINE_MS = 75_000;

export function sanitizeHexColor(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) {
    return trimmed.toUpperCase();
  }
  if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
    const r = trimmed[1];
    const g = trimmed[2];
    const b = trimmed[3];
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  return null;
}

function isBlockedHostname(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (!host || !host.includes(".")) {
    return true;
  }
  if (
    host === "localhost" ||
    host === "0.0.0.0" ||
    host === "::1" ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host.endsWith(".localhost") ||
    host.startsWith("127.") ||
    host.startsWith("10.") ||
    host.startsWith("192.168.") ||
    host.startsWith("169.254.") ||
    host.startsWith("0.") ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
    /^100\.(6[4-9]|[7-9]\d|1[0-1]\d|12[0-7])\./.test(host) ||
    host.startsWith("fe80:") ||
    host.startsWith("fc") ||
    host.startsWith("fd")
  ) {
    return true;
  }
  return false;
}

export function validatePublicHttpUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 300) return null;
  const normalized = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const u = new URL(normalized);
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    if (u.username || u.password) return null;
    if (isBlockedHostname(u.hostname)) return null;
    return u.toString();
  } catch {
    return null;
  }
}

function normalizeFormat(raw: unknown): ContentFormat {
  if (raw === "post" || raw === "carousel" || raw === "reels") return raw;
  return "reels";
}

function normalizeHandle(raw: unknown, fallbackName: string): string {
  const cleaned = clampStr(typeof raw === "string" ? raw : "", 58).replace(/\s+/g, "");
  if (cleaned) {
    return cleaned.startsWith("@") ? cleaned.slice(0, 60) : `@${cleaned}`.slice(0, 60);
  }
  const slug = fallbackName
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, "")
    .slice(0, 24);
  return `@${slug || "marka"}`;
}

function normalizeBrandDna(raw: Record<string, unknown>, safeUrl: string): BrandDnaExtraction {
  const fallbackName = new URL(safeUrl).hostname.replace(/^www\./, "").split(".")[0] || "Marka";
  const name = clampStr(typeof raw.name === "string" ? raw.name : fallbackName, 80) || fallbackName;
  const instagramHandle = normalizeHandle(raw.instagramHandle, name);
  const category = clampStr(typeof raw.category === "string" ? raw.category : "Dijital Ürün", 60) || "Dijital Ürün";

  const rawColors = Array.isArray(raw.brandColors) ? raw.brandColors : [];
  const validColors = Array.from(
    new Set(
      rawColors
        .map((c) => sanitizeHexColor(c))
        .filter((c): c is string => Boolean(c))
    )
  ).slice(0, 4);
  const brandColors =
    validColors.length >= 2
      ? validColors
      : [...validColors, ...DEFAULT_EDITORIAL_PALETTE].slice(0, 4);

  const rawAudience =
    raw.audienceProfile && typeof raw.audienceProfile === "object"
      ? (raw.audienceProfile as Record<string, unknown>)
      : {};

  const audienceProfile: AudienceProfile = {
    ageRange: clampStr(typeof rawAudience.ageRange === "string" ? rawAudience.ageRange : "24-42", 40) || "24-42",
    segment:
      clampStr(typeof rawAudience.segment === "string" ? rawAudience.segment : "Dijital odaklı karar vericiler", 180) ||
      "Dijital odaklı karar vericiler",
    painPoints:
      clampStr(typeof rawAudience.painPoints === "string" ? rawAudience.painPoints : "Zaman kaybı ve karmaşık iş akışları", 300) ||
      "Zaman kaybı ve karmaşık iş akışları",
    viewingHabits:
      clampStr(typeof rawAudience.viewingHabits === "string" ? rawAudience.viewingHabits : "Hızlı tempolu, ilk 2 saniyede değer veren dikey Reels videoları", 300) ||
      "Hızlı tempolu, ilk 2 saniyede değer veren dikey Reels videoları",
    toneOfVoice:
      clampStr(typeof rawAudience.toneOfVoice === "string" ? rawAudience.toneOfVoice : "Doğal, net ve güven veren editoryal dil", 160) ||
      "Doğal, net ve güven veren editoryal dil",
  };

  const approvedTraits = (Array.isArray(raw.approvedTraits) ? raw.approvedTraits : [])
    .filter((t): t is string => typeof t === "string" && t.trim().length > 0)
    .map((t) => clampStr(t, 120))
    .slice(0, 6);

  const avoidTraits = (Array.isArray(raw.avoidTraits) ? raw.avoidTraits : [])
    .filter((t): t is string => typeof t === "string" && t.trim().length > 0)
    .map((t) => clampStr(t, 120))
    .slice(0, 6);

  const weeklyRecommendations: BrandDnaRecommendationDraft[] = (
    Array.isArray(raw.weeklyRecommendations) ? raw.weeklyRecommendations : []
  )
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
    .slice(0, 4)
    .map((r) => ({
      title: clampStr(typeof r.title === "string" ? r.title : "Reels Kampanya Önerisi", 120),
      format: normalizeFormat(r.format),
      hookIdea: clampStr(typeof r.hookIdea === "string" ? r.hookIdea : "", 240),
      hookType: clampStr(typeof r.hookType === "string" ? r.hookType : "Merak Kancası", 80),
      rationale: clampStr(typeof r.rationale === "string" ? r.rationale : "", 300),
      targetGoal: clampStr(typeof r.targetGoal === "string" ? r.targetGoal : "Keşfet erişimi", 140),
      suggestedSlot: clampStr(typeof r.suggestedSlot === "string" ? r.suggestedSlot : "Salı 19:30", 60),
    }));

  const productSummary =
    clampStr(typeof raw.productSummary === "string" ? raw.productSummary : "", 1800) ||
    `${name} için canlı web sitesinden çıkarılan ürün ve değer önerisi özeti.`;

  const contentStrategySummary =
    clampStr(typeof raw.contentStrategySummary === "string" ? raw.contentStrategySummary : "", 600) ||
    "Doğal günlük kullanım sahneleri ve hızlı değer sunan kancalarla organik Reels büyümesi.";

  return {
    analyzedSummary:
      clampStr(typeof raw.analyzedSummary === "string" ? raw.analyzedSummary : "", 400) ||
      `${name} web sitesi incelendi; marka kimliği, hedef kitle ve içerik stratejisi çıkarıldı.`,
    name,
    instagramHandle,
    category,
    brandPositioning:
      clampStr(typeof raw.brandPositioning === "string" ? raw.brandPositioning : productSummary, 280),
    productSummary,
    softwareInfo: clampStr(typeof raw.softwareInfo === "string" ? raw.softwareInfo : "", 1800),
    contentStrategySummary,
    contentPillars:
      clampStr(typeof raw.contentPillars === "string" ? raw.contentPillars : "", 900) ||
      "Ürün Değer Kanıtı · Müşteri Senaryosu · Kamera Arkası",
    recommendedHookType:
      clampStr(typeof raw.recommendedHookType === "string" ? raw.recommendedHookType : "", 80) ||
      weeklyRecommendations[0]?.hookType ||
      "Sorun-Çözüm Kancası",
    recommendedFormat: normalizeFormat(raw.recommendedFormat || weeklyRecommendations[0]?.format),
    brandColors,
    audienceProfile,
    styleSummary:
      clampStr(typeof raw.styleSummary === "string" ? raw.styleSummary : "", 360) ||
      "Doğal gün ışığı, sade editoryal kadraj ve gerçek kullanım anlarına odaklanan yapaylıktan uzak görsel dil.",
    approvedTraits:
      approvedTraits.length > 0
        ? approvedTraits
        : [
            "Doğal gün ışığı ve gerçek mekan dokusu",
            "Sade, okunaklı editoryal tipografi",
            "Ürün veya ekran kullanımını ilk 2 saniyede net gösterme",
          ],
    avoidTraits:
      avoidTraits.length > 0
        ? avoidTraits
        : [
            "Aşırı parlak neon ve plastik yapay zeka dokusu",
            "Stok fotoğraf hissi veren kurgusal pozlar",
          ],
    weeklyRecommendations,
  };
}

export async function extractBrandDnaFromProjectUrl(
  rawUrl: string,
  extraNotes = ""
): Promise<BrandDnaServiceResult> {
  if (!rawUrl || typeof rawUrl !== "string") {
    throw new BrandDnaServiceError(
      "Lütfen geçerli bir proje veya web sitesi bağlantısı girin.",
      400
    );
  }

  const safeUrl = validatePublicHttpUrl(rawUrl);
  if (!safeUrl) {
    throw new BrandDnaServiceError(
      "Yalnızca herkese açık geçerli web adresleri (ör. https://markaniz.com) incelenebilir.",
      400
    );
  }

  const cleanNotes = clampStr(typeof extraNotes === "string" ? extraNotes : "", 400);
  const ai = getGeminiServerClient();
  // One deadline for both Gemini calls below, so the user gets a result or an
  // error well before the client gives up (see ANALYZE_URL_CLIENT_TIMEOUT_MS).
  const deadline = AbortSignal.timeout(BRAND_DNA_DEADLINE_MS);

  // Step 1: Live URL inspection via Gemini URL Context + Google Search grounding
  const inspectResponse = await ai.models.generateContent({
    model: "gemini-4-hydrogen",
    contents: `Aşağıdaki proje / marka web sitesini canlı olarak incele ve kapsamlı bir Marka DNA'sı (Brand DNA) ile Instagram içerik stratejisi çıkar:
URL: ${safeUrl}
${cleanNotes ? `Kullanıcının ek notu: ${cleanNotes}` : ""}

Lütfen aşağıdaki başlıkları sitedeki somut bilgilere dayanarak netleştir:
1. Marka / Proje adı, önerilen Instagram kullanıcı adı, kategori ve tek cümlelik net konumlandırma (brand positioning)
2. Ürünün / yazılımın / hizmetin tam olarak ne yaptığı, somut özellikleri, fiyat/teklif avantajları
3. Hedef kitle profili (yaş aralığı, kimler, en büyük günlük ağrı noktaları, Reels izleme alışkanlıkları, doğal marka konuşma tonu)
4. Görsel kimlik ve renk paleti (sitedeki veya marka estetiğine uygun 4 geçerli HEX kod), "yapay zeka kokmayan" doğal editoryal görsel tarz kuralları ve kaçınılması gereken yapay tarzlar
5. Instagram organik büyüme & Reels içerik stratejisi: ana içerik sütunları, en yüksek dönüşüm getirecek kanca tipi, öncelikli format ve 3 somut kampanya önerisi.`,
    config: {
      tools: [{ urlContext: {} }, { googleSearch: {} }],
      abortSignal: deadline,
    },
  });

  const rawBrief = (inspectResponse.text ?? "").trim();
  if (!rawBrief) {
    throw new BrandDnaServiceError(
      "Bağlantıdaki içerik okunamadı. Sitenin herkese açık olduğundan emin olup tekrar deneyin.",
      422
    );
  }

  // Step 2: Convert live inspection into strict typed Brand DNA JSON
  const structured = await ai.models.generateContent({
    model: "gemini-4-hydrogen",
    contents: `Aşağıdaki canlı web sitesi inceleme raporunu Türkçe olarak yapılandırılmış Marka DNA'sı (Brand DNA) ve içerik stratejisi JSON profiline dönüştür. Tüm metinler doğal, insan yazımı, klişesiz ve doğrudan Reels / içerik üretimine hazır olsun.

İNCELENEN URL: ${safeUrl}
İNCELEME RAPORU:
${rawBrief.slice(0, 9000)}`,
    config: {
      abortSignal: deadline,
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          analyzedSummary: {
            type: Type.STRING,
            description: "Siteden nelerin tespit edildiğini özetleyen 2 net cümle",
          },
          name: {
            type: Type.STRING,
            description: "Kısa ve net proje/marka adı (max 60 karakter)",
          },
          instagramHandle: {
            type: Type.STRING,
            description: "@ ile başlayan gerçek veya önerilen Instagram kullanıcı adı",
          },
          category: { type: Type.STRING, description: "Sektör / kategori" },
          brandPositioning: {
            type: Type.STRING,
            description: "Markanın tek cümlelik değer önerisi ve konumlandırması",
          },
          productSummary: {
            type: Type.STRING,
            description: "Ürünün ne sunduğunu ve farkını anlatan 2-3 net cümle",
          },
          softwareInfo: {
            type: Type.STRING,
            description: "Sitede bulunan temel özellikler, teknik avantajlar ve varsa fiyat/teklif özeti",
          },
          contentStrategySummary: {
            type: Type.STRING,
            description: "Bu marka için en etkili 2 cümlelik Instagram & Reels büyüme stratejisi",
          },
          contentPillars: {
            type: Type.STRING,
            description: "Orta nokta (·) ile ayrılmış 3-4 somut içerik sütunu",
          },
          recommendedHookType: {
            type: Type.STRING,
            description: "Önerilen ana kanca tipi (ör. Merak Kancası, Sorun-Çözüm, Karşılaştırma)",
          },
          recommendedFormat: {
            type: Type.STRING,
            description: "reels, post veya carousel",
          },
          brandColors: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: "4 adet geçerli 6 haneli HEX renk kodu (# ile başlayan)",
          },
          audienceProfile: {
            type: Type.OBJECT,
            properties: {
              ageRange: { type: Type.STRING },
              segment: { type: Type.STRING },
              painPoints: { type: Type.STRING },
              viewingHabits: { type: Type.STRING },
              toneOfVoice: { type: Type.STRING },
            },
            required: [
              "ageRange",
              "segment",
              "painPoints",
              "viewingHabits",
              "toneOfVoice",
            ],
          },
          styleSummary: {
            type: Type.STRING,
            description: "Markaya yakışan doğal (non-AI) editoryal fotoğraf ve Reels tarzı özeti",
          },
          approvedTraits: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: "3-4 doğal görsel tarz kuralı",
          },
          avoidTraits: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: "2-3 kaçınılması gereken yapay görsel veya dil kalıbı",
          },
          weeklyRecommendations: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                format: { type: Type.STRING, description: "reels, post veya carousel" },
                hookIdea: { type: Type.STRING },
                hookType: { type: Type.STRING },
                rationale: { type: Type.STRING },
                targetGoal: { type: Type.STRING },
                suggestedSlot: { type: Type.STRING },
              },
              required: [
                "title",
                "format",
                "hookIdea",
                "hookType",
                "rationale",
                "targetGoal",
                "suggestedSlot",
              ],
            },
          },
        },
        required: [
          "analyzedSummary",
          "name",
          "instagramHandle",
          "category",
          "brandPositioning",
          "productSummary",
          "softwareInfo",
          "contentStrategySummary",
          "contentPillars",
          "recommendedHookType",
          "recommendedFormat",
          "brandColors",
          "audienceProfile",
          "styleSummary",
          "approvedTraits",
          "avoidTraits",
          "weeklyRecommendations",
        ],
      },
    },
  });

  let parsed: Record<string, unknown> = {};
  try {
    parsed = JSON.parse((structured.text ?? "{}").trim()) as Record<string, unknown>;
  } catch {
    throw new BrandDnaServiceError(
      "Marka DNA çıktısı yapılandırılamadı. Lütfen tekrar deneyin.",
      502
    );
  }

  return {
    url: safeUrl,
    extractedAt: new Date().toISOString(),
    data: normalizeBrandDna(parsed, safeUrl),
  };
}

export type BrandDnaWeeklyRec = WeeklyRecommendation;
