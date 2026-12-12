"use client";

import React, { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { motion, AnimatePresence } from "motion/react";
import {
  ArrowRight,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Film,
  Globe,
  Image as ImageIcon,
  Layers,
  Mic,
  Pause,
  Play,
  Plus,
  Radar,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Sparkles,
  TrendingUp,
  Volume2,
} from "lucide-react";
import type {
  ActiveSection,
  ContentItem,
  ContentStatus,
  PerformanceLog,
  Project,
  WeeklyRecommendation,
} from "@/lib/types";
import { computeProjectPipelineSummary } from "@/lib/project-pipeline";
import ProjectPipelineSummaryPanel, {
  ProjectStatusPill,
} from "@/components/ProjectPipelineSummaryPanel";

interface OverviewModuleProps {
  activeProject: Project;
  allProjects: Project[];
  projectContents: ContentItem[];
  allContents: ContentItem[];
  projectLogs: PerformanceLog[];
  onNavigate: (section: ActiveSection) => void;
  onSelectProject: (projectId: string) => void;
  onOpenNewProject: () => void;
  onStartFromRecommendation: (rec: WeeklyRecommendation) => void;
  onStartFromUrl: (url: string) => void;
  onRunFeedbackLoop: () => Promise<void>;
  runningFeedback: boolean;
}

type DraftFilter = "all" | "pending" | "approved" | "reels";

interface StageScenePreview {
  id: string;
  sceneNumber: number;
  durationSec: number;
  shotType: string;
  onScreenText: string;
  voiceoverLine: string;
}

interface StageReelSlide {
  id: string;
  title: string;
  handle: string;
  formatLabel: string;
  statusLabel: string;
  statusColorClass: string;
  hook: string;
  voiceLabel: string;
  imageUrl: string;
  isLocalStatic: boolean;
  totalDurationSec: number;
  qualityScore?: number;
  targetSection: ActiveSection;
  scenes: StageScenePreview[];
}

const STATUS_TEXT: Record<ContentStatus, { label: string; colorClass: string }> = {
  pending_approval: { label: "Onay Bekliyor", colorClass: "text-[#B45309]" },
  revision_requested: { label: "Revize İstendi", colorClass: "text-[#B45309]" },
  approved: { label: "Onaylandı", colorClass: "text-[#15803D]" },
  scheduled: { label: "Planlandı", colorClass: "text-[#1D4ED8]" },
  published: { label: "Yayında", colorClass: "text-[#15803D]" },
  rejected: { label: "Reddedildi", colorClass: "text-[#B91C1C]" },
};

const FALLBACK_DAYLIGHT_FRAMES = [
  "/images/vertical_reels_atelier.jpg",
  "/images/vertical_reels_botanical.jpg",
  "/images/editorial_daylight_gallery.jpg",
];

function cleanDomain(url?: string): string {
  if (!url) return "";
  try {
    const normalized = /^https?:\/\//i.test(url) ? url : `https://${url}`;
    return new URL(normalized).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

function formatScheduledLabel(raw?: string, fallback?: string): {
  dateLabel: string;
  timeLabel: string;
} {
  if (!raw) {
    return { dateLabel: fallback || "Saat bekleniyor", timeLabel: "" };
  }
  const [datePart, timePart] = raw.split("T");
  try {
    const dt = new Date(`${datePart}T12:00:00`);
    const formatted = dt.toLocaleDateString("tr-TR", {
      day: "2-digit",
      month: "short",
      weekday: "short",
    });
    return { dateLabel: formatted, timeLabel: timePart?.slice(0, 5) || "" };
  } catch {
    return { dateLabel: datePart, timeLabel: timePart?.slice(0, 5) || "" };
  }
}

export default function OverviewModule({
  activeProject,
  allProjects,
  projectContents,
  allContents,
  projectLogs,
  onNavigate,
  onSelectProject,
  onOpenNewProject,
  onStartFromRecommendation,
  onStartFromUrl,
  onRunFeedbackLoop,
  runningFeedback,
}: OverviewModuleProps) {
  const [scope, setScope] = useState<"project" | "all">("project");
  const [draftFilter, setDraftFilter] = useState<DraftFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");

  // Sync quickUrl cleanly with activeProject without synchronous setState inside useEffect
  const projectSyncKey = `${activeProject.id}::${activeProject.websiteUrl || ""}`;
  const [prevProjectSyncKey, setPrevProjectSyncKey] = useState(projectSyncKey);
  const [quickUrl, setQuickUrl] = useState(activeProject.websiteUrl || "");
  const [stageIndex, setStageIndex] = useState(0);
  const [sceneIndex, setSceneIndex] = useState(0);
  const [stagePlaying, setStagePlaying] = useState(true);
  const [voicePreviewing, setVoicePreviewing] = useState(false);

  if (prevProjectSyncKey !== projectSyncKey) {
    setPrevProjectSyncKey(projectSyncKey);
    setQuickUrl(activeProject.websiteUrl || "");
    setStageIndex(0);
    setSceneIndex(0);
    setVoicePreviewing(false);
  }

  const scopedContents = scope === "project" ? projectContents : allContents;

  const projectMap = useMemo(() => {
    const map = new Map<string, Project>();
    for (const p of allProjects) map.set(p.id, p);
    return map;
  }, [allProjects]);

  const visualDrafts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scopedContents
      .filter((item) => {
        if (draftFilter === "pending") {
          return (
            item.status === "pending_approval" || item.status === "revision_requested"
          );
        }
        if (draftFilter === "approved") {
          return item.status === "approved";
        }
        if (draftFilter === "reels") {
          return item.type === "reels";
        }
        return item.status !== "rejected";
      })
      .filter((item) => {
        if (!q) return true;
        return (
          item.title.toLowerCase().includes(q) ||
          item.hook.toLowerCase().includes(q) ||
          item.hookType.toLowerCase().includes(q) ||
          (projectMap.get(item.projectId)?.name.toLowerCase().includes(q) ?? false)
        );
      });
  }, [scopedContents, draftFilter, searchQuery, projectMap]);

  // Live 9:16 Reels & Storyboard Stage derived from real project drafts (with clean daylight fallback)
  const stageSlides = useMemo<StageReelSlide[]>(() => {
    const activeItems = scopedContents
      .filter((item) => item.status !== "rejected")
      .slice()
      .sort((a, b) => {
        const aScore = (a.type === "reels" ? 4 : 0) + (a.coverImageUrl ? 2 : 0) + (a.scenes?.length ? 1 : 0);
        const bScore = (b.type === "reels" ? 4 : 0) + (b.coverImageUrl ? 2 : 0) + (b.scenes?.length ? 1 : 0);
        return bScore - aScore;
      })
      .slice(0, 4);

    if (activeItems.length > 0) {
      return activeItems.map((item, idx) => {
        const ownerProj = projectMap.get(item.projectId) || activeProject;
        const statusInfo = STATUS_TEXT[item.status] || STATUS_TEXT.pending_approval;
        const fallbackImg =
          FALLBACK_DAYLIGHT_FRAMES[idx % FALLBACK_DAYLIGHT_FRAMES.length];
        const hasRemoteOrDataCover = Boolean(item.coverImageUrl);
        const resolvedScenes: StageScenePreview[] =
          item.scenes && item.scenes.length > 0
            ? item.scenes.slice(0, 3).map((sc, sIdx) => ({
                id: sc.id || `sc-${sIdx}`,
                sceneNumber: sc.sceneNumber || sIdx + 1,
                durationSec: sc.durationSec || 4,
                shotType: sc.shotType || `Sahne 0${sIdx + 1}`,
                onScreenText: sc.onScreenText || item.hook,
                voiceoverLine: sc.voiceoverLine || sc.visualDirection || item.caption,
              }))
            : [
                {
                  id: `${item.id}-s1`,
                  sceneNumber: 1,
                  durationSec: 3,
                  shotType: "0–3 sn · Kanca",
                  onScreenText: item.hook,
                  voiceoverLine:
                    item.voiceScript ||
                    item.caption ||
                    "Doğal gün ışığında 3 saniyelik açılış kancası.",
                },
                {
                  id: `${item.id}-s2`,
                  sceneNumber: 2,
                  durationSec: 6,
                  shotType: "3–9 sn · Ürün & Akış",
                  onScreenText: item.title,
                  voiceoverLine:
                    activeProject.designDna.styleSummary ||
                    "Gerçek doku, elde tutulan ürün ve sade tipografi.",
                },
                {
                  id: `${item.id}-s3`,
                  sceneNumber: 3,
                  durationSec: 4,
                  shotType: "9–13 sn · Çağrı",
                  onScreenText: `${ownerProj.instagramHandle} · Kaydet & İncele`,
                  voiceoverLine:
                    item.algorithmRationale ||
                    "Kaydetme ve profil ziyareti odaklı doğal kapanış.",
                },
              ];

        const totalDurationSec = resolvedScenes.reduce(
          (sum, sc) => sum + sc.durationSec,
          0
        );

        return {
          id: item.id,
          title: item.title,
          handle: ownerProj.instagramHandle,
          formatLabel:
            item.type === "reels"
              ? "Reels 9:16"
              : item.type === "carousel"
                ? "Karusel 4:5"
                : "Gönderi",
          statusLabel: statusInfo.label,
          statusColorClass: statusInfo.colorClass,
          hook: item.hook,
          voiceLabel: item.voiceName
            ? `${item.voiceName} · ${item.voiceStyle || "Doğal Türkçe"}`
            : "Kore · Doğal Türkçe",
          imageUrl: item.coverImageUrl || fallbackImg,
          isLocalStatic: !hasRemoteOrDataCover,
          totalDurationSec,
          qualityScore: item.qualityAudit?.overallScore,
          targetSection:
            item.status === "scheduled" || item.status === "approved"
              ? "calendar"
              : "approval",
          scenes: resolvedScenes,
        };
      });
    }

    // Empty-project editorial showcase state
    return [
      {
        id: "editorial-placeholder-1",
        title: `${activeProject.name} · Gün Işığı Reels Taslağı`,
        handle: activeProject.instagramHandle,
        formatLabel: "Reels 9:16",
        statusLabel: "Üretime Hazır",
        statusColorClass: "text-[#1D4ED8]",
        hook:
          activeProject.feedbackSummary.nextCycleDirective ||
          "İlk 3 saniyede doğal gün ışığıyla gerçek ürün dokusunu açın.",
        voiceLabel: "Kore · Doğal Türkçe",
        imageUrl: "/images/vertical_reels_atelier.jpg",
        isLocalStatic: true,
        totalDurationSec: 13,
        targetSection: "studio",
        scenes: [
          {
            id: "ph-1",
            sceneNumber: 1,
            durationSec: 3,
            shotType: "0–3 sn · Yakın Plan Kanca",
            onScreenText: "Stüdyo yapaylığı olmadan 3 saniyede dikkat çek.",
            voiceoverLine:
              "Pencere kenarı gün ışığında ürünün gerçek dokusunu ilk karede göster.",
          },
          {
            id: "ph-2",
            sceneNumber: 2,
            durationSec: 6,
            shotType: "3–9 sn · Kullanım Anı",
            onScreenText: `${activeProject.name} · Marka DNA uyumlu ritim`,
            voiceoverLine:
              activeProject.productSummary ||
              "Hedef kitlenin problemine sade ve inandırıcı çözüm akışı.",
          },
          {
            id: "ph-3",
            sceneNumber: 3,
            durationSec: 4,
            shotType: "9–13 sn · Kapanış & CTA",
            onScreenText: `${activeProject.instagramHandle} · Kaydet`,
            voiceoverLine:
              "Onay sonrası en verimli yayın saatine tek tıkla planla.",
          },
        ],
      },
      {
        id: "editorial-placeholder-2",
        title: `${activeProject.name} · Haftalık Trend Uyarlaması`,
        handle: activeProject.instagramHandle,
        formatLabel: "Reels 9:16",
        statusLabel: "Trend Fırsatı",
        statusColorClass: "text-[#15803D]",
        hook: "Sektör trend sesini ve 9:16 editoryal açıyı tek akışta birleştirin.",
        voiceLabel: "Zephyr · Samimi Anlatım",
        imageUrl: "/images/vertical_reels_botanical.jpg",
        isLocalStatic: true,
        totalDurationSec: 14,
        targetSection: "trend_radar",
        scenes: [
          {
            id: "ph2-1",
            sceneNumber: 1,
            durationSec: 3,
            shotType: "0–3 sn · Trend Ritim",
            onScreenText: "Haftalık Trend Radar açısı seçildi.",
            voiceoverLine:
              "Trend ses ritmine göre ilk kesme 2.8 saniyede gerçekleşir.",
          },
          {
            id: "ph2-2",
            sceneNumber: 2,
            durationSec: 7,
            shotType: "3–10 sn · Değer Kanıtı",
            onScreenText: "Rakiplerin atladığı tek kritik fark.",
            voiceoverLine:
              "Rakip IG Radar boşluk analizinden gelen özgün açıyı işle.",
          },
          {
            id: "ph2-3",
            sceneNumber: 3,
            durationSec: 4,
            shotType: "10–14 sn · Profil Ziyareti",
            onScreenText: "Detaylar profildeki bağlantıda.",
            voiceoverLine: "Kaydetme ve DM tetikleyen net son cümle.",
          },
        ],
      },
    ];
  }, [scopedContents, projectMap, activeProject]);

  const safeStageIndex = stageIndex % Math.max(1, stageSlides.length);
  const activeSlide = stageSlides[safeStageIndex] || stageSlides[0];
  const safeSceneIndex = sceneIndex % Math.max(1, activeSlide.scenes.length);
  const activeScene = activeSlide.scenes[safeSceneIndex] || activeSlide.scenes[0];

  useEffect(() => {
    if (!stagePlaying) return;
    const timer = window.setInterval(() => {
      setSceneIndex((prev) => {
        const next = prev + 1;
        if (next >= activeSlide.scenes.length) {
          if (stageSlides.length > 1) {
            setStageIndex((sPrev) => (sPrev + 1) % stageSlides.length);
          }
          return 0;
        }
        return next;
      });
    }, 3600);
    return () => window.clearInterval(timer);
  }, [stagePlaying, activeSlide.scenes.length, stageSlides.length]);

  const upcomingScheduled = useMemo(() => {
    return scopedContents
      .filter((item) => item.status === "scheduled" || item.status === "published")
      .slice()
      .sort((a, b) => (a.scheduledAt || "9999").localeCompare(b.scheduledAt || "9999"));
  }, [scopedContents]);

  const pendingCount = scopedContents.filter(
    (c) => c.status === "pending_approval" || c.status === "revision_requested"
  ).length;
  const scheduledCount = scopedContents.filter((c) => c.status === "scheduled").length;

  const totalViews = projectLogs.reduce((acc, l) => acc + l.views, 0);
  const avgHookRetention =
    projectLogs.length > 0
      ? Math.round(
          projectLogs.reduce((acc, l) => acc + l.hookRetention3sPct, 0) /
            projectLogs.length
        )
      : 0;
  const totalSaves = projectLogs.reduce((acc, l) => acc + l.saves, 0);

  const recommendations = activeProject.weeklyRecommendations || [];
  const projectDomain = cleanDomain(activeProject.websiteUrl);
  const brandSwatches = (activeProject.brandColors || []).slice(0, 4);

  const activePipelineSummary = useMemo(
    () =>
      computeProjectPipelineSummary(
        activeProject,
        projectContents,
        projectLogs
      ),
    [activeProject, projectContents, projectLogs]
  );

  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const handleToggleVoicePreview = () => {
    if (voicePreviewing) {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      setVoicePreviewing(false);
      return;
    }
    const textToSpeak =
      activeScene.voiceoverLine ||
      activeSlide.hook ||
      activeProject.productSummary;
    if (typeof window !== "undefined" && "speechSynthesis" in window && textToSpeak) {
      window.speechSynthesis.cancel();
      try {
        const utter = new SpeechSynthesisUtterance(textToSpeak);
        utter.lang = "tr-TR";
        utter.rate = 0.98;
        utter.onend = () => setVoicePreviewing(false);
        utter.onerror = () => setVoicePreviewing(false);
        window.speechSynthesis.speak(utter);
      } catch {
        // Waveform animation still previews voice cadence cleanly
      }
    }
    setVoicePreviewing(true);
  };

  const handleQuickUrlLaunch = (e: React.FormEvent) => {
    e.preventDefault();
    const target = quickUrl.trim() || activeProject.websiteUrl || "";
    onStartFromUrl(target);
  };

  return (
    <div className="space-y-8">
      {/* DAYLIGHT EDITORIAL STUDIO HERO — Brand DNA Masthead + Live 9:16 Reels Stage */}
      <section className="studio-glass-strong rounded-[28px] overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          {/* Left 7 Cols: Editorial Masthead, Brand DNA Swatches, URL-to-Reels Bar & Radar Shortcuts */}
          <div className="lg:col-span-7 p-7 sm:p-10 lg:p-11 flex flex-col justify-between gap-8 border-b lg:border-b-0 lg:border-r border-slate-900/[0.08]">
            <div className="space-y-6">
              {/* Top Unboxed Metadata + Scope Control */}
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[#64748B]">
                  <ProjectStatusPill
                    stageKey={activePipelineSummary.stageKey}
                    label={activePipelineSummary.statusPillLabel}
                    tone={activePipelineSummary.statusTone}
                    size="sm"
                  />
                  <span className="text-[#0F1115] font-medium">
                    {activeProject.instagramHandle}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{activeProject.category}</span>
                  {projectDomain && activeProject.websiteUrl && (
                    <>
                      <span aria-hidden="true">·</span>
                      <a
                        href={
                          /^https?:\/\//i.test(activeProject.websiteUrl)
                            ? activeProject.websiteUrl
                            : `https://${activeProject.websiteUrl}`
                        }
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-0.5 text-[#1D4ED8] hover:underline"
                      >
                        {projectDomain}
                        <ArrowUpRight className="w-3 h-3" />
                      </a>
                    </>
                  )}
                </div>

                {/* Scope Segmented Switcher */}
                <div className="flex items-center gap-1 p-1 bg-[#F7F8FA] border border-slate-900/[0.07] rounded-xl">
                  <button
                    type="button"
                    onClick={() => setScope("project")}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all whitespace-nowrap shrink-0 ${
                      scope === "project"
                        ? "bg-white text-[#0F1115] shadow-[0_1px_3px_rgba(15,23,42,0.08)]"
                        : "text-[#64748B] hover:text-[#0F1115]"
                    }`}
                  >
                    Seçili Proje
                  </button>
                  <button
                    type="button"
                    onClick={() => setScope("all")}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all whitespace-nowrap shrink-0 ${
                      scope === "all"
                        ? "bg-white text-[#0F1115] shadow-[0_1px_3px_rgba(15,23,42,0.08)]"
                        : "text-[#64748B] hover:text-[#0F1115]"
                    }`}
                  >
                    Tüm Projeler ({allProjects.length})
                  </button>
                </div>
              </div>

              {/* Editorial Fraunces Title + Product Summary */}
              <div className="space-y-3.5">
                <h1 className="font-display text-3xl sm:text-[42px] font-normal tracking-[-0.03em] leading-[1.06] text-[#0F1115]">
                  {activeProject.name}{" "}
                  <span className="italic font-normal text-[#525866]">
                    Reels &amp; Kreatif Masası
                  </span>
                </h1>

                <p className="text-[15px] text-[#525866] leading-[1.65] max-w-xl">
                  {activeProject.productSummary}
                </p>
              </div>

              {/* Brand DNA Hairline Strip: Palette Swatches + Style Rule */}
              <div className="pt-4 border-t border-slate-900/[0.07] flex flex-wrap items-center gap-x-6 gap-y-3 text-xs">
                {brandSwatches.length > 0 && (
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#64748B]">
                      Marka DNA
                    </span>
                    <div className="flex items-center gap-1.5">
                      {brandSwatches.map((hex) => (
                        <span
                          key={hex}
                          title={hex}
                          className="inline-flex items-center gap-1 font-mono text-[11px] text-[#525866] tabular-nums"
                        >
                          <span
                            className="w-3.5 h-3.5 rounded-full border border-black/10 inline-block shrink-0"
                            style={{ backgroundColor: hex }}
                          />
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                {activeProject.designDna.styleSummary && (
                  <p className="text-xs text-[#525866] line-clamp-1">
                    <span className="text-[#94A3B8] mr-1.5">·</span>
                    {activeProject.designDna.styleSummary}
                  </p>
                )}
              </div>
            </div>

            {/* Bottom Block: Single-Surface URL-to-Reels Command Bar + Intelligence Shortcuts */}
            <div className="space-y-4">
              <form
                onSubmit={handleQuickUrlLaunch}
                className="bg-[#F7F8FA] border border-slate-900/[0.1] rounded-2xl p-1.5 flex flex-col sm:flex-row sm:items-center gap-1.5 focus-within:bg-white focus-within:border-[#1D4ED8] transition-colors"
              >
                <div className="relative flex-1 flex items-center min-w-0 px-3 py-2">
                  <Globe className="w-4 h-4 text-[#64748B] shrink-0 mr-2.5" />
                  <input
                    type="text"
                    value={quickUrl}
                    onChange={(e) => setQuickUrl(e.target.value)}
                    placeholder="https://markaniz.com/urun-sayfasi"
                    aria-label="Hızlı Reels kampanyası için web bağlantısı"
                    className="w-full bg-transparent text-xs font-mono text-[#0F1115] placeholder:text-[#94A3B8] focus:outline-none truncate"
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-medium bg-[#0F1115] text-white rounded-xl hover:bg-[#1D4ED8] transition-colors whitespace-nowrap shrink-0"
                >
                  <Film className="w-3.5 h-3.5" />
                  <span>Linkten Reels Kur</span>
                </button>
              </form>

              {/* Direct Domain Intelligence Rail (Trend Radar · Rakip IG Radar · Kampanya) */}
              <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-900/[0.08] border border-slate-900/[0.08] rounded-xl bg-white overflow-hidden">
                <button
                  type="button"
                  onClick={() => onNavigate("trend_radar")}
                  className="group px-4 py-3 text-left hover:bg-[#F7F8FA] transition-colors flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-[#0F1115] flex items-center gap-1.5">
                      <TrendingUp className="w-3.5 h-3.5 text-[#1D4ED8] shrink-0" />
                      <span className="truncate">Trend Radar</span>
                    </p>
                    <p className="text-[11px] text-[#64748B] truncate mt-0.5">
                      Ses, etiket &amp; açı
                    </p>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-[#94A3B8] group-hover:text-[#0F1115] shrink-0 transition-transform group-hover:translate-x-0.5" />
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate("competitor_radar")}
                  className="group px-4 py-3 text-left hover:bg-[#F7F8FA] transition-colors flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-[#0F1115] flex items-center gap-1.5">
                      <Radar className="w-3.5 h-3.5 text-[#1D4ED8] shrink-0" />
                      <span className="truncate">Rakip IG Radar</span>
                    </p>
                    <p className="text-[11px] text-[#64748B] truncate mt-0.5">
                      Kanca &amp; boşluk taraması
                    </p>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-[#94A3B8] group-hover:text-[#0F1115] shrink-0 transition-transform group-hover:translate-x-0.5" />
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate("campaign")}
                  className="group px-4 py-3 text-left hover:bg-[#F7F8FA] transition-colors flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-[#0F1115] flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-[#1D4ED8] shrink-0" />
                      <span className="truncate">Kampanya Motoru</span>
                    </p>
                    <p className="text-[11px] text-[#64748B] truncate mt-0.5">
                      3–5 parça seri kur
                    </p>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-[#94A3B8] group-hover:text-[#0F1115] shrink-0 transition-transform group-hover:translate-x-0.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Right 5 Cols: Live Interactive 9:16 Active-Project Reels & Scene Stage */}
          <div className="lg:col-span-5 p-6 sm:p-8 bg-[#F7F8FA] flex flex-col justify-between gap-5">
            {/* Stage Header Controls */}
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-mono uppercase tracking-[0.07em] text-[#64748B]">
                  Canlı 9:16 Reels Sahnesi
                </p>
                <p className="text-xs font-medium text-[#0F1115] truncate mt-0.5">
                  {activeSlide.title}
                </p>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <span className="text-[11px] font-mono text-[#64748B] tabular-nums mr-1">
                  0{safeStageIndex + 1}/0{stageSlides.length}
                </span>
                <button
                  type="button"
                  onClick={() => setStagePlaying((p) => !p)}
                  aria-label={stagePlaying ? "Sahne akışını duraklat" : "Sahne akışını oynat"}
                  className="w-7 h-7 rounded-lg bg-white border border-slate-900/[0.08] text-[#0F1115] hover:border-[#0F1115] flex items-center justify-center transition-colors"
                >
                  {stagePlaying ? (
                    <Pause className="w-3 h-3" />
                  ) : (
                    <Play className="w-3 h-3" />
                  )}
                </button>
                {stageSlides.length > 1 && (
                  <>
                    <button
                      type="button"
                      aria-label="Önceki Reels taslağı"
                      onClick={() => {
                        setStageIndex(
                          (prev) => (prev - 1 + stageSlides.length) % stageSlides.length
                        );
                        setSceneIndex(0);
                      }}
                      className="w-7 h-7 rounded-lg bg-white border border-slate-900/[0.08] text-[#0F1115] hover:border-[#0F1115] flex items-center justify-center transition-colors"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Sonraki Reels taslağı"
                      onClick={() => {
                        setStageIndex((prev) => (prev + 1) % stageSlides.length);
                        setSceneIndex(0);
                      }}
                      className="w-7 h-7 rounded-lg bg-white border border-slate-900/[0.08] text-[#0F1115] hover:border-[#0F1115] flex items-center justify-center transition-colors"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* 9:16 Vertical Viewport + Storyboard & Voiceover Inspector */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-stretch flex-1">
              {/* Vertical 9:16 Reels Frame */}
              <div className="sm:col-span-6 flex justify-center sm:justify-start">
                <div className="relative w-full max-w-[215px] aspect-[9/16] rounded-[20px] overflow-hidden bg-[#14161A] border border-slate-900/[0.12] shadow-[0_18px_38px_-18px_rgba(15,23,42,0.28)]">
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={activeSlide.id}
                      initial={{ opacity: 0, scale: 1.03 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                      className="absolute inset-0"
                    >
                      {activeSlide.isLocalStatic ? (
                        <Image
                          src={activeSlide.imageUrl}
                          alt={activeSlide.title}
                          fill
                          sizes="220px"
                          referrerPolicy="no-referrer"
                          className="object-cover"
                        />
                      ) : (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={activeSlide.imageUrl}
                          alt={activeSlide.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      )}
                    </motion.div>
                  </AnimatePresence>

                  {/* Top Scene Progress Segments + Handle */}
                  <div className="absolute inset-x-0 top-0 z-10 bg-gradient-to-b from-black/60 via-black/25 to-transparent p-3 space-y-2">
                    <div
                      className="grid gap-1"
                      style={{
                        gridTemplateColumns: `repeat(${activeSlide.scenes.length}, minmax(0, 1fr))`,
                      }}
                    >
                      {activeSlide.scenes.map((sc, idx) => (
                        <button
                          key={sc.id}
                          type="button"
                          aria-label={`Sahne ${idx + 1}`}
                          onClick={() => setSceneIndex(idx)}
                          className="h-[3px] rounded-full bg-white/30 overflow-hidden"
                        >
                          <span
                            className={`block h-full rounded-full transition-all duration-300 ${
                              idx < safeSceneIndex
                                ? "w-full bg-white"
                                : idx === safeSceneIndex
                                  ? "w-full bg-white"
                                  : "w-0 bg-white"
                            }`}
                          />
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center justify-between text-[10px] font-mono text-white/90">
                      <span className="truncate">{activeSlide.handle}</span>
                      <span className="tabular-nums shrink-0">
                        {activeSlide.totalDurationSec} sn
                      </span>
                    </div>
                  </div>

                  {/* Bottom Measured Caption Scrim */}
                  <div className="absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/88 via-black/52 to-transparent px-3.5 pt-12 pb-3.5 text-white space-y-1.5">
                    <p className="text-[10px] font-mono text-white/75 uppercase tracking-[0.05em]">
                      {activeScene.shotType}
                    </p>
                    <AnimatePresence mode="wait">
                      <motion.p
                        key={`${activeSlide.id}-${activeScene.id}`}
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -3 }}
                        transition={{ duration: 0.22 }}
                        className="font-display text-[15px] leading-snug text-white line-clamp-3"
                      >
                        &ldquo;{activeScene.onScreenText}&rdquo;
                      </motion.p>
                    </AnimatePresence>
                  </div>
                </div>
              </div>

              {/* Right Scene Beats + Turkish Voiceover Inspector */}
              <div className="sm:col-span-6 flex flex-col justify-between gap-3">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                    <span className={`font-medium ${activeSlide.statusColorClass}`}>
                      {activeSlide.statusLabel}
                    </span>
                    <span className="text-[#64748B] tabular-nums">
                      {activeSlide.qualityScore
                        ? `Kalite ${activeSlide.qualityScore}/100`
                        : activeSlide.formatLabel}
                    </span>
                  </div>

                  {/* Clickable Scene List */}
                  <div className="divide-y divide-slate-900/[0.08] border border-slate-900/[0.08] rounded-xl bg-white overflow-hidden">
                    {activeSlide.scenes.map((sc, idx) => {
                      const isCurrent = idx === safeSceneIndex;
                      return (
                        <button
                          key={sc.id}
                          type="button"
                          onClick={() => setSceneIndex(idx)}
                          className={`w-full text-left px-3 py-2.5 transition-colors ${
                            isCurrent ? "bg-[#F7F8FA]" : "hover:bg-[#FAFAFC]"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-[10px] font-mono">
                            <span
                              className={
                                isCurrent
                                  ? "text-[#1D4ED8] font-medium"
                                  : "text-[#64748B]"
                              }
                            >
                              0{sc.sceneNumber} · {sc.shotType}
                            </span>
                            <span className="text-[#64748B] tabular-nums shrink-0">
                              {sc.durationSec}s
                            </span>
                          </div>
                          <p className="text-[11px] text-[#0F1115] leading-snug line-clamp-2 mt-1">
                            {sc.voiceoverLine}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Turkish Voiceover Bar */}
                <div className="px-3.5 py-2.5 rounded-xl bg-white border border-slate-900/[0.08] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Mic className="w-3.5 h-3.5 text-[#1D4ED8] shrink-0" />
                    <div className="min-w-0">
                      <p className="text-[10px] font-mono text-[#64748B] uppercase tracking-[0.05em]">
                        Türkçe Seslendirme
                      </p>
                      <p className="text-xs font-medium text-[#0F1115] truncate">
                        {activeSlide.voiceLabel}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-end gap-[2px] h-4 shrink-0" aria-hidden="true">
                    {[6, 12, 9, 15, 8, 11].map((h, i) => (
                      <span
                        key={i}
                        className="w-[2px] rounded-full bg-[#1D4ED8]/70 transition-all"
                        style={{
                          height: stagePlaying ? `${h}px` : "4px",
                        }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Stage Footer Links */}
            <div className="pt-3 border-t border-slate-900/[0.08] flex flex-wrap items-center justify-between gap-2 text-xs">
              <button
                type="button"
                onClick={() => onNavigate("studio")}
                className="inline-flex items-center gap-1.5 font-medium text-[#0F1115] hover:text-[#1D4ED8] transition-colors"
              >
                <span>Stüdyoda Düzenle</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <div className="flex items-center gap-3 text-[#64748B]">
                <button
                  type="button"
                  onClick={() => onNavigate("approval")}
                  className="hover:text-[#0F1115] transition-colors"
                >
                  Onay Kuyruğu
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => onNavigate("calendar")}
                  className="hover:text-[#0F1115] transition-colors"
                >
                  Takvim
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* EDITORIAL DUAL FEATURE SPREAD — LINKTEN MARKA DNA & AI SESLENDİRME (STUDIO-GLASS CARDS) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Card 01: Linkten Marka DNA Specimen */}
        <article className="lg:col-span-6 studio-glass studio-glass-hover rounded-[26px] p-7 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-5">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-900/[0.08]">
              <div className="space-y-1">
                <p className="text-[11px] font-mono text-[#1D4ED8] font-medium">
                  01. Linkten Marka DNA
                </p>
                <h2 className="font-display text-2xl sm:text-[28px] font-normal tracking-[-0.02em] text-[#0F1115] leading-tight">
                  {activeProject.name} Görsel &amp; Dil Hafızası
                </h2>
              </div>
              <Globe className="w-5 h-5 text-[#1D4ED8] shrink-0 mt-1" />
            </div>

            {brandSwatches.length > 0 && (
              <div className="grid grid-cols-4 gap-2.5">
                {brandSwatches.map((hex) => (
                  <div key={hex} className="space-y-1.5">
                    <div
                      className="h-9 rounded-xl border border-black/10"
                      style={{ backgroundColor: hex }}
                    />
                    <p className="text-[11px] font-mono text-[#525866] tabular-nums">
                      {hex}
                    </p>
                  </div>
                ))}
              </div>
            )}

            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-4 border-t border-slate-900/[0.08] text-xs">
              <div className="space-y-1">
                <dt className="font-mono text-[11px] text-[#64748B]">Marka Ses Tonu</dt>
                <dd className="text-[#0F1115] leading-relaxed">
                  {activeProject.audienceProfile.toneOfVoice ||
                    "Doğal, sade ve güven veren editoryal dil"}
                </dd>
              </div>
              <div className="space-y-1">
                <dt className="font-mono text-[11px] text-[#64748B]">Hedef Kitle Ağrı Noktası</dt>
                <dd className="text-[#0F1115] leading-relaxed line-clamp-2">
                  {activeProject.audienceProfile.painPoints ||
                    "Yapay görünümlü reklamlar yerine gerçek ürün dokusu beklentisi"}
                </dd>
              </div>
            </dl>
          </div>

          <div className="pt-4 border-t border-slate-900/[0.08] flex flex-wrap items-center justify-between gap-3 text-xs">
            <span className="font-mono text-[11px] text-[#64748B] truncate max-w-[260px]">
              {projectDomain ? `${projectDomain} · ` : ""}
              {activeProject.designDna.approvedCount} onaylı görsel kural
            </span>
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => onStartFromUrl(quickUrl.trim() || activeProject.websiteUrl || "")}
                className="inline-flex items-center gap-1 font-medium text-[#1D4ED8] hover:underline whitespace-nowrap"
              >
                <span>Linkten DNA Yenile</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </article>

        {/* Card 02: Türkçe AI Seslendirme Desk */}
        <article className="lg:col-span-6 studio-glass studio-glass-hover rounded-[26px] p-7 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-5">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-900/[0.08]">
              <div className="space-y-1">
                <p className="text-[11px] font-mono text-[#1D4ED8] font-medium">
                  02. Türkçe AI Seslendirme
                </p>
                <h2 className="font-display text-2xl sm:text-[28px] font-normal tracking-[-0.02em] text-[#0F1115] leading-tight">
                  Sahne Ritmine Kilitli Dış Ses Masası
                </h2>
              </div>
              <Mic className="w-5 h-5 text-[#1D4ED8] shrink-0 mt-1" />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={handleToggleVoicePreview}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#0F1115] text-white rounded-xl hover:bg-[#1D4ED8] transition-colors whitespace-nowrap shrink-0"
              >
                {voicePreviewing ? (
                  <Pause className="w-3.5 h-3.5" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5" />
                )}
                <span>{voicePreviewing ? "Önizlemeyi Durdur" : "Türkçe Metni Dinle"}</span>
              </button>

              <div aria-hidden="true" className="flex items-center gap-1 h-6">
                {[0.4, 0.85, 0.55, 1, 0.45, 0.9, 0.65, 0.8, 0.5, 0.78, 0.6, 0.92].map(
                  (barH, idx) => (
                    <motion.span
                      key={idx}
                      animate={
                        voicePreviewing
                          ? { scaleY: [barH * 0.35, barH, barH * 0.45] }
                          : { scaleY: barH * 0.45 }
                      }
                      transition={
                        voicePreviewing
                          ? {
                              duration: 0.68 + (idx % 3) * 0.14,
                              repeat: Infinity,
                              ease: "easeInOut",
                            }
                          : { duration: 0.2 }
                      }
                      className={`w-1 h-6 rounded-full origin-center ${
                        voicePreviewing ? "bg-[#1D4ED8]" : "bg-slate-900/20"
                      }`}
                    />
                  )
                )}
              </div>
            </div>

            <blockquote className="font-display italic text-xl sm:text-[23px] leading-[1.38] text-[#0F1115] line-clamp-3">
              &ldquo;{activeScene.voiceoverLine}&rdquo;
            </blockquote>
          </div>

          <div className="pt-4 border-t border-slate-900/[0.08] flex flex-wrap items-center justify-between gap-3 text-xs">
            <span className="font-mono text-[11px] text-[#64748B] tabular-nums">
              {activeSlide.voiceLabel} · İdeal süre {activeProject.feedbackSummary.optimalDurationSec}
            </span>
            <button
              type="button"
              onClick={() => onNavigate("studio")}
              className="inline-flex items-center gap-1 font-medium text-[#0F1115] hover:text-[#1D4ED8] transition-colors whitespace-nowrap"
            >
              <span>Seslendirme Stüdyosunu Aç</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </article>
      </div>

      {/* PROJECT PRODUCTION PIPELINE SUMMARY PANEL — Live Status & 5-Stage Lifecycle */}
      <ProjectPipelineSummaryPanel
        activeProject={activeProject}
        allProjects={allProjects}
        projectContents={projectContents}
        allContents={allContents}
        projectLogs={projectLogs}
        scope={scope}
        onScopeChange={setScope}
        onNavigate={onNavigate}
        onSelectProject={onSelectProject}
      />

      {/* ARCHITECTURAL DAYLIGHT KPI STRIP — Editorial Display Numerals */}
      <div className="grid grid-cols-2 lg:grid-cols-4 studio-glass rounded-[24px] divide-y lg:divide-y-0 lg:divide-x divide-slate-900/[0.08]">
        <div className="p-6 sm:p-7 space-y-2">
          <p className="text-xs text-[#64748B]">Onay Bekleyen Taslak</p>
          <p className="font-display text-4xl sm:text-[42px] font-normal tracking-[-0.025em] leading-none text-[#0F1115] tabular-nums">
            {pendingCount}
          </p>
          <button
            type="button"
            onClick={() => onNavigate("approval")}
            className="text-xs font-medium text-[#1D4ED8] hover:underline inline-flex items-center gap-1 pt-1"
          >
            Onay kuyruğunu aç <ArrowRight className="w-3 h-3" />
          </button>
        </div>

        <div className="p-6 sm:p-7 space-y-2">
          <p className="text-xs text-[#64748B]">Yaklaşan Planlı Yayın</p>
          <p className="font-display text-4xl sm:text-[42px] font-normal tracking-[-0.025em] leading-none text-[#0F1115] tabular-nums">
            {scheduledCount}
          </p>
          <button
            type="button"
            onClick={() => onNavigate("calendar")}
            className="text-xs text-[#525866] hover:text-[#0F1115] inline-flex items-center gap-1 pt-1"
          >
            Takvimde yönet <ArrowRight className="w-3 h-3" />
          </button>
        </div>

        <div className="p-6 sm:p-7 space-y-2">
          <p className="text-xs text-[#64748B]">Kayıtlı Toplam İzlenme</p>
          <p className="font-display text-4xl sm:text-[42px] font-normal tracking-[-0.025em] leading-none text-[#0F1115] tabular-nums">
            {totalViews.toLocaleString("tr-TR")}
          </p>
          <p className="text-xs text-[#15803D] pt-1 font-mono tabular-nums">
            {totalSaves.toLocaleString("tr-TR")} kaydetme
          </p>
        </div>

        <div className="p-6 sm:p-7 space-y-2">
          <p className="text-xs text-[#64748B]">Ort. 3 sn Kanca Tutma</p>
          <p className="font-display text-4xl sm:text-[42px] font-normal tracking-[-0.025em] leading-none text-[#0F1115] tabular-nums">
            %{avgHookRetention}
          </p>
          <p className="text-xs text-[#525866] pt-1 truncate">
            Kazanan: {activeProject.feedbackSummary.winningHookType}
          </p>
        </div>
      </div>

      {/* CENTRAL VISUAL CONTENT HUB — 12-Column Daylight Editorial Gallery */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
        {/* Left 8 Cols: Editorial Visual Drafts Gallery */}
        <section className="xl:col-span-8 studio-glass rounded-[24px] overflow-hidden">
          <div className="px-7 sm:px-8 py-6 border-b border-slate-900/[0.08] space-y-5">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="space-y-1">
                <h2 className="font-display text-2xl sm:text-[28px] font-normal tracking-[-0.02em] text-[#0F1115]">
                  Görsel Taslak Galerisi
                </h2>
                <p className="text-xs text-[#64748B] tabular-nums">
                  Doğal ışıkta üretilen Reels, karusel ve gönderi kareleri ({visualDrafts.length} kayıt)
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate("studio")}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium bg-[#0F1115] text-white rounded-xl hover:bg-[#1D4ED8] transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                Yeni Taslak Üret
              </button>
            </div>

            {/* Interactive Segmented Filters + Live Search */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
              <div className="flex items-center gap-1 p-1 bg-[#F7F8FA] border border-slate-900/[0.07] rounded-xl self-start overflow-x-auto">
                {(
                  [
                    { id: "all", label: "Tümü" },
                    { id: "pending", label: "Onay Bekleyen" },
                    { id: "approved", label: "Onaylılar" },
                    { id: "reels", label: "Sadece Reels" },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setDraftFilter(f.id)}
                    className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-all whitespace-nowrap shrink-0 ${
                      draftFilter === f.id
                        ? "bg-white text-[#0F1115] shadow-[0_1px_3px_rgba(15,23,42,0.08)]"
                        : "text-[#64748B] hover:text-[#0F1115]"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Başlık veya kanca ara..."
                  className="w-full pl-9 pr-3.5 py-2 text-xs bg-[#F7F8FA] border border-slate-900/[0.08] rounded-xl text-[#0F1115] placeholder:text-[#94A3B8] focus:bg-white focus:outline-none focus:border-[#1D4ED8] transition-colors"
                />
              </div>
            </div>
          </div>

          {visualDrafts.length === 0 ? (
            <div className="p-16 text-center space-y-4">
              <ImageIcon className="w-6 h-6 text-[#94A3B8] mx-auto" />
              <h3 className="font-display text-xl font-normal text-[#0F1115]">
                Bu filtrede görsel taslak bulunmuyor
              </h3>
              <p className="text-xs text-[#525866] max-w-sm mx-auto leading-relaxed">
                Reels Stüdyosunda proje linkinizi inceleyerek doğal görünümlü yeni bir Reels veya
                gönderi taslağı üretebilirsiniz.
              </p>
              <button
                type="button"
                onClick={() => onNavigate("studio")}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium bg-[#0F1115] text-white rounded-xl hover:bg-[#1D4ED8] transition-colors"
              >
                <Film className="w-3.5 h-3.5" />
                İlk Taslağı Üret
              </button>
            </div>
          ) : (
            <div className="p-7 sm:p-8 grid grid-cols-1 md:grid-cols-2 gap-8">
              {visualDrafts.map((item) => {
                const statusInfo = STATUS_TEXT[item.status] || STATUS_TEXT.pending_approval;
                const ownerProj = projectMap.get(item.projectId);
                const formatLabel =
                  item.type === "reels"
                    ? "Reels 9:16"
                    : item.type === "carousel"
                      ? "Karusel 4:5"
                      : "Gönderi";

                return (
                  <article
                    key={item.id}
                    className="group flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-3.5">
                      {/* Full-Bleed Daylight Editorial Frame */}
                      <div className="relative aspect-[4/3] rounded-2xl bg-[#EEF0F4] border border-slate-900/[0.06] overflow-hidden">
                        {item.coverImageUrl ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={item.coverImageUrl}
                            alt={item.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                          />
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 text-[#64748B] bg-[#F1F5F9]">
                            <Layers className="w-5 h-5" />
                            <span className="text-xs font-mono">{formatLabel}</span>
                          </div>
                        )}
                        <div className="absolute inset-x-0 top-0 bg-gradient-to-b from-black/50 to-transparent p-4 flex items-center justify-between text-[11px] font-mono text-white/95">
                          <span>{ownerProj?.instagramHandle || activeProject.instagramHandle}</span>
                          <span>{formatLabel}</span>
                        </div>
                        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/82 via-black/32 to-transparent p-4 text-white">
                          <p className="text-xs leading-snug line-clamp-2 text-white/95">
                            &ldquo;{item.hook}&rdquo;
                          </p>
                        </div>
                      </div>

                      {/* Unboxed Gallery Typography */}
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono">
                          <span className={`font-medium ${statusInfo.colorClass}`}>
                            {statusInfo.label}
                          </span>
                          <span className="text-[#CBD5E1]" aria-hidden="true">·</span>
                          <span className="text-[#64748B]">{item.hookType}</span>
                          <span className="text-[#CBD5E1]" aria-hidden="true">·</span>
                          <span className="text-[#64748B] tabular-nums">
                            {item.scenes?.length || 1} sahne
                          </span>
                          {item.qualityAudit?.overallScore !== undefined && (
                            <>
                              <span className="text-[#CBD5E1]" aria-hidden="true">·</span>
                              <span className="text-[#0F1115] font-medium tabular-nums">
                                {item.qualityAudit.overallScore}/100
                              </span>
                            </>
                          )}
                        </div>

                        <h3 className="font-display text-xl font-normal tracking-[-0.015em] text-[#0F1115] leading-snug line-clamp-2">
                          {item.title}
                        </h3>
                      </div>
                    </div>

                    {/* Single-Line Hairline Action Footer */}
                    <div className="pt-3 border-t border-slate-900/[0.08] flex items-center justify-between gap-2 text-xs">
                      <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#64748B] truncate tabular-nums">
                        <Clock className="w-3 h-3 shrink-0" />
                        {item.scheduledAt
                          ? item.scheduledAt.replace("T", " · ")
                          : item.bestTimeSlot}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onNavigate(
                            item.status === "scheduled" || item.status === "approved"
                              ? "calendar"
                              : "approval"
                          )
                        }
                        className="inline-flex items-center gap-1 font-medium text-[#0F1115] hover:text-[#1D4ED8] whitespace-nowrap shrink-0 transition-colors"
                      >
                        {item.status === "pending_approval" ||
                        item.status === "revision_requested"
                          ? "Onayla"
                          : item.status === "approved"
                            ? "Takvimle"
                            : "İncele"}
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Right 4 Cols: Upcoming Schedule Rail & Design DNA */}
        <aside className="xl:col-span-4 space-y-8">
          <section className="studio-glass rounded-[24px] overflow-hidden">
            <div className="px-6 sm:px-7 py-5 border-b border-slate-900/[0.08] flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-2xl font-normal tracking-[-0.02em] text-[#0F1115]">
                  Yaklaşan Paylaşımlar
                </h2>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Takvimde sıradaki planlı içerikler
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate("calendar")}
                className="text-xs font-medium text-[#1D4ED8] hover:underline whitespace-nowrap shrink-0"
              >
                Takvim
              </button>
            </div>

            {upcomingScheduled.length === 0 ? (
              <div className="p-9 text-center space-y-3.5">
                <Calendar className="w-5 h-5 text-[#94A3B8] mx-auto" />
                <p className="text-xs text-[#525866] leading-relaxed">
                  Henüz planlanmış paylaşım yok. Onayladığınız taslakları akıllı takvimde en
                  verimli saatlere otomatik yerleştirebilirsiniz.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate("calendar")}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#0F1115] text-white rounded-xl hover:bg-[#1D4ED8] transition-colors"
                >
                  <Calendar className="w-3.5 h-3.5" />
                  Takvimi Aç
                </button>
              </div>
            ) : (
              <div className="divide-y divide-slate-900/[0.08]">
                {upcomingScheduled.slice(0, 6).map((item) => {
                  const { dateLabel, timeLabel } = formatScheduledLabel(
                    item.scheduledAt,
                    item.bestTimeSlot
                  );
                  const ownerProj = projectMap.get(item.projectId);
                  const statusMeta = STATUS_TEXT[item.status];
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onNavigate("calendar")}
                      className="w-full px-6 py-4 text-left hover:bg-[#F7F8FA] transition-colors flex items-start gap-4"
                    >
                      <div className="w-12 h-14 rounded-xl bg-[#F7F8FA] border border-slate-900/[0.08] flex flex-col items-center justify-center shrink-0 text-[#0F1115] gap-0.5">
                        {item.type === "reels" ? (
                          <Film className="w-4 h-4 text-[#0F1115]" />
                        ) : item.type === "carousel" ? (
                          <Layers className="w-4 h-4 text-[#0F1115]" />
                        ) : (
                          <ImageIcon className="w-4 h-4 text-[#0F1115]" />
                        )}
                        <span className="text-[10px] font-mono text-[#64748B] tabular-nums">
                          {timeLabel || "Plan"}
                        </span>
                      </div>

                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
                          <span className="text-[#0F1115] font-medium">
                            {dateLabel}
                            {timeLabel ? ` · ${timeLabel}` : ""}
                          </span>
                          <span className={statusMeta.colorClass}>{statusMeta.label}</span>
                        </div>

                        <p className="text-sm font-medium text-[#0F1115] leading-snug line-clamp-2">
                          {item.title}
                        </p>

                        <p className="text-[11px] font-mono text-[#64748B] truncate">
                          {scope === "all" && ownerProj ? `${ownerProj.instagramHandle} · ` : ""}
                          {item.type === "reels"
                            ? "Reels"
                            : item.type === "carousel"
                              ? "Karusel"
                              : "Gönderi"}{" "}
                          · {item.hookType}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Compact Feedback Loop & Design DNA Summary */}
          <section className="studio-glass rounded-[24px] p-6 sm:p-7 space-y-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-xl font-normal tracking-[-0.015em] text-[#0F1115]">
                Tasarım DNA&apos;sı &amp; Öğrenme
              </h2>
              <button
                type="button"
                onClick={() => onNavigate("approval")}
                className="inline-flex items-center gap-1 text-xs text-[#64748B] hover:text-[#0F1115] transition-colors"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                Düzenle
              </button>
            </div>

            <p className="text-xs text-[#525866] leading-[1.65]">
              {activeProject.feedbackSummary.nextCycleDirective}
            </p>

            <div className="pt-4 border-t border-slate-900/[0.08] grid grid-cols-2 gap-4 text-xs">
              <div>
                <p className="text-[#64748B]">En İyi Saatler</p>
                <p className="font-mono font-medium text-[#0F1115] mt-1 tabular-nums">
                  {(activeProject.feedbackSummary.bestHours || []).join(" · ")}
                </p>
              </div>
              <div>
                <p className="text-[#64748B]">İdeal Süre</p>
                <p className="font-mono font-medium text-[#0F1115] mt-1 tabular-nums">
                  {activeProject.feedbackSummary.optimalDurationSec}
                </p>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-900/[0.08] space-y-2">
              <p className="text-xs font-medium text-[#0F1115]">
                Onaylı Görsel Kurallar ({activeProject.designDna.approvedCount} onay)
              </p>
              <ul className="space-y-1.5 text-xs text-[#525866]">
                {(activeProject.designDna.approvedTraits || []).slice(0, 3).map((trait, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#15803D] shrink-0 mt-0.5" />
                    <span>{trait}</span>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        </aside>
      </div>

      {/* AI Weekly Content Recommendations Strip */}
      <section className="studio-glass rounded-[24px] overflow-hidden">
        <div className="px-7 sm:px-8 py-6 border-b border-slate-900/[0.08] flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-display text-2xl sm:text-[26px] font-normal tracking-[-0.02em] text-[#0F1115]">
              Yapay Zeka Haftalık Reels &amp; Kampanya Önerileri
            </h2>
            <p className="text-xs text-[#64748B]">
              Geri besleme verisi ve hedef kitlenize göre seçilen sıradaki üretim fikirleri
            </p>
          </div>
          <button
            type="button"
            onClick={onRunFeedbackLoop}
            disabled={runningFeedback}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium bg-[#F7F8FA] hover:bg-white border border-slate-900/[0.1] text-[#0F1115] rounded-xl disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${runningFeedback ? "animate-spin" : ""}`} />
            {runningFeedback ? "Kalibre ediliyor..." : "Veriden Yeni Öneri Üret"}
          </button>
        </div>

        {recommendations.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm text-[#525866]">
              Bu proje için henüz haftalık öneri üretilmedi.
            </p>
            <button
              type="button"
              onClick={onRunFeedbackLoop}
              className="px-4 py-2.5 text-xs font-medium bg-[#0F1115] text-white rounded-xl hover:bg-[#1D4ED8] transition-colors"
            >
              İlk Önerileri Oluştur
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-900/[0.08]">
            {recommendations.slice(0, 3).map((rec, idx) => (
              <div
                key={rec.id || idx}
                className="p-7 sm:p-8 flex flex-col justify-between gap-5 hover:bg-[#F7F8FA]/70 transition-colors"
              >
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono text-[#64748B]">
                    <span className="text-[#0F1115] font-medium">
                      0{idx + 1} ·{" "}
                      {rec.format === "reels"
                        ? "Reels"
                        : rec.format === "carousel"
                          ? "Karusel"
                          : "Gönderi"}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{rec.suggestedSlot}</span>
                  </div>
                  <h3 className="font-display text-xl font-normal tracking-[-0.015em] text-[#0F1115] leading-snug">
                    {rec.title}
                  </h3>
                  <p className="text-xs italic text-[#475569] leading-relaxed">
                    &ldquo;{rec.hookIdea}&rdquo;
                  </p>
                  <p className="text-xs text-[#525866] leading-relaxed">
                    {rec.rationale}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onStartFromRecommendation(rec)}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-medium bg-[#0F1115] text-white rounded-xl hover:bg-[#1D4ED8] transition-colors whitespace-nowrap self-start"
                >
                  <Film className="w-3.5 h-3.5" />
                  Stüdyoda Üret
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Multi-Project Portfolio Overview Table */}
      <section className="studio-glass rounded-[24px] overflow-hidden">
        <div className="px-7 sm:px-8 py-6 border-b border-slate-900/[0.08] flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-display text-2xl sm:text-[26px] font-normal tracking-[-0.02em] text-[#0F1115]">
              Tüm Projeler Reklam Portföyü
            </h2>
            <p className="text-xs text-[#64748B]">
              Tek panelden yönetilen tüm Instagram hesaplarınız ve web bağlantıları
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenNewProject}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium bg-[#F7F8FA] border border-slate-900/[0.1] text-[#0F1115] rounded-xl hover:bg-white transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Linkten Yeni Proje
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-900/[0.08] bg-[#F7F8FA] text-xs text-[#64748B]">
                <th className="py-3.5 px-7 font-medium">Proje / Hesap</th>
                <th className="py-3.5 px-4 font-medium">Web Linki</th>
                <th className="py-3.5 px-4 font-medium">Kazanan Kanca</th>
                <th className="py-3.5 px-4 font-medium text-right">Onay Bekleyen</th>
                <th className="py-3.5 px-4 font-medium text-right">Planlı</th>
                <th className="py-3.5 px-7 font-medium text-right">Yayın Modu</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-900/[0.08]">
              {allProjects.map((proj) => {
                const pItems = allContents.filter((c) => c.projectId === proj.id);
                const pPending = pItems.filter(
                  (c) => c.status === "pending_approval" || c.status === "revision_requested"
                ).length;
                const pSched = pItems.filter((c) => c.status === "scheduled").length;
                const isSelected = proj.id === activeProject.id;
                const dom = cleanDomain(proj.websiteUrl);
                const primarySwatch = proj.brandColors?.[0] || "#0F1115";
                return (
                  <tr
                    key={proj.id}
                    onClick={() => onSelectProject(proj.id)}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? "bg-[#F7F8FA]" : "hover:bg-[#F7F8FA]/60"
                    }`}
                  >
                    <td className="py-4 px-7">
                      <div className="flex items-center gap-3">
                        <span
                          className="w-2.5 h-2.5 rounded-full border border-black/10 shrink-0"
                          style={{ backgroundColor: primarySwatch }}
                        />
                        <div>
                          <p className="font-medium text-[#0F1115]">{proj.name}</p>
                          <p className="text-xs font-mono text-[#64748B]">
                            {proj.instagramHandle}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-4 px-4 text-xs font-mono text-[#525866]">
                      {dom || "—"}
                    </td>
                    <td className="py-4 px-4 text-xs text-[#525866]">
                      {proj.feedbackSummary.winningHookType}
                    </td>
                    <td className="py-4 px-4 text-right font-mono tabular-nums text-[#0F1115]">
                      {pPending}
                    </td>
                    <td className="py-4 px-4 text-right font-mono tabular-nums text-[#0F1115]">
                      {pSched}
                    </td>
                    <td className="py-4 px-7 text-right text-xs text-[#64748B]">
                      {proj.metaConfig.publishMode === "hybrid"
                        ? "Hibrit (API + Paket)"
                        : proj.metaConfig.publishMode === "meta_graph_api"
                          ? "Meta Graph API"
                          : "Hazır Yayın Paketi"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
