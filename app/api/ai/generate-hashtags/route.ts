import { NextRequest, NextResponse } from "next/server";
import { formatGeminiError } from "@/lib/gemini-server";
import {
  generateOptimizedHashtags,
  type HashtagGoal,
} from "@/lib/hashtag-service";
import type { CompetitorProfile, ContentFormat, Project } from "@/lib/types";

export async function POST(req: NextRequest) {
  try {
    let body: Record<string, unknown>;
    try {
      body = (await req.json()) as Record<string, unknown>;
    } catch {
      return NextResponse.json(
        { error: "Geçersiz istek gövdesi." },
        { status: 400 }
      );
    }

    const project = body.project as Project | undefined;
    if (!project || typeof project !== "object" || typeof project.name !== "string") {
      return NextResponse.json(
        { error: "Aktif proje Marka DNA bilgisi gerekli." },
        { status: 400 }
      );
    }

    const postTitle = typeof body.postTitle === "string" ? body.postTitle.trim() : "";
    const postContent =
      typeof body.postContent === "string" ? body.postContent.trim() : "";

    if (!postTitle && !postContent) {
      return NextResponse.json(
        { error: "Lütfen etiket önerisi için bir paylaşım başlığı veya konu özeti girin." },
        { status: 400 }
      );
    }

    const format: ContentFormat =
      body.format === "carousel" || body.format === "post" ? body.format : "reels";
    const goal: HashtagGoal =
      body.goal === "saves_niche" ||
      body.goal === "conversion" ||
      body.goal === "brand_authority"
        ? body.goal
        : "discovery";
    const competitors = Array.isArray(body.competitors)
      ? (body.competitors as CompetitorProfile[])
      : [];

    const result = await generateOptimizedHashtags({
      project,
      competitors,
      postTitle: postTitle || project.name,
      postContent,
      format,
      goal,
    });

    return NextResponse.json(result);
  } catch (err) {
    const formatted = formatGeminiError(err);
    return NextResponse.json({ error: formatted.message }, { status: formatted.status });
  }
}
