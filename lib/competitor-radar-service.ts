import { ThinkingLevel, Type } from "@google/genai";
import { getGeminiServerClient } from "@/lib/gemini-server";
import { validatePublicHttpUrl } from "@/lib/brand-dna-service";
import { clampNum, clampStr } from "@/lib/types";

export interface StudioProjectBaselineInput {
  postsPerWeek: number;
  reelsSharePct: number;
  carouselSharePct: number;
  avgHashtagCount: number;
  avgEngagementPct: number;
  topHashtags: string[];
  winningHookType: string;
}

export interface CompetitorRadarProjectInput {
  name: string;
  instagramHandle?: string;
  category?: string;
  productSummary?: string;
  contentPillars?: string;
  audienceSegment?: string;
  toneOfVoice?: string;
}

export interface ScannedCompetitorAccount {
  brandName: string;
  instagramHandle: string;
  websiteUrl: string;
  positioning: string;
  postsPerWeek: number;
  reelsSharePct: number;
  carouselSharePct: number;
  postingCadenceLabel: string;
  peakDays: string;
  avgHashtagCount: number;
  hashtagStrategyStyle: string;
  topHashtags: string[];
  avgEngagementPct: number;
  engagementStyleLabel: string;
  topHookPattern: string;
  ctaPattern: string;
  communityTone: string;
  aiGapSummary: string;
}

export interface GroundingSourceLink {
  title: string;
  uri: string;
}

export interface CompetitorRadarResult {
  scannedUrl: string;
  scannedAt: string;
  executiveSummary: string;
  cadenceRecommendation: string;
  hashtagBenchmarkNote: string;
  engagementOpportunity: string;
  actionableCounterMoves: string[];
  competitors: ScannedCompetitorAccount[];
  sources: GroundingSourceLink[];
}

export class CompetitorRadarError extends Error {
  status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = "CompetitorRadarError";
    this.status = status;
  }
}

