import { NextRequest, NextResponse } from "next/server";
import { Type } from "@google/genai";
import { getGeminiServerClient, formatGeminiError } from "@/lib/gemini-server";
import { resolveSectorProfile } from "@/lib/sector-catalog";
import { clampNum, clampStr } from "@/lib/types";

export interface VisualDirectorRecipe {
  brightness: number;
  contrast: number;
  saturation: number;
  warmth: number;
  vignette: number;
  grain: number;
  headline: string;
  subline: string;
  overlayPosition: "bottom" | "center" | "top";
  accentColor: string;
  motionPreset: "zoom_in" | "zoom_out" | "pan_left" | "pan_right" | "editorial_drift";
  durationSec: number;
  directorSummary: string;
}

const VALID_POSITIONS = new Set(["bottom", "center", "top"]);
const VALID_MOTIONS = new Set([
  "zoom_in",
  "zoom_out",
  "pan_left",
  "pan_right",
  "editorial_drift",
]);

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      prompt,
      mode = "edit_photo",
      aspectRatio = "9:16",
      projectName,
      sectorId,
      category,
      brandColor,
      imageBase64,
      imageMimeType,
    } = body as {
      prompt?: string;
      mode?: "edit_photo" | "animate_video";
      aspectRatio?: string;
      projectName?: string;
      sectorId?: string;
      category?: string;
      brandColor?: string;
      imageBase64?: string | null;
      imageMimeType?: string | null;
    };

    const trimmedPrompt = clampStr(prompt || "", 600);
    if (!trimmedPrompt) {
      return NextResponse.json(
        { error: "Lütfen görsel düzenleme veya video hareket yönergesi yazın." },
        { status: 400 }
      );
    }

    const sectorProfile = resolveSectorProfile(sectorId, category);
    const ai = getGeminiServerClient();

    const systemInstruction = `Sen Instagram Reels ve editoryal gönderiler için uzman bir sanat yönetmeni ve renk düzenleme (color grading) direktörüsün.
Kullanıcının Türkçe düzenleme veya video canlandırma komutunu (ve varsa yüklediği fotoğrafı) analiz ederek, doğrudan stüdyo tuvalinde uygulanacak kesin sayısal renk/ışık, tipografi yerleşimi ve kamera hareketi reçetesi döndür.
Doğal, 35mm editoryal ve yapay görünmeyen estetik ilkelerini koru.`;

    const userText = `Marka: ${clampStr(projectName || "Kare Stüdyo", 80)}
Sektör: ${sectorProfile.label}
Mod: ${mode === "animate_video" ? "Fotoğraftan Video Canlandırma" : "Görsel Oluşturma / Düzenleme"}
Hedef En-Boy Oranı: ${aspectRatio}
Marka Ana Rengi: ${brandColor || "#111318"}
Kullanıcı Komutu: "${trimmedPrompt}"

Kurallar:
- brightness: 75 ile 135 arası (100 = nötr)
- contrast: 80 ile 135 arası (100 = nötr)
- saturation: 65 ile 140 arası (100 = nötr)
- warmth: -25 (serin gün ışığı) ile +30 (altın saat sıcaklığı) arası
- vignette: 0 ile 55 arası
- grain: 0 ile 35 arası (doğal 35mm film dokusu)
- headline: Görsel veya video üzerine yakışacak kısa, 3-7 kelimelik doğal Türkçe başlık (kullanıcı metin istemiyorsa boş bırakabilirsin)
- subline: En fazla 8 kelimelik destekleyici alt satır
- overlayPosition: "bottom", "center" veya "top"
- accentColor: Geçerli HEX renk kodu (örn #111318 veya #C85A32)
- motionPreset: "zoom_in", "zoom_out", "pan_left", "pan_right" veya "editorial_drift"
- durationSec: 4, 6 veya 8
- directorSummary: Uygulanan ışık, renk, kadraj veya kamera hareketi kararlarını özetleyen 1-2 cümlelik akıcı Türkçe not.`;

    const parts: Array<Record<string, unknown>> = [];
    if (
      imageBase64 &&
      imageMimeType &&
      /^image\/(jpeg|png|webp)$/i.test(imageMimeType)
    ) {
      parts.push({
        inlineData: {
          data: imageBase64,
          mimeType: imageMimeType,
        },
      });
    }
    parts.push({ text: userText });

    const response = await ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: { parts: parts as never },
      config: {
        systemInstruction,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            brightness: { type: Type.NUMBER },
            contrast: { type: Type.NUMBER },
            saturation: { type: Type.NUMBER },
            warmth: { type: Type.NUMBER },
            vignette: { type: Type.NUMBER },
            grain: { type: Type.NUMBER },
            headline: { type: Type.STRING },
            subline: { type: Type.STRING },
            overlayPosition: { type: Type.STRING },
            accentColor: { type: Type.STRING },
            motionPreset: { type: Type.STRING },
            durationSec: { type: Type.NUMBER },
            directorSummary: { type: Type.STRING },
          },
          required: [
            "brightness",
            "contrast",
            "saturation",
            "warmth",
            "vignette",
            "grain",
            "headline",
            "subline",
            "overlayPosition",
            "accentColor",
            "motionPreset",
            "durationSec",
            "directorSummary",
          ],
        },
      },
    });

    const parsed = JSON.parse((response.text || "{}").trim()) as Partial<VisualDirectorRecipe>;

    const hexMatch =
      typeof parsed.accentColor === "string" &&
      /^#[0-9a-fA-F]{6}$/.test(parsed.accentColor.trim())
        ? parsed.accentColor.trim()
        : brandColor || "#111318";

    const durationRaw = Number(parsed.durationSec);
    const durationSec = durationRaw >= 7 ? 8 : durationRaw >= 5 ? 6 : 4;

    const recipe: VisualDirectorRecipe = {
      brightness: clampNum(Number(parsed.brightness ?? 104), 75, 135),
      contrast: clampNum(Number(parsed.contrast ?? 106), 80, 135),
      saturation: clampNum(Number(parsed.saturation ?? 102), 65, 140),
      warmth: clampNum(Number(parsed.warmth ?? 6), -25, 30),
      vignette: clampNum(Number(parsed.vignette ?? 18), 0, 55),
      grain: clampNum(Number(parsed.grain ?? 10), 0, 35),
      headline: clampStr(parsed.headline || "", 90),
      subline: clampStr(parsed.subline || "", 120),
      overlayPosition: VALID_POSITIONS.has(String(parsed.overlayPosition))
        ? (parsed.overlayPosition as VisualDirectorRecipe["overlayPosition"])
        : "bottom",
      accentColor: hexMatch,
      motionPreset: VALID_MOTIONS.has(String(parsed.motionPreset))
        ? (parsed.motionPreset as VisualDirectorRecipe["motionPreset"])
        : "zoom_in",
      durationSec,
      directorSummary: clampStr(
        parsed.directorSummary ||
          "Editoryal ışık, ton ve hareket ayarları komuta göre kalibre edildi.",
        320
      ),
    };

    return NextResponse.json({ data: recipe });
  } catch (err) {
    const formatted = formatGeminiError(err);
    return NextResponse.json(
      { error: formatted.message },
      { status: formatted.status }
    );
  }
}
