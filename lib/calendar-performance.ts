import type {
  ContentFormat,
  ContentItem,
  PerformanceLog,
  Project,
  TrendRadarBrief,
} from "./types";
import { resolveSectorProfile } from "./sector-catalog";

export interface CalendarPerformanceRow {
  id: string;
  contentId?: string;
  title: string;
  format: ContentFormat;
  publishedDate: string;
  publishedHour: string;
  views: number;
  reach: number;
  likes: number;
  saves: number;
  shares: number;
  comments: number;
  engagementRatePct: number;
  saveRatePct: number;
  hookRetention3sPct: number;
  nonFollowerReachPct: number;
  trendAlignmentScore: number; // 0..100
  isTrendAligned: boolean;
  matchedTrendSignals: string[];
}

export interface TimelineChartPoint {
  dateLabel: string;
  fullDate: string;
  title: string;
  formatLabel: string;
  izlenme: number;
  erisim: number;
  etkilesimOrani: number;
  kaydetme: number;
  trendUyumlu: boolean;
}

export interface TrendComparisonPoint {
  metric: string;
  trendUyumlu: number;
  standart: number;
  trendRadarHedef: number;
  unit: string;
}

export interface FormatComparisonPoint {
  format: string;
  ortIzlenme: number;
  ortEtkilesim: number;
  adet: number;
}

export interface CalendarPerformanceSummary {
  rows: CalendarPerformanceRow[];
  timelineData: TimelineChartPoint[];
  trendComparisonData: TrendComparisonPoint[];
  formatComparisonData: FormatComparisonPoint[];
  totalViews: number;
  totalReach: number;
  avgViews: number;
  avgEngagementRatePct: number;
  avgHook3sPct: number;
  avgSaveRatePct: number;
  trendAlignedCount: number;
  standardCount: number;
  trendEngagementLiftPct: number | null;
  trendViewsLiftPct: number | null;
  hasLiveTrendBrief: boolean;
  sectorLabel: string;
}

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[#@.,!?:;()\-_]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function extractTokens(value: string): string[] {
  return normalizeText(value)
    .split(" ")
    .filter((w) => w.length >= 3);
}

export function computeEngagementRatePct(log: PerformanceLog): number {
  const interactions =
    (log.likes || 0) + (log.saves || 0) + (log.shares || 0) + (log.comments || 0);
  const denom = log.reach > 0 ? log.reach : log.views;
  if (denom <= 0) return 0;
  return Number(((interactions / denom) * 100).toFixed(2));
}

export function findMatchingLogForContent(
  item: ContentItem,
  logs: PerformanceLog[]
): PerformanceLog | null {
  const byId = logs.find((l) => l.contentId && l.contentId === item.id);
  if (byId) return byId;

  const targetTitle = normalizeText(item.title);
  if (!targetTitle) return null;
  const byTitle = logs.find(
    (l) => l.projectId === item.projectId && normalizeText(l.contentTitle) === targetTitle
  );
  return byTitle || null;
}

