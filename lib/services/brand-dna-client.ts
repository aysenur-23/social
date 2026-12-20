import type {
  BrandDnaExtraction,
  BrandDnaServiceResult,
} from "@/lib/brand-dna-service";
import {
  clampStr,
  safeId,
  type AudienceProfile,
  type DesignDna,
  type FeedbackSummary,
  type Project,
  type WeeklyRecommendation,
} from "@/lib/types";

export type { BrandDnaExtraction, BrandDnaServiceResult };

export function safeExternalHref(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const normalized = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(normalized);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function isValidHexSwatch(color: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(color.trim());
}

/** Client-side cap for /api/ai/analyze-url; the server gives up at 75 s. */
const ANALYZE_URL_CLIENT_TIMEOUT_MS = 85_000;
const ANALYZE_URL_TIMEOUT_MESSAGE =
  "İnceleme çok uzun sürdü; yapay zeka servisi şu an yoğun olabilir. Lütfen tekrar deneyin.";

export async function extractBrandDnaFromUrl(
  url: string,
  extraNotes = ""
): Promise<BrandDnaServiceResult> {
  const trimmedUrl = url.trim();
  if (!trimmedUrl) {
    throw new Error("Lütfen analiz edilecek proje web sitesi bağlantısını girin.");
  }

  // The signal also bounds reading the body, so the caller's spinner always ends.
  const signal = AbortSignal.timeout(ANALYZE_URL_CLIENT_TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch("/api/ai/analyze-url", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        url: trimmedUrl,
        extraNotes: extraNotes.trim().slice(0, 400),
      }),
      signal,
    });
  } catch {
    throw new Error(
      signal.aborted ? ANALYZE_URL_TIMEOUT_MESSAGE : "Sunucuya ulaşılamadı. Bağlantınızı kontrol edip tekrar deneyin."
    );
  }

  let payload: Partial<BrandDnaServiceResult> & { error?: string } = {};
  try {
    payload = (await res.json()) as Partial<BrandDnaServiceResult> & { error?: string };
  } catch {
    throw new Error(
      signal.aborted ? ANALYZE_URL_TIMEOUT_MESSAGE : "Sunucu yanıtı okunamadı. Lütfen tekrar deneyin."
    );
  }

  if (!res.ok || !payload.data || !payload.url) {
    throw new Error(
      payload.error || "Web sitesi incelenemedi. Bağlantıyı kontrol edip tekrar deneyin."
    );
  }

  return {
    url: payload.url,
    extractedAt: payload.extractedAt || new Date().toISOString(),
    data: payload.data,
  };
}

export interface BrandDnaFirestorePayloads {
  briefUpdate: {
    websiteUrl: string;
    category: string;
    productSummary: string;
    softwareInfo: string;
    contentPillars: string;
    audienceProfile: AudienceProfile;
    brandColors: string[];
  };
  designDnaUpdate: {
    designDna: DesignDna;
  };
  strategyUpdate: {
    feedbackSummary: FeedbackSummary;
    weeklyRecommendations: WeeklyRecommendation[];
  };
}

/**
 * Splits extracted Brand DNA insights into the 3 discrete Firestore update payloads
 * required by firestore.rules action-key separation on projects/{projectId}.
 */
