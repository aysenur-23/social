import { NextRequest, NextResponse } from "next/server";
import { formatGeminiError } from "@/lib/gemini-server";
import {
  evaluateDraftQualityWithGemini,
  type QualityScoreDraftInput,
  type QualityScoreProjectContext,
} from "@/lib/quality-score-service";
import type { ContentFormat } from "@/lib/types";

const ALLOWED_FORMATS = new Set<ContentFormat>(["reels", "post", "carousel"]);

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => null)) as {
      project?: Partial<QualityScoreProjectContext>;
      draft?: Partial<QualityScoreDraftInput>;
    } | null;

    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { error: "Geçersiz istek gövdesi." },
        { status: 400 }
      );
    }

    const projectName =
      typeof body.project?.name === "string" ? body.project.name.trim() : "";
    if (!projectName) {
      return NextResponse.json(
        { error: "Kalite puanlaması için aktif proje bilgisi zorunludur." },
        { status: 400 }
      );
    }

    const draft = body.draft;
    if (!draft || typeof draft !== "object") {
      return NextResponse.json(
        { error: "Puanlanacak taslak verisi zorunludur." },
        { status: 400 }
      );
    }

    const title = typeof draft.title === "string" ? draft.title.trim() : "";
    const hook = typeof draft.hook === "string" ? draft.hook.trim() : "";
    const caption = typeof draft.caption === "string" ? draft.caption.trim() : "";

    if (!title && !hook && !caption) {
      return NextResponse.json(
        { error: "Puanlama için en azından taslak başlığı, kanca veya açıklama metni gereklidir." },
        { status: 400 }
      );
    }

    const format: ContentFormat =
      typeof draft.type === "string" && ALLOWED_FORMATS.has(draft.type as ContentFormat)
        ? (draft.type as ContentFormat)
        : "reels";

    const audit = await evaluateDraftQualityWithGemini(
      {
        name: projectName,
        instagramHandle:
          typeof body.project?.instagramHandle === "string"
            ? body.project.instagramHandle
            : "",
        category:
          typeof body.project?.category === "string" ? body.project.category : "",
        productSummary:
          typeof body.project?.productSummary === "string"
            ? body.project.productSummary
            : "",
        audienceSegment:
          typeof body.project?.audienceSegment === "string"
            ? body.project.audienceSegment
            : "",
        toneOfVoice:
          typeof body.project?.toneOfVoice === "string"
            ? body.project.toneOfVoice
            : "",
        styleSummary:
          typeof body.project?.styleSummary === "string"
            ? body.project.styleSummary
            : "",
        approvedTraits: Array.isArray(body.project?.approvedTraits)
          ? body.project.approvedTraits.filter((x): x is string => typeof x === "string")
          : [],
        rejectedTraits: Array.isArray(body.project?.rejectedTraits)
          ? body.project.rejectedTraits.filter((x): x is string => typeof x === "string")
          : [],
      },
      {
        type: format,
        title,
        hook,
        hookType: typeof draft.hookType === "string" ? draft.hookType : "",
        caption,
        hashtags: Array.isArray(draft.hashtags)
          ? draft.hashtags.filter((x): x is string => typeof x === "string")
          : [],
        voiceScript:
          typeof draft.voiceScript === "string" ? draft.voiceScript : "",
        bestTimeSlot:
          typeof draft.bestTimeSlot === "string" ? draft.bestTimeSlot : "",
        templateName:
          typeof draft.templateName === "string" ? draft.templateName : "",
        templateRules:
          typeof draft.templateRules === "string" ? draft.templateRules : "",
        coverImageUrl:
          typeof draft.coverImageUrl === "string" ? draft.coverImageUrl : "",
        scenes: Array.isArray(draft.scenes) ? draft.scenes : [],
      }
    );

    return NextResponse.json({ audit }, { status: 200 });
  } catch (err) {
    const formatted = formatGeminiError(err);
    return NextResponse.json(
      { error: formatted.message },
      { status: formatted.status }
    );
  }
}