function scoreLogAgainstTrendRadar(
  log: PerformanceLog,
  linkedContent: ContentItem | null,
  trendBrief: TrendRadarBrief | null,
  activeProject: Project
): { score: number; signals: string[] } {
  const signals: string[] = [];
  let score = 20;

  // 1. Format alignment with Trend Radar
  const preferredFormats = new Set<ContentFormat>();
  if (trendBrief) {
    for (const a of trendBrief.audioTrends) preferredFormats.add(a.fitFormat);
    for (const p of trendBrief.hashtagPacks) preferredFormats.add(p.bestForFormat);
    for (const v of trendBrief.visualTrends) {
      if (v.aspectRatioRecommendation === "9:16") preferredFormats.add("reels");
      else preferredFormats.add("post");
    }
  } else {
    preferredFormats.add("reels");
  }

  if (preferredFormats.has(log.format)) {
    score += 22;
    signals.push(
      log.format === "reels" ? "Reels 9:16 akım uyumu" : "Format trend uyumu"
    );
  }

  // 2. Peak hour & winning hook alignment
  const bestHours = activeProject.feedbackSummary.bestHours || [];
  if (log.publishedHour && bestHours.includes(log.publishedHour)) {
    score += 14;
    signals.push(`Zirve saat (${log.publishedHour})`);
  }

  // 3. Live Trend Radar keyword / hashtag / hook overlap
  const corpusTokens = new Set<string>([
    ...extractTokens(log.contentTitle),
    ...extractTokens(log.hookType),
    ...(linkedContent
      ? [
          ...extractTokens(linkedContent.title),
          ...extractTokens(linkedContent.hook),
          ...extractTokens(linkedContent.caption),
          ...linkedContent.hashtags.map((h) => h.toLowerCase().replace(/^#/, "")),
        ]
      : []),
  ]);

  if (trendBrief) {
    const trendHashtags = new Set(
      trendBrief.hashtagPacks.flatMap((p) =>
        p.hashtags.map((h) => h.toLowerCase().replace(/^#/, ""))
      )
    );
    let tagOverlap = 0;
    for (const tag of trendHashtags) {
      if (corpusTokens.has(tag)) tagOverlap += 1;
    }
    if (tagOverlap > 0) {
      score += Math.min(28, 14 + tagOverlap * 7);
      signals.push(`${tagOverlap} Trend Radar etiketi`);
    }

    const trendKeywords = new Set<string>([
      ...trendBrief.audioTrends.flatMap((a) => [
        ...extractTokens(a.title),
        ...extractTokens(a.mood),
        ...extractTokens(a.hookIdea),
      ]),
      ...trendBrief.visualTrends.flatMap((v) => [
        ...extractTokens(v.name),
        ...extractTokens(v.shotIdea),
      ]),
    ]);

    let keywordMatches = 0;
    for (const kw of trendKeywords) {
      if (corpusTokens.has(kw)) keywordMatches += 1;
    }
    if (keywordMatches >= 1) {
      score += Math.min(22, 10 + keywordMatches * 4);
      signals.push("Trend ses/görsel kurgu eşleşmesi");
    }
  } else {
    // When Trend Radar hasn't been fetched yet, score against sector profile & winning hook
    const sectorProfile = resolveSectorProfile(
      activeProject.sectorId,
      activeProject.category
    );
    const sectorTokens = new Set<string>([
      ...extractTokens(sectorProfile.label),
      ...sectorProfile.starterIdeas.flatMap((idea) => [
        ...extractTokens(idea.hookType),
        ...extractTokens(idea.title),
      ]),
    ]);
    let sectorMatches = 0;
    for (const t of sectorTokens) {
      if (corpusTokens.has(t)) sectorMatches += 1;
    }
    if (sectorMatches > 0) {
      score += Math.min(24, 12 + sectorMatches * 6);
      signals.push(`${sectorProfile.label} akım eşleşmesi`);
    }
  }

  // 4. High hook retention signal (>70% indicates trend-grade pacing)
  if (log.hookRetention3sPct >= 70) {
    score += 18;
    signals.push(`%${Math.round(log.hookRetention3sPct)} ilk 3 sn tutma`);
  }

  return {
    score: Math.min(100, Math.max(15, Math.round(score))),
    signals: signals.slice(0, 3),
  };
}

export function buildCalendarPerformanceSummary(params: {
  logs: PerformanceLog[];
  contents: ContentItem[];
  activeProject: Project;
  trendBrief: TrendRadarBrief | null;
  formatFilter: ContentFormat | "all";
}): CalendarPerformanceSummary {
  const { logs, contents, activeProject, trendBrief, formatFilter } = params;
  const sectorProfile = resolveSectorProfile(
    activeProject.sectorId,
    activeProject.category
  );

  const filteredLogs = logs
    .filter((l) => formatFilter === "all" || l.format === formatFilter)
    .slice()
    .sort((a, b) => a.publishedDate.localeCompare(b.publishedDate));

  const contentById = new Map<string, ContentItem>();
  const contentByTitle = new Map<string, ContentItem>();
  for (const c of contents) {
    contentById.set(c.id, c);
    contentByTitle.set(`${c.projectId}__${normalizeText(c.title)}`, c);
  }

  const rows: CalendarPerformanceRow[] = filteredLogs.map((log) => {
    const linked =
      (log.contentId ? contentById.get(log.contentId) : undefined) ||
      contentByTitle.get(`${log.projectId}__${normalizeText(log.contentTitle)}`) ||
      null;

    const engagementRatePct = computeEngagementRatePct(log);
    const saveRatePct =
      log.reach > 0 ? Number(((log.saves / log.reach) * 100).toFixed(2)) : 0;

    const { score, signals } = scoreLogAgainstTrendRadar(
      log,
      linked,
      trendBrief,
      activeProject
    );

    return {
      id: log.id,
      contentId: linked?.id || log.contentId,
      title: log.contentTitle,
      format: log.format,
      publishedDate: log.publishedDate,
      publishedHour: log.publishedHour || "19:30",
      views: log.views,
      reach: log.reach,
      likes: log.likes,
      saves: log.saves,
      shares: log.shares,
      comments: log.comments,
      engagementRatePct,
      saveRatePct,
      hookRetention3sPct: log.hookRetention3sPct,
      nonFollowerReachPct: log.nonFollowerReachPct,
      trendAlignmentScore: score,
      isTrendAligned: score >= 62,
      matchedTrendSignals: signals,
    };
  });

  const totalViews = rows.reduce((sum, r) => sum + r.views, 0);
  const totalReach = rows.reduce((sum, r) => sum + r.reach, 0);
  const avgViews = rows.length > 0 ? Math.round(totalViews / rows.length) : 0;
  const avgEngagementRatePct =
    rows.length > 0
      ? Number(
          (
            rows.reduce((sum, r) => sum + r.engagementRatePct, 0) / rows.length
          ).toFixed(2)
        )
      : 0;
  const avgHook3sPct =
    rows.length > 0
      ? Number(
          (
            rows.reduce((sum, r) => sum + r.hookRetention3sPct, 0) / rows.length
          ).toFixed(1)
        )
      : 0;
  const avgSaveRatePct =
    rows.length > 0
      ? Number(
          (rows.reduce((sum, r) => sum + r.saveRatePct, 0) / rows.length).toFixed(2)
        )
      : 0;

  const timelineData: TimelineChartPoint[] = rows.map((r) => ({
    dateLabel: r.publishedDate.slice(5),
    fullDate: r.publishedDate,
    title: r.title,
    formatLabel:
      r.format === "reels"
        ? "Reels"
        : r.format === "carousel"
          ? "Karusel"
          : "Gönderi",
    izlenme: r.views,
    erisim: r.reach,
    etkilesimOrani: r.engagementRatePct,
    kaydetme: r.saves,
    trendUyumlu: r.isTrendAligned,
  }));

  const alignedRows = rows.filter((r) => r.isTrendAligned);
  const standardRows = rows.filter((r) => !r.isTrendAligned);

  const avgOf = (list: CalendarPerformanceRow[], fn: (r: CalendarPerformanceRow) => number) =>
    list.length > 0
      ? Number((list.reduce((s, r) => s + fn(r), 0) / list.length).toFixed(1))
      : 0;

  const alignedEng = avgOf(alignedRows, (r) => r.engagementRatePct);
  const standardEng = avgOf(standardRows, (r) => r.engagementRatePct);
  const alignedViews = avgOf(alignedRows, (r) => r.views);
  const standardViews = avgOf(standardRows, (r) => r.views);

  const trendEngagementLiftPct =
    alignedRows.length > 0 && standardRows.length > 0 && standardEng > 0
      ? Number((((alignedEng - standardEng) / standardEng) * 100).toFixed(1))
      : null;

  const trendViewsLiftPct =
    alignedRows.length > 0 && standardRows.length > 0 && standardViews > 0
      ? Number((((alignedViews - standardViews) / standardViews) * 100).toFixed(1))
      : null;

  // Comparative benchmarks: Trend-aligned content vs standard content vs Trend Radar sector target
  const trendTargetEng = trendBrief ? 12.5 : 10.8;
  const trendTargetHook3s = trendBrief ? 76 : 72;
  const trendTargetNonFollower = trendBrief ? 68 : 62;
  const trendTargetAlignment = trendBrief ? 85 : 78;

  const trendComparisonData: TrendComparisonPoint[] = [
    {
      metric: "Etkileşim %",
      trendUyumlu: alignedEng,
      standart: standardEng,
      trendRadarHedef: trendTargetEng,
      unit: "%",
    },
    {
      metric: "3sn Tutma %",
      trendUyumlu: avgOf(alignedRows, (r) => r.hookRetention3sPct),
      standart: avgOf(standardRows, (r) => r.hookRetention3sPct),
      trendRadarHedef: trendTargetHook3s,
      unit: "%",
    },
    {
      metric: "Keşfet %",
      trendUyumlu: avgOf(alignedRows, (r) => r.nonFollowerReachPct),
      standart: avgOf(standardRows, (r) => r.nonFollowerReachPct),
      trendRadarHedef: trendTargetNonFollower,
      unit: "%",
    },
    {
      metric: "Trend Uyumu",
      trendUyumlu: avgOf(alignedRows, (r) => r.trendAlignmentScore),
      standart: avgOf(standardRows, (r) => r.trendAlignmentScore),
      trendRadarHedef: trendTargetAlignment,
      unit: "puan",
    },
  ];

  const formats: Array<{ key: ContentFormat; label: string }> = [
    { key: "reels", label: "Reels" },
    { key: "carousel", label: "Karusel" },
    { key: "post", label: "Gönderi" },
  ];

  const formatComparisonData: FormatComparisonPoint[] = formats
    .map((f) => {
      const bucket = rows.filter((r) => r.format === f.key);
      return {
        format: f.label,
        ortIzlenme:
          bucket.length > 0
            ? Math.round(bucket.reduce((s, r) => s + r.views, 0) / bucket.length)
            : 0,
        ortEtkilesim: avgOf(bucket, (r) => r.engagementRatePct),
        adet: bucket.length,
      };
    })
    .filter((f) => f.adet > 0);

  return {
    rows: rows.slice().reverse(), // Newest first in table
    timelineData,
    trendComparisonData,
    formatComparisonData,
    totalViews,
    totalReach,
    avgViews,
    avgEngagementRatePct,
    avgHook3sPct,
    avgSaveRatePct,
    trendAlignedCount: alignedRows.length,
    standardCount: standardRows.length,
    trendEngagementLiftPct,
    trendViewsLiftPct,
    hasLiveTrendBrief: Boolean(trendBrief),
    sectorLabel: trendBrief?.sectorLabel || sectorProfile.label,
  };
}
