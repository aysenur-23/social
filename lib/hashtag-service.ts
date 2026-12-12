import { Type, ThinkingLevel } from "@google/genai";
import { getGeminiServerClient } from "@/lib/gemini-server";
import {
  clampNum,
  clampStr,
  type CompetitorProfile,
  type ContentFormat,
  type Project,
} from "@/lib/types";

export type HashtagTier =
  | "brand_dna"
  | "trending"
  | "competitor_gap"
  | "community_intent";

export type HashtagGoal =
  | "discovery"
  | "saves_niche"
  | "conversion"
  | "brand_authority";

export interface SuggestedHashtag {
  tag: string;
  tier: HashtagTier;
  competition: "Düşük" | "Orta" | "Yüksek";
  reachPotential: string;
  rationale: string;
  recommended: boolean;
}

export interface AvoidHashtag {
  tag: string;
  reason: string;
}

export interface HashtagOptimizationResult {
  generatedAt: string;
  strategySummary: string;
  recommendedCount: number;
  trendInsights: string[];
  competitorGapNote: string;
  hashtags: SuggestedHashtag[];
  avoidTags: AvoidHashtag[];
}

const GOAL_LABELS: Record<HashtagGoal, string> = {
  discovery: "Maksimum keşfet erişimi ve yeni takipçi kazanımı",
  saves_niche: "Niş arama görünürlüğü, yüksek kaydetme ve hedef kitle sadakati",
  conversion: "Satın alma/deneme niyeti yüksek kullanıcılar ve site trafiği",
  brand_authority: "Kategori liderliği, editoryal güven ve marka bilinirliği",
};

