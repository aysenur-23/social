import { NextRequest, NextResponse } from "next/server";
import { getGeminiTtsServerClient, formatGeminiError } from "@/lib/gemini-server";

const ALLOWED_VOICES = new Set(["Kore", "Puck", "Charon", "Fenrir", "Zephyr"]);

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      script,
      voiceName = "Kore",
      style = "Doğal, samimi, akıcı ve reklam kokmayan Türkçe anlatım",
    } = body;

    if (!script || typeof script !== "string" || script.trim().length < 5) {
      return NextResponse.json(
        { error: "Seslendirme metni en az 5 karakter olmalıdır." },
        { status: 400 }
      );
    }

    const safeVoice = ALLOWED_VOICES.has(voiceName) ? voiceName : "Kore";
    const ttsAi = getGeminiTtsServerClient();

    const response = await ttsAi.models.generateContent({
      model: "gemini-3.8-flash-lite-tts",
      contents: [
        {
          role: "user",
          parts: [
            {
              text: script.trim().slice(0, 2200),
              speechMetadata: {
                style: String(style).slice(0, 180),
              },
            },
          ],
        },
      ],
      config: {
        responseModalities: ["AUDIO"],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: safeVoice },
          },
        },
      },
    });

    // Unary default for Gemini 3.8 TTS returns a complete audio/wav file
    let base64Audio: string | undefined;
    for (const part of response.candidates?.[0]?.content?.parts ?? []) {
      if (part.inlineData?.data) {
        base64Audio = part.inlineData.data;
        break;
      }
    }

    if (!base64Audio) {
      return NextResponse.json(
        { error: "Seslendirme dosyası oluşturulamadı. Lütfen metni kısaltıp tekrar deneyin." },
        { status: 502 }
      );
    }

    return NextResponse.json({
      audioDataUrl: `data:audio/wav;base64,${base64Audio}`,
      voiceName: safeVoice,
    });
  } catch (err) {
    const formatted = formatGeminiError(err);
    return NextResponse.json({ error: formatted.message }, { status: formatted.status });
  }
}
