import { NextRequest, NextResponse } from "next/server";
import { formatGeminiError } from "@/lib/gemini-server";
import { BrandDnaServiceError } from "@/lib/brand-dna-service";
import {
  generateCampaignPackFromUrl,
  type CampaignGoalKey,
} from "@/lib/campaign-pack-service";
import type { DesignFingerprint, Project } from "@/lib/types";

export async function POST(req: NextRequest) {
  try {
    let body: Record<string, unknown>;
    try {
      body = (await req.json()) as Record<string, unknown>;
    } catch {
      return NextResponse.json(
        { error: "Geçersiz istek gövdesi. Lütfen bir proje bağlantısı gönderin." },
        { status: 400 }
      );
    }

    const url = typeof body.url === "string" ? body.url : "";
    const pieceCount = Number(body.pieceCount) || 4;
    const campaignGoal =
      typeof body.campaignGoal === "string"
        ? (body.campaignGoal as CampaignGoalKey)
        : "launch_awareness";
    const extraNotes = typeof body.extraNotes === "string" ? body.extraNotes : "";
    const sectorId = typeof body.sectorId === "string" ? body.sectorId : "";
    const assignedFingerprints = Array.isArray(body.assignedFingerprints)
      ? (body.assignedFingerprints as DesignFingerprint[])
      : [];
    const forbiddenDesignSummaries = Array.isArray(body.forbiddenDesignSummaries)
      ? body.forbiddenDesignSummaries.filter(
          (s): s is string => typeof s === "string" && s.trim().length > 0
        )
      : [];
    const project = body.project as Project | undefined;

    if (!project || typeof project !== "object" || typeof project.name !== "string") {
      return NextResponse.json(
        { error: "Aktif proje bilgisi eksik. Lütfen bir proje seçip tekrar deneyin." },
        { status: 400 }
      );
    }

    const result = await generateCampaignPackFromUrl({
      url,
      project,
      pieceCount,
      campaignGoal,
      extraNotes,
      sectorId,
      assignedFingerprints,
      forbiddenDesignSummaries,
    });

    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof BrandDnaServiceError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    const formatted = formatGeminiError(err);
    return NextResponse.json({ error: formatted.message }, { status: formatted.status });
  }
}
