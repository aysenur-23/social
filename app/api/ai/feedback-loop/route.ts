import { NextRequest, NextResponse } from "next/server";
import { Type, ThinkingLevel } from "@google/genai";
import { getGeminiServerClient, formatGeminiError } from "@/lib/gemini-server";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { project, performanceLogs = [] } = body;

    if (!project || !project.name) {
      return NextResponse.json({ error: "Proje bilgisi eksik." }, { status: 400 });
    }

    const ai = getGeminiServerClient();

    const logsSummary =
      performanceLogs.length > 0
        ? performanceLogs
            .slice(0, 20)
            .map(
              (l: Record<string, unknown>) =>
                `- "${l.contentTitle}" | Format: ${l.format} | Kanca: ${l.hookType} | Saat: ${l.publishedHour || "19:30"} | İzlenme: ${l.views} | 3sn Tutma: %${l.hookRetention3sPct} | Ort. Süre: ${l.avgWatchSec}sn | Takipçi Dışı: %${l.nonFollowerReachPct} | Kaydetme: ${l.saves} | Paylaşım: ${l.shares}`
            )
            .join("\n")
        : "Henüz geçmiş performans kaydı yok; sektör ve hedef kitle bazlı başlangıç hipotezleri üret.";

    const prompt = `PROJE: ${project.name} (${project.instagramHandle})
SEKTÖR: ${project.category}
ÜRÜN / YAZILIM: ${project.productSummary} | ${project.softwareInfo || ""}
HEDEF KİTLE: ${JSON.stringify(project.audienceProfile || {})}
ONAYLI TASARIM DNA'SI: ${JSON.stringify(project.designDna || {})}

GERÇEK INSTAGRAM PERFORMANS VERİLERİ:
${logsSummary}

GÖREV:
1. Hangi kanca tipi, hangi format, hangi video süresi ve hangi gün/saat aralıklarının gerçekten daha yüksek izlenme, 3 sn kanca tutma ve kaydetme getirdiğini veriden çıkar.
2. "Ne tutuyorsa ona göre şekillendiren" kapalı döngü bir sonraki hafta üretim direktifi (nextCycleDirective) yaz.
3. Bu kazanan kalıpları doğrudan uygulayan, yapay zeka klişesi taşımayan, hedef kitleye tam oturan 4 somut haftalık içerik önerisi (en az 3 tanesi Reels) üret.`;

    const response = await ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: prompt,
      config: {
        systemInstruction:
          "Sen veri odaklı bir Instagram büyüme analisti ve içerik stratejistisin. Yalnızca gerçek metriklerden (3sn tutma, kaydetme, paylaşım, takipçi dışı erişim) çıkan sonuçlara göre konuşur, klişelerden uzak net Türkçe öneriler üretirsin.",
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            feedbackSummary: {
              type: Type.OBJECT,
              properties: {
                winningHookType: { type: Type.STRING },
                winningFormat: { type: Type.STRING },
                optimalDurationSec: { type: Type.STRING },
                bestDays: { type: Type.ARRAY, items: { type: Type.STRING } },
                bestHours: { type: Type.ARRAY, items: { type: Type.STRING } },
                nextCycleDirective: { type: Type.STRING },
              },
              required: [
                "winningHookType",
                "winningFormat",
                "optimalDurationSec",
                "bestDays",
                "bestHours",
                "nextCycleDirective",
              ],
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
          required: ["feedbackSummary", "weeklyRecommendations"],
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
