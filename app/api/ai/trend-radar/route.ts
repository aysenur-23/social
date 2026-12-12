import { NextRequest, NextResponse } from "next/server";
import { getGeminiServerClient, formatGeminiError } from "@/lib/gemini-server";
import { resolveSectorProfile } from "@/lib/sector-catalog";
import type {
  ContentFormat,
  TrendAudioItem,
  TrendHashtagPack,
  TrendRadarBrief,
  TrendSourceCitation,
  TrendVisualFormat,
} from "@/lib/types";
import { clampStr, safeId } from "@/lib/types";

function extractJsonObject(rawText: string): Record<string, unknown> | null {
  const fenced = rawText.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  const candidate = fenced ? fenced[1] : rawText;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) return null;
  const slice = candidate.slice(start, end + 1);
  try {
    const parsed = JSON.parse(slice);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

function normalizeFormat(val: unknown, fallback: ContentFormat = "reels"): ContentFormat {
  if (val === "post" || val === "carousel" || val === "reels") return val;
  return fallback;
}

function normalizeRatio(val: unknown): "9:16" | "16:9" | "3:4" {
  if (val === "16:9" || val === "3:4" || val === "9:16") return val;
  return "9:16";
}

function normalizeHashtag(tag: unknown): string | null {
  if (typeof tag !== "string") return null;
  const cleaned = tag
    .trim()
    .replace(/\s+/g, "")
    .replace(/[^#a-zA-Z0-9_çğıöşüÇĞİÖŞÜ]/g, "");
  if (!cleaned || cleaned === "#") return null;
  return cleaned.startsWith("#") ? cleaned : `#${cleaned}`;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      projectName,
      sectorId,
      category,
      productSummary,
      audienceSegment,
    } = body as {
      projectName?: string;
      sectorId?: string;
      category?: string;
      productSummary?: string;
      audienceSegment?: string;
    };

    const sectorProfile = resolveSectorProfile(
      typeof sectorId === "string" ? sectorId : undefined,
      typeof category === "string" ? category : undefined
    );

    const now = new Date();
    const currentDateTr = now.toLocaleDateString("tr-TR", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    });

    const ai = getGeminiServerClient();

    const prompt = `Sen Türkiye ve global Instagram Reels / sosyal medya büyüme analistisin. Bugünün tarihi: ${currentDateTr}.
Canlı Google Arama aracını kullanarak "${sectorProfile.label}" sektörü (${sectorProfile.groupLabel}) için BU HAFTA Instagram Reels ve gönderilerde öne çıkan:
1) Popüler Reels müzikleri / ses akımları (4 adet)
2) Yükselen ve dengeli hashtag (etiket) setleri (3 paket, her pakette 6-8 adet Türkçe + sektörel etiket)
3) Haftanın görsel, çekim açısı ve kurgu akımları (4 adet)

Marka Bağlamı:
- Marka: ${clampStr(projectName || "Marka", 80)}
- Sektör: ${sectorProfile.label}
- Ürün/Hizmet Özeti: ${clampStr(productSummary || sectorProfile.visualArtDirection, 280)}
- Hedef Kitle: ${clampStr(audienceSegment || "Instagram keşfet kullanıcıları", 180)}

ÖNEMLİ KURALLAR:
- Tüm başlıklar, açıklamalar ve kanca önerileri doğal, akıcı Türkçe olsun.
- Yapay ve klişe reklam cümlelerinden kaçın; pratik ve hemen uygulanabilir editoryal öneriler ver.
- Sadece geçerli tek bir JSON nesnesi döndür (Markdown kod bloğu içinde veya doğrudan JSON olarak). JSON dışında açıklama yazma.

Beklenen JSON şeması:
{
  "weekLabel": "Örn: Aralık 2026 · 1. Hafta",
  "summary": "Bu hafta bu sektörde Reels ve gönderilerde dikkat çeken ana trend özeti (2 cümle).",
  "audioTrends": [
    {
      "title": "Parça veya ses akımı adı",
      "artistOrOrigin": "Sanatçı / Akım kaynağı",
      "mood": "Tempo ve atmosfer (örn: Sıcak lo-fi, 108 BPM)",
      "bpmNote": "Kesim ritmi önerisi (örn: 1.8 sn kesim ritmi)",
      "fitFormat": "reels",
      "hookIdea": "Bu sesle ilk 3 saniyede kullanılacak kısa Türkçe kanca fikri",
      "usageTip": "Bu sesin sektöre nasıl doğal uyarlanacağına dair 1 cümle ipucu"
    }
  ],
  "hashtagPacks": [
    {
      "packTitle": "Paket adı (örn: Keşfet & Kaydetme Odaklı)",
      "intent": "Ne zaman kullanılmalı",
      "hashtags": ["#etiket1", "#etiket2", "#etiket3", "#etiket4", "#etiket5", "#etiket6"],
      "reachMixNote": "Niş / orta / geniş hacim dağılım notu",
      "bestForFormat": "reels"
    }
  ],
  "visualTrends": [
    {
      "name": "Görsel akım adı",
      "aspectRatioRecommendation": "9:16",
      "pacingNote": "Kurgu temposu / sahne geçiş ritmi",
      "visualDirection": "Görsel üretim veya fotoğraf düzenleme için net sahne ve renk yönergesi",
      "shotIdea": "Çekim açısı ve kadraj önerisi",
      "lightingNote": "Doğal ışık ve atmosfer notu"
    }
  ]
}`;

    const response = await ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: prompt,
      config: {
        tools: [{ googleSearch: {} }],
      },
    });

    const rawText = (response.text || "").trim();
    const parsed = extractJsonObject(rawText);

    if (!parsed) {
      return NextResponse.json(
        {
          error:
            "Canlı trend araması yanıtı yapılandırılamadı. Lütfen tekrar deneyin.",
        },
        { status: 502 }
      );
    }

    const rawAudio = Array.isArray(parsed.audioTrends) ? parsed.audioTrends : [];
    const rawHashtags = Array.isArray(parsed.hashtagPacks)
      ? parsed.hashtagPacks
      : [];
    const rawVisuals = Array.isArray(parsed.visualTrends)
      ? parsed.visualTrends
      : [];

    const audioTrends: TrendAudioItem[] = rawAudio
      .slice(0, 6)
      .map((item) => {
        const obj = (item || {}) as Record<string, unknown>;
        return {
          id: safeId("tr_aud"),
          title: clampStr(String(obj.title || ""), 100),
          artistOrOrigin: clampStr(String(obj.artistOrOrigin || ""), 90),
          mood: clampStr(String(obj.mood || ""), 90),
          bpmNote: clampStr(String(obj.bpmNote || ""), 90),
          fitFormat: normalizeFormat(obj.fitFormat, "reels"),
          hookIdea: clampStr(String(obj.hookIdea || ""), 220),
          usageTip: clampStr(String(obj.usageTip || ""), 240),
        };
      })
      .filter((a) => a.title.length > 0);

    const hashtagPacks: TrendHashtagPack[] = rawHashtags
      .slice(0, 4)
      .map((item) => {
        const obj = (item || {}) as Record<string, unknown>;
        const tags = Array.isArray(obj.hashtags)
          ? Array.from(
              new Set(
                obj.hashtags
                  .map(normalizeHashtag)
                  .filter((t): t is string => Boolean(t))
              )
            ).slice(0, 12)
          : [];
        return {
          id: safeId("tr_tag"),
          packTitle: clampStr(String(obj.packTitle || ""), 100),
          intent: clampStr(String(obj.intent || ""), 160),
          hashtags: tags,
          reachMixNote: clampStr(String(obj.reachMixNote || ""), 160),
          bestForFormat: normalizeFormat(obj.bestForFormat, "reels"),
        };
      })
      .filter((p) => p.packTitle.length > 0 && p.hashtags.length > 0);

    const visualTrends: TrendVisualFormat[] = rawVisuals
      .slice(0, 6)
      .map((item) => {
        const obj = (item || {}) as Record<string, unknown>;
        return {
          id: safeId("tr_vis"),
          name: clampStr(String(obj.name || ""), 100),
          aspectRatioRecommendation: normalizeRatio(obj.aspectRatioRecommendation),
          pacingNote: clampStr(String(obj.pacingNote || ""), 120),
          visualDirection: clampStr(String(obj.visualDirection || ""), 320),
          shotIdea: clampStr(String(obj.shotIdea || ""), 200),
          lightingNote: clampStr(String(obj.lightingNote || ""), 160),
        };
      })
      .filter((v) => v.name.length > 0);

    if (
      audioTrends.length === 0 &&
      hashtagPacks.length === 0 &&
      visualTrends.length === 0
    ) {
      return NextResponse.json(
        {
          error:
            "Seçili sektör için canlı trend verisi alınamadı. Lütfen birkaç saniye sonra tekrar deneyin.",
        },
        { status: 502 }
      );
    }

    // Extract verified web grounding citations
    const groundingChunks =
      response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
    const seenUrls = new Set<string>();
    const sources: TrendSourceCitation[] = [];

    for (const chunk of groundingChunks) {
      const web = (chunk as { web?: { uri?: string; title?: string } })?.web;
      const uri = typeof web?.uri === "string" ? web.uri.trim() : "";
      if (!uri || !/^https?:\/\//i.test(uri) || seenUrls.has(uri)) continue;
      seenUrls.add(uri);
      sources.push({
        title: clampStr(web?.title || new URL(uri).hostname, 120),
        url: uri,
      });
      if (sources.length >= 8) break;
    }

    const brief: TrendRadarBrief = {
      sectorId: sectorProfile.id,
      sectorLabel: sectorProfile.label,
      weekLabel: clampStr(String(parsed.weekLabel || currentDateTr), 60),
      summary: clampStr(String(parsed.summary || ""), 420),
      fetchedAt: now.toLocaleTimeString("tr-TR", {
        hour: "2-digit",
        minute: "2-digit",
      }),
      audioTrends,
      hashtagPacks,
      visualTrends,
      sources,
    };

    return NextResponse.json({ data: brief });
  } catch (err) {
    const formatted = formatGeminiError(err);
    return NextResponse.json(
      { error: formatted.message },
      { status: formatted.status }
    );
  }
}
