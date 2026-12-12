import { Type, ThinkingLevel } from "@google/genai";
import { getGeminiServerClient } from "@/lib/gemini-server";
import {
  BrandDnaServiceError,
  validatePublicHttpUrl,
} from "@/lib/brand-dna-service";
import {
  clampNum,
  clampStr,
  type DesignFingerprint,
  type Project,
  type ReelScene,
} from "@/lib/types";
import {
  getSectorPromptBlock,
  resolveSectorProfile,
} from "@/lib/sector-catalog";

export type CampaignPieceFormat = "reels" | "carousel";

export type CampaignGoalKey =
  | "launch_awareness"
  | "traffic_trial"
  | "problem_solution"
  | "feature_comparison";

export interface CampaignPackItem {
  localId: string;
  orderIndex: number;
  dayLabel: string;
  pairGroup: string;
  type: CampaignPieceFormat;
  title: string;
  hook: string;
  hookType: string;
  caption: string;
  hashtags: string[];
  bestTimeSlot: string;
  algorithmRationale: string;
  voiceName: string;
  voiceStyle: string;
  voiceScript: string;
  scenes: ReelScene[];
}

export interface CampaignPackResult {
  url: string;
  generatedAt: string;
  pieceCount: number;
  campaignTitle: string;
  campaignAngle: string;
  urlSummary: string;
  items: CampaignPackItem[];
}

const GOAL_DESCRIPTIONS: Record<CampaignGoalKey, string> = {
  launch_awareness:
    "Yeni ürün / proje lansmanı, geniş keşfet erişimi ve akılda kalıcı ilk izlenim",
  traffic_trial:
    "Web sitesine trafik, ücretsiz deneme / demo kaydı ve doğrudan ürün dönüşümü",
  problem_solution:
    "Hedef kitlenin günlük acı noktasına dokunan gerçekçi sorun-çözüm hikayeleri ve yüksek kaydetme",
  feature_comparison:
    "Somut ürün/yazılım özellik kanıtı, eski yöntem vs yeni yöntem karşılaştırması ve güven inşası",
};

function getFormatPlan(pieceCount: number): {
  reelsCount: number;
  carouselCount: number;
  planDescription: string;
} {
  if (pieceCount === 3) {
    return {
      reelsCount: 2,
      carouselCount: 1,
      planDescription:
        "Tam 3 parça: 2 adet dikey Reels + 1. Reels ile doğrudan eşleşen 1 adet kaydedilebilir Karusel gönderisi (Toplam 3 parça).",
    };
  }
  if (pieceCount === 4) {
    return {
      reelsCount: 2,
      carouselCount: 2,
      planDescription:
        "Tam 4 parça: 2 adet dikey Reels + her bir Reels'in konusunu derinleştiren 2 adet eşleşen Karusel gönderisi (2 eşleşmiş çift, Toplam 4 parça).",
    };
  }
  return {
    reelsCount: 3,
    carouselCount: 2,
    planDescription:
      "Tam 5 parça: 3 adet dikey Reels + ilk 2 Reels'in derinleştirilmiş eşleşen 2 adet Karusel gönderisi (Toplam 5 parça).",
  };
}

function normalizeHashtags(raw: unknown): string[] {
  const list = Array.isArray(raw) ? raw : [];
  const cleaned = list
    .filter((h): h is string => typeof h === "string" && h.trim().length > 0)
    .map((h) => {
      const token = h.trim().replace(/\s+/g, "");
      const withHash = token.startsWith("#") ? token : `#${token}`;
      return clampStr(withHash, 58);
    })
    .filter((h) => h.length > 1);
  return Array.from(new Set(cleaned)).slice(0, 12);
}