function sanitizeHandle(raw: unknown, fallbackBrand: string): string {
  const cleaned = typeof raw === "string" ? raw.trim() : "";
  const bare = cleaned
    .replace(/^https?:\/\/(www\.)?instagram\.com\//i, "")
    .replace(/[/?#].*$/, "")
    .replace(/^@+/, "")
    .replace(/[^a-zA-Z0-9._]/g, "")
    .toLowerCase();
  if (bare.length >= 2) {
    return clampStr(`@${bare}`, 60);
  }
  const slug = fallbackBrand
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .slice(0, 20);
  return `@${slug || "rakipmarka"}`;
}

function sanitizeHashtag(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const cleaned = raw
    .trim()
    .replace(/^#+/, "")
    .replace(/[^a-zA-Z0-9_çğıöşüÇĞİÖŞÜ]/g, "");
  if (cleaned.length < 2 || cleaned.length > 36) return null;
  return `#${cleaned.toLowerCase()}`;
}

function sanitizeOptionalPublicUrl(raw: unknown): string {
  if (typeof raw !== "string" || !raw.trim()) return "";
  return validatePublicHttpUrl(raw) || "";
}

function extractGroundingSources(response: unknown): GroundingSourceLink[] {
  const resp = response as {
    candidates?: Array<{
      groundingMetadata?: {
        groundingChunks?: Array<{
          web?: { uri?: string; title?: string };
        }>;
      };
    }>;
  };
  const chunks = resp?.candidates?.[0]?.groundingMetadata?.groundingChunks;
  if (!Array.isArray(chunks)) return [];
  const seen = new Set<string>();
  const sources: GroundingSourceLink[] = [];
  for (const chunk of chunks) {
    const uri = chunk?.web?.uri;
    const valid = uri ? validatePublicHttpUrl(uri) : null;
    if (!valid || seen.has(valid)) continue;
    seen.add(valid);
    sources.push({
      title: clampStr(chunk?.web?.title || new URL(valid).hostname, 90),
      uri: valid,
    });
    if (sources.length >= 6) break;
  }
  return sources;
}

export async function scanCompetitorsFromProjectUrl(params: {
  targetUrl: string;
  project: CompetitorRadarProjectInput;
  competitorHints?: string;
  studioBaseline?: StudioProjectBaselineInput;
}): Promise<CompetitorRadarResult> {
  const validUrl = validatePublicHttpUrl(params.targetUrl);
  if (!validUrl) {
    throw new CompetitorRadarError(
      "Geçerli ve herkese açık bir proje web adresi girin (ör. https://markaniz.com). Yerel veya özel ağ adresleri desteklenmez.",
      400
    );
  }

  const projectName = clampStr(params.project.name, 80);
  if (!projectName) {
    throw new CompetitorRadarError("Proje adı eksik.", 400);
  }

  const hints = clampStr(params.competitorHints || "", 400);
  const baseline = params.studioBaseline;
  const ai = getGeminiServerClient();

  const baselineSummary = baseline
    ? `Kare Stüdyo Proje Baz Verileri:
- Haftalık içerik sıklığı: ${baseline.postsPerWeek} gönderi/hafta
- Format dağılımı: %${baseline.reelsSharePct} Reels, %${baseline.carouselSharePct} Karusel
- Gönderi başı ortalama hashtag: ${baseline.avgHashtagCount}
- Ortalama etkileşim oranı: %${baseline.avgEngagementPct}
- Proje etiketleri: ${baseline.topHashtags.slice(0, 8).join(", ") || "Henüz belirlenmedi"}
- Kazanan kanca tipi: ${baseline.winningHookType || "Problem Tespiti"}`
    : "Kare Stüdyo baz verisi standart başlangıç değerindedir.";

  // Step 1: Google Search grounded competitive research
  const researchPrompt = `Sen kıdemli bir Instagram büyüme stratejisti ve rakip istihbarat araştırmacısısın.
Aşağıdaki proje URL'si ve marka bağlamı için aynı kategoride veya hedef kitlede yarışan 4 gerçek, aktif rakip markayı ve bu markaların Instagram hesap stratejilerini canlı web aramasıyla araştır.

Proje Bilgileri:
- Proje Adı: ${projectName}
- Proje URL: ${validUrl}
- Instagram Hesabı: ${clampStr(params.project.instagramHandle || "", 60)}
- Kategori: ${clampStr(params.project.category || "Dijital Marka / SaaS", 60)}
- Ürün Özeti: ${clampStr(params.project.productSummary || "", 500)}
- İçerik Sütunları: ${clampStr(params.project.contentPillars || "", 300)}
- Hedef Kitle: ${clampStr(params.project.audienceSegment || "", 240)}
- Marka Tonu: ${clampStr(params.project.toneOfVoice || "", 200)}
${hints ? `- Kullanıcının Ek Rakip İpuçları: ${hints}` : ""}

${baselineSummary}

Her rakip marka için şunları araştır ve özetle:
1. Gerçek marka adı, resmi Instagram kullanıcı adı (@handle), web sitesi ve pazar konumlandırması.
2. İçerik sıklığı: Haftalık ortalama paylaşım sayısı, Reels ve Karusel ağırlığı (%), en yoğun yayın günleri.
3. Hashtag kullanımı: Gönderi başı ortalama hashtag adedi, strateji tarzı (ör. "Niş + Marka Karma", "Minimalist 3–5 Etiket", "Keşfet + Trend Yoğun") ve en sık kullandıkları 5–6 hashtag.
4. Etkileşim tarzı: Tahmini etkileşim oranı (%), açılış kancası kalıbı, CTA (harekete geçirici mesaj) kalıbı, toplulukla konuşma tonu ve Kare Stüdyo projesinin bu rakibe karşı öne çıkabileceği somut boşluk (gap).

Yanıtın Türkçe, somut ve veri odaklı olsun.`;

  const searchResponse = await ai.models.generateContent({
    model: "gemini-4-hydrogen",
    contents: researchPrompt,
    config: {
      tools: [{ googleSearch: {} }],
    },
  });

  const researchNotes = (searchResponse.text || "").trim();
  const sources = extractGroundingSources(searchResponse);

  if (!researchNotes) {
    throw new CompetitorRadarError(
      "Rakip Instagram taramasından yeterli araştırma verisi alınamadı. Lütfen tekrar deneyin.",
      502
    );
  }

  // Step 2: Structure into strict comparative JSON schema
  const structurePrompt = `Aşağıdaki canlı rakip araştırmasını ve Kare Stüdyo proje metriklerini kullanarak tam 4 rakip marka için karşılaştırmalı JSON çıktısı oluştur.
Tüm metinler akıcı, doğal ve profesyonel Türkçe olsun. Sayısal değerler gerçekçi aralıklarda kalsın (postsPerWeek 1–14, reelsSharePct + carouselSharePct <= 100, avgHashtagCount 0–25, avgEngagementPct 0.5–15).

Proje Adı: ${projectName}
Taranan Proje URL: ${validUrl}
${baselineSummary}

Araştırma Notları:
${researchNotes.slice(0, 7000)}`;

  const structuredResponse = await ai.models.generateContent({
    model: "gemini-4-hydrogen",
    contents: structurePrompt,
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          executiveSummary: {
            type: Type.STRING,
            description:
              "Kare Stüdyo projesi ile taranan rakip Instagram hesapları arasındaki temel farkı özetleyen 2 cümle.",
          },
          cadenceRecommendation: {
            type: Type.STRING,
            description:
              "İçerik sıklığı ve Reels/Karusel dengesi için somut Türkçe öneri.",
          },
          hashtagBenchmarkNote: {
            type: Type.STRING,
            description:
              "Rakiplerin hashtag adedi ve stratejisine göre projenin nasıl ayrışacağına dair net not.",
          },
          engagementOpportunity: {
            type: Type.STRING,
            description:
              "Rakiplerin etkileşim tarzında zayıf kaldığı ve projenin kazanabileceği CTA/kanca fırsatı.",
          },
          actionableCounterMoves: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: "3 somut, hemen uygulanabilir karşıt içerik hamlesi.",
          },
          competitors: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                brandName: { type: Type.STRING },
                instagramHandle: { type: Type.STRING },
                websiteUrl: { type: Type.STRING },
                positioning: { type: Type.STRING },
                postsPerWeek: { type: Type.NUMBER },
                reelsSharePct: { type: Type.NUMBER },
                carouselSharePct: { type: Type.NUMBER },
                postingCadenceLabel: { type: Type.STRING },
                peakDays: { type: Type.STRING },
                avgHashtagCount: { type: Type.NUMBER },
                hashtagStrategyStyle: { type: Type.STRING },
                topHashtags: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                avgEngagementPct: { type: Type.NUMBER },
                engagementStyleLabel: { type: Type.STRING },
                topHookPattern: { type: Type.STRING },
                ctaPattern: { type: Type.STRING },
                communityTone: { type: Type.STRING },
                aiGapSummary: { type: Type.STRING },
              },
              required: [
                "brandName",
                "instagramHandle",
                "positioning",
                "postsPerWeek",
                "reelsSharePct",
                "carouselSharePct",
                "postingCadenceLabel",
                "peakDays",
                "avgHashtagCount",
                "hashtagStrategyStyle",
                "topHashtags",
                "avgEngagementPct",
                "engagementStyleLabel",
                "topHookPattern",
                "ctaPattern",
                "communityTone",
                "aiGapSummary",
              ],
            },
          },
        },
        required: [
          "executiveSummary",
          "cadenceRecommendation",
          "hashtagBenchmarkNote",
          "engagementOpportunity",
          "actionableCounterMoves",
          "competitors",
        ],
      },
    },
  });

  const rawJson = (structuredResponse.text || "").trim();
  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(rawJson) as Record<string, unknown>;
  } catch {
    throw new CompetitorRadarError(
      "Rakip analiz çıktısı işlenemedi. Lütfen taramayı yeniden başlatın.",
      502
    );
  }

  const rawCompetitors = Array.isArray(parsed.competitors) ? parsed.competitors : [];
  const competitors: ScannedCompetitorAccount[] = rawCompetitors
    .slice(0, 5)
    .map((item) => {
      const r = (item || {}) as Record<string, unknown>;
      const brandName = clampStr(String(r.brandName || "Rakip Marka"), 80);
      const reelsSharePct = Math.round(clampNum(Number(r.reelsSharePct ?? 55), 0, 100));
      const carouselSharePct = Math.round(
        clampNum(Number(r.carouselSharePct ?? 30), 0, Math.max(0, 100 - reelsSharePct))
      );
      const postsPerWeek = Number(
        clampNum(Number(r.postsPerWeek ?? 4), 1, 21).toFixed(1)
      );
      const avgHashtagCount = Math.round(clampNum(Number(r.avgHashtagCount ?? 7), 0, 30));
      const avgEngagementPct = Number(
        clampNum(Number(r.avgEngagementPct ?? 3.4), 0.2, 25).toFixed(2)
      );

      const rawTags = Array.isArray(r.topHashtags) ? r.topHashtags : [];
      const topHashtags = Array.from(
        new Set(
          rawTags
            .map((t) => sanitizeHashtag(t))
            .filter((t): t is string => Boolean(t))
        )
      ).slice(0, 6);

      return {
        brandName,
        instagramHandle: sanitizeHandle(r.instagramHandle, brandName),
        websiteUrl: sanitizeOptionalPublicUrl(r.websiteUrl),
        positioning: clampStr(String(r.positioning || ""), 280),
        postsPerWeek,
        reelsSharePct,
        carouselSharePct,
        postingCadenceLabel: clampStr(
          String(r.postingCadenceLabel || `Haftada ${postsPerWeek} gönderi`),
          60
        ),
        peakDays: clampStr(String(r.peakDays || "Salı, Perşembe, Pazar"), 80),
        avgHashtagCount,
        hashtagStrategyStyle: clampStr(
          String(r.hashtagStrategyStyle || "Niş + Marka Karma"),
          80
        ),
        topHashtags,
        avgEngagementPct,
        engagementStyleLabel: clampStr(
          String(r.engagementStyleLabel || "Kaydetme ve Yorum Odaklı CTA"),
          90
        ),
        topHookPattern: clampStr(String(r.topHookPattern || ""), 160),
        ctaPattern: clampStr(String(r.ctaPattern || ""), 160),
        communityTone: clampStr(String(r.communityTone || ""), 160),
        aiGapSummary: clampStr(String(r.aiGapSummary || ""), 420),
      };
    });

  if (competitors.length === 0) {
    throw new CompetitorRadarError(
      "Bu URL için karşılaştırılabilir rakip hesap bulunamadı. Ek rakip ipucu yazarak tekrar deneyin.",
      502
    );
  }

  const actionableCounterMoves = (
    Array.isArray(parsed.actionableCounterMoves) ? parsed.actionableCounterMoves : []
  )
    .filter((m): m is string => typeof m === "string" && m.trim().length > 0)
    .slice(0, 3)
    .map((m) => clampStr(m, 220));

  return {
    scannedUrl: validUrl,
    scannedAt: new Date().toLocaleTimeString("tr-TR", {
      hour: "2-digit",
      minute: "2-digit",
    }),
    executiveSummary: clampStr(String(parsed.executiveSummary || ""), 460),
    cadenceRecommendation: clampStr(String(parsed.cadenceRecommendation || ""), 320),
    hashtagBenchmarkNote: clampStr(String(parsed.hashtagBenchmarkNote || ""), 320),
    engagementOpportunity: clampStr(String(parsed.engagementOpportunity || ""), 320),
    actionableCounterMoves,
    competitors,
    sources,
  };
}
