"use client";

import React, { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Archive,
  ArchiveRestore,
  ArrowUpRight,
  BarChart3,
  Calendar,
  CheckSquare,
  Download,
  Layers,
  Plus,
  Search,
  TrendingUp,
} from "lucide-react";
import { isValidHexSwatch } from "@/lib/services/brand-dna-client";
import type {
  ActiveSection,
  ContentItem,
  PerformanceLog,
  Project,
} from "@/lib/types";

interface PortfolioCommandCenterProps {
  activeProjectId: string;
  allProjects: Project[];
  allContents: ContentItem[];
  allLogs: PerformanceLog[];
  onSelectProjectAndNavigate: (projectId: string, section: ActiveSection) => void;
  onLaunchCampaignForProject: (project: Project) => void;
  onOpenNewProject: () => void;
  onArchiveProject?: (projectId: string, archived: boolean) => Promise<void>;
  onExportWorkspaceJson?: () => void;
}

type ComparisonMetric = "engagement" | "retention" | "volume";
type SecondaryChartMode = "radar" | "timeline";
type SortField = "views" | "engagementRate" | "hook3s" | "scheduled" | "pending";

interface ProjectMetricsRow {
  project: Project;
  shortName: string;
  accentColor: string;
  logCount: number;
  totalViews: number;
  totalReach: number;
  totalLikes: number;
  totalSaves: number;
  totalShares: number;
  totalComments: number;
  totalEngagements: number;
  engagementRatePct: number;
  saveRatePct: number;
  avgHook3sPct: number;
  avgNonFollowerPct: number;
  avgWatchSec: number;
  pendingCount: number;
  approvedCount: number;
  scheduledCount: number;
  publishedCount: number;
  metaConnected: boolean;
}

const SERIES_COLORS = ["#111110", "#2563EB", "#B45309", "#15803D", "#6D28D9"];

