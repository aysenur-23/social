import { NextRequest, NextResponse } from "next/server";
import { Type, ThinkingLevel } from "@google/genai";
import { getGeminiServerClient, formatGeminiError } from "@/lib/gemini-server";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { project, competitor } = body;

    if (!project || !competitor) {
      return NextResponse.json({ error: "Proje veya rakip bilgisi eksik." }, { status: 400 });
    }

    const ai = getGeminiServerClient();

    const prompt = `KENDİ PROJEMİZ:
- Ad: ${project.name} (${project.instagramHandle})
- Ürün: ${project.productSummary}
- Hedef Kitle: ${project.audienceProfile?.segment || ""} / ${project.audienceProfile?.painPoints || ""}

İNCELEDİĞİMİZ NİŞ INSTAGRAM RAKİBİ:
- Hesap: ${competitor.brandName} (${competitor.handle})
- Konumlanma: ${competitor.positioning}
- Paylaşım Sıklığı: ${competitor.postingFrequency}
- Ort. Etkileşim: %${competitor.avgEngagementPct}
- En Çok Kullandığı Kanca: ${competitor.topHookPattern}

Bu rakibin Instagram stratejisindeki boşlukları analiz et ve bizim projemizin onu doğal görünümlü, seslendirmeli Reels'lerle nasıl geçebileceğini 2-3 net Türkçe cümleyle (aiGapSummary) ve 1 somut karşıt Reels fikriyle (counterReelIdea) özetle.`;

    const response = await ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: prompt,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            aiGapSummary: { type: Type.STRING },
            counterReelIdea: { type: Type.STRING },
          },
          required: ["aiGapSummary", "counterReelIdea"],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? "{}").trim());
    return NextResponse.json({ data: parsed });
  } catch (err) {
    const formatted = formatGeminiError(err);
    return NextResponse.json({ error: formatted.message }, { status: formatted.status });
  }
}
