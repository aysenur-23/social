import fs from "node:fs";
import path from "node:path";
import { ThinkingLevel, Type } from "@google/genai";
import { getGeminiServerClient } from "./gemini-server";
import type {
  ContentFormat,
  QualityAuditIssue,
  QualityAuditReport,
  QualityReadinessLevel,
} from "./types";
import { clampNum, clampStr } from "./types";

export interface QualityScoreProjectContext {
  name: string;
  instagramHandle?: string;
  category?: string;
  productSummary?: string;
  audienceSegment?: string;
  toneOfVoice?: string;
  styleSummary?: string;
  approvedTraits?: string[];
  rejectedTraits?: string[];
}

export interface QualityScoreDraftInput {
  type: ContentFormat;
  title: string;
  hook: string;
  hookType?: string;
  caption: string;
  hashtags?: string[];
  voiceScript?: string;
  bestTimeSlot?: string;
  templateName?: string;
  templateRules?: string;
  coverImageUrl?: string;
  scenes?: Array<{
    sceneNumber: number;
    durationSec?: number;
    shotType?: string;
    visualDirection?: string;
    onScreenText?: string;
    voiceoverLine?: string;
  }>;
}

const DATA_URL_IMAGE_RE = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/;
const LOCAL_PUBLIC_IMAGE_RE = /^\/images\/([a-zA-Z0-9_-]+\.(?:jpg|jpeg|png|webp))$/;
const MAX_INLINE_IMAGE_BYTES = 3_500_000;

function extractSafeInlineImage(
  coverImageUrl?: string
): { mimeType: string; data: string } | null {
  if (!coverImageUrl || typeof coverImageUrl !== "string") return null;
  const trimmed = coverImageUrl.trim();

  const dataMatch = DATA_URL_IMAGE_RE.exec(trimmed);
  if (dataMatch) {
    const mimeType = dataMatch[1];
    const data = dataMatch[2];
    const approxBytes = Math.floor((data.length * 3) / 4);
    if (approxBytes <= 0 || approxBytes > MAX_INLINE_IMAGE_BYTES) return null;
    return { mimeType, data };
  }

  const localMatch = LOCAL_PUBLIC_IMAGE_RE.exec(trimmed);
  if (localMatch) {
    const safeFilename = path.basename(localMatch[1]);
    const fullPath = path.join(process.cwd(), "public", "images", safeFilename);
    try {
      const stat = fs.statSync(fullPath);
      if (!stat.isFile() || stat.size <= 0 || stat.size > MAX_INLINE_IMAGE_BYTES) {
        return null;
      }
      const ext = path.extname(safeFilename).toLowerCase();
      const mimeType =
        ext === ".png"
          ? "image/png"
          : ext === ".webp"
            ? "image/webp"
            : "image/jpeg";
      const data = fs.readFileSync(fullPath).toString("base64");
      return { mimeType, data };
    } catch {
      return null;
    }
  }

  return null;
}

function deriveReadinessLevel(score: number): QualityReadinessLevel {
  if (score >= 82) return "Yayına Hazır";
  if (score >= 65) return "Küçük Rötuş Önerilir";
  return "Revize Gerekli";
}

function normalizeArea(area: unknown): QualityAuditIssue["area"] {
  if (area === "visual" || area === "copy" || area === "hook" || area === "brand_dna") {
    return area;
  }
  return "copy";
}

