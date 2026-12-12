import { NextRequest, NextResponse } from "next/server";
import { formatGeminiError } from "@/lib/gemini-server";
import {
  CompetitorRadarError,
  scanCompetitorsFromProjectUrl,
  type CompetitorRadarProjectInput,
  type StudioProjectBaselineInput,
} from "@/lib/competitor-radar-service";

export async function POST(req: NextRequest) {
  try {
    let body: Record<string, unknown>;
    try {
      body = (await req.json()) as Record<string, unknown>;
    } catch {
      return NextResponse.json(
        { error: "Geçersiz istek gövdesi. Lütfen geçerli bir proje ve URL gönderin." },
        { status: 400 }
      );
    }

    const targetUrl = typeof body.targetUrl === "string" ? body.targetUrl.trim() : "";
    const competitorHints =
      typeof body.competitorHints === "string" ? body.competitorHints.trim() : "";

    const rawProject =
      body.project && typeof body.project === "object"
        ? (body.project as Record<string, unknown>)
        : null;

    if (!rawProject || typeof rawProject.name !== "string" || !rawProject.name.trim()) {
      return NextResponse.json(
        { error: "Karşılaştırma için aktif proje bilgisi zorunludur." },
        { status: 400 }
      );
    }

    if (!targetUrl) {
      return NextResponse.json(
        { error: "Rakip taraması için geçerli bir proje web adresi (URL) gereklidir." },
        { status: 400 }
      );
    }

    const rawAudience =
      rawProject.audienceProfile && typeof rawProject.audienceProfile === "object"
        ? (rawProject.audienceProfile as Record<string, unknown>)
        : null;

    const project: CompetitorRadarProjectInput = {
      name: rawProject.name,
      instagramHandle:
        typeof rawProject.instagramHandle === "string" ? rawProject.instagramHandle : "",
      category: typeof rawProject.category === "string" ? rawProject.category : "",
      productSummary:
        typeof rawProject.productSummary === "string" ? rawProject.productSummary : "",
      contentPillars:
        typeof rawProject.contentPillars === "string" ? rawProject.contentPillars : "",
      audienceSegment:
        rawAudience && typeof rawAudience.segment === "string" ? rawAudience.segment : "",
      toneOfVoice:
        rawAudience && typeof rawAudience.toneOfVoice === "string"
          ? rawAudience.toneOfVoice
          : "",
    };

    let studioBaseline: StudioProjectBaselineInput | undefined;
    if (body.studioBaseline && typeof body.studioBaseline === "object") {
      const b = body.studioBaseline as Record<string, unknown>;
      studioBaseline = {
        postsPerWeek: Number(b.postsPerWeek) || 3,
        reelsSharePct: Number(b.reelsSharePct) || 60,
        carouselSharePct: Number(b.carouselSharePct) || 25,
        avgHashtagCount: Number(b.avgHashtagCount) || 8,
        avgEngagementPct: Number(b.avgEngagementPct) || 4.2,
        topHashtags: Array.isArray(b.topHashtags)
          ? b.topHashtags.filter((t): t is string => typeof t === "string").slice(0, 10)
          : [],
        winningHookType:
          typeof b.winningHookType === "string" ? b.winningHookType : "",
      };
    }

    const result = await scanCompetitorsFromProjectUrl({
      targetUrl,
      project,
      competitorHints,
      studioBaseline,
    });

    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof CompetitorRadarError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    const formatted = formatGeminiError(err);
    return NextResponse.json({ error: formatted.message }, { status: formatted.status });
  }
}
