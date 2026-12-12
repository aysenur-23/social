import type {
  CampaignGoalKey,
  CampaignPackItem,
  CampaignPackResult,
} from "@/lib/campaign-pack-service";
import {
  clampNum,
  clampStr,
  type ContentItem,
  type DesignFingerprint,
  type Project,
} from "@/lib/types";

export type { CampaignGoalKey, CampaignPackItem, CampaignPackResult };

export async function generateCampaignPack(params: {
  url: string;
  project: Project;
  pieceCount: 3 | 4 | 5;
  campaignGoal: CampaignGoalKey;
  extraNotes?: string;
  sectorId?: string;
  assignedFingerprints?: DesignFingerprint[];
  forbiddenDesignSummaries?: string[];
}): Promise<CampaignPackResult> {
  const trimmedUrl = params.url.trim();
  if (!trimmedUrl) {
    throw new Error("Lütfen kampanya üretilecek proje web sitesi bağlantısını girin.");
  }

  const res = await fetch("/api/ai/generate-campaign-pack", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      url: trimmedUrl,
      project: {
        name: params.project.name,
        instagramHandle: params.project.instagramHandle,
        sectorId: params.sectorId || params.project.sectorId || "",
        category: params.project.category,
        productSummary: params.project.productSummary,
        softwareInfo: params.project.softwareInfo || "",
        contentPillars: params.project.contentPillars || "",
        audienceProfile: params.project.audienceProfile,
        designDna: params.project.designDna,
        feedbackSummary: params.project.feedbackSummary,
      },
      pieceCount: params.pieceCount,
      campaignGoal: params.campaignGoal,
      extraNotes: (params.extraNotes || "").trim().slice(0, 400),
      sectorId: params.sectorId || params.project.sectorId || "",
      assignedFingerprints: params.assignedFingerprints || [],
      forbiddenDesignSummaries: params.forbiddenDesignSummaries || [],
    }),
  });

  let payload: Partial<CampaignPackResult> & { error?: string } = {};
  try {
    payload = (await res.json()) as Partial<CampaignPackResult> & { error?: string };
  } catch {
    throw new Error("Sunucu yanıtı okunamadı. Lütfen tekrar deneyin.");
  }

  if (!res.ok || !Array.isArray(payload.items) || payload.items.length === 0) {
    throw new Error(
      payload.error ||
        "Kampanya paketi oluşturulamadı. Bağlantıyı kontrol edip tekrar deneyin."
    );
  }

  return payload as CampaignPackResult;
}

/**
 * Converts a generated campaign piece into a Firestore-rules-compliant ContentItem payload
 * (strictly respecting isValidContentItem limits in firestore.rules).
 */
export function buildContentItemFromCampaignPiece(
  piece: CampaignPackItem,
  projectId: string,
  campaignTitle?: string
): Omit<ContentItem, "id" | "ownerId" | "createdAt" | "updatedAt"> {
  const rationalePrefix = campaignTitle
    ? `[${clampStr(campaignTitle, 60)} · ${clampStr(piece.pairGroup, 36)}] `
    : "";

  const sanitizedHashtags = (piece.hashtags || [])
    .map((h) => {
      const cleaned = h.trim().replace(/\s+/g, "");
      if (!cleaned) return "";
      const withHash = cleaned.startsWith("#") ? cleaned : `#${cleaned}`;
      return clampStr(withHash, 58);
    })
    .filter((h) => h.length > 1)
    .slice(0, 20);

  const sanitizedScenes = (piece.scenes || []).slice(0, 9).map((s, idx) => ({
    id: clampStr(s.id || `sc_${idx + 1}`, 32),
    sceneNumber: idx + 1,
    durationSec:
      piece.type === "carousel" ? 0 : clampNum(Number(s.durationSec) || 4, 2, 15),
    shotType: clampStr(s.shotType || `Bölüm ${idx + 1}`, 60),
    visualDirection: clampStr(s.visualDirection, 360),
    onScreenText: clampStr(s.onScreenText, 180),
    voiceoverLine: clampStr(s.voiceoverLine, 300),
    pacingNote: clampStr(s.pacingNote || "", 120),
  }));

  return {
    projectId,
    type: piece.type === "carousel" ? "carousel" : "reels",
    status: "pending_approval",
    title: clampStr(piece.title, 138) || "Kampanya Taslağı",
    hook: clampStr(piece.hook, 295),
    hookType: clampStr(piece.hookType || "Sorun-Çözüm", 78),
    caption: clampStr(piece.caption, 2350),
    hashtags: sanitizedHashtags,
    scenes: sanitizedScenes,
    voiceName: clampStr(piece.voiceName || "Kore", 38),
    voiceStyle: clampStr(piece.voiceStyle || "", 155),
    voiceScript: clampStr(piece.voiceScript || "", 2350),
    bestTimeSlot: clampStr(piece.bestTimeSlot || "Salı 19:30", 58),
    algorithmRationale: clampStr(
      `${rationalePrefix}${piece.algorithmRationale || ""}`,
      790
    ),
    feedbackNote: "",
  };
}
