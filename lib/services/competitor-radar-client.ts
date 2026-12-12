import type {
  CompetitorRadarResult,
  ScannedCompetitorAccount,
  StudioProjectBaselineInput,
} from "@/lib/competitor-radar-service";
import type {
  CompetitorProfile,
  ContentItem,
  PerformanceLog,
  Project,
} from "@/lib/types";
import { clampNum, clampStr } from "@/lib/types";

export type {
  CompetitorRadarResult,
  ScannedCompetitorAccount,
  StudioProjectBaselineInput,
};

export interface StudioProjectBaseline extends StudioProjectBaselineInput {
  totalContents: number;
  totalLogs: number;
  engagementStyleSummary: string;
  peakDaysLabel: string;
  hashtagStyleLabel: string;
}

export function safeExternalUrl(raw?: string): string | null {
  if (!raw || !raw.trim()) return null;
  const normalized = /^https?:\/\//i.test(raw.trim())
    ? raw.trim()
    : `https://${raw.trim()}`;
  try {
    const parsed = new URL(normalized);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function computeStudioProjectBaseline(
  project: Project,
  projectContents: ContentItem[],
  projectLogs: PerformanceLog[]
): StudioProjectBaseline {
  const activeContents = projectContents.filter((c) => c.status !== "rejected");
  const totalContents = activeContents.length;

  const reelsCount = activeContents.filter((c) => c.type === "reels").length;
  const carouselCount = activeContents.filter((c) => c.type === "carousel").length;

  const reelsSharePct =
    totalContents > 0 ? Math.round((reelsCount / totalContents) * 100) : 65;
  const carouselSharePct =
    totalContents > 0 ? Math.round((carouselCount / totalContents) * 100) : 25;

  const scheduledOrActive = activeContents.filter(
    (c) => c.status === "scheduled" || c.status === "published" || c.status === "approved"
  ).length;
  const bestDaysCount = Math.max(2, project.feedbackSummary.bestDays?.length || 3);
  const postsPerWeek = Number(
    clampNum(
      scheduledOrActive > 0 ? Math.max(bestDaysCount, Math.min(7, scheduledOrActive)) : bestDaysCount,
      1,
      14
    ).toFixed(1)
  );

  // Hashtag stats from actual content items
  const tagCounts = new Map<string, number>();
  let totalHashtags = 0;
  for (const item of activeContents) {
    const tags = Array.isArray(item.hashtags) ? item.hashtags : [];
    totalHashtags += tags.length;
    for (const raw of tags) {
      const clean = String(raw || "").trim().toLowerCase();
      if (!clean) continue;
      const normalized = clean.startsWith("#") ? clean : `#${clean}`;
      tagCounts.set(normalized, (tagCounts.get(normalized) || 0) + 1);
    }
  }
  const avgHashtagCount =
    totalContents > 0 ? Math.round(totalHashtags / totalContents) : 6;
  const topHashtags = Array.from(tagCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([tag]) => tag)
    .slice(0, 6);

  // Real engagement rate from performance logs
  let avgEngagementPct = 4.6;
  if (projectLogs.length > 0) {
    const totalViews = projectLogs.reduce((acc, l) => acc + Math.max(1, l.views), 0);
    const totalInteractions = projectLogs.reduce(
      (acc, l) => acc + l.likes + l.saves * 2 + l.shares * 2 + l.comments * 1.5,
      0
    );
    avgEngagementPct = Number(
      clampNum((totalInteractions / Math.max(1, totalViews)) * 100, 0.5, 25).toFixed(2)
    );
  }

  const hashtagStyleLabel =
    avgHashtagCount <= 5
      ? "Seçici & Minimalist Niş"
      : avgHashtagCount <= 10
        ? "4 Katmanlı Dengeli Keşif"
        : "Geniş Erişim + Trend Yoğun";

  return {
    postsPerWeek,
    reelsSharePct,
    carouselSharePct,
    avgHashtagCount,
    avgEngagementPct,
    topHashtags,
    winningHookType: project.feedbackSummary.winningHookType || "Problem Tespiti",
    totalContents,
    totalLogs: projectLogs.length,
    engagementStyleSummary:
      project.audienceProfile.toneOfVoice || "Doğal, kaydetme ve yorum odaklı editoryal dil",
    peakDaysLabel: (project.feedbackSummary.bestDays || ["Salı", "Perşembe", "Pazar"]).join(", "),
    hashtagStyleLabel,
  };
}

export async function scanCompetitorsByProjectUrl(params: {
  project: Project;
  targetUrl: string;
  competitorHints?: string;
  studioBaseline: StudioProjectBaseline;
}): Promise<CompetitorRadarResult> {
  const res = await fetch("/api/ai/scan-competitors", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      project: {
        name: params.project.name,
        instagramHandle: params.project.instagramHandle,
        category: params.project.category,
        productSummary: params.project.productSummary,
        contentPillars: params.project.contentPillars,
        audienceProfile: params.project.audienceProfile,
      },
      targetUrl: params.targetUrl,
      competitorHints: params.competitorHints || "",
      studioBaseline: {
        postsPerWeek: params.studioBaseline.postsPerWeek,
        reelsSharePct: params.studioBaseline.reelsSharePct,
        carouselSharePct: params.studioBaseline.carouselSharePct,
        avgHashtagCount: params.studioBaseline.avgHashtagCount,
        avgEngagementPct: params.studioBaseline.avgEngagementPct,
        topHashtags: params.studioBaseline.topHashtags,
        winningHookType: params.studioBaseline.winningHookType,
      },
    }),
  });

  const json = await res.json();
  if (!res.ok) {
    throw new Error(json?.error || "Rakip Instagram taraması tamamlanamadı.");
  }
  return json as CompetitorRadarResult;
}

export function toCompetitorProfilePayload(
  projectId: string,
  rival: ScannedCompetitorAccount
): Omit<CompetitorProfile, "id" | "ownerId" | "createdAt" | "updatedAt"> {
  const combinedGap = [
    rival.aiGapSummary,
    rival.ctaPattern ? `CTA: ${rival.ctaPattern}` : "",
    rival.topHashtags.length > 0
      ? `Etiketler: ${rival.topHashtags.slice(0, 4).join(" ")}`
      : "",
  ]
    .filter(Boolean)
    .join(" · ");

  return {
    projectId,
    handle: clampStr(
      rival.instagramHandle.startsWith("@")
        ? rival.instagramHandle
        : `@${rival.instagramHandle}`,
      60
    ),
    brandName: clampStr(rival.brandName, 80),
    positioning: clampStr(rival.positioning || "Aynı kategoride aktif Instagram markası", 300),
    postingFrequency: clampStr(
      rival.postingCadenceLabel || `Haftada ${rival.postsPerWeek} gönderi`,
      60
    ),
    avgEngagementPct: clampNum(rival.avgEngagementPct, 0, 100),
    topHookPattern: clampStr(rival.topHookPattern || rival.engagementStyleLabel, 160),
    aiGapSummary: clampStr(combinedGap, 980),
  };
}