function normalizeScenes(raw: unknown, format: CampaignPieceFormat): ReelScene[] {
  const list = Array.isArray(raw) ? raw : [];
  const parsed = list
    .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === "object"))
    .slice(0, 7)
    .map((s, idx) => ({
      id: `sc_${idx + 1}`,
      sceneNumber: idx + 1,
      durationSec:
        format === "carousel"
          ? 0
          : clampNum(Number(s.durationSec) || 4, 2, 15),
      shotType: clampStr(
        typeof s.shotType === "string"
          ? s.shotType
          : format === "carousel"
            ? `Slayt ${idx + 1}`
            : `Sahne ${idx + 1}`,
        60
      ),
      visualDirection: clampStr(
        typeof s.visualDirection === "string" ? s.visualDirection : "",
        360
      ),
      onScreenText: clampStr(
        typeof s.onScreenText === "string" ? s.onScreenText : "",
        180
      ),
      voiceoverLine: clampStr(
        typeof s.voiceoverLine === "string" ? s.voiceoverLine : "",
        300
      ),
      pacingNote: clampStr(
        typeof s.pacingNote === "string"
          ? s.pacingNote
          : format === "carousel"
            ? "Temiz editoryal slayt düzeni"
            : "Doğal 2 sn kesme ritmi",
        120
      ),
    }));

  if (parsed.length > 0) return parsed;

  return [
    {
      id: "sc_1",
      sceneNumber: 1,
      durationSec: format === "carousel" ? 0 : 4,
      shotType: format === "carousel" ? "Slayt 1 · Kapak" : "Yakın Plan · Kanca",
      visualDirection:
        "Doğal gün ışığında sade ürün/arayüz kadrajı, yapaylıktan uzak editoryal kompozisyon.",
      onScreenText: "İlk 2 saniyede ana değer vaadini netleştir",
      voiceoverLine: "Gündelik iş akışınızı saniyeler içinde sadeleştiren çözümü inceleyin.",
      pacingNote: format === "carousel" ? "Tek net başlık" : "Hızlı açılış",
    },
  ];
}

function normalizeCampaignPack(
  raw: Record<string, unknown>,
  safeUrl: string,
  pieceCount: number
): CampaignPackResult {
  const rawItems = Array.isArray(raw.items) ? raw.items : [];
  const items: CampaignPackItem[] = rawItems
    .filter((i): i is Record<string, unknown> => Boolean(i && typeof i === "object"))
    .slice(0, pieceCount)
    .map((item, idx) => {
      const type: CampaignPieceFormat =
        item.type === "carousel" ? "carousel" : "reels";
      const scenes = normalizeScenes(item.scenes, type);
      const voiceScript =
        clampStr(typeof item.voiceScript === "string" ? item.voiceScript : "", 2200) ||
        scenes
          .map((s) => s.voiceoverLine)
          .filter(Boolean)
          .join(" ")
          .slice(0, 2200);

      return {
        localId: `camp_item_${idx + 1}`,
        orderIndex: idx + 1,
        dayLabel: clampStr(
          typeof item.dayLabel === "string" ? item.dayLabel : `Gün ${idx + 1}`,
          30
        ),
        pairGroup: clampStr(
          typeof item.pairGroup === "string"
            ? item.pairGroup
            : idx < 2
              ? "Seri A"
              : "Seri B",
          40
        ),
        type,
        title:
          clampStr(typeof item.title === "string" ? item.title : "", 135) ||
          `${type === "reels" ? "Reels" : "Karusel"} Kampanya Taslağı #${idx + 1}`,
        hook: clampStr(typeof item.hook === "string" ? item.hook : "", 290),
        hookType:
          clampStr(typeof item.hookType === "string" ? item.hookType : "", 75) ||
          "Sorun-Çözüm Kancası",
        caption: clampStr(typeof item.caption === "string" ? item.caption : "", 2300),
        hashtags: normalizeHashtags(item.hashtags),
        bestTimeSlot:
          clampStr(typeof item.bestTimeSlot === "string" ? item.bestTimeSlot : "", 58) ||
          "Salı 19:30",
        algorithmRationale: clampStr(
          typeof item.algorithmRationale === "string" ? item.algorithmRationale : "",
          780
        ),
        voiceName: clampStr(
          typeof item.voiceName === "string" ? item.voiceName : "Kore",
          36
        ),
        voiceStyle: clampStr(
          typeof item.voiceStyle === "string"
            ? item.voiceStyle
            : type === "carousel"
              ? "Sessiz okuma / editoryal metin akışı"
              : "Doğal, samimi, sohbet tonunda akıcı Türkçe",
          150
        ),
        voiceScript,
        scenes,
      };
    });

  if (items.length === 0) {
    throw new BrandDnaServiceError(
      "Kampanya paketi taslakları oluşturulamadı. Lütfen tekrar deneyin.",
      502
    );
  }

  return {
    url: safeUrl,
    generatedAt: new Date().toISOString(),
    pieceCount: items.length,
    campaignTitle:
      clampStr(typeof raw.campaignTitle === "string" ? raw.campaignTitle : "", 120) ||
      "Haftalık Çoklu Format Reklam Kampanyası",
    campaignAngle:
      clampStr(typeof raw.campaignAngle === "string" ? raw.campaignAngle : "", 380) ||
      "Canlı ürün değer önerisini doğal Reels kancaları ve kaydedilebilir Karusel serileriyle destekleyen editoryal akış.",
    urlSummary:
      clampStr(typeof raw.urlSummary === "string" ? raw.urlSummary : "", 340) ||
      "Proje web sitesindeki temel ürün özellikleri ve hedef kitle faydaları baz alındı.",
    items,
  };
}

