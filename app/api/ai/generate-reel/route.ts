import { NextRequest, NextResponse } from "next/server";
import { Type, ThinkingLevel } from "@google/genai";
import { getGeminiServerClient, formatGeminiError } from "@/lib/gemini-server";
import {
  getSectorPromptBlock,
  resolveSectorProfile,
} from "@/lib/sector-catalog";
import { buildDesignUniquenessPromptBlock } from "@/lib/design-fingerprint";
import type { DesignFingerprint } from "@/lib/types";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      project,
      format = "reels",
      topic,
      goal = "İzlenme, kaydetme ve takipçi dışı keşif",
      template,
      useFeedbackLoop = true,
      sourceUrl,
      sectorId,
      designFingerprint,
      forbiddenDesignSummaries = [],
      productImageBase64,
      productImageMimeType,
    } = body;

    if (!project || !project.name) {
      return NextResponse.json(
        { error: "Proje bilgileri eksik." },
        { status: 400 }
      );
    }

    const ai = getGeminiServerClient();

    // Optional live URL context enrichment for campaign/product link
    let liveUrlBrief = "";
    if (sourceUrl && typeof sourceUrl === "string" && sourceUrl.trim().length > 4) {
      const normalized = /^https?:\/\//i.test(sourceUrl.trim())
        ? sourceUrl.trim()
        : `https://${sourceUrl.trim()}`;
      try {
        const u = new URL(normalized);
        const host = u.hostname.toLowerCase();
        const isSafeHost =
          (u.protocol === "http:" || u.protocol === "https:") &&
          host.includes(".") &&
          host !== "localhost" &&
          !host.startsWith("127.") &&
          !host.startsWith("10.") &&
          !host.startsWith("192.168.");
        if (isSafeHost) {
          const urlRes = await ai.models.generateContent({
            model: "gemini-4-hydrogen",
            contents: `Bu sayfadaki ürün/yazılım özelliklerini, fiyat veya çağrı mesajlarını ve reklamda öne çıkacak en çarpıcı 3 gerçek faydayı kısa maddelerle çıkar: ${u.toString()}`,
            config: {
              tools: [{ urlContext: {} }],
            },
          });
          if (urlRes.text) {
            liveUrlBrief = `CANLI BAĞLANTI ANALİZİ (${u.toString()}):\n${urlRes.text.slice(0, 2200)}`;
          }
        }
      } catch {
        // Ignore invalid optional URL and continue with project profile
      }
    }

    const designDnaBlock = project.designDna
      ? `ONAYLANMIŞ TASARIM DNA'SI (Kullanıcının beğendiği tarz):
- Özet: ${project.designDna.styleSummary || "Doğal editoryal"}
- Beğenilen unsurlar: ${(project.designDna.approvedTraits || []).join("; ")}
- Kesinlikle kaçınılacak unsurlar: ${(project.designDna.rejectedTraits || []).join("; ")}`
      : "";

    const feedbackBlock =
      useFeedbackLoop && project.feedbackSummary
        ? `INSTAGRAM PERFORMANS GERİ BESLEME HAFIZASI (Gerçek izlenme verisinden öğrenilenler):
- En çok tutan kanca tipi: ${project.feedbackSummary.winningHookType}
- En verimli format: ${project.feedbackSummary.winningFormat}
- İdeal süre: ${project.feedbackSummary.optimalDurationSec}
- En yüksek etkileşim günleri: ${(project.feedbackSummary.bestDays || []).join(", ")}
- En iyi saatler: ${(project.feedbackSummary.bestHours || []).join(", ")}
- Yeni üretim stratejisi: ${project.feedbackSummary.nextCycleDirective}`
        : "";

    const templateBlock = template
      ? `SEÇİLİ MARKA ŞABLONU:
- Şablon adı: ${template.name}
- Yerleşim stili: ${template.layoutStyle}
- Tipografi: ${template.typographyStyle}
- Doğallık kuralları: ${template.naturalnessRules}`
      : "";

    const formatInstruction =
      format === "reels"
        ? "4 veya 5 sahneli, toplam 18-28 saniye süren, 0-3 saniye kancası çok güçlü, doğal Türkçe seslendirme metni içeren bir Instagram Reels senaryosu üret."
        : format === "carousel"
          ? "5 slaytlık, ilk slaytta durdurucu gözlem kancası olan, kaydetme odaklı sade bir Instagram Karusel akışı üret (her slayt bir sahne olarak)."
          : "1 ana karelik, dergi kalitesinde doğal bir Instagram Editoryal Gönderi taslağı üret.";

    const sectorProfile = resolveSectorProfile(
      typeof sectorId === "string" ? sectorId : project.sectorId,
      project.category
    );
    const sectorPlaybookBlock = getSectorPromptBlock(sectorProfile);
    const uniquenessBlock = buildDesignUniquenessPromptBlock(
      designFingerprint as DesignFingerprint | undefined,
      Array.isArray(forbiddenDesignSummaries) ? forbiddenDesignSummaries : []
    );

    const promptText = `PROJE: ${project.name} (${project.instagramHandle})
WEB SİTESİ: ${project.websiteUrl || sourceUrl || "Belirtilmedi"}
SEKTÖR: ${sectorProfile.label} (${sectorProfile.groupLabel})
ÜRÜN / MARKA ÖZETİ: ${project.productSummary}
YAZILIM / TEKNİK DETAYLAR: ${project.softwareInfo || "Belirtilmedi"}
İÇERİK SÜTUNLARI: ${project.contentPillars || "Belirtilmedi"}
${liveUrlBrief ? `\n${liveUrlBrief}\n` : ""}
${sectorPlaybookBlock}

${uniquenessBlock}

HEDEF KİTLE:
- Yaş: ${project.audienceProfile?.ageRange || "25-40"}
- Segment: ${project.audienceProfile?.segment || "Genel"}
- Ağrı noktaları: ${project.audienceProfile?.painPoints || "Belirtilmedi"}
- İzleme alışkanlığı: ${project.audienceProfile?.viewingHabits || "Akşam"}
- Marka dili: ${project.audienceProfile?.toneOfVoice || "Doğal ve samimi"}

${designDnaBlock}

${feedbackBlock}

${templateBlock}

İSTENEN FORMAT: ${formatInstruction}
KONU / AÇI: ${topic || "Hedef kitlenin en büyük problemine dokunan, doğal ve organik bir içerik fikri seç"}
HEDEF: ${goal}

KRİTİK KURALLAR:
1. Çıktı KESİNLİKLE yapay zeka yazmış gibi durmamalı. "Keşfetmeye hazır mısın?", "İşte karşınızda...", "Devrim niteliğinde", aşırı emoji veya reklamcı klişeleri YASAK.
2. Gerçek bir kurucunun veya yaratıcı direktörün samimi, akıcı, doğal Türkçe konuşma diliyle yaz.
3. Her sahnenin visualDirection alanı gerçek fotoğrafçılık ve doğal ışık tarif etmeli; yukarıdaki ATANAN ÖZGÜN TASARIM İMZASINA birebir uymalı ve YASAKLI TASARIM İMZALARINI ASLA tekrar etmemelidir (benzer firmalarla aynı tasarım önermek kesinlikle yasaktır).
4. voiceScript alanı, tüm sahnelerin voiceoverLine cümlelerinin akıcı biçimde birleştirilmiş doğal seslendirme metni olmalı (Reels değilse kısa özet anlatım olabilir).
5. hashtags alanında 7 ile 12 arasında niş + orta hacimli + marka odaklı, spam olmayan Türkçe/global etiket öner.
6. bestTimeSlot ve algorithmRationale alanlarında hedef kitle verisi, seçili sektör oyun kitabı ve geri besleme geçmişine dayanarak somut neden açıkla.`;

    const parts: Array<Record<string, unknown>> = [{ text: promptText }];
    if (productImageBase64 && productImageMimeType) {
      parts.unshift({
        inlineData: {
          data: productImageBase64,
          mimeType: productImageMimeType,
        },
      });
    }

    const response = await ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: { parts: parts as never },
      config: {
        systemInstruction:
          "Sen ödüllü bir Instagram kreatif direktörü ve büyüme stratejistisin. Görevin yapay zeka kokmayan, insan sıcaklığı taşıyan, Instagram algoritmasının izlenme süresi, 3 sn kanca tutma ve kaydetme sinyallerini optimize eden Türkçe içerikler üretmek.",
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING, description: "Kısa ve net içerik başlığı" },
            hook: { type: Type.STRING, description: "İlk 0-3 saniyede izleyiciyi durduran doğal kanca cümlesi" },
            hookType: { type: Type.STRING, description: "Kanca kategorisi (ör. Zıt Gözlem, Mit Kırma, Mikro Rutin)" },
            caption: { type: Type.STRING, description: "Doğal insan dilinde Instagram açıklama metni" },
            hashtags: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "7-12 adet özel seçilmiş hashtag (# ile başlayan)",
            },
            bestTimeSlot: { type: Type.STRING, description: "Önerilen gün ve saat (ör. Salı · 19:30)" },
            algorithmRationale: {
              type: Type.STRING,
              description: "Hedef kitle ve geçmiş performans geri beslemesine göre bu kurgunun neden izleneceğini açıklayan 2-3 cümle",
            },
            voiceStyle: {
              type: Type.STRING,
              description: "Seslendirme yönetmen notu (ör. Sakin, samimi ve hızlı tempolu kurucu anlatımı)",
            },
            voiceScript: {
              type: Type.STRING,
              description: "Reels için akıcı, nefes paylı tam seslendirme metni",
            },
            scenes: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  sceneNumber: { type: Type.INTEGER },
                  durationSec: { type: Type.NUMBER },
                  shotType: { type: Type.STRING, description: "Kamera açısı ve ışık (ör. Yakın Plan · Pencere Işığı)" },
                  visualDirection: {
                    type: Type.STRING,
                    description: "Doğal fotoğrafçılık ve kadraj tarifi (AI görsel taslak motoruna girecek)",
                  },
                  onScreenText: { type: Type.STRING, description: "Ekranda görünecek kısa, vurucu 4-8 kelimelik metin" },
                  voiceoverLine: { type: Type.STRING, description: "Bu sahnedeki seslendirme cümlesi" },
                  pacingNote: { type: Type.STRING, description: "Kurgu ve ritim notu" },
                },
                required: [
                  "sceneNumber",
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
            "title",
            "hook",
            "hookType",
            "caption",
            "hashtags",
            "bestTimeSlot",
            "algorithmRationale",
            "voiceStyle",
            "voiceScript",
            "scenes",
          ],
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
