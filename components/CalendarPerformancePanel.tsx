"use client";

import React, { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowUpRight,
  BarChart3,
  ChevronDown,
  ChevronUp,
  Eye,
  Heart,
  Loader2,
  Plus,
  RefreshCw,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import type {
  ContentFormat,
  ContentItem,
  PerformanceLog,
  Project,
  TrendRadarBrief,
} from "@/lib/types";
import { clampNum, clampStr } from "@/lib/types";
import { buildCalendarPerformanceSummary } from "@/lib/calendar-performance";

interface CalendarPerformancePanelProps {
  activeProject: Project;
  scope: "project" | "all";
  contents: ContentItem[];
  logs: PerformanceLog[];
  selectedItem: ContentItem | null;
  trendBrief: TrendRadarBrief | null;
  onCacheTrendBrief: (brief: TrendRadarBrief) => void;
  onNavigateTrendRadar?: () => void;
  onSelectCalendarItem?: (contentId: string) => void;
  onAddPerformanceLog?: (
    log: Omit<PerformanceLog, "id" | "ownerId" | "createdAt">
  ) => Promise<void>;
}

export default function CalendarPerformancePanel({
  activeProject,
  scope,
  contents,
  logs,
  selectedItem,
  trendBrief,
  onCacheTrendBrief,
  onNavigateTrendRadar,
  onSelectCalendarItem,
  onAddPerformanceLog,
}: CalendarPerformancePanelProps) {
  const [expanded, setExpanded] = useState(true);
  const [formatFilter, setFormatFilter] = useState<ContentFormat | "all">("all");
  const [comparisonView, setComparisonView] = useState<"trend" | "format">("trend");
  const [fetchingTrend, setFetchingTrend] = useState(false);
  const [trendError, setTrendError] = useState<string | null>(null);

  // Quick log entry modal/drawer inline
  const [showQuickLog, setShowQuickLog] = useState(false);
  const [savingLog, setSavingLog] = useState(false);
  const [quickTitle, setQuickTitle] = useState("");
  const [quickFormat, setQuickFormat] = useState<ContentFormat>("reels");
  const [quickDate, setQuickDate] = useState(new Date().toISOString().slice(0, 10));
  const [quickViews, setQuickViews] = useState("24800");
  const [quickReach, setQuickReach] = useState("20900");
  const [quickLikes, setQuickLikes] = useState("1420");
  const [quickSaves, setQuickSaves] = useState("780");
  const [quickShares, setQuickShares] = useState("310");
  const [quickComments, setQuickComments] = useState("52");
  const [quickHook3s, setQuickHook3s] = useState("74");
  const [quickNonFollower, setQuickNonFollower] = useState("66");

  const scopedLogs = useMemo(
    () =>
      scope === "project"
        ? logs.filter((l) => l.projectId === activeProject.id)
        : logs,
    [scope, logs, activeProject.id]
  );

  const summary = useMemo(
    () =>
      buildCalendarPerformanceSummary({
        logs: scopedLogs,
        contents,
        activeProject,
        trendBrief,
        formatFilter,
      }),
    [scopedLogs, contents, activeProject, trendBrief, formatFilter]
  );

  const handleFetchLiveTrend = async () => {
    setFetchingTrend(true);
    setTrendError(null);
    try {
      const res = await fetch("/api/ai/trend-radar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectName: activeProject.name,
          sectorId: activeProject.sectorId,
          category: activeProject.category,
          productSummary: activeProject.productSummary,
          audienceSegment: activeProject.audienceProfile?.segment,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Trend Radar verileri çekilemedi.");
      }
      onCacheTrendBrief(json.data as TrendRadarBrief);
    } catch (err) {
      setTrendError(
        err instanceof Error ? err.message : "Canlı Trend Radar bağlantısı başarısız."
      );
    } finally {
      setFetchingTrend(false);
    }
  };

  const openQuickLogForSelected = () => {
    if (selectedItem) {
      setQuickTitle(selectedItem.title);
      setQuickFormat(selectedItem.type);
      const isoDate = selectedItem.scheduledAt?.slice(0, 10);
      if (isoDate && /^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
        setQuickDate(isoDate);
      }
    }
    setShowQuickLog((prev) => !prev);
  };

  const handleSaveQuickLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onAddPerformanceLog || !quickTitle.trim()) return;
    setSavingLog(true);
    try {
      await onAddPerformanceLog({
        projectId: selectedItem?.projectId || activeProject.id,
        contentId:
          selectedItem && selectedItem.title === quickTitle.trim()
            ? selectedItem.id
            : "",
        contentTitle: clampStr(quickTitle, 140),
        format: quickFormat,
        hookType: clampStr(
          selectedItem?.hookType || activeProject.feedbackSummary.winningHookType,
          80
        ),
        publishedDate: clampStr(quickDate, 30),
        publishedHour:
          selectedItem?.scheduledAt?.split("T")[1]?.slice(0, 5) ||
          activeProject.feedbackSummary.bestHours?.[0] ||
          "19:30",
        views: clampNum(Number(quickViews), 0, 100000000),
        reach: clampNum(Number(quickReach), 0, 100000000),
        nonFollowerReachPct: clampNum(Number(quickNonFollower), 0, 100),
        hookRetention3sPct: clampNum(Number(quickHook3s), 0, 100),
        avgWatchSec: 17.5,
        likes: clampNum(Number(quickLikes), 0, 100000000),
        saves: clampNum(Number(quickSaves), 0, 100000000),
        shares: clampNum(Number(quickShares), 0, 100000000),
        comments: clampNum(Number(quickComments), 0, 100000000),
      });
      setShowQuickLog(false);
      setQuickTitle("");
    } finally {
      setSavingLog(false);
    }
  };

  return (
    <section className="studio-glass rounded-3xl overflow-hidden">
      {/* Header Strip */}
      <div className="px-6 py-4 border-b border-slate-900/[0.06] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-[#64748B]">
            <BarChart3 className="w-3.5 h-3.5 text-[#111318]" />
            <span>
              {scope === "project" ? activeProject.name : "Tüm Portföy"} ·{" "}
              {summary.sectorLabel}
            </span>
            <span aria-hidden="true">·</span>
            <span
              className={
                summary.hasLiveTrendBrief ? "text-[#15803D]" : "text-[#B45309]"
              }
            >
              {summary.hasLiveTrendBrief
                ? `Canlı Trend Radar bağlı (${trendBrief?.weekLabel})`
                : "Sektör referans modu"}
            </span>
          </div>
          <h2 className="font-display text-xl font-medium text-[#111318]">
            Takvim Performans ve Trend Radar Karşılaştırması
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Format Filter */}
          <div className="flex items-center gap-1 p-1 bg-[#F1F3F5] border border-slate-900/[0.07] rounded-xl">
            {(
              [
                { id: "all", label: "Tümü" },
                { id: "reels", label: "Reels" },
                { id: "carousel", label: "Karusel" },
                { id: "post", label: "Gönderi" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFormatFilter(opt.id)}
                className={`px-2.5 py-1 text-[11px] font-medium rounded-lg transition-colors whitespace-nowrap ${
                  formatFilter === opt.id
                    ? "bg-white text-[#111318] shadow-[0_1px_2px_rgba(15,23,42,0.06)]"
                    : "text-[#525866] hover:text-[#111318]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleFetchLiveTrend}
            disabled={fetchingTrend}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white/90 border border-slate-900/[0.08] text-[#111318] rounded-xl hover:bg-white disabled:opacity-60 transition-colors whitespace-nowrap"
          >
            {fetchingTrend ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5" />
            )}
            <span>
              {summary.hasLiveTrendBrief
                ? "Trend Verisini Yenile"
                : "Canlı Trend Radar Çek"}
            </span>
          </button>

          {onAddPerformanceLog && (
            <button
              type="button"
              onClick={openQuickLogForSelected}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#111318] text-white rounded-xl hover:bg-[#1E222B] transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Performans Gir</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-label={expanded ? "Performans panelini daralt" : "Performans panelini aç"}
            className="p-1.5 text-[#525866] hover:text-[#111318] rounded-lg hover:bg-white/80"
          >
            {expanded ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="p-6 space-y-6">
          {trendError && (
            <div className="px-4 py-3 text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-xl">
              {trendError}
            </div>
          )}

          {/* Quick Inline Performance Entry Form */}
          {showQuickLog && onAddPerformanceLog && (
            <form
              onSubmit={handleSaveQuickLog}
              className="bg-[#F8F9FA] border border-slate-900/[0.08] rounded-2xl p-4 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-[#111318]">
                  Takvim İçeriği İçin Hızlı Performans Kaydı
                </p>
                <button
                  type="button"
                  onClick={() => setShowQuickLog(false)}
                  className="text-xs text-[#64748B] hover:text-[#111318]"
                >
                  Kapat
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <input
                  type="text"
                  required
                  value={quickTitle}
                  onChange={(e) => setQuickTitle(e.target.value)}
                  placeholder="İçerik başlığı..."
                  className="sm:col-span-2 px-3 py-2 text-xs bg-white border border-slate-900/[0.08] rounded-xl"
                />
                <select
                  value={quickFormat}
                  onChange={(e) => setQuickFormat(e.target.value as ContentFormat)}
                  className="px-3 py-2 text-xs bg-white border border-slate-900/[0.08] rounded-xl"
                >
                  <option value="reels">Reels</option>
                  <option value="carousel">Karusel</option>
                  <option value="post">Gönderi</option>
                </select>
                <input
                  type="date"
                  value={quickDate}
                  onChange={(e) => setQuickDate(e.target.value)}
                  className="px-3 py-2 text-xs font-mono bg-white border border-slate-900/[0.08] rounded-xl"
                />
                <label className="text-[11px] text-[#525866] space-y-1">
                  <span>İzlenme</span>
                  <input
                    type="number"
                    min={0}
                    value={quickViews}
                    onChange={(e) => setQuickViews(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs font-mono bg-white border border-slate-900/[0.08] rounded-lg"
                  />
                </label>
                <label className="text-[11px] text-[#525866] space-y-1">
                  <span>Erişim</span>
                  <input
                    type="number"
                    min={0}
                    value={quickReach}
                    onChange={(e) => setQuickReach(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs font-mono bg-white border border-slate-900/[0.08] rounded-lg"
                  />
                </label>
                <label className="text-[11px] text-[#525866] space-y-1">
                  <span>Beğeni / Kaydetme / Paylaşım / Yorum</span>
                  <div className="grid grid-cols-4 gap-1">
                    <input
                      type="number"
                      min={0}
                      value={quickLikes}
                      onChange={(e) => setQuickLikes(e.target.value)}
                      title="Beğeni"
                      className="px-1.5 py-1.5 text-[11px] font-mono bg-white border border-slate-900/[0.08] rounded-lg"
                    />
                    <input
                      type="number"
                      min={0}
                      value={quickSaves}
                      onChange={(e) => setQuickSaves(e.target.value)}
                      title="Kaydetme"
                      className="px-1.5 py-1.5 text-[11px] font-mono bg-white border border-slate-900/[0.08] rounded-lg"
                    />
                    <input
                      type="number"
                      min={0}
                      value={quickShares}
                      onChange={(e) => setQuickShares(e.target.value)}
                      title="Paylaşım"
                      className="px-1.5 py-1.5 text-[11px] font-mono bg-white border border-slate-900/[0.08] rounded-lg"
                    />
                    <input
                      type="number"
                      min={0}
                      value={quickComments}
                      onChange={(e) => setQuickComments(e.target.value)}
                      title="Yorum"
                      className="px-1.5 py-1.5 text-[11px] font-mono bg-white border border-slate-900/[0.08] rounded-lg"
                    />
                  </div>
                </label>
                <label className="text-[11px] text-[#525866] space-y-1">
                  <span>3sn Tutma % / Keşfet %</span>
                  <div className="grid grid-cols-2 gap-1.5">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={quickHook3s}
                      onChange={(e) => setQuickHook3s(e.target.value)}
                      className="px-2 py-1.5 text-xs font-mono bg-white border border-slate-900/[0.08] rounded-lg"
                    />
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={quickNonFollower}
                      onChange={(e) => setQuickNonFollower(e.target.value)}
                      className="px-2 py-1.5 text-xs font-mono bg-white border border-slate-900/[0.08] rounded-lg"
                    />
                  </div>
                </label>
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={savingLog}
                  className="px-4 py-2 text-xs font-medium bg-[#111318] text-white rounded-xl hover:bg-[#1E222B] disabled:opacity-60"
                >
                  {savingLog ? "Kaydediliyor..." : "Grafiğe Ekle"}
                </button>
              </div>
            </form>
          )}

          {/* KPI Summary Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white/85 border border-slate-900/[0.07] rounded-2xl p-4 space-y-1.5">
              <p className="text-[11px] font-medium text-[#64748B] flex items-center gap-1.5">
                <Eye className="w-3.5 h-3.5" />
                <span>Toplam İzlenme</span>
              </p>
              <p className="font-mono text-2xl font-semibold text-[#111318] tabular-nums">
                {summary.totalViews.toLocaleString("tr-TR")}
              </p>
              <p className="text-[11px] font-mono text-[#525866] tabular-nums">
                Ort. {summary.avgViews.toLocaleString("tr-TR")} / içerik
              </p>
            </div>

            <div className="bg-white/85 border border-slate-900/[0.07] rounded-2xl p-4 space-y-1.5">
              <p className="text-[11px] font-medium text-[#64748B] flex items-center gap-1.5">
                <Heart className="w-3.5 h-3.5" />
                <span>Ort. Etkileşim Oranı</span>
              </p>
              <p className="font-mono text-2xl font-semibold text-[#111318] tabular-nums">
                %{summary.avgEngagementRatePct.toFixed(2)}
              </p>
              <p className="text-[11px] font-mono text-[#525866] tabular-nums">
                Kaydetme oranı %{summary.avgSaveRatePct.toFixed(2)}
              </p>
            </div>

            <div className="bg-white/85 border border-slate-900/[0.07] rounded-2xl p-4 space-y-1.5">
              <p className="text-[11px] font-medium text-[#64748B] flex items-center gap-1.5">
                <TrendingUp className="w-3.5 h-3.5 text-[#C85A32]" />
                <span>Trend Radar Farkı</span>
              </p>
              <p className="font-mono text-2xl font-semibold text-[#111318] tabular-nums">
                {summary.trendEngagementLiftPct !== null
                  ? `${summary.trendEngagementLiftPct >= 0 ? "+" : ""}%${summary.trendEngagementLiftPct}`
                  : `${summary.trendAlignedCount}/${summary.rows.length}`}
              </p>
              <p className="text-[11px] font-mono text-[#525866] tabular-nums">
                {summary.trendViewsLiftPct !== null
                  ? `İzlenme farkı ${summary.trendViewsLiftPct >= 0 ? "+" : ""}%${summary.trendViewsLiftPct}`
                  : `${summary.trendAlignedCount} trend uyumlu içerik`}
              </p>
            </div>

            <div className="bg-white/85 border border-slate-900/[0.07] rounded-2xl p-4 space-y-1.5">
              <p className="text-[11px] font-medium text-[#64748B] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                <span>3 sn Kanca Tutma</span>
              </p>
              <p className="font-mono text-2xl font-semibold text-[#111318] tabular-nums">
                %{summary.avgHook3sPct.toFixed(1)}
              </p>
              <p className="text-[11px] font-mono text-[#525866] tabular-nums">
                {summary.rows.length} kayıtlı içerik analizi
              </p>
            </div>
          </div>

          {summary.rows.length === 0 ? (
            <div className="bg-[#F8F9FA] border border-slate-900/[0.07] rounded-2xl p-8 text-center space-y-2">
              <p className="text-sm font-medium text-[#111318]">
                Bu filtre için henüz performans kaydı bulunmuyor.
              </p>
              <p className="text-xs text-[#525866] max-w-md mx-auto">
                Yukarıdaki &ldquo;Performans Gir&rdquo; butonuyla yayınlanan içeriklerinizin
                izlenme ve etkileşim sayılarını eklediğinizde Trend Radar karşılaştırma
                grafikleri anında oluşacaktır.
              </p>
            </div>
          ) : (
            <>
              {/* 2 Comparative Recharts Visualizations */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
                {/* Chart 1: Views & Engagement Rate Over Calendar Dates */}
                <div className="xl:col-span-7 bg-white/85 border border-slate-900/[0.07] rounded-2xl p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-[#111318]">
                        İzlenme Sayıları ve Etkileşim Oranı (%)
                      </h3>
                      <p className="text-[11px] text-[#64748B]">
                        Yayın tarihlerine göre izlenme hacmi (sütun) ve etkileşim oranı (çizgi)
                      </p>
                    </div>
                    <span className="text-[11px] font-mono text-[#525866] tabular-nums">
                      {summary.timelineData.length} yayın
                    </span>
                  </div>

                  <div className="h-[250px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart
                        data={summary.timelineData}
                        margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
                      >
                        <CartesianGrid
                          strokeDasharray="3 3"
                          stroke="rgba(15,23,42,0.08)"
                          vertical={false}
                        />
                        <XAxis
                          dataKey="dateLabel"
                          tick={{ fontSize: 11, fill: "#64748B" }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <YAxis
                          yAxisId="left"
                          tick={{ fontSize: 11, fill: "#64748B" }}
                          axisLine={false}
                          tickLine={false}
                          tickFormatter={(v: number) =>
                            v >= 1000 ? `${Math.round(v / 1000)}k` : String(v)
                          }
                        />
                        <YAxis
                          yAxisId="right"
                          orientation="right"
                          tick={{ fontSize: 11, fill: "#C85A32" }}
                          axisLine={false}
                          tickLine={false}
                          tickFormatter={(v: number) => `%${v}`}
                        />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: "#111318",
                            border: "none",
                            borderRadius: "12px",
                            color: "#FFFFFF",
                            fontSize: "12px",
                          }}
                          formatter={(value: unknown, name: unknown) => {
                            const num = Number(value) || 0;
                            if (name === "etkilesimOrani") {
                              return [`%${num.toFixed(2)}`, "Etkileşim Oranı"];
                            }
                            return [num.toLocaleString("tr-TR"), "İzlenme"];
                          }}
                          labelFormatter={(label: unknown, payload: ReadonlyArray<{ payload?: { title?: string } }>) => {
                            const firstTitle = payload?.[0]?.payload?.title;
                            return firstTitle
                              ? `${String(label)} · ${firstTitle}`
                              : String(label);
                          }}
                        />
                        <Legend
                          wrapperStyle={{ fontSize: "11px" }}
                          formatter={(value: string) =>
                            value === "izlenme" ? "İzlenme" : "Etkileşim Oranı (%)"
                          }
                        />
                        <Bar
                          yAxisId="left"
                          dataKey="izlenme"
                          fill="#111318"
                          radius={[6, 6, 0, 0]}
                          maxBarSize={36}
                        />
                        <Line
                          yAxisId="right"
                          type="monotone"
                          dataKey="etkilesimOrani"
                          stroke="#C85A32"
                          strokeWidth={2.5}
                          dot={{ r: 4, fill: "#C85A32", strokeWidth: 0 }}
                          activeDot={{ r: 6 }}
                        />
                      </ComposedChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Chart 2: Trend Radar Comparative Success Chart */}
                <div className="xl:col-span-5 bg-white/85 border border-slate-900/[0.07] rounded-2xl p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-[#111318]">
                        Trend Radar Karşılaştırmalı Başarı
                      </h3>
                      <p className="text-[11px] text-[#64748B]">
                        {comparisonView === "trend"
                          ? "Trend uyumlu içerikleriniz vs standart içerikler vs sektör hedefi"
                          : "Formatlara göre ortalama etkileşim oranı ve izlenme"}
                      </p>
                    </div>

                    <div className="flex items-center gap-1 p-0.5 bg-[#F1F3F5] rounded-lg">
                      <button
                        type="button"
                        onClick={() => setComparisonView("trend")}
                        className={`px-2 py-1 text-[10px] font-medium rounded-md ${
                          comparisonView === "trend"
                            ? "bg-white text-[#111318]"
                            : "text-[#525866]"
                        }`}
                      >
                        Trend vs Standart
                      </button>
                      <button
                        type="button"
                        onClick={() => setComparisonView("format")}
                        className={`px-2 py-1 text-[10px] font-medium rounded-md ${
                          comparisonView === "format"
                            ? "bg-white text-[#111318]"
                            : "text-[#525866]"
                        }`}
                      >
                        Format Bazlı
                      </button>
                    </div>
                  </div>

                  <div className="h-[250px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      {comparisonView === "trend" ? (
                        <BarChart
                          data={summary.trendComparisonData}
                          margin={{ top: 8, right: 8, left: -18, bottom: 0 }}
                        >
                          <CartesianGrid
                            strokeDasharray="3 3"
                            stroke="rgba(15,23,42,0.08)"
                            vertical={false}
                          />
                          <XAxis
                            dataKey="metric"
                            tick={{ fontSize: 11, fill: "#64748B" }}
                            axisLine={false}
                            tickLine={false}
                          />
                          <YAxis
                            tick={{ fontSize: 11, fill: "#64748B" }}
                            axisLine={false}
                            tickLine={false}
                          />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: "#111318",
                              border: "none",
                              borderRadius: "12px",
                              color: "#FFFFFF",
                              fontSize: "12px",
                            }}
                          />
                          <Legend
                            wrapperStyle={{ fontSize: "11px" }}
                            formatter={(val: string) =>
                              val === "trendUyumlu"
                                ? "Trend Uyumlu"
                                : val === "standart"
                                  ? "Standart"
                                  : "Trend Radar Hedefi"
                            }
                          />
                          <Bar
                            dataKey="trendUyumlu"
                            fill="#111318"
                            radius={[5, 5, 0, 0]}
                            maxBarSize={20}
                          />
                          <Bar
                            dataKey="standart"
                            fill="#94A3B8"
                            radius={[5, 5, 0, 0]}
                            maxBarSize={20}
                          />
                          <Bar
                            dataKey="trendRadarHedef"
                            fill="#C85A32"
                            radius={[5, 5, 0, 0]}
                            maxBarSize={20}
                          />
                        </BarChart>
                      ) : (
                        <BarChart
                          data={summary.formatComparisonData}
                          margin={{ top: 8, right: 8, left: -14, bottom: 0 }}
                        >
                          <CartesianGrid
                            strokeDasharray="3 3"
                            stroke="rgba(15,23,42,0.08)"
                            vertical={false}
                          />
                          <XAxis
                            dataKey="format"
                            tick={{ fontSize: 11, fill: "#64748B" }}
                            axisLine={false}
                            tickLine={false}
                          />
                          <YAxis
                            tick={{ fontSize: 11, fill: "#64748B" }}
                            axisLine={false}
                            tickLine={false}
                            tickFormatter={(v: number) => `%${v}`}
                          />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: "#111318",
                              border: "none",
                              borderRadius: "12px",
                              color: "#FFFFFF",
                              fontSize: "12px",
                            }}
                            formatter={(value: unknown, name: unknown) => {
                              const num = Number(value) || 0;
                              if (name === "ortEtkilesim") {
                                return [`%${num.toFixed(2)}`, "Ort. Etkileşim"];
                              }
                              return [num.toLocaleString("tr-TR"), "Ort. İzlenme"];
                            }}
                          />
                          <Bar
                            dataKey="ortEtkilesim"
                            fill="#111318"
                            radius={[6, 6, 0, 0]}
                            maxBarSize={36}
                          />
                        </BarChart>
                      )}
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              {/* Compact Content Performance Breakdown Table */}
              <div className="bg-white/85 border border-slate-900/[0.07] rounded-2xl overflow-hidden">
                <div className="px-5 py-3 border-b border-slate-900/[0.06] flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold text-[#111318]">
                    İçerik Bazlı İzlenme, Etkileşim ve Trend Radar Uyum Tablosu
                  </h3>
                  {onNavigateTrendRadar && (
                    <button
                      type="button"
                      onClick={onNavigateTrendRadar}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[#111318] hover:underline"
                    >
                      <span>Trend Radar Sekmesini Aç</span>
                      <ArrowUpRight className="w-3 h-3" />
                    </button>
                  )}
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-900/[0.06] text-[11px] font-mono text-[#64748B]">
                        <th className="py-2.5 px-4 font-medium">İçerik &amp; Tarih</th>
                        <th className="py-2.5 px-3 font-medium">Format</th>
                        <th className="py-2.5 px-3 font-medium text-right">İzlenme</th>
                        <th className="py-2.5 px-3 font-medium text-right">Etkileşim</th>
                        <th className="py-2.5 px-3 font-medium text-right">3sn Tutma</th>
                        <th className="py-2.5 px-4 font-medium text-right">
                          Trend Radar Uyumu
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-900/[0.05]">
                      {summary.rows.slice(0, 8).map((row) => (
                        <tr
                          key={row.id}
                          onClick={() => {
                            if (row.contentId && onSelectCalendarItem) {
                              onSelectCalendarItem(row.contentId);
                            }
                          }}
                          className={
                            row.contentId && onSelectCalendarItem
                              ? "hover:bg-[#F8F9FA] cursor-pointer transition-colors"
                              : "hover:bg-[#F8F9FA]/60 transition-colors"
                          }
                        >
                          <td className="py-2.5 px-4 max-w-[260px]">
                            <p className="font-medium text-[#111318] truncate">
                              {row.title}
                            </p>
                            <p className="text-[11px] font-mono text-[#64748B] tabular-nums">
                              {row.publishedDate} · {row.publishedHour}
                              {row.matchedTrendSignals.length > 0 && (
                                <> · {row.matchedTrendSignals[0]}</>
                              )}
                            </p>
                          </td>
                          <td className="py-2.5 px-3 font-mono text-[11px] text-[#525866]">
                            {row.format === "reels"
                              ? "Reels"
                              : row.format === "carousel"
                                ? "Karusel"
                                : "Gönderi"}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-right text-[#111318] tabular-nums">
                            {row.views.toLocaleString("tr-TR")}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-right font-medium text-[#111318] tabular-nums">
                            %{row.engagementRatePct.toFixed(2)}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-right text-[#525866] tabular-nums">
                            %{row.hookRetention3sPct.toFixed(0)}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                            <span
                              className={
                                row.isTrendAligned
                                  ? "text-[#15803D] font-semibold"
                                  : "text-[#64748B]"
                              }
                            >
                              {row.trendAlignmentScore}/100
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
}