export function buildProjectUpdatesFromBrandDna(
  project: Project,
  result: BrandDnaServiceResult
): BrandDnaFirestorePayloads {
  const { url, data } = result;

  const cleanColors = (data.brandColors || [])
    .filter((c) => typeof c === "string" && isValidHexSwatch(c))
    .slice(0, 6);

  const briefUpdate = {
    websiteUrl: clampStr(url, 300),
    category: clampStr(data.category || project.category, 60) || project.category,
    productSummary:
      clampStr(data.productSummary || project.productSummary, 2000) ||
      project.productSummary,
    softwareInfo: clampStr(data.softwareInfo || project.softwareInfo || "", 2000),
    contentPillars: clampStr(data.contentPillars || project.contentPillars || "", 1000),
    audienceProfile: {
      ageRange: clampStr(
        data.audienceProfile?.ageRange || project.audienceProfile.ageRange,
        40
      ),
      segment: clampStr(
        data.audienceProfile?.segment || project.audienceProfile.segment,
        200
      ),
      painPoints: clampStr(
        data.audienceProfile?.painPoints || project.audienceProfile.painPoints,
        400
      ),
      viewingHabits: clampStr(
        data.audienceProfile?.viewingHabits || project.audienceProfile.viewingHabits,
        400
      ),
      toneOfVoice: clampStr(
        data.audienceProfile?.toneOfVoice || project.audienceProfile.toneOfVoice,
        200
      ),
    },
    brandColors:
      cleanColors.length > 0
        ? cleanColors
        : project.brandColors?.slice(0, 6) || ["#111110", "#F7F5F0", "#D97706", "#57554E"],
  };

  const mergedApprovedTraits = Array.from(
    new Set([
      ...(data.approvedTraits || []).map((t) => clampStr(t, 120)).filter(Boolean),
      ...(project.designDna.approvedTraits || []),
    ])
  ).slice(0, 10);

  const mergedRejectedTraits = Array.from(
    new Set([
      ...(data.avoidTraits || []).map((t) => clampStr(t, 120)).filter(Boolean),
      ...(project.designDna.rejectedTraits || []),
    ])
  ).slice(0, 10);

  const designDnaUpdate: { designDna: DesignDna } = {
    designDna: {
      approvedTraits: mergedApprovedTraits,
      rejectedTraits: mergedRejectedTraits,
      styleSummary: clampStr(
        data.styleSummary || project.designDna.styleSummary,
        400
      ),
      approvalRatePct: project.designDna.approvalRatePct ?? 82,
      approvedCount: project.designDna.approvedCount ?? 0,
    },
  };

  const calibratedAt = new Date().toLocaleString("tr-TR", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

  const weeklyRecommendations: WeeklyRecommendation[] = (
    data.weeklyRecommendations || []
  )
    .slice(0, 6)
    .map((r) => ({
      id: safeId("rec"),
      title: clampStr(r.title, 120),
      format: r.format === "post" || r.format === "carousel" ? r.format : "reels",
      hookIdea: clampStr(r.hookIdea, 240),
      hookType: clampStr(r.hookType, 80),
      rationale: clampStr(r.rationale, 300),
      targetGoal: clampStr(r.targetGoal, 140),
      suggestedSlot: clampStr(r.suggestedSlot, 60),
    }));

  const strategyUpdate = {
    feedbackSummary: {
      winningHookType: clampStr(
        data.recommendedHookType || project.feedbackSummary.winningHookType,
        100
      ),
      winningFormat: clampStr(
        data.recommendedFormat || project.feedbackSummary.winningFormat,
        40
      ),
      optimalDurationSec: clampStr(
        project.feedbackSummary.optimalDurationSec || "18-24 sn",
        40
      ),
      bestDays: project.feedbackSummary.bestDays?.length
        ? project.feedbackSummary.bestDays.slice(0, 5)
        : ["Salı", "Perşembe", "Pazar"],
      bestHours: project.feedbackSummary.bestHours?.length
        ? project.feedbackSummary.bestHours.slice(0, 5)
        : ["19:30", "12:30", "20:30"],
      nextCycleDirective: clampStr(
        data.contentStrategySummary || project.feedbackSummary.nextCycleDirective,
        400
      ),
      lastCalibratedAt: `URL Analizi · ${calibratedAt}`,
    },
    weeklyRecommendations:
      weeklyRecommendations.length > 0
        ? weeklyRecommendations
        : project.weeklyRecommendations || [],
  };

  return {
    briefUpdate,
    designDnaUpdate,
    strategyUpdate,
  };
}