function formatTag(raw: unknown): string {
  if (typeof raw !== "string") return "";
  const cleaned = raw
    .trim()
    .replace(/\s+/g, "")
    .replace(/^#+/, "")
    .replace(/[^a-zA-Z0-9ğüşıöçĞÜŞİÖÇ_]/g, "");
  if (!cleaned) return "";
  return clampStr(`#${cleaned.toLowerCase()}`, 58);
}

function normalizeTier(raw: unknown): HashtagTier {
  if (
    raw === "brand_dna" ||
    raw === "trending" ||
    raw === "competitor_gap" ||
    raw === "community_intent"
  ) {
    return raw;
  }
  return "trending";
}

function normalizeCompetition(raw: unknown): "Düşük" | "Orta" | "Yüksek" {
  const s = typeof raw === "string" ? raw.toLowerCase() : "";
  if (s.includes("düşük") || s.includes("low")) return "Düşük";
  if (s.includes("yüksek") || s.includes("high")) return "Yüksek";
  return "Orta";
}

export async function generateOptimizedHashtags(params: {
  project: Pick<
    Project,
    | "name"
    | "instagramHandle"
    | "category"
    | "productSummary"
    | "contentPillars"
    | "audienceProfile"
    | "designDna"
    | "feedbackSummary"
  >;
  competitors: Pick<
    CompetitorProfile,
    "brandName" | "handle" | "positioning" | "topHookPattern" | "aiGapSummary"
  >[];
  postTitle: string;
  postContent: string;
  format: ContentFormat;
  goal: HashtagGoal;
}): Promise<HashtagOptimizationResult> {
  const { project, competitors, postTitle, postContent, format, goal } = params;
  const cleanTitle = clampStr(postTitle, 160);
  const cleanContent = clampStr(postContent, 1600);
  const goalText = GOAL_LABELS[goal] || GOAL_LABELS.discovery;
  const formatLabel =
    format === "carousel"
      ? "Instagram Karusel"
      : format === "post"
        ? "Instagram Gönderi"
        : "Instagram Reels";

  const competitorSummary =
    competitors.length > 0
      ? competitors
          .slice(0, 6)
          .map(
            (c) =>
              `- ${clampStr(c.brandName, 60)} (${clampStr(c.handle, 40)}): ${clampStr(c.positioning, 140)} | Kanca: ${clampStr(c.topHookPattern, 100)}${c.aiGapSummary ? ` | Boşluk: ${clampStr(c.aiGapSummary, 160)}` : ""}`
          )
          .join("\n")
      : "Henüz kayıtlı özel rakip yok; sektör genelindeki önde gelen Türkiye ve global Instagram rakiplerini baz al.";

  const ai = getGeminiServerClient();

  // Step 1: Research current Instagram niche trends & competitor hashtag patterns via Google Search grounding
  const researchResponse = await ai.models.generateContent({
    model: "gemini-4-hydrogen",
    contents: `Aşağıdaki marka ve Instagram paylaşımı için güncel Türkçe ve sektörel Instagram etiket (hashtag) trendlerini, arama anahtar kelimelerini ve rakiplerin kullandığı/boş bıraktığı etiket fırsatlarını araştır:

MARKA DNA'SI:
- Marka: ${clampStr(project.name, 80)} (${clampStr(project.instagramHandle, 60)})
- Kategori: ${clampStr(project.category, 60)}
- Ürün/Değer Önerisi: ${clampStr(project.productSummary, 500)}
- İçerik Sütunları: ${clampStr(project.contentPillars || "", 300)}
- Hedef Kitle: ${clampStr(project.audienceProfile?.segment ?? "", 160)} (${clampStr(project.audienceProfile?.ageRange ?? "", 30)}) | Ağrı Noktaları: ${clampStr(project.audienceProfile?.painPoints ?? "", 200)} | Ton: ${clampStr(project.audienceProfile?.toneOfVoice ?? "", 140)}
- Onaylı Görsel Stil: ${clampStr(project.designDna?.styleSummary ?? "", 220)}
- Kazanan Kanca Kalıbı: ${clampStr(project.feedbackSummary?.winningHookType ?? "", 80)}

TAKİP EDİLEN RAKİPLER:
${competitorSummary}

PAYLAŞIM DETAYI:
- Format: ${formatLabel}
- Optimizasyon Hedefi: ${goalText}
- Başlık / Konu: ${cleanTitle}
- Açıklama / Kanca Özeti: ${cleanContent || "Belirtilmedi"}

Güncel Instagram keşfet/SEO davranışına uygun olarak spam (#keşfet, #fyp vb.) yerine gerçek arama niyeti taşıyan güncel trend etiketleri, niş rakip boşluğu etiketleri ve topluluk etiketlerini belirle.`,
    config: {
      tools: [{ googleSearch: {} }],
    },
  });

  const trendBrief = (researchResponse.text ?? "").trim();

  // Step 2: Produce strict 4-tier structured hashtag strategy JSON
  const structured = await ai.models.generateContent({
    model: "gemini-4-hydrogen",
    contents: `Aşağıdaki güncel trend ve rakip analizini kullanarak ${clampStr(project.name, 80)} markasının "${cleanTitle}" (${formatLabel}) paylaşımı için 4 katmanlı, etkileşimi ve keşfet aramasını maksimize eden özel Instagram etiket (hashtag) stratejisi oluştur.

KURALLAR:
- Toplam 16 ila 20 adet benzersiz, boşluksuz ve "#" ile başlayan etiket üret.
- 4 katmana dengeli dağıt:
  1. "brand_dna" (4-5 etiket): Marka kimliği, kategori ve değer önerisi etiketleri
  2. "trending" (4-5 etiket): Güncel yükselen trend ve Instagram arama keşfet etiketleri
  3. "competitor_gap" (4-5 etiket): Rakiplerin yeterince dolduramadığı orta/düşük rekabetli yüksek niyetli fırsat etiketleri
  4. "community_intent" (4-5 etiket): Hedef kitlenin doğrudan aradığı sorun-çözüm ve topluluk etiketleri
- Bu 16-20 etiket içinden en dengeli 8-10 etiketi "recommended: true" olarak işaretle.
- Ayrıca kesinlikle kaçınılması gereken 3-4 aşırı doygun/spam etiketi "avoidTags" dizisinde nedenleriyle listele.
- Tüm açıklamalar doğal, net Türkçe olsun.

ARAŞTIRMA VE TREND RAPORU:
${trendBrief.slice(0, 7000)}`,
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          strategySummary: {
            type: Type.STRING,
            description: "Bu etiket karmasının Marka DNA, güncel trendler ve rakiplere göre nasıl optimize edildiğini anlatan 2 cümle",
          },
          recommendedCount: {
            type: Type.INTEGER,
            description: "Bu format için tek paylaşımda önerilen ideal etiket sayısı (ör. 8 veya 10)",
          },
          trendInsights: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: "Sektör ve paylaşım konusu için 2-3 güncel trend gözlemi",
          },
          competitorGapNote: {
            type: Type.STRING,
            description: "Rakiplerin aşırı doyurduğu alanlara karşı yakalanan niş etiket fırsatını özetleyen 1-2 cümle",
          },
          hashtags: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                tag: { type: Type.STRING, description: "# ile başlayan boşluksuz etiket" },
                tier: {
                  type: Type.STRING,
                  description: "brand_dna, trending, competitor_gap veya community_intent",
                },
                competition: {
                  type: Type.STRING,
                  description: "Düşük, Orta veya Yüksek",
                },
                reachPotential: {
                  type: Type.STRING,
                  description: "Örn. Yüksek Keşfet, Niş Dönüşüm, Topluluk Sadakati, Marka Bilinirliği",
                },
                rationale: {
                  type: Type.STRING,
                  description: "Etiketin neden seçildiğini anlatan 1 kısa cümle",
                },
                recommended: {
                  type: Type.BOOLEAN,
                  description: "Önerilen ana karma sette yer alıp almayacağı",
                },
              },
              required: [
                "tag",
                "tier",
                "competition",
                "reachPotential",
                "rationale",
                "recommended",
              ],
            },
          },
          avoidTags: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                tag: { type: Type.STRING },
                reason: { type: Type.STRING },
              },
              required: ["tag", "reason"],
            },
          },
        },
        required: [
          "strategySummary",
          "recommendedCount",
          "trendInsights",
          "competitorGapNote",
          "hashtags",
          "avoidTags",
        ],
      },
    },
  });

  let parsed: Record<string, unknown> = {};
  try {
    parsed = JSON.parse((structured.text ?? "{}").trim()) as Record<string, unknown>;
  } catch {
    throw new Error("Etiket öneri yanıtı yapılandırılamadı. Lütfen tekrar deneyin.");
  }

  const seen = new Set<string>();
  const rawTags = Array.isArray(parsed.hashtags) ? parsed.hashtags : [];
  const hashtags: SuggestedHashtag[] = [];
  for (const item of rawTags) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    const tag = formatTag(obj.tag);
    if (!tag || seen.has(tag)) continue;
    seen.add(tag);
    hashtags.push({
      tag,
      tier: normalizeTier(obj.tier),
      competition: normalizeCompetition(obj.competition),
      reachPotential: clampStr(
        typeof obj.reachPotential === "string" ? obj.reachPotential : "Keşfet Erişimi",
        40
      ),
      rationale: clampStr(
        typeof obj.rationale === "string" ? obj.rationale : "",
        180
      ),
      recommended: Boolean(obj.recommended),
    });
    if (hashtags.length >= 22) break;
  }

  const avoidTags: AvoidHashtag[] = (
    Array.isArray(parsed.avoidTags) ? parsed.avoidTags : []
  )
    .filter((a): a is Record<string, unknown> => Boolean(a && typeof a === "object"))
    .map((a) => ({
      tag: formatTag(a.tag),
      reason: clampStr(typeof a.reason === "string" ? a.reason : "", 160),
    }))
    .filter((a) => Boolean(a.tag))
    .slice(0, 6);

  const trendInsights = (
    Array.isArray(parsed.trendInsights) ? parsed.trendInsights : []
  )
    .filter((t): t is string => typeof t === "string" && t.trim().length > 0)
    .map((t) => clampStr(t, 220))
    .slice(0, 4);

  return {
    generatedAt: new Date().toISOString(),
    strategySummary:
      clampStr(typeof parsed.strategySummary === "string" ? parsed.strategySummary : "", 420) ||
      "Marka DNA'nız, hedef kitle arama niyeti ve güncel sektör trendleri dengelenerek etiket karması oluşturuldu.",
    recommendedCount: clampNum(Number(parsed.recommendedCount) || 9, 5, 15),
    trendInsights,
    competitorGapNote:
      clampStr(typeof parsed.competitorGapNote === "string" ? parsed.competitorGapNote : "", 320) ||
      "Rakiplerin aşırı doyurduğu genel etiketler yerine niş problem odaklı etiketlere odaklanıldı.",
    hashtags,
    avoidTags,
  };
}
