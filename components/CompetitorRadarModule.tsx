"use client";

import React, { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  PolarAngleAxis,
  PolarGrid,
  Radar,
  RadarChart as RechartsRadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowRight,
  BookmarkCheck,
  BookmarkPlus,
  ExternalLink,
  Globe,
  Hash,
  Layers,
  Loader2,
  MessageSquare,
  Radar as RadarIcon,
  Repeat,
  Search,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import type {
  ActiveSection,
  CompetitorProfile,
  ContentItem,
  PerformanceLog,
  Project,
} from "@/lib/types";
import {
  computeStudioProjectBaseline,
  safeExternalUrl,
  scanCompetitorsByProjectUrl,
  toCompetitorProfilePayload,
  type CompetitorRadarResult,
  type ScannedCompetitorAccount,
} from "@/lib/services/competitor-radar-client";

interface CompetitorRadarModuleProps {
  activeProject: Project;
  allProjects: Project[];
  allContents: ContentItem[];
  allLogs: PerformanceLog[];
  projectCompetitors: CompetitorProfile[];
  cachedScanResult?: CompetitorRadarResult | null;
  onCacheScanResult?: (result: CompetitorRadarResult) => void;
  onAddCompetitor: (
    comp: Omit<CompetitorProfile, "id" | "ownerId" | "createdAt" | "updatedAt">
  ) => Promise<void>;
  onSelectProject: (projectId: string) => void;
  onLaunchCampaign: (url: string) => void;
  onNavigate: (section: ActiveSection) => void;
}

type ComparisonMetric = "postsPerWeek" | "avgHashtagCount" | "avgEngagementPct";
type FilterMode = "all" | "high_engagement" | "high_cadence";

function parseFrequencyNumber(raw: string): number {
  const match = raw.match(/(\d+(?:[.,]\d+)?)/);
  if (!match) return 4;
  const parsed = Number(match[1].replace(",", "."));
  return Number.isFinite(parsed) && parsed > 0 ? Math.min(14, parsed) : 4;
}

function savedProfileToRow(comp: CompetitorProfile): ScannedCompetitorAccount {
  const postsPerWeek = parseFrequencyNumber(comp.postingFrequency || "4");
  return {
    brandName: comp.brandName,
    instagramHandle: comp.handle,
    websiteUrl: "",
    positioning: comp.positioning,
    postsPerWeek,
    reelsSharePct: comp.postingFrequency.toLowerCase().includes("reels") ? 70 : 55,
    carouselSharePct: 30,
    postingCadenceLabel: comp.postingFrequency || `Haftada ${postsPerWeek} gönderi`,
    peakDays: "Hafta içi akşam · Pazar",
    avgHashtagCount: 8,
    hashtagStrategyStyle: "Kayıtlı profil — canlı tarama bekleniyor",
    topHashtags: [],
    avgEngagementPct: Number(comp.avgEngagementPct) || 3.5,
    engagementStyleLabel: comp.topHookPattern || "Kısa ürün odaklı kanca",
    topHookPattern: comp.topHookPattern || "Ürün faydası odaklı açılış",
    ctaPattern: "Kaydetme ve yorum odaklı çağrı",
    communityTone: "Sektör standardı",
    aiGapSummary:
      comp.aiGapSummary ||
      "Canlı URL taraması başlatıldığında bu rakibin güncel hashtag ve etkileşim boşlukları çıkarılır.",
  };
}

export default function CompetitorRadarModule({
  activeProject,
  allProjects,
  allContents,
  allLogs,
  projectCompetitors,
  cachedScanResult = null,
  onCacheScanResult,
  onAddCompetitor,
  onSelectProject,
  onLaunchCampaign,
  onNavigate,
}: CompetitorRadarModuleProps) {
  const projectWebsiteUrl = activeProject.websiteUrl || "";
  const cachedScannedAt = cachedScanResult?.scannedAt || "";
  const [targetUrl, setTargetUrl] = useState(
    cachedScanResult?.scannedUrl || projectWebsiteUrl
  );
  const [competitorHints, setCompetitorHints] = useState("");
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [scanResult, setScanResult] = useState<CompetitorRadarResult | null>(
    cachedScanResult
  );
  const [activeMetric, setActiveMetric] = useState<ComparisonMetric>("avgEngagementPct");
  const [searchQuery, setSearchQuery] = useState("");
  const [filterMode, setFilterMode] = useState<FilterMode>("all");
  const [selectedRivalHandle, setSelectedRivalHandle] = useState<string>("avg");
  const [savingHandle, setSavingHandle] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const radarSyncKey = `${activeProject.id}|${projectWebsiteUrl}|${cachedScannedAt}`;
  const [prevRadarSyncKey, setPrevRadarSyncKey] = useState(radarSyncKey);
  if (prevRadarSyncKey !== radarSyncKey) {
    setPrevRadarSyncKey(radarSyncKey);
    if (cachedScanResult) {
      setScanResult(cachedScanResult);
      if (cachedScanResult.scannedUrl) {
        setTargetUrl(cachedScanResult.scannedUrl);
      }
    } else if (projectWebsiteUrl && !targetUrl.trim()) {
      setTargetUrl(projectWebsiteUrl);
    }
  }

  const projectContents = useMemo(
    () => allContents.filter((c) => c.projectId === activeProject.id),
    [allContents, activeProject.id]
  );

  const projectLogs = useMemo(
    () => allLogs.filter((l) => l.projectId === activeProject.id),
    [allLogs, activeProject.id]
  );

  const studioBaseline = useMemo(
    () => computeStudioProjectBaseline(activeProject, projectContents, projectLogs),
    [activeProject, projectContents, projectLogs]
  );

  const savedHandlesSet = useMemo(() => {
    const s = new Set<string>();
    for (const c of projectCompetitors) {
      s.add(c.handle.trim().toLowerCase());
    }
    return s;
  }, [projectCompetitors]);

  // Display scanned competitors if available; otherwise show project's persisted competitors
  const activeRivals = useMemo<ScannedCompetitorAccount[]>(() => {
    if (scanResult?.competitors?.length) {
      return scanResult.competitors;
    }
    return projectCompetitors.map(savedProfileToRow);
  }, [scanResult, projectCompetitors]);

  const rivalAverages = useMemo(() => {
    if (activeRivals.length === 0) {
      return {
        postsPerWeek: 0,
        avgHashtagCount: 0,
        avgEngagementPct: 0,
        reelsSharePct: 0,
      };
    }
    const len = activeRivals.length;
    return {
      postsPerWeek: Number(
        (activeRivals.reduce((a, r) => a + r.postsPerWeek, 0) / len).toFixed(1)
      ),
      avgHashtagCount: Math.round(
        activeRivals.reduce((a, r) => a + r.avgHashtagCount, 0) / len
      ),
      avgEngagementPct: Number(
        (activeRivals.reduce((a, r) => a + r.avgEngagementPct, 0) / len).toFixed(2)
      ),
      reelsSharePct: Math.round(
        activeRivals.reduce((a, r) => a + r.reelsSharePct, 0) / len
      ),
    };
  }, [activeRivals]);

  const barChartData = useMemo(() => {
    const rows = [
      {
        name: `${activeProject.name.slice(0, 14)} (Siz)`,
        isSelf: true,
        postsPerWeek: studioBaseline.postsPerWeek,
        avgHashtagCount: studioBaseline.avgHashtagCount,
        avgEngagementPct: studioBaseline.avgEngagementPct,
      },
      ...activeRivals.map((r) => ({
        name: r.brandName.slice(0, 16),
        isSelf: false,
        postsPerWeek: r.postsPerWeek,
        avgHashtagCount: r.avgHashtagCount,
        avgEngagementPct: r.avgEngagementPct,
      })),
    ];
    return rows;
  }, [activeProject.name, studioBaseline, activeRivals]);

  const focusedRival = useMemo(() => {
    if (selectedRivalHandle === "avg") return null;
    return (
      activeRivals.find((r) => r.instagramHandle === selectedRivalHandle) || null
    );
  }, [activeRivals, selectedRivalHandle]);

  const radarData = useMemo(() => {
    const rivalPosts = focusedRival ? focusedRival.postsPerWeek : rivalAverages.postsPerWeek;
    const rivalReels = focusedRival ? focusedRival.reelsSharePct : rivalAverages.reelsSharePct;
    const rivalTags = focusedRival
      ? focusedRival.avgHashtagCount
      : rivalAverages.avgHashtagCount;
    const rivalEng = focusedRival
      ? focusedRival.avgEngagementPct
      : rivalAverages.avgEngagementPct;

    return [
      {
        axis: "Yayın Sıklığı",
        studio: Math.min(100, Math.round((studioBaseline.postsPerWeek / 7) * 100)),
        rival: Math.min(100, Math.round((rivalPosts / 7) * 100)),
      },
      {
        axis: "Reels Odağı",
        studio: studioBaseline.reelsSharePct,
        rival: rivalReels,
      },
      {
        axis: "Hashtag Yoğunluğu",
        studio: Math.min(100, Math.round((studioBaseline.avgHashtagCount / 15) * 100)),
        rival: Math.min(100, Math.round((rivalTags / 15) * 100)),
      },
      {
        axis: "Etkileşim Gücü",
        studio: Math.min(100, Math.round((studioBaseline.avgEngagementPct / 10) * 100)),
        rival: Math.min(100, Math.round((rivalEng / 10) * 100)),
      },
    ];
  }, [studioBaseline, rivalAverages, focusedRival]);

  const filteredRivals = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activeRivals.filter((r) => {
      if (
        filterMode === "high_engagement" &&
        r.avgEngagementPct < studioBaseline.avgEngagementPct
      ) {
        return false;
      }
      if (filterMode === "high_cadence" && r.postsPerWeek < studioBaseline.postsPerWeek) {
        return false;
      }
      if (!q) return true;
      return (
        r.brandName.toLowerCase().includes(q) ||
        r.instagramHandle.toLowerCase().includes(q) ||
        r.positioning.toLowerCase().includes(q) ||
        r.engagementStyleLabel.toLowerCase().includes(q) ||
        r.topHashtags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [activeRivals, filterMode, searchQuery, studioBaseline]);

  const handleScan = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = targetUrl.trim();
    if (!cleaned) {
      setError("Lütfen rakip taraması başlatmak için geçerli bir proje web adresi girin.");
      return;
    }
    setScanning(true);
    setError(null);
    setSavedNotice(null);
    try {
      const result = await scanCompetitorsByProjectUrl({
        project: activeProject,
        targetUrl: cleaned,
        competitorHints,
        studioBaseline,
      });
      setScanResult(result);
      onCacheScanResult?.(result);
      setTargetUrl(result.scannedUrl);
      setSelectedRivalHandle("avg");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Rakip Instagram hesapları taranırken bir hata oluştu."
      );
    } finally {
      setScanning(false);
    }
  };

  const handleSaveCompetitor = async (rival: ScannedCompetitorAccount) => {
    const handleLower = rival.instagramHandle.trim().toLowerCase();
    if (savedHandlesSet.has(handleLower)) return;
    setSavingHandle(handleLower);
    setError(null);
    setSavedNotice(null);
    try {
      await onAddCompetitor(toCompetitorProfilePayload(activeProject.id, rival));
      setSavedNotice(`${rival.brandName} (${rival.instagramHandle}) projenin rakip radarına kaydedildi.`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Rakip hesabı kaydedilemedi."
      );
    } finally {
      setSavingHandle(null);
    }
  };

  const metricMeta: Record<
    ComparisonMetric,
    { label: string; unit: string; shortLabel: string }
  > = {
    postsPerWeek: {
      label: "Haftalık İçerik Sıklığı",
      unit: "gönderi/hafta",
      shortLabel: "İçerik Sıklığı",
    },
    avgHashtagCount: {
      label: "Ortalama Hashtag Sayısı",
      unit: "etiket/gönderi",
      shortLabel: "Hashtag Adedi",
    },
    avgEngagementPct: {
      label: "Tahmini Etkileşim Oranı",
      unit: "%",
      shortLabel: "Etkileşim %",
    },
  };

  const deltaLabel = (studioVal: number, rivalVal: number, suffix: string) => {
    if (activeRivals.length === 0) return "Rakip taraması bekleniyor";
    const diff = Number((studioVal - rivalVal).toFixed(1));
    if (diff > 0) return `Rakiplerin +${diff}${suffix} üzerinde`;
    if (diff < 0) return `Rakip ortalamasının ${diff}${suffix} altında`;
    return "Rakip ortalamasıyla dengede";
  };

  return (
    <div className="space-y-8">
      {/* Editorial Scanner Hero */}
      <section className="studio-glass-strong rounded-3xl p-6 sm:p-8 lg:p-10 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-mono text-[#64748B]">
              {activeProject.name} · {activeProject.instagramHandle} · Canlı Rakip IG Kıyaslama
            </p>
            <h1 className="font-display text-3xl sm:text-[40px] font-normal tracking-[-0.025em] leading-[1.08] text-[#111318]">
              Rakip Instagram Tarama ve Karşılaştırma
            </h1>
            <p className="text-sm text-[#525866] leading-relaxed">
              Proje URL&apos;si üzerinden aynı kategorideki rakip markaların Instagram hesaplarını
              tarayın; içerik sıklığı, hashtag stratejisi ve etkileşim tarzlarını Kare Stüdyo
              projenizle yan yana kıyaslayın.
            </p>
          </div>

          {/* Quick Project Switcher across Portfolio URLs */}
          {allProjects.length > 1 && (
            <div className="flex flex-col gap-1.5 min-w-[220px]">
              <label
                htmlFor="radar-project-select"
                className="text-xs font-medium text-[#525866]"
              >
                Kıyaslanan Kare Stüdyo Projesi
              </label>
              <select
                id="radar-project-select"
                value={activeProject.id}
                onChange={(e) => onSelectProject(e.target.value)}
                className="bg-white/90 border border-slate-900/[0.09] rounded-xl px-3.5 py-2.5 text-xs font-medium text-[#111318] focus:outline-none focus:border-[#111318] focus-visible:ring-2 focus-visible:ring-[#111318]/20"
              >
                {allProjects.map((proj) => (
                  <option key={proj.id} value={proj.id}>
                    {proj.name} ({proj.instagramHandle})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Scanner Form */}
        <form onSubmit={handleScan} className="grid grid-cols-1 lg:grid-cols-12 gap-3 pt-2">
          <div className="lg:col-span-5 relative">
            <Globe className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={targetUrl}
              onChange={(e) => {
                setTargetUrl(e.target.value);
                if (error) setError(null);
              }}
              placeholder="https://projeniz.com"
              aria-label="Rakip taraması yapılacak proje web sitesi URL'si"
              className="w-full min-h-[44px] bg-white/90 border border-slate-900/[0.09] rounded-xl pl-10 pr-4 py-2.5 text-xs sm:text-[13px] font-mono text-[#111318] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#111318] focus-visible:ring-2 focus-visible:ring-[#111318]/20"
            />
          </div>

          <div className="lg:col-span-4 relative">
            <Search className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={competitorHints}
              onChange={(e) => setCompetitorHints(e.target.value)}
              placeholder="İsteğe bağlı: rakip @hesap veya marka adı"
              aria-label="İsteğe bağlı rakip marka veya Instagram hesabı ipuçları"
              className="w-full min-h-[44px] bg-white/90 border border-slate-900/[0.09] rounded-xl pl-10 pr-4 py-2.5 text-xs sm:text-[13px] text-[#111318] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#111318] focus-visible:ring-2 focus-visible:ring-[#111318]/20"
            />
          </div>

          <div className="lg:col-span-3 flex gap-2">
            <button
              type="submit"
              disabled={scanning}
              className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs sm:text-[13px] font-medium bg-[#111318] text-white rounded-xl shadow-[0_8px_20px_-6px_rgba(15,23,42,0.35)] hover:bg-[#1E222B] disabled:opacity-60 transition-all whitespace-nowrap shrink-0 focus-visible:ring-2 focus-visible:ring-[#111318]/30"
            >
              {scanning ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Rakipler Taranıyor...</span>
                </>
              ) : (
                <>
                  <RadarIcon className="w-4 h-4" />
                  <span>Rakip IG Tara</span>
                </>
              )}
            </button>
          </div>
        </form>

        {error && (
          <div
            role="alert"
            className="px-4 py-3 text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-xl"
          >
            {error}
          </div>
        )}

        {savedNotice && (
          <div className="px-4 py-3 text-xs text-[#166534] bg-[#F0FDF4] border border-[#BBF7D0] rounded-xl">
            {savedNotice}
          </div>
        )}

        {/* Active Kare Stüdyo Project Baseline Summary Strip */}
        <div className="pt-4 border-t border-slate-900/[0.06] flex flex-wrap items-center justify-between gap-3 text-xs text-[#525866]">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <span className="font-medium text-[#111318]">
              Kare Stüdyo Baz Verisi ({activeProject.name}):
            </span>
            <span className="font-mono tabular-nums">
              {studioBaseline.postsPerWeek} gönderi/hf
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              %{studioBaseline.reelsSharePct} Reels / %{studioBaseline.carouselSharePct} Karusel
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              Ort. {studioBaseline.avgHashtagCount} hashtag
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              %{studioBaseline.avgEngagementPct} etkileşim
            </span>
          </div>
          {scanResult && (
            <span className="text-[11px] font-mono text-[#64748B] tabular-nums">
              Son canlı tarama: {scanResult.scannedAt} · {scanResult.competitors.length} rakip
            </span>
          )}
        </div>
      </section>

      {/* Loading Skeleton during active scan */}
      {scanning && (
        <div className="studio-glass rounded-3xl p-8 space-y-5">
          <div className="flex items-center gap-3 text-sm text-[#111318]">
            <Loader2 className="w-4 h-4 animate-spin shrink-0" />
            <span>
              Web ve Instagram sinyalleri taranıyor; içerik sıklığı, hashtag kullanımı ve
              etkileşim tarzları karşılaştırmalı tabloya dönüştürülüyor...
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-24 rounded-2xl bg-slate-900/[0.04]"
              />
            ))}
          </div>
        </div>
      )}

      {/* 4-Column Comparative KPI Delta Strip */}
      <section
        aria-label="Kare Stüdyo ve Rakip Ortalaması Metrik Karşılaştırması"
        className="studio-glass rounded-3xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-900/[0.06]"
      >
        <div className="p-6 sm:p-7 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-[#64748B]">
            <span>Haftalık İçerik Sıklığı</span>
            <Repeat className="w-3.5 h-3.5 text-[#94A3B8]" />
          </div>
          <div className="flex items-baseline gap-2.5">
            <span className="font-display text-3xl sm:text-[34px] font-normal text-[#111318] tabular-nums">
              {studioBaseline.postsPerWeek}
            </span>
            <span className="text-xs font-mono text-[#64748B] tabular-nums">
              vs {rivalAverages.postsPerWeek || "—"} rakip ort.
            </span>
          </div>
          <p className="text-xs text-[#525866]">
            {deltaLabel(studioBaseline.postsPerWeek, rivalAverages.postsPerWeek, " gönderi")}
          </p>
        </div>

        <div className="p-6 sm:p-7 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-[#64748B]">
            <span>Gönderi Başı Hashtag</span>
            <Hash className="w-3.5 h-3.5 text-[#94A3B8]" />
          </div>
          <div className="flex items-baseline gap-2.5">
            <span className="font-display text-3xl sm:text-[34px] font-normal text-[#111318] tabular-nums">
              {studioBaseline.avgHashtagCount}
            </span>
            <span className="text-xs font-mono text-[#64748B] tabular-nums">
              vs {rivalAverages.avgHashtagCount || "—"} rakip ort.
            </span>
          </div>
          <p className="text-xs text-[#525866]">{studioBaseline.hashtagStyleLabel}</p>
        </div>

        <div className="p-6 sm:p-7 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-[#64748B]">
            <span>Etkileşim Oranı</span>
            <TrendingUp className="w-3.5 h-3.5 text-[#94A3B8]" />
          </div>
          <div className="flex items-baseline gap-2.5">
            <span className="font-display text-3xl sm:text-[34px] font-normal text-[#111318] tabular-nums">
              %{studioBaseline.avgEngagementPct}
            </span>
            <span className="text-xs font-mono text-[#64748B] tabular-nums">
              vs %{rivalAverages.avgEngagementPct || "—"}
            </span>
          </div>
          <p
            className={`text-xs ${
              studioBaseline.avgEngagementPct >= rivalAverages.avgEngagementPct
                ? "text-[#15803D]"
                : "text-[#B45309]"
            }`}
          >
            {deltaLabel(studioBaseline.avgEngagementPct, rivalAverages.avgEngagementPct, " puan")}
          </p>
        </div>

        <div className="p-6 sm:p-7 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-[#64748B]">
            <span>Reels Format Ağırlığı</span>
            <MessageSquare className="w-3.5 h-3.5 text-[#94A3B8]" />
          </div>
          <div className="flex items-baseline gap-2.5">
            <span className="font-display text-3xl sm:text-[34px] font-normal text-[#111318] tabular-nums">
              %{studioBaseline.reelsSharePct}
            </span>
            <span className="text-xs font-mono text-[#64748B] tabular-nums">
              vs %{rivalAverages.reelsSharePct || "—"}
            </span>
          </div>
          <p className="text-xs text-[#525866] truncate">
            Kanca: {studioBaseline.winningHookType}
          </p>
        </div>
      </section>

      {/* Comparative Visualizations: Bar Chart + 4-Axis Strategy Radar */}
      {activeRivals.length > 0 ? (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
          {/* Left 7 Cols: Interactive Metric Bar Comparison */}
          <section className="xl:col-span-7 studio-glass rounded-3xl p-6 sm:p-7 flex flex-col justify-between gap-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-xl sm:text-2xl font-normal text-[#111318]">
                  {metricMeta[activeMetric].label}
                </h2>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Koyu çubuk aktif Kare Stüdyo projenizi, gri-mavi çubuklar rakipleri gösterir.
                </p>
              </div>

              <div className="flex items-center gap-1 p-1 bg-slate-900/[0.04] rounded-xl self-start sm:self-auto">
                {(Object.keys(metricMeta) as ComparisonMetric[]).map((mKey) => (
                  <button
                    key={mKey}
                    type="button"
                    onClick={() => setActiveMetric(mKey)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all whitespace-nowrap shrink-0 ${
                      activeMetric === mKey
                        ? "bg-white text-[#111318] shadow-sm"
                        : "text-[#525866] hover:text-[#111318]"
                    }`}
                  >
                    {metricMeta[mKey].shortLabel}
                  </button>
                ))}
              </div>
            </div>

            <div className="h-[270px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={barChartData}
                  margin={{ top: 10, right: 12, left: -12, bottom: 4 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="rgba(15,23,42,0.07)"
                  />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 11, fill: "#525866" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: "#64748B" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: "rgba(15,23,42,0.03)" }}
                    contentStyle={{
                      backgroundColor: "rgba(255,255,255,0.96)",
                      border: "1px solid rgba(15,23,42,0.08)",
                      borderRadius: "14px",
                      fontSize: "12px",
                      color: "#111318",
                    }}
                    formatter={(value: unknown) => [
                      `${value} ${metricMeta[activeMetric].unit}`,
                      metricMeta[activeMetric].shortLabel,
                    ]}
                  />
                  <Bar dataKey={activeMetric} radius={[8, 8, 0, 0]} maxBarSize={46}>
                    {barChartData.map((entry, idx) => (
                      <Cell
                        key={`bar-${idx}`}
                        fill={entry.isSelf ? "#111318" : "#64748B"}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* Right 5 Cols: 4-Axis Strategy Profile Radar */}
          <section className="xl:col-span-5 studio-glass rounded-3xl p-6 sm:p-7 flex flex-col justify-between gap-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-xl sm:text-2xl font-normal text-[#111318]">
                  Strateji Dengesi Radarı
                </h2>
                <p className="text-xs text-[#64748B] mt-0.5">
                  4 eksende proje ve rakip dağılımı (0–100 ölçek)
                </p>
              </div>
              <select
                aria-label="Radar grafiğinde kıyaslanacak rakip seçimi"
                value={selectedRivalHandle}
                onChange={(e) => setSelectedRivalHandle(e.target.value)}
                className="bg-white/90 border border-slate-900/[0.08] rounded-xl px-3 py-2 text-xs text-[#111318] focus:outline-none focus:border-[#111318]"
              >
                <option value="avg">Tüm Rakipler Ortalaması</option>
                {activeRivals.map((r) => (
                  <option key={r.instagramHandle} value={r.instagramHandle}>
                    {r.brandName} ({r.instagramHandle})
                  </option>
                ))}
              </select>
            </div>

            <div className="h-[250px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <RechartsRadarChart cx="50%" cy="50%" outerRadius="72%" data={radarData}>
                  <PolarGrid stroke="rgba(15,23,42,0.1)" />
                  <PolarAngleAxis
                    dataKey="axis"
                    tick={{ fontSize: 11, fill: "#525866" }}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "rgba(255,255,255,0.96)",
                      border: "1px solid rgba(15,23,42,0.08)",
                      borderRadius: "14px",
                      fontSize: "12px",
                    }}
                  />
                  <Radar
                    name={activeProject.name}
                    dataKey="studio"
                    stroke="#111318"
                    fill="#111318"
                    fillOpacity={0.22}
                    strokeWidth={2}
                  />
                  <Radar
                    name={focusedRival ? focusedRival.brandName : "Rakip Ort."}
                    dataKey="rival"
                    stroke="#2563EB"
                    fill="#2563EB"
                    fillOpacity={0.14}
                    strokeWidth={2}
                  />
                </RechartsRadarChart>
              </ResponsiveContainer>
            </div>

            <div className="flex items-center justify-center gap-6 text-xs text-[#525866] pt-1 border-t border-slate-900/[0.06]">
              <span className="inline-flex items-center gap-2">
                <span className="w-3 h-0.5 bg-[#111318] inline-block" />
                {activeProject.name}
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="w-3 h-0.5 bg-[#2563EB] inline-block" />
                {focusedRival ? focusedRival.brandName : "Rakip Ortalaması"}
              </span>
            </div>
          </section>
        </div>
      ) : (
        <section className="studio-glass rounded-3xl p-10 text-center space-y-4">
          <RadarIcon className="w-7 h-7 text-[#64748B] mx-auto" />
          <div className="space-y-1 max-w-md mx-auto">
            <h2 className="font-display text-2xl font-normal text-[#111318]">
              Henüz Karşılaştırılacak Rakip Bulunmuyor
            </h2>
            <p className="text-xs text-[#525866] leading-relaxed">
              Yukarıdaki alana proje web adresinizi yazıp &ldquo;Rakip IG Tara&rdquo; butonuna
              bastığınızda rakiplerin içerik sıklığı, hashtag stratejisi ve etkileşim tarzları
              otomatik analiz edilir.
            </p>
          </div>
        </section>
      )}

      {/* Strategic Executive Insights (After Live Scan) */}
      {scanResult && (
        <section className="studio-glass rounded-3xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-slate-900/[0.06]">
            <div className="space-y-1 max-w-3xl">
              <p className="text-xs font-mono text-[#64748B]">
                Karşılaştırmalı Yönetici Özeti
              </p>
              <p className="text-sm sm:text-[15px] text-[#111318] leading-relaxed">
                {scanResult.executiveSummary}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onLaunchCampaign(scanResult.scannedUrl)}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium bg-[#111318] text-white rounded-xl hover:bg-[#1E222B] transition-colors whitespace-nowrap shrink-0"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Karşı Kampanya Üret</span>
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-[#111318]">
                İçerik Sıklığı &amp; Format Önerisi
              </p>
              <p className="text-xs text-[#525866] leading-relaxed">
                {scanResult.cadenceRecommendation}
              </p>
            </div>
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-[#111318]">
                Hashtag Kıyaslama Notu
              </p>
              <p className="text-xs text-[#525866] leading-relaxed">
                {scanResult.hashtagBenchmarkNote}
              </p>
            </div>
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-[#111318]">
                Etkileşim Tarzı Fırsatı
              </p>
              <p className="text-xs text-[#525866] leading-relaxed">
                {scanResult.engagementOpportunity}
              </p>
            </div>
          </div>

          {scanResult.actionableCounterMoves.length > 0 && (
            <div className="pt-5 border-t border-slate-900/[0.06] space-y-3">
              <p className="text-xs font-mono text-[#64748B]">
                Önerilen 3 Karşıt Hamle
              </p>
              <ol className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {scanResult.actionableCounterMoves.map((move, idx) => (
                  <li
                    key={`move-${idx}`}
                    className="flex items-start gap-2.5 text-xs text-[#111318] leading-relaxed"
                  >
                    <span className="font-mono text-[#64748B] tabular-nums shrink-0">
                      0{idx + 1}.
                    </span>
                    <span>{move}</span>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </section>
      )}

      {/* Detailed 3-Dimension Comparative Matrix */}
      {activeRivals.length > 0 && (
        <section className="studio-glass rounded-3xl overflow-hidden">
          <div className="px-6 sm:px-8 py-6 border-b border-slate-900/[0.06] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl font-normal text-[#111318]">
                3 Boyutlu Rakip Karşılaştırma Matrisi
              </h2>
              <p className="text-xs text-[#64748B] mt-0.5">
                İçerik sıklığı, hashtag kullanımı ve etkileşim tarzı bazında detaylı analiz
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Marka, @hesap veya #etiket ara..."
                  className="w-full sm:w-56 bg-white/90 border border-slate-900/[0.08] rounded-xl pl-8 pr-3 py-2 text-xs text-[#111318] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#111318]"
                />
              </div>

              <div className="flex items-center gap-1 p-1 bg-slate-900/[0.04] rounded-xl">
                {(
                  [
                    { id: "all", label: "Tümü" },
                    { id: "high_engagement", label: "Yüksek Etkileşim" },
                    { id: "high_cadence", label: "Sık Paylaşanlar" },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFilterMode(f.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all whitespace-nowrap shrink-0 ${
                      filterMode === f.id
                        ? "bg-white text-[#111318] shadow-sm"
                        : "text-[#525866] hover:text-[#111318]"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Active Kare Stüdyo Project Reference Row */}
          <div className="px-6 sm:px-8 py-5 bg-slate-900/[0.025] border-b border-slate-900/[0.06] grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-3 space-y-1">
              <p className="text-[11px] font-mono text-[#15803D]">
                Aktif Kare Stüdyo Projesi (Referans)
              </p>
              <p className="font-display text-lg text-[#111318]">{activeProject.name}</p>
              <p className="text-xs font-mono text-[#525866]">
                {activeProject.instagramHandle} · {activeProject.category}
              </p>
            </div>

            <div className="lg:col-span-3 space-y-1">
              <p className="text-[11px] font-mono text-[#64748B]">İçerik Sıklığı</p>
              <p className="text-xs font-medium text-[#111318] tabular-nums">
                Haftada {studioBaseline.postsPerWeek} gönderi · %{studioBaseline.reelsSharePct}{" "}
                Reels / %{studioBaseline.carouselSharePct} Karusel
              </p>
              <p className="text-xs text-[#525866]">Yoğun günler: {studioBaseline.peakDaysLabel}</p>
            </div>

            <div className="lg:col-span-3 space-y-1">
              <p className="text-[11px] font-mono text-[#64748B]">Hashtag Kullanımı</p>
              <p className="text-xs font-medium text-[#111318] tabular-nums">
                Ort. {studioBaseline.avgHashtagCount} etiket · {studioBaseline.hashtagStyleLabel}
              </p>
              <p className="text-xs font-mono text-[#525866] leading-relaxed">
                {studioBaseline.topHashtags.length > 0
                  ? studioBaseline.topHashtags.join(" ")
                  : "Henüz gönderi etiketi yok"}
              </p>
            </div>

            <div className="lg:col-span-3 space-y-1">
              <p className="text-[11px] font-mono text-[#64748B]">Etkileşim Tarzı</p>
              <p className="text-xs font-medium text-[#111318] tabular-nums">
                %{studioBaseline.avgEngagementPct} etkileşim · {studioBaseline.winningHookType}
              </p>
              <p className="text-xs text-[#525866] leading-relaxed line-clamp-2">
                {studioBaseline.engagementStyleSummary}
              </p>
            </div>
          </div>

          {/* Competitor Rows */}
          {filteredRivals.length === 0 ? (
            <div className="p-10 text-center text-xs text-[#64748B]">
              Seçili filtre veya arama terimiyle eşleşen rakip bulunamadı.
            </div>
          ) : (
            <div className="divide-y divide-slate-900/[0.06]">
              {filteredRivals.map((rival) => {
                const handleKey = rival.instagramHandle.trim().toLowerCase();
                const isAlreadySaved = savedHandlesSet.has(handleKey);
                const isSavingThis = savingHandle === handleKey;
                const safeWeb = safeExternalUrl(rival.websiteUrl);

                return (
                  <article
                    key={rival.instagramHandle}
                    className="px-6 sm:px-8 py-6 space-y-4 hover:bg-white/50 transition-colors"
                  >
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                      {/* Identity */}
                      <div className="lg:col-span-3 space-y-1.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-display text-lg text-[#111318]">
                            {rival.brandName}
                          </h3>
                          {safeWeb && (
                            <a
                              href={safeWeb}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`${rival.brandName} web sitesini aç`}
                              className="text-[#64748B] hover:text-[#111318]"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          )}
                        </div>
                        <p className="text-xs font-mono text-[#525866]">
                          {rival.instagramHandle}
                        </p>
                        <p className="text-xs text-[#525866] leading-relaxed">
                          {rival.positioning}
                        </p>
                      </div>

                      {/* Cadence */}
                      <div className="lg:col-span-3 space-y-1.5">
                        <p className="text-[11px] font-mono text-[#64748B]">
                          İçerik Sıklığı &amp; Format
                        </p>
                        <p className="text-xs font-medium text-[#111318] tabular-nums">
                          {rival.postingCadenceLabel} ({rival.postsPerWeek}/hf)
                        </p>
                        <p className="text-xs font-mono text-[#525866] tabular-nums">
                          %{rival.reelsSharePct} Reels · %{rival.carouselSharePct} Karusel
                        </p>
                        <p className="text-xs text-[#64748B]">Yoğun gün: {rival.peakDays}</p>
                      </div>

                      {/* Hashtags */}
                      <div className="lg:col-span-3 space-y-1.5">
                        <p className="text-[11px] font-mono text-[#64748B]">
                          Hashtag Kullanımı
                        </p>
                        <p className="text-xs font-medium text-[#111318] tabular-nums">
                          Ort. {rival.avgHashtagCount} etiket · {rival.hashtagStrategyStyle}
                        </p>
                        <p className="text-xs font-mono text-[#525866] leading-relaxed">
                          {rival.topHashtags.length > 0
                            ? rival.topHashtags.join(" ")
                            : "Canlı tarama ile etiketler çıkarılır"}
                        </p>
                      </div>

                      {/* Engagement Style */}
                      <div className="lg:col-span-3 space-y-1.5">
                        <p className="text-[11px] font-mono text-[#64748B]">
                          Etkileşim Tarzı
                        </p>
                        <p className="text-xs font-medium text-[#111318] tabular-nums">
                          %{rival.avgEngagementPct} · {rival.engagementStyleLabel}
                        </p>
                        <p className="text-xs text-[#525866] leading-relaxed">
                          Kanca: {rival.topHookPattern}
                        </p>
                        <p className="text-xs text-[#64748B] leading-relaxed">
                          CTA: {rival.ctaPattern} · Ton: {rival.communityTone}
                        </p>
                      </div>
                    </div>

                    {/* Gap Insight + Row Actions */}
                    <div className="pt-3 border-t border-slate-900/[0.06] flex flex-col md:flex-row md:items-center justify-between gap-3">
                      <p className="text-xs text-[#525866] leading-relaxed max-w-3xl">
                        <span className="font-medium text-[#111318]">Fırsat Boşluğu:</span>{" "}
                        {rival.aiGapSummary}
                      </p>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setSelectedRivalHandle(rival.instagramHandle)}
                          className="px-3 py-2 text-xs font-medium text-[#525866] hover:text-[#111318] rounded-xl hover:bg-white/80 transition-colors whitespace-nowrap shrink-0"
                        >
                          Radarda Kıyasla
                        </button>
                        <button
                          type="button"
                          onClick={() => onNavigate("hashtags")}
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white/85 border border-slate-900/[0.08] text-[#111318] rounded-xl hover:bg-white transition-colors whitespace-nowrap shrink-0"
                        >
                          <Hash className="w-3.5 h-3.5 text-[#64748B]" />
                          <span>Etiket Stratejisi</span>
                        </button>
                        <button
                          type="button"
                          disabled={isAlreadySaved || isSavingThis}
                          onClick={() => handleSaveCompetitor(rival)}
                          className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-xl transition-colors whitespace-nowrap shrink-0 ${
                            isAlreadySaved
                              ? "bg-slate-900/[0.04] text-[#15803D]"
                              : "bg-[#111318] text-white hover:bg-[#1E222B]"
                          }`}
                        >
                          {isSavingThis ? (
                            <>
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              <span>Kaydediliyor...</span>
                            </>
                          ) : isAlreadySaved ? (
                            <>
                              <BookmarkCheck className="w-3.5 h-3.5" />
                              <span>Rakiplerde Kayıtlı</span>
                            </>
                          ) : (
                            <>
                              <BookmarkPlus className="w-3.5 h-3.5" />
                              <span>Rakiplere Kaydet</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* Grounding Sources Footer */}
          {scanResult?.sources && scanResult.sources.length > 0 && (
            <div className="px-6 sm:px-8 py-4 border-t border-slate-900/[0.06] bg-white/40 flex flex-wrap items-center justify-between gap-3 text-[11px] text-[#64748B]">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="inline-flex items-center gap-1 font-mono text-[#525866]">
                  <Sparkles className="w-3 h-3" />
                  Canlı Arama Kaynakları:
                </span>
                {scanResult.sources.map((src) => (
                  <a
                    key={src.uri}
                    href={src.uri}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 hover:text-[#111318] hover:underline"
                  >
                    <span className="truncate max-w-[180px]">{src.title}</span>
                    <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                  </a>
                ))}
              </div>
              <button
                type="button"
                onClick={() => onLaunchCampaign(scanResult.scannedUrl)}
                className="inline-flex items-center gap-1 font-medium text-[#111318] hover:underline whitespace-nowrap shrink-0"
              >
                <span>Kampanya Motoruna Geç</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