export async function generateCampaignPackFromUrl(params: {
  url: string;
  project: Pick<
    Project,
    | "name"
    | "instagramHandle"
    | "sectorId"
    | "category"
    | "productSummary"
    | "softwareInfo"
    | "contentPillars"
    | "audienceProfile"
    | "designDna"
    | "feedbackSummary"
  >;
  pieceCount: number;
  campaignGoal?: CampaignGoalKey;
  extraNotes?: string;
  sectorId?: string;
  assignedFingerprints?: DesignFingerprint[];
  forbiddenDesignSummaries?: string[];
}): Promise<CampaignPackResult> {
  const safeUrl = validatePublicHttpUrl(params.url);
  if (!safeUrl) {
    throw new BrandDnaServiceError(
      "Yalnızca herkese açık geçerli web adresleri (ör. https://markaniz.com) kampanya üretimi için incelenebilir.",
      400
    );
  }

  const pieceCount = clampNum(Math.round(Number(params.pieceCount) || 4), 3, 5);
  const goalKey: CampaignGoalKey =
    params.campaignGoal && params.campaignGoal in GOAL_DESCRIPTIONS
      ? params.campaignGoal
      : "launch_awareness";
  const goalText = GOAL_DESCRIPTIONS[goalKey];
  const formatPlan = getFormatPlan(pieceCount);
  const cleanNotes = clampStr(params.extraNotes || "", 400);
  const { project } = params;
  const sectorProfile = resolveSectorProfile(
    params.sectorId || project.sectorId,
    project.category
  );
  const sectorPlaybookBlock = getSectorPromptBlock(sectorProfile);
  const assignedList = Array.isArray(params.assignedFingerprints)
    ? params.assignedFingerprints
    : [];
  const forbiddenList = Array.isArray(params.forbiddenDesignSummaries)
    ? params.forbiddenDesignSummaries.slice(0, 12)
    : [];

  const fingerprintBlock = [
    "GÖRSEL PARMAK İZİ VE SIFIR TASARIM TEKRARI KURALI (ZORUNLU):",
    "Benzer sektördeki firmalar veya benzer içerikler üretilse bile ASLA aynı görsel tasarım, ışık, yüzey dokusu veya kart düzenini önerme. Paketteki her parça birbirinden tamamen farklı bir görsel parmak izi taşımalıdır:",
    ...assignedList.map(
      (fp, idx) =>
        `• Parça ${idx + 1} Özgün Tasarım İmzası: Kompozisyon=${fp.composition} | Işık=${fp.lighting} | Yüzey=${fp.surface} | Kadraj=${fp.framing} | Tipografi Düzeni=${fp.typographyLayout} | Renk Ruhu=${fp.paletteMood}`
    ),
    ...(forbiddenList.length > 0
      ? [
          "YASAKLI BENZER-FİRMA VE ÖNCEKİ TASARIMLAR (BUNLARI ASLA ÖNERME):",
          ...forbiddenList.map((s, idx) => `${idx + 1}. ${clampStr(s, 180)}`),
        ]
      : []),
  ].join("\n");

  const ai = getGeminiServerClient();

  // Step 1: Live URL inspection via Gemini URL Context + Google Search grounding
  const inspectResponse = await ai.models.generateContent({
    model: "gemini-4-hydrogen",
    contents: `Aşağıdaki proje / marka web sitesini canlı olarak incele ve Instagram için yüksek dönüşümlü, "yapay zeka gibi durmayan" editoryal bir reklam kampanyası briefi çıkar:
URL: ${safeUrl}
Proje Adı: ${clampStr(project.name, 80)} (${clampStr(project.instagramHandle, 60)})
Kategori: ${clampStr(project.category, 60)}
Kampanya Hedefi: ${goalText}
${cleanNotes ? `Kullanıcının Ek Kampanya Notu: ${cleanNotes}` : ""}

Siteden özellikle şu somut verileri topla:
1. Ürünün/yazılımın gerçek özellikleri, öne çıkan ekranlar/ürün detayları, somut fayda ve varsa fiyat/ücretsiz deneme teklifi
2. Hedef kitlenin bu ürüne neden ihtiyaç duyduğu (somut günlük problem + çözüm)
3. Reels videolarında ilk 3 saniyede dikkat çekecek güçlü gerçekçi kancalar ve bunları destekleyecek kaydedilebilir Karusel (slayt) konuları.`,
    config: {
      tools: [{ urlContext: {} }, { googleSearch: {} }],
    },
  });

  const liveSiteBrief = (inspectResponse.text ?? "").trim();
  if (!liveSiteBrief) {
    throw new BrandDnaServiceError(
      "Bağlantıdaki içerik okunamadı. Sitenin herkese açık olduğundan emin olup tekrar deneyin.",
      422
    );
  }

  // Step 2: Structured 3-5 piece coordinated Reels + matching Carousel pack generation
  const structured = await ai.models.generateContent({
    model: "gemini-4-hydrogen",
    contents: `Sen Kare Stüdyo'nun kıdemli Türkçe kreatif direktörüsün. Aşağıdaki canlı web sitesi incelemesini ve projenin Marka DNA + Performans Geri Besleme hafızasını birleştirerek TAM ${pieceCount} PARÇALIK koordineli bir Instagram reklam kampanya paketi üret.

FORMAT DAĞILIMI (ZORUNLU):
${formatPlan.planDescription}

EŞLEŞME KURALI:
- Karusel gönderileri, paketteki Reels videolarıyla doğrudan eşleşen ikiz içerikler olmalı (aynı "pairGroup" adını taşısınlar; ör. "Seri 1: Sorun-Çözüm", "Seri 2: Ürün Kanıtı").
- Reels parçaları 4 sahnelik hızlı tempolu dikey video senaryosu + akıcı doğal Türkçe seslendirme (voiceScript) içersin.
- Karusel parçaları 5 slaytlık ("Slayt 1 · Kapak", "Slayt 2", ..., "Slayt 5 · CTA") kaydedilebilir editoryal kart akışı olarak scenes dizisinde dönsün (her slaytın onScreenText alanında slayt başlığı, voiceoverLine alanında slayt kısa gövde metni, visualDirection alanında doğal fotoğraf/arayüz yönlendirmesi bulunsun).
- Asla klişe yapay zeka dili, abartılı vaatler veya "neon/fütüristik" görsel tarifleri kullanma. Doğal gün ışığı, gerçek ürün/ekran kullanımı ve samimi Türkçe kullan.

PROJE MARKA DNA'SI:
- Marka: ${clampStr(project.name, 80)} (${clampStr(project.instagramHandle, 60)})
- Sektör: ${sectorProfile.label} (${sectorProfile.groupLabel})
- Ürün Özeti: ${clampStr(project.productSummary, 600)}
- İçerik Sütunları: ${clampStr(project.contentPillars || "", 400)}
- Hedef Kitle: ${clampStr(project.audienceProfile.segment, 180)} (${clampStr(project.audienceProfile.ageRange, 30)}) | Ton: ${clampStr(project.audienceProfile.toneOfVoice, 160)} | Ağrı Noktaları: ${clampStr(project.audienceProfile.painPoints, 240)}
- Onaylı Görsel Stil: ${clampStr(project.designDna.styleSummary, 280)}
- Beğenilen Özellikler: ${(project.designDna.approvedTraits || []).slice(0, 5).join(" · ")}
- Kaçınılan Özellikler: ${(project.designDna.rejectedTraits || []).slice(0, 4).join(" · ")}
- Kazanan Performans Kalıpları: Kanca=${clampStr(project.feedbackSummary.winningHookType, 80)}, En İyi Günler=${(project.feedbackSummary.bestDays || []).join(", ")}, En İyi Saatler=${(project.feedbackSummary.bestHours || []).join(", ")}

${sectorPlaybookBlock}

${fingerprintBlock}

KAMPANYA HEDEFİ: ${goalText}
${cleanNotes ? `EK NOT: ${cleanNotes}` : ""}

İNCELENEN URL: ${safeUrl}
CANLI SİTE İNCELEME RAPORU:
${liveSiteBrief.slice(0, 8000)}`,
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          campaignTitle: {
            type: Type.STRING,
            description: "Kampanyanın kısa ve net editoryal başlığı",
          },
          campaignAngle: {
            type: Type.STRING,
            description: "Reels ve eşleşen Karusel gönderilerini birbirine bağlayan 2 cümlelik strateji özeti",
          },
          urlSummary: {
            type: Type.STRING,
            description: "Siteden kampanyaya dahil edilen somut ürün/teklif özeti (1-2 cümle)",
          },
          items: {
            type: Type.ARRAY,
            description: `Tam olarak ${pieceCount} adet koordineli Reels ve eşleşen Karusel taslağı`,
            items: {
              type: Type.OBJECT,
              properties: {
                dayLabel: {
                  type: Type.STRING,
                  description: "Örn. 1. Gün · Salı, 2. Gün · Çarşamba",
                },
                pairGroup: {
                  type: Type.STRING,
                  description: "Eşleşen Reels ve Karusel için ortak seri etiketi (ör. Seri 1 · Sorun-Çözüm)",
                },
                type: {
                  type: Type.STRING,
                  description: "reels veya carousel",
                },
                title: {
                  type: Type.STRING,
                  description: "Kısa ve net içerik başlığı (max 100 karakter)",
                },
                hook: {
                  type: Type.STRING,
                  description: "Reels için 0-3 sn kanca cümlesi, Karusel için kapak slaytı durdurucu başlığı",
                },
                hookType: {
                  type: Type.STRING,
                  description: "Kanca kategorisi (ör. Sorun-Çözüm, Merak Kancası, Karşılaştırma, Sosyal Kanıt)",
                },
                caption: {
                  type: Type.STRING,
                  description: "Doğal, insan yazımı, net CTA içeren Instagram açıklama metni",
                },
                hashtags: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: "6-8 adet niş ve # ile başlayan Türkçe/sektörel etiket",
                },
                bestTimeSlot: {
                  type: Type.STRING,
                  description: "Önerilen gün ve saat (ör. Salı 19:30)",
                },
                algorithmRationale: {
                  type: Type.STRING,
                  description: "Bu parçanın neden keşfet/kaydetme getireceğini ve eşleşen formatla nasıl çalıştığını anlatan 1-2 cümle",
                },
                voiceName: {
                  type: Type.STRING,
                  description: "Seslendirme sesi önerisi (Kore, Puck, Aoede veya Fenrir)",
                },
                voiceStyle: {
                  type: Type.STRING,
                  description: "Seslendirme tonu veya karusel okuma ritmi",
                },
                voiceScript: {
                  type: Type.STRING,
                  description: "Reels için tam seslendirme metni; Karusel için tüm slaytların özet anlatımı",
                },
                scenes: {
                  type: Type.ARRAY,
                  description: "Reels için 4 sahne; Karusel için 5 slayt",
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      durationSec: { type: Type.NUMBER },
                      shotType: {
                        type: Type.STRING,
                        description: "Reels için kamera planı, Karusel için Slayt 1 · Kapak vb.",
                      },
                      visualDirection: {
                        type: Type.STRING,
                        description: "Doğal gün ışığı ve gerçek ürün/arayüz odaklı görsel yönlendirme",
                      },
                      onScreenText: {
                        type: Type.STRING,
                        description: "Ekrandaki kısa altyazı veya slayt ana başlığı",
                      },
                      voiceoverLine: {
                        type: Type.STRING,
                        description: "Reels için seslendirme cümlesi; Karusel için slayt alt metni",
                      },
                      pacingNote: { type: Type.STRING },
                    },
                    required: [
                      "durationSec",
                      "shotType",
                      "visualDirection",
                      "onScreenText",
                      "voiceoverLine",
                      "pacingNote",
                    ],
                  },
                },
              },
              required: [
                "dayLabel",
                "pairGroup",
                "type",
                "title",
                "hook",
                "hookType",
                "caption",
                "hashtags",
                "bestTimeSlot",
                "algorithmRationale",
                "voiceName",
                "voiceStyle",
                "voiceScript",
                "scenes",
              ],
            },
          },
        },
        required: ["campaignTitle", "campaignAngle", "urlSummary", "items"],
      },
    },
  });

  let parsed: Record<string, unknown> = {};
  try {
    parsed = JSON.parse((structured.text ?? "{}").trim()) as Record<string, unknown>;
  } catch {
    throw new BrandDnaServiceError(
      "Kampanya paketi yanıtı yapılandırılamadı. Lütfen tekrar deneyin.",
      502
    );
  }

  return normalizeCampaignPack(parsed, safeUrl, pieceCount);
}