function formatCompactTr(num: number): string {
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1)}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1)}B`;
  return num.toLocaleString("tr-TR");
}

function truncateLabel(text: string, maxLen = 14): string {
  if (text.length <= maxLen) return text;
  return `${text.slice(0, maxLen - 1)}…`;
}

export default function PortfolioCommandCenter({
  activeProjectId,
  allProjects,
  allContents,
  allLogs,
  onSelectProjectAndNavigate,
  onLaunchCampaignForProject,
  onOpenNewProject,
  onArchiveProject,
  onExportWorkspaceJson,
}: PortfolioCommandCenterProps) {
  const [comparisonMetric, setComparisonMetric] =
    useState<ComparisonMetric>("engagement");
  const [secondaryChartMode, setSecondaryChartMode] =
    useState<SecondaryChartMode>("radar");
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [archiveFilter, setArchiveFilter] = useState<"active" | "archived" | "all">("active");
  const [sortBy, setSortBy] = useState<SortField>("views");

  const archivedCount = useMemo(
    () => allProjects.filter((p) => Boolean(p.archived)).length,
    [allProjects]
  );

  const projectRows = useMemo<ProjectMetricsRow[]>(() => {
    return allProjects.map((project, idx) => {
      const pLogs = allLogs.filter((l) => l.projectId === project.id);
      const pContents = allContents.filter((c) => c.projectId === project.id);

      const totalViews = pLogs.reduce((s, l) => s + l.views, 0);
      const totalReach = pLogs.reduce((s, l) => s + l.reach, 0);
      const totalLikes = pLogs.reduce((s, l) => s + l.likes, 0);
      const totalSaves = pLogs.reduce((s, l) => s + l.saves, 0);
      const totalShares = pLogs.reduce((s, l) => s + l.shares, 0);
      const totalComments = pLogs.reduce((s, l) => s + l.comments, 0);
      const totalEngagements =
        totalLikes + totalSaves + totalShares + totalComments;

      const engagementRatePct =
        totalReach > 0
          ? Number(((totalEngagements / totalReach) * 100).toFixed(1))
          : 0;
      const saveRatePct =
        totalReach > 0 ? Number(((totalSaves / totalReach) * 100).toFixed(1)) : 0;
      const avgHook3sPct =
        pLogs.length > 0
          ? Number(
              (
                pLogs.reduce((s, l) => s + l.hookRetention3sPct, 0) / pLogs.length
              ).toFixed(1)
            )
          : 0;
      const avgNonFollowerPct =
        pLogs.length > 0
          ? Number(
              (
                pLogs.reduce((s, l) => s + l.nonFollowerReachPct, 0) / pLogs.length
              ).toFixed(1)
            )
          : 0;
      const avgWatchSec =
        pLogs.length > 0
          ? Number(
              (
                pLogs.reduce((s, l) => s + l.avgWatchSec, 0) / pLogs.length
              ).toFixed(1)
            )
          : 0;

      const pendingCount = pContents.filter(
        (c) =>
          c.status === "pending_approval" || c.status === "revision_requested"
      ).length;
      const approvedCount = pContents.filter(
        (c) => c.status === "approved"
      ).length;
      const scheduledCount = pContents.filter(
        (c) => c.status === "scheduled"
      ).length;
      const publishedCount = pContents.filter(
        (c) => c.status === "published"
      ).length;

      const firstColor = project.brandColors?.find((c) => isValidHexSwatch(c));
      const accentColor = firstColor || SERIES_COLORS[idx % SERIES_COLORS.length];

      return {
        project,
        shortName: truncateLabel(project.name, 14),
        accentColor,
        logCount: pLogs.length,
        totalViews,
        totalReach,
        totalLikes,
        totalSaves,
        totalShares,
        totalComments,
        totalEngagements,
        engagementRatePct,
        saveRatePct,
        avgHook3sPct,
        avgNonFollowerPct,
        avgWatchSec,
        pendingCount,
        approvedCount,
        scheduledCount,
        publishedCount,
        metaConnected:
          project.metaConfig.connectionStatus === "ready" ||
          project.metaConfig.connectionStatus === "verified_format",
      };
    });
  }, [allProjects, allContents, allLogs]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const r of projectRows) {
      if (r.project.category) set.add(r.project.category);
    }
    return Array.from(set);
  }, [projectRows]);

  const filteredSortedRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return projectRows
      .filter((r) => {
        if (archiveFilter === "active" && r.project.archived) return false;
        if (archiveFilter === "archived" && !r.project.archived) return false;
        if (categoryFilter !== "all" && r.project.category !== categoryFilter) {
          return false;
        }
        if (!q) return true;
        return (
          r.project.name.toLowerCase().includes(q) ||
          r.project.instagramHandle.toLowerCase().includes(q) ||
          r.project.category.toLowerCase().includes(q) ||
          r.project.feedbackSummary.winningHookType.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (sortBy === "engagementRate") {
          return b.engagementRatePct - a.engagementRatePct;
        }
        if (sortBy === "hook3s") return b.avgHook3sPct - a.avgHook3sPct;
        if (sortBy === "scheduled") return b.scheduledCount - a.scheduledCount;
        if (sortBy === "pending") return b.pendingCount - a.pendingCount;
        return b.totalViews - a.totalViews;
      });
  }, [projectRows, searchQuery, categoryFilter, archiveFilter, sortBy]);

  // Ecosystem aggregate KPIs
  const ecosystemSummary = useMemo(() => {
    const totalViews = projectRows.reduce((s, r) => s + r.totalViews, 0);
    const totalReach = projectRows.reduce((s, r) => s + r.totalReach, 0);
    const totalSaves = projectRows.reduce((s, r) => s + r.totalSaves, 0);
    const totalShares = projectRows.reduce((s, r) => s + r.totalShares, 0);
    const totalEngagements = projectRows.reduce(
      (s, r) => s + r.totalEngagements,
      0
    );
    const avgEngagementPct =
      totalReach > 0
        ? Number(((totalEngagements / totalReach) * 100).toFixed(1))
        : 0;

    const rowsWithLogs = projectRows.filter((r) => r.logCount > 0);
    const avgHook3sPct =
      rowsWithLogs.length > 0
        ? Number(
            (
              rowsWithLogs.reduce((s, r) => s + r.avgHook3sPct, 0) /
              rowsWithLogs.length
            ).toFixed(1)
          )
        : 0;
    const avgNonFollowerPct =
      rowsWithLogs.length > 0
        ? Number(
            (
              rowsWithLogs.reduce((s, r) => s + r.avgNonFollowerPct, 0) /
              rowsWithLogs.length
            ).toFixed(1)
          )
        : 0;

    const totalPending = projectRows.reduce((s, r) => s + r.pendingCount, 0);
    const totalScheduled = projectRows.reduce((s, r) => s + r.scheduledCount, 0);

    return {
      totalViews,
      totalReach,
      totalSaves,
      totalShares,
      avgEngagementPct,
      avgHook3sPct,
      avgNonFollowerPct,
      totalPending,
      totalScheduled,
    };
  }, [projectRows]);

  // Primary comparative bar chart dataset
  const barChartData = useMemo(() => {
    return filteredSortedRows.map((row) => ({
      projectId: row.project.id,
      name: row.shortName,
      fullName: row.project.name,
      engagementRate: row.engagementRatePct,
      saveRate: row.saveRatePct,
      hook3s: row.avgHook3sPct,
      nonFollower: row.avgNonFollowerPct,
      views: row.totalViews,
      reach: row.totalReach,
    }));
  }, [filteredSortedRows]);

  // Top 4 brands for multi-axis RadarChart comparison
  const radarProjects = useMemo(
    () =>
      projectRows
        .slice()
        .sort((a, b) => b.totalViews - a.totalViews)
        .slice(0, 4),
    [projectRows]
  );

  const radarData = useMemo(() => {
    const maxEng = Math.max(
      12,
      ...radarProjects.map((r) => r.engagementRatePct)
    );
    const maxSave = Math.max(6, ...radarProjects.map((r) => r.saveRatePct));

    const axes = [
      {
        axis: "3 sn Kanca",
        getter: (r: ProjectMetricsRow) => Math.min(100, Math.round(r.avgHook3sPct)),
      },
      {
        axis: "Keşfet Erişimi",
        getter: (r: ProjectMetricsRow) =>
          Math.min(100, Math.round(r.avgNonFollowerPct)),
      },
      {
        axis: "Etkileşim İndeksi",
        getter: (r: ProjectMetricsRow) =>
          Math.min(100, Math.round((r.engagementRatePct / maxEng) * 100)),
      },
      {
        axis: "Kaydetme İndeksi",
        getter: (r: ProjectMetricsRow) =>
          Math.min(100, Math.round((r.saveRatePct / maxSave) * 100)),
      },
      {
        axis: "Onay Uyum %",
        getter: (r: ProjectMetricsRow) =>
          Math.min(100, Math.round(r.project.designDna.approvalRatePct || 80)),
      },
    ];

    return axes.map((a) => {
      const point: Record<string, string | number> = { axis: a.axis };
      radarProjects.forEach((rp) => {
        point[rp.project.id] = a.getter(rp);
      });
      return point;
    });
  }, [radarProjects]);

  // Timeline LineChart dataset comparing views over time across brands
  const timelineData = useMemo(() => {
    const dates = Array.from(
      new Set(allLogs.map((l) => l.publishedDate).filter(Boolean))
    ).sort((a, b) => a.localeCompare(b));

    return dates.map((date) => {
      const point: Record<string, string | number> = {
        date: date.slice(5),
      };
      radarProjects.forEach((rp) => {
        const dayViews = allLogs
          .filter(
            (l) => l.projectId === rp.project.id && l.publishedDate === date
          )
          .reduce((s, l) => s + l.views, 0);
        point[rp.project.id] = dayViews;
      });
      return point;
    });
  }, [allLogs, radarProjects]);

  // Ecosystem spotlight cards (top performer, top retention, needs content)
  const topEngagementRow = useMemo(() => {
    const withLogs = projectRows.filter((r) => r.logCount > 0);
    if (withLogs.length === 0) return null;
    return withLogs.reduce((best, cur) =>
      cur.engagementRatePct > best.engagementRatePct ? cur : best
    );
  }, [projectRows]);

  const topHookRow = useMemo(() => {
    const withLogs = projectRows.filter((r) => r.logCount > 0);
    if (withLogs.length === 0) return null;
    return withLogs.reduce((best, cur) =>
      cur.avgHook3sPct > best.avgHook3sPct ? cur : best
    );
  }, [projectRows]);

  const needsAttentionRow = useMemo(() => {
    if (projectRows.length === 0) return null;
    return projectRows
      .slice()
      .sort(
        (a, b) =>
          a.scheduledCount - b.scheduledCount ||
          b.pendingCount - a.pendingCount
      )[0];
  }, [projectRows]);

  if (allProjects.length === 0) {
    return (
      <section className="studio-glass rounded-3xl p-10 text-center space-y-4">
        <p className="text-[11px] font-mono text-[#64748B]">
          Portföy Komuta Merkezi
        </p>
        <h1 className="font-display text-2xl font-normal text-[#111318]">
          Henüz karşılaştırılacak aktif proje bulunmuyor
        </h1>
        <p className="text-sm text-[#525866] max-w-md mx-auto">
          İlk marka veya yazılım projenizi ekleyin; tüm Instagram hesaplarınızın
          etkileşim ve içerik performansını tek ekranda kıyaslayın.
        </p>
        <button
          type="button"
          onClick={onOpenNewProject}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#111318] text-white rounded-xl shadow-[0_6px_16px_-6px_rgba(15,23,42,0.3)] hover:bg-[#1E1E22] transition-colors whitespace-nowrap"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Yeni Proje Ekle</span>
        </button>
      </section>
    );
  }

  return (
    <div className="space-y-10">
      {/* Editorial Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-900/[0.07]">
        <div className="space-y-1">
          <p className="text-[11px] font-mono text-[#64748B]">
            Portföy Komuta Merkezi · {allProjects.length} Aktif Marka ·{" "}
            {allLogs.length} Performans Kaydı
          </p>
          <h1 className="font-display text-3xl sm:text-[40px] font-normal tracking-[-0.025em] leading-[1.08] text-[#111318]">
            Marka Ekosistemi Performans Kıyaslaması
          </h1>
          <p className="text-sm text-[#525866] max-w-2xl">
            Tüm aktif projelerinizin etkileşim oranlarını, 3 saniye kanca tutma
            başarısını, keşfet erişimini ve haftalık yayın hattını tek ekranda
            karşılaştırın.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onExportWorkspaceJson && (
            <button
              type="button"
              onClick={onExportWorkspaceJson}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white border border-slate-900/[0.1] text-[#111318] rounded-xl hover:bg-[#F8F9FA] transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Yedek İndir (JSON)</span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenNewProject}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#111318] text-white rounded-xl shadow-[0_6px_16px_-6px_rgba(15,23,42,0.3)] hover:bg-[#1E1E22] transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Yeni Proje Ekle</span>
          </button>
        </div>
      </div>

      {/* 4-Column Ecosystem KPI Strip */}
      <section
        aria-label="Portföy özet metrikleri"
        className="studio-glass rounded-3xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-slate-900/[0.06]"
      >
        <div className="p-5 space-y-1">
          <p className="text-xs text-[#64748B]">Toplam İzlenme</p>
          <p className="font-mono text-2xl font-medium text-[#111318] tabular-nums">
            {formatCompactTr(ecosystemSummary.totalViews)}
          </p>
          <p className="text-[11px] font-mono text-[#525866] tabular-nums">
            {formatCompactTr(ecosystemSummary.totalReach)} erişim
          </p>
        </div>

        <div className="p-5 space-y-1">
          <p className="text-xs text-[#64748B]">Ekosistem Etkileşim Oranı</p>
          <p className="font-mono text-2xl font-medium text-[#111318] tabular-nums">
            %{ecosystemSummary.avgEngagementPct.toFixed(1)}
          </p>
          <p className="text-[11px] font-mono text-[#525866] tabular-nums">
            {formatCompactTr(ecosystemSummary.totalSaves)} kaydetme ·{" "}
            {formatCompactTr(ecosystemSummary.totalShares)} paylaşım
          </p>
        </div>

        <div className="p-5 space-y-1">
          <p className="text-xs text-[#64748B]">Ortalama 3 sn Kanca Tutma</p>
          <p className="font-mono text-2xl font-medium text-[#111318] tabular-nums">
            %{ecosystemSummary.avgHook3sPct.toFixed(1)}
          </p>
          <p className="text-[11px] font-mono text-[#525866] tabular-nums">
            %{ecosystemSummary.avgNonFollowerPct.toFixed(1)} takipçi dışı keşfet
          </p>
        </div>

        <div className="p-5 space-y-1">
          <p className="text-xs text-[#64748B]">Portföy Yayın Hattı</p>
          <p className="font-mono text-2xl font-medium text-[#111318] tabular-nums">
            {ecosystemSummary.totalScheduled} Planlı
          </p>
          <p className="text-[11px] font-mono text-[#B45309] tabular-nums">
            {ecosystemSummary.totalPending} taslak onay bekliyor
          </p>
        </div>
      </section>

      {/* Comparative Recharts Section (7 + 5 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        {/* Primary Comparative Bar Chart */}
        <section
          aria-label="Projeler arası karşılaştırmalı grafik"
          className="xl:col-span-7 studio-glass rounded-3xl p-5 sm:p-6 flex flex-col justify-between space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-medium text-[#111318]">
                Markalar Arası Etkileşim Kıyaslaması
              </h2>
              <p className="text-xs text-[#64748B] mt-0.5">
                {comparisonMetric === "engagement"
                  ? "Erişim bazlı toplam etkileşim (%) ve kaydetme oranı (%)"
                  : comparisonMetric === "retention"
                    ? "İlk 3 saniye kanca tutma (%) ve takipçi dışı keşfet erişimi (%)"
                    : "Proje bazlı toplam Reels/gönderi izlenmesi ve tekil erişim"}
              </p>
            </div>

            <div
              role="group"
              aria-label="Karşılaştırma metriği"
              className="flex items-center gap-1 p-1 bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg shrink-0"
            >
              <button
                type="button"
                onClick={() => setComparisonMetric("engagement")}
                className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  comparisonMetric === "engagement"
                    ? "bg-[#09090B] text-white"
                    : "text-[#525866] hover:text-[#111318]"
                }`}
              >
                Etkileşim %
              </button>
              <button
                type="button"
                onClick={() => setComparisonMetric("retention")}
                className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  comparisonMetric === "retention"
                    ? "bg-[#09090B] text-white"
                    : "text-[#525866] hover:text-[#111318]"
                }`}
              >
                Kanca & Keşfet
              </button>
              <button
                type="button"
                onClick={() => setComparisonMetric("volume")}
                className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  comparisonMetric === "volume"
                    ? "bg-[#09090B] text-white"
                    : "text-[#525866] hover:text-[#111318]"
                }`}
              >
                İzlenme
              </button>
            </div>
          </div>

          <div className="h-[290px] w-full">
            {barChartData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-[#64748B]">
                Seçili filtreye uyan proje verisi bulunamadı.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={barChartData}
                  margin={{ top: 8, right: 12, left: -8, bottom: 4 }}
                  barGap={6}
                >
                  <CartesianGrid
                    stroke="#E4E1DA"
                    strokeDasharray="3 3"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="name"
                    tick={{ fill: "#57554E", fontSize: 11 }}
                    axisLine={{ stroke: "#E4E1DA" }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: "#76736A", fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(val: number) =>
                      comparisonMetric === "volume"
                        ? formatCompactTr(val)
                        : `%${val}`
                    }
                  />
                  <Tooltip
                    cursor={{ fill: "#F7F5F0" }}
                    contentStyle={{
                      backgroundColor: "#FFFFFF",
                      border: "1px solid #E4E1DA",
                      borderRadius: "8px",
                      fontSize: "12px",
                      color: "#111110",
                    }}
                    formatter={(value, name) => {
                      const num = Number(value) || 0;
                      const formatted =
                        comparisonMetric === "volume"
                          ? num.toLocaleString("tr-TR")
                          : `%${num.toFixed(1)}`;
                      return [formatted, String(name)];
                    }}
                  />
                  <Legend
                    wrapperStyle={{ fontSize: "11px", paddingTop: "8px" }}
                  />

                  {comparisonMetric === "engagement" && (
                    <>
                      <Bar
                        dataKey="engagementRate"
                        name="Etkileşim Oranı (%)"
                        fill="#111110"
                        radius={[4, 4, 0, 0]}
                        maxBarSize={36}
                      />
                      <Bar
                        dataKey="saveRate"
                        name="Kaydetme Oranı (%)"
                        fill="#2563EB"
                        radius={[4, 4, 0, 0]}
                        maxBarSize={36}
                      />
                    </>
                  )}

                  {comparisonMetric === "retention" && (
                    <>
                      <Bar
                        dataKey="hook3s"
                        name="3 sn Kanca Tutma (%)"
                        fill="#111110"
                        radius={[4, 4, 0, 0]}
                        maxBarSize={36}
                      />
                      <Bar
                        dataKey="nonFollower"
                        name="Takipçi Dışı Keşfet (%)"
                        fill="#2563EB"
                        radius={[4, 4, 0, 0]}
                        maxBarSize={36}
                      />
                    </>
                  )}

                  {comparisonMetric === "volume" && (
                    <>
                      <Bar
                        dataKey="views"
                        name="Toplam İzlenme"
                        fill="#111110"
                        radius={[4, 4, 0, 0]}
                        maxBarSize={36}
                      />
                      <Bar
                        dataKey="reach"
                        name="Toplam Erişim"
                        fill="#2563EB"
                        radius={[4, 4, 0, 0]}
                        maxBarSize={36}
                      />
                    </>
                  )}
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        {/* Secondary Chart: Multi-Dimensional Radar OR Timeline Trend */}
        <section
          aria-label="Çok boyutlu marka dengesi ve zaman trendi"
          className="xl:col-span-5 studio-glass rounded-3xl p-5 sm:p-6 flex flex-col justify-between space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-medium text-[#111318]">
                {secondaryChartMode === "radar"
                  ? "5 Eksenli Ekosistem Dengesi"
                  : "Tarihsel İzlenme Trendi"}
              </h2>
              <p className="text-xs text-[#64748B] mt-0.5">
                {secondaryChartMode === "radar"
                  ? "Öne çıkan markaların 0–100 normalize performans profili"
                  : "Yayın tarihine göre projeler arası izlenme karşılaştırması"}
              </p>
            </div>

            <div
              role="group"
              aria-label="İkincil grafik görünümü"
              className="flex items-center gap-1 p-1 bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg shrink-0"
            >
              <button
                type="button"
                onClick={() => setSecondaryChartMode("radar")}
                className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  secondaryChartMode === "radar"
                    ? "bg-[#09090B] text-white"
                    : "text-[#525866] hover:text-[#111318]"
                }`}
              >
                Radar
              </button>
              <button
                type="button"
                onClick={() => setSecondaryChartMode("timeline")}
                className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  secondaryChartMode === "timeline"
                    ? "bg-[#09090B] text-white"
                    : "text-[#525866] hover:text-[#111318]"
                }`}
              >
                Trend
              </button>
            </div>
          </div>

          <div className="h-[290px] w-full">
            {secondaryChartMode === "radar" ? (
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={radarData} outerRadius="68%">
                  <PolarGrid stroke="#E4E1DA" />
                  <PolarAngleAxis
                    dataKey="axis"
                    tick={{ fill: "#57554E", fontSize: 11 }}
                  />
                  <PolarRadiusAxis
                    angle={90}
                    domain={[0, 100]}
                    tick={{ fill: "#8A867C", fontSize: 10 }}
                    axisLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#FFFFFF",
                      border: "1px solid #E4E1DA",
                      borderRadius: "8px",
                      fontSize: "12px",
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: "11px" }} />
                  {radarProjects.map((rp, idx) => {
                    const color = SERIES_COLORS[idx % SERIES_COLORS.length];
                    return (
                      <Radar
                        key={rp.project.id}
                        name={rp.shortName}
                        dataKey={rp.project.id}
                        stroke={color}
                        fill={color}
                        fillOpacity={idx === 0 ? 0.14 : 0.08}
                        strokeWidth={2}
                      />
                    );
                  })}
                </RadarChart>
              </ResponsiveContainer>
            ) : timelineData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-[#64748B]">
                Trend grafiği için henüz performans kaydı bulunmuyor.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={timelineData}
                  margin={{ top: 8, right: 12, left: -8, bottom: 4 }}
                >
                  <CartesianGrid
                    stroke="#E4E1DA"
                    strokeDasharray="3 3"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="date"
                    tick={{ fill: "#57554E", fontSize: 11 }}
                    axisLine={{ stroke: "#E4E1DA" }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: "#76736A", fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(val: number) => formatCompactTr(val)}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#FFFFFF",
                      border: "1px solid #E4E1DA",
                      borderRadius: "8px",
                      fontSize: "12px",
                    }}
                    formatter={(value, name) => [
                      (Number(value) || 0).toLocaleString("tr-TR"),
                      String(name),
                    ]}
                  />
                  <Legend wrapperStyle={{ fontSize: "11px" }} />
                  {radarProjects.map((rp, idx) => (
                    <Line
                      key={rp.project.id}
                      type="monotone"
                      dataKey={rp.project.id}
                      name={rp.shortName}
                      stroke={SERIES_COLORS[idx % SERIES_COLORS.length]}
                      strokeWidth={2}
                      dot={{ r: 3 }}
                      activeDot={{ r: 5 }}
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>
      </div>

      {/* High-Density Editorial Brand Comparison Matrix */}
      <section
        aria-label="Aktif projeler karşılaştırma tablosu"
        className="studio-glass rounded-3xl overflow-hidden"
      >
        {/* Table Filter Toolbar */}
        <div className="px-5 py-4 border-b border-slate-900/[0.07] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Marka, hesap veya kanca ara..."
                aria-label="Projelerde ara"
                className="w-full bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg pl-8 pr-3 py-1.5 text-xs text-[#111318] placeholder:text-[#64748B] focus:outline-none focus:border-[#09090B]"
              />
            </div>

            {archivedCount > 0 && (
              <div className="flex items-center gap-1 p-1 bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg">
                {(
                  [
                    { id: "active", label: `Aktif (${allProjects.length - archivedCount})` },
                    { id: "archived", label: `Arşiv (${archivedCount})` },
                    { id: "all", label: "Tümü" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setArchiveFilter(opt.id)}
                    className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      archiveFilter === opt.id
                        ? "bg-white text-[#111318]"
                        : "text-[#525866] hover:text-[#111318]"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}

            {categories.length > 1 && (
              <div className="flex items-center gap-1 p-1 bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg overflow-x-auto">
                <button
                  type="button"
                  onClick={() => setCategoryFilter("all")}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    categoryFilter === "all"
                      ? "bg-white text-[#111318]"
                      : "text-[#525866] hover:text-[#111318]"
                  }`}
                >
                  Tümü
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      categoryFilter === cat
                        ? "bg-white text-[#111318]"
                        : "text-[#525866] hover:text-[#111318]"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <label
              htmlFor="portfolio-sort-select"
              className="text-[11px] font-mono text-[#64748B] whitespace-nowrap"
            >
              Sırala:
            </label>
            <select
              id="portfolio-sort-select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortField)}
              className="bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg px-2.5 py-1.5 text-xs text-[#111318] focus:outline-none focus:border-[#09090B]"
            >
              <option value="views">Toplam İzlenme</option>
              <option value="engagementRate">Etkileşim Oranı (%)</option>
              <option value="hook3s">3 sn Kanca Tutma (%)</option>
              <option value="scheduled">Planlı Yayın Sayısı</option>
              <option value="pending">Onay Bekleyen Taslak</option>
            </select>
          </div>
        </div>

        {/* Comparison Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F8F9FA] border-b border-slate-900/[0.07] text-[11px] font-mono text-[#64748B]">
                <th className="py-2.5 px-5 font-medium">Marka / Hesap</th>
                <th className="py-2.5 px-3 font-medium text-right">İzlenme</th>
                <th className="py-2.5 px-3 font-medium text-right">
                  Etkileşim %
                </th>
                <th className="py-2.5 px-3 font-medium text-right">
                  3 sn Kanca
                </th>
                <th className="py-2.5 px-3 font-medium text-right">Keşfet %</th>
                <th className="py-2.5 px-3 font-medium">Kazanan Kanca</th>
                <th className="py-2.5 px-3 font-medium text-right">
                  Taslak / Plan
                </th>
                <th className="py-2.5 px-5 font-medium text-right">Aksiyon</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-900/[0.06] text-xs">
              {filteredSortedRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="py-10 px-5 text-center text-[#64748B] space-y-2"
                  >
                    <p>Arama veya kategori filtresine uygun marka bulunamadı.</p>
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery("");
                        setCategoryFilter("all");
                      }}
                      className="text-xs font-medium text-[#111318] underline"
                    >
                      Filtreleri Sıfırla
                    </button>
                  </td>
                </tr>
              ) : (
                filteredSortedRows.map((row) => {
                  const isActive = row.project.id === activeProjectId;
                  const hookColor =
                    row.logCount === 0
                      ? "text-[#64748B]"
                      : row.avgHook3sPct >= 70
                        ? "text-[#15803D]"
                        : row.avgHook3sPct >= 55
                          ? "text-[#B45309]"
                          : "text-[#B91C1C]";

                  return (
                    <tr
                      key={row.project.id}
                      className={`transition-colors ${
                        isActive
                          ? "bg-[#F8F9FA]"
                          : "bg-white hover:bg-[#F8F9FA]"
                      }`}
                    >
                      <td className="py-3 px-5">
                        <div className="flex items-center gap-2.5 min-w-[180px]">
                          <span
                            className="w-2.5 h-2.5 rounded-[2px] border border-black/15 shrink-0"
                            style={{ backgroundColor: row.accentColor }}
                            aria-hidden="true"
                          />
                          <div className="min-w-0">
                            <p className="font-medium text-[#111318] truncate">
                              {row.project.name}
                              {isActive && (
                                <span className="ml-1.5 text-[10px] font-mono text-[#64748B] font-normal">
                                  · Aktif
                                </span>
                              )}
                            </p>
                            <p className="text-[11px] font-mono text-[#64748B] truncate">
                              {row.project.instagramHandle} ·{" "}
                              {row.project.category}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-3 text-right font-mono tabular-nums text-[#111318]">
                        {row.logCount > 0
                          ? formatCompactTr(row.totalViews)
                          : "—"}
                      </td>

                      <td className="py-3 px-3 text-right font-mono tabular-nums">
                        <span className="text-[#111318] font-medium">
                          {row.logCount > 0
                            ? `%${row.engagementRatePct.toFixed(1)}`
                            : "—"}
                        </span>
                        {row.logCount > 0 && (
                          <span className="block text-[10px] text-[#64748B]">
                            %{row.saveRatePct.toFixed(1)} kayıt
                          </span>
                        )}
                      </td>

                      <td
                        className={`py-3 px-3 text-right font-mono tabular-nums font-medium ${hookColor}`}
                      >
                        {row.logCount > 0
                          ? `%${row.avgHook3sPct.toFixed(1)}`
                          : "Veri yok"}
                      </td>

                      <td className="py-3 px-3 text-right font-mono tabular-nums text-[#525866]">
                        {row.logCount > 0
                          ? `%${row.avgNonFollowerPct.toFixed(1)}`
                          : "—"}
                      </td>

                      <td className="py-3 px-3 text-[#525866] max-w-[160px] truncate">
                        {row.project.feedbackSummary.winningHookType}
                      </td>

                      <td className="py-3 px-3 text-right font-mono tabular-nums">
                        <span className="text-[#B45309]">
                          {row.pendingCount}
                        </span>
                        <span className="text-[#D4D4D8] mx-1">/</span>
                        <span className="text-[#111318]">
                          {row.scheduledCount}
                        </span>
                      </td>

                      <td className="py-3 px-5 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {onArchiveProject && (
                            <button
                              type="button"
                              onClick={() =>
                                void onArchiveProject(
                                  row.project.id,
                                  !row.project.archived
                                )
                              }
                              title={
                                row.project.archived
                                  ? "Arşivden çıkar"
                                  : "Projeyi arşivle"
                              }
                              aria-label={
                                row.project.archived
                                  ? "Arşivden çıkar"
                                  : "Projeyi arşivle"
                              }
                              className="p-1.5 text-[#64748B] hover:text-[#111318] rounded-md hover:bg-[#F1F3F5] transition-colors"
                            >
                              {row.project.archived ? (
                                <ArchiveRestore className="w-3.5 h-3.5" />
                              ) : (
                                <Archive className="w-3.5 h-3.5" />
                              )}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              onLaunchCampaignForProject(row.project)
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium bg-[#F8F9FA] border border-slate-900/[0.07] text-[#111318] rounded-md hover:bg-[#F1F3F5] transition-colors whitespace-nowrap shrink-0"
                          >
                            <Layers className="w-3 h-3 text-[#525866]" />
                            <span>Kampanya</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onSelectProjectAndNavigate(
                                row.project.id,
                                "overview"
                              )
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium bg-[#09090B] text-white rounded-md hover:bg-[#1E1E22] transition-colors whitespace-nowrap shrink-0"
                          >
                            <span>Aç</span>
                            <ArrowUpRight className="w-3 h-3" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* 3-Column Ecosystem Intelligence & Quick Action Strip */}
      <section
        aria-label="Ekosistem özet içgörüleri"
        className="studio-glass rounded-3xl grid grid-cols-1 lg:grid-cols-3 divide-y lg:divide-y-0 lg:divide-x divide-slate-900/[0.06]"
      >
        <div className="p-5 flex flex-col justify-between gap-3">
          <div className="space-y-1">
            <p className="inline-flex items-center gap-1.5 text-[11px] font-mono text-[#64748B]">
              <TrendingUp className="w-3.5 h-3.5 text-[#15803D]" />
              <span>Etkileşim Lideri</span>
            </p>
            {topEngagementRow ? (
              <>
                <p className="font-display text-lg font-medium text-[#111318]">
                  {topEngagementRow.project.name} · %
                  {topEngagementRow.engagementRatePct.toFixed(1)}
                </p>
                <p className="text-xs text-[#525866]">
                  Kazanan kalıp:{" "}
                  <strong className="font-medium text-[#111318]">
                    {topEngagementRow.project.feedbackSummary.winningHookType}
                  </strong>{" "}
                  · {formatCompactTr(topEngagementRow.totalSaves)} kaydetme
                </p>
              </>
            ) : (
              <p className="text-xs text-[#64748B]">
                Henüz performans kaydı bulunmuyor.
              </p>
            )}
          </div>

          {topEngagementRow && (
            <button
              type="button"
              onClick={() =>
                onSelectProjectAndNavigate(
                  topEngagementRow.project.id,
                  "analytics"
                )
              }
              className="inline-flex items-center gap-1 text-xs font-medium text-[#111318] hover:underline whitespace-nowrap w-fit"
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>Analiz Detayını Aç</span>
            </button>
          )}
        </div>

        <div className="p-5 flex flex-col justify-between gap-3">
          <div className="space-y-1">
            <p className="inline-flex items-center gap-1.5 text-[11px] font-mono text-[#64748B]">
              <CheckSquare className="w-3.5 h-3.5 text-[#111318]" />
              <span>En Güçlü 3 sn Kanca Tutma</span>
            </p>
            {topHookRow ? (
              <>
                <p className="font-display text-lg font-medium text-[#111318]">
                  {topHookRow.project.name} · %
                  {topHookRow.avgHook3sPct.toFixed(1)}
                </p>
                <p className="text-xs text-[#525866]">
                  Ortalama izlenme süresi{" "}
                  <span className="font-mono text-[#111318] tabular-nums">
                    {topHookRow.avgWatchSec.toFixed(1)} sn
                  </span>{" "}
                  · %{topHookRow.avgNonFollowerPct.toFixed(1)} keşfet erişimi
                </p>
              </>
            ) : (
              <p className="text-xs text-[#64748B]">
                Kanca tutma verisi eklendikçe burada öne çıkar.
              </p>
            )}
          </div>

          {topHookRow && (
            <button
              type="button"
              onClick={() => onLaunchCampaignForProject(topHookRow.project)}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#111318] hover:underline whitespace-nowrap w-fit"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Bu Kalıpla Kampanya Üret</span>
            </button>
          )}
        </div>

        <div className="p-5 flex flex-col justify-between gap-3">
          <div className="space-y-1">
            <p className="inline-flex items-center gap-1.5 text-[11px] font-mono text-[#64748B]">
              <Calendar className="w-3.5 h-3.5 text-[#B45309]" />
              <span>Yayın Önceliği Gereken Marka</span>
            </p>
            {needsAttentionRow ? (
              <>
                <p className="font-display text-lg font-medium text-[#111318]">
                  {needsAttentionRow.project.name}
                </p>
                <p className="text-xs text-[#525866]">
                  <span className="font-mono text-[#111318] tabular-nums">
                    {needsAttentionRow.scheduledCount}
                  </span>{" "}
                  planlı yayın ·{" "}
                  <span className="font-mono text-[#B45309] tabular-nums">
                    {needsAttentionRow.pendingCount}
                  </span>{" "}
                  onay bekleyen taslak
                </p>
              </>
            ) : (
              <p className="text-xs text-[#64748B]">
                Tüm projeler dengeli görünüyor.
              </p>
            )}
          </div>

          {needsAttentionRow && (
            <button
              type="button"
              onClick={() =>
                needsAttentionRow.pendingCount > 0
                  ? onSelectProjectAndNavigate(
                      needsAttentionRow.project.id,
                      "approval"
                    )
                  : onLaunchCampaignForProject(needsAttentionRow.project)
              }
              className="inline-flex items-center gap-1 text-xs font-medium text-[#111318] hover:underline whitespace-nowrap w-fit"
            >
              <ArrowUpRight className="w-3.5 h-3.5" />
              <span>
                {needsAttentionRow.pendingCount > 0
                  ? "Onay Kuyruğunu İncele"
                  : "Hızlı Kampanya Üret"}
              </span>
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