export async function evaluateDraftQualityWithGemini(
  project: QualityScoreProjectContext,
  draft: QualityScoreDraftInput
): Promise<QualityAuditReport> {
  const ai = getGeminiServerClient();
  const inlineImage = extractSafeInlineImage(draft.coverImageUrl);

  const safeScenes = (draft.scenes || []).slice(0, 10).map((s, idx) => ({
    sceneNumber: Number(s.sceneNumber) || idx + 1,
    durationSec: clampNum(Number(s.durationSec) || 4, 1, 60),
    shotType: clampStr(s.shotType, 80),
    visualDirection: clampStr(s.visualDirection, 320),
    onScreenText: clampStr(s.onScreenText, 160),
    voiceoverLine: clampStr(s.voiceoverLine, 260),
  }));

  const safeHashtags = (draft.hashtags || [])
    .slice(0, 25)
    .map((h) => clampStr(h, 50))
    .filter(Boolean);

  const promptText = [
    "Sen Kare Stüdyo'nun Kıdemli Instagram Kreatif Direktörü ve İçerik Kalite Denetçisisin.",
    "Aşağıdaki Instagram taslağını hem GÖRSEL KALİTE hem METİN/KANCA KALİTESİ hem de MARKA DNA UYUMU açısından titiz ve gerçekçi biçimde puanla.",
    "Önemli kurallar:",
    "- Puanları abartma; zayıf kancalar, yapay/jenerik ifadeler, eksik görsel yönerge, düşük ışık/kontrast veya zayıf CTA varsa dürüstçe puan kır.",
    "- Tüm metin alanlarını doğal, akıcı ve net Türkçe yaz.",
    "- 'improvements' listesinde mutlaka en az 1 GÖRSEL (visual) ve en az 1 METİN/KANCA (copy veya hook) iyileştirme önerisi yer alsın (toplam 3-4 somut madde).",
    "- Her iyileştirme önerisi doğrudan revize notuna yazılabilecek kısa, uygulanabilir ve emir/eylem kipinde net bir direktif olsun (Örn: 'Işıklandırmayı artırıp kapak görselindeki gölgeleri yumuşat', 'Yazım dilini daha samimi tutup ilk cümleyi 8 kelimenin altına indir', 'Ekran metni kontrastını yükselt').",
    "",
    `PROJE BİLGİSİ:`,
    `- Marka: ${clampStr(project.name, 80)} (${clampStr(project.instagramHandle, 60) || "hesap belirtilmedi"})`,
    `- Kategori: ${clampStr(project.category, 60) || "Genel"}`,
    `- Ürün Özeti: ${clampStr(project.productSummary, 500) || "Belirtilmedi"}`,
    `- Hedef Kitle: ${clampStr(project.audienceSegment, 220) || "Genel Instagram kitlesi"}`,
    `- Ses Tonu: ${clampStr(project.toneOfVoice, 180) || "Doğal, samimi, reklam kokmayan"}`,
    `- Tasarım DNA Özeti: ${clampStr(project.styleSummary, 280) || "Doğal ışık, editoryal sadelik"}`,
    `- Onaylanan Görsel Özellikler: ${(project.approvedTraits || []).slice(0, 8).map((t) => clampStr(t, 80)).join(", ") || "Henüz yok"}`,
    `- Kaçınılacak Yapay Unsurlar: ${(project.rejectedTraits || []).slice(0, 8).map((t) => clampStr(t, 80)).join(", ") || "Yapay neon, aşırı stok hissi"}`,
    "",
    `TASLAK DETAYI:`,
    `- Format: ${draft.type}`,
    `- Başlık: ${clampStr(draft.title, 140)}`,
    `- 0-3 sn Kanca: ${clampStr(draft.hook, 300)}`,
    `- Kanca Türü: ${clampStr(draft.hookType, 80) || "Belirtilmedi"}`,
    `- Şablon: ${clampStr(draft.templateName, 80) || "Standart"} (${clampStr(draft.templateRules, 220) || "Doğal editoryal"})`,
    `- Önerilen Yayın Slotu: ${clampStr(draft.bestTimeSlot, 60) || "Belirtilmedi"}`,
    `- Açıklama Metni: ${clampStr(draft.caption, 1800)}`,
    `- Etiketler (${safeHashtags.length}): ${safeHashtags.join(" ") || "Yok"}`,
    `- Seslendirme Metni: ${clampStr(draft.voiceScript, 1000) || "Yok"}`,
    `- Sahne / Slayt Akışı (${safeScenes.length} parça):`,
    safeScenes.length > 0
      ? safeScenes
          .map(
            (s) =>
              `  ${s.sceneNumber}. [${s.shotType || "Kare"} · ${s.durationSec}sn] Ekran: "${s.onScreenText}" | Görsel: "${s.visualDirection}" | Metin: "${s.voiceoverLine}"`
          )
          .join("\n")
      : "  (Sahne detayı yok)",
    inlineImage
      ? "\nNot: Taslağın kapak görseli ektedir. Görsel kalite puanında ve 'visual' iyileştirme önerilerinde ışıklandırma, kompozisyon, kontrast, kadraj ve marka doğallığını doğrudan görsel üzerinden değerlendir."
      : "\nNot: Henüz özel üretilmiş kapak görseli yüklenmedi; görsel kalite puanını sahne görsel yönergeleri, ekran metni yoğunluğu ve marka şablonu tutarlılığı üzerinden değerlendir.",
  ].join("\n");

  const contents = inlineImage
    ? {
        parts: [
          {
            inlineData: {
              mimeType: inlineImage.mimeType,
              data: inlineImage.data,
            },
          },
          { text: promptText },
        ],
      }
    : promptText;

  const response = await ai.models.generateContent({
    model: "gemini-4-hydrogen",
    contents,
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          visualScore: {
            type: Type.INTEGER,
            description: "0 ile 100 arasında görsel doğallık, kadraj ve şablon kalite puanı.",
          },
          textScore: {
            type: Type.INTEGER,
            description: "0 ile 100 arasında kanca, açıklama, okunabilirlik, CTA ve etiket puanı.",
          },
          brandFitScore: {
            type: Type.INTEGER,
            description: "0 ile 100 arasında marka DNA'sı, ses tonu ve hedef kitle uyum puanı.",
          },
          verdictSummary: {
            type: Type.STRING,
            description: "1-2 cümlelik net editoryal özet değerlendirme (en fazla 240 karakter).",
          },
          visualFeedback: {
            type: Type.STRING,
            description: "Görsel doğallık, sahne yönlendirmesi ve okunabilirlik hakkında kısa değerlendirme (en fazla 220 karakter).",
          },
          textFeedback: {
            type: Type.STRING,
            description: "0-3 sn kanca gücü, açıklama akışı ve CTA hakkında kısa değerlendirme (en fazla 220 karakter).",
          },
          strengths: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: "2-3 adet kısa güçlü yön maddesi.",
          },
          improvements: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                area: {
                  type: Type.STRING,
                  description: "Sadece 'visual', 'copy', 'hook' veya 'brand_dna' değerlerinden biri.",
                },
                suggestion: {
                  type: Type.STRING,
                  description: "Manuel onay aşamasında revize notuna çevrilebilecek somut iyileştirme önerisi.",
                },
              },
              required: ["area", "suggestion"],
            },
            description: "2-4 adet somut iyileştirme önerisi.",
          },
        },
        required: [
          "visualScore",
          "textScore",
          "brandFitScore",
          "verdictSummary",
          "visualFeedback",
          "textFeedback",
          "strengths",
          "improvements",
        ],
      },
    },
  });

  const rawText = (response.text || "").trim();
  if (!rawText) {
    throw new Error("Yapay zeka kalite değerlendirmesi boş yanıt döndürdü.");
  }

  const parsed = JSON.parse(rawText) as {
    visualScore?: number;
    textScore?: number;
    brandFitScore?: number;
    verdictSummary?: string;
    visualFeedback?: string;
    textFeedback?: string;
    strengths?: string[];
    improvements?: Array<{ area?: string; suggestion?: string }>;
  };

  const visualScore = Math.round(clampNum(Number(parsed.visualScore ?? 75), 1, 100));
  const textScore = Math.round(clampNum(Number(parsed.textScore ?? 75), 1, 100));
  const brandFitScore = Math.round(clampNum(Number(parsed.brandFitScore ?? 75), 1, 100));
  const overallScore = Math.round(
    visualScore * 0.4 + textScore * 0.4 + brandFitScore * 0.2
  );

  const strengths = Array.isArray(parsed.strengths)
    ? parsed.strengths
        .map((s) => clampStr(s, 150))
        .filter(Boolean)
        .slice(0, 4)
    : [];

  const improvements: QualityAuditIssue[] = Array.isArray(parsed.improvements)
    ? parsed.improvements
        .map((item) => ({
          area: normalizeArea(item?.area),
          suggestion: clampStr(item?.suggestion, 180),
        }))
        .filter((item) => item.suggestion.length > 0)
        .slice(0, 4)
    : [];

  return {
    overallScore,
    visualScore,
    textScore,
    brandFitScore,
    readinessLevel: deriveReadinessLevel(overallScore),
    verdictSummary: clampStr(
      parsed.verdictSummary || "Taslak marka tonu ve görsel tutarlılık açısından incelendi.",
      260
    ),
    visualFeedback: clampStr(
      parsed.visualFeedback || "Görsel yönerge ve kompozisyon dengesi değerlendirildi.",
      240
    ),
    textFeedback: clampStr(
      parsed.textFeedback || "Kanca, açıklama metni ve etkileşim çağrısı değerlendirildi.",
      240
    ),
    strengths,
    improvements,
    inspectedCoverImage: Boolean(inlineImage),
    evaluatedAt: new Date().toISOString(),
  };
}
