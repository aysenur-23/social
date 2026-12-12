"use client";

import React, { useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  BellRing,
  CheckCircle2,
  Copy,
  Download,
  Fingerprint,
  Link2,
  Loader2,
  Send,
  Settings2,
  ShieldCheck,
  Sparkles,
  Undo2,
  Wand2,
  Webhook,
} from "lucide-react";
import type {
  ContentItem,
  ContentStatus,
  MetaConfig,
  PerformanceLog,
  Project,
  TrendRadarBrief,
  WebhookDeliveryLog,
  WebhookTriggerType,
} from "@/lib/types";
import { clampStr } from "@/lib/types";
import { loadMediaAsset, triggerFileDownload } from "@/lib/media-store";
import {
  buildCalendarPeakAlerts,
  type PeakTimeRecommendation,
} from "@/lib/peak-time-advisor";
import {
  computeEngagementRatePct,
  findMatchingLogForContent,
} from "@/lib/calendar-performance";
import { getScheduledItemsSummary } from "@/lib/webhook-dispatcher";
import PeakTimeSmartAlerts from "./PeakTimeSmartAlerts";
import CalendarPerformancePanel from "./CalendarPerformancePanel";
import WebhookAutomationLogsPanel from "./WebhookAutomationLogsPanel";
import DragDropCalendarBoard, {
  APPROVAL_STATUS_META,
} from "./DragDropCalendarBoard";

interface CalendarPublishModuleProps {
  activeProject: Project;
  allProjects: Project[];
  projectContents: ContentItem[];
  allContents: ContentItem[];
  allLogs: PerformanceLog[];
  trendBrief?: TrendRadarBrief | null;
  onCacheTrendBrief?: (brief: TrendRadarBrief) => void;
  onAddPerformanceLog?: (
    log: Omit<PerformanceLog, "id" | "ownerId" | "createdAt">
  ) => Promise<void>;
  onScheduleContent: (
    contentId: string,
    scheduledAt: string,
    status?: ContentStatus
  ) => Promise<void>;
  onAutoScheduleAllApproved: () => Promise<number>;
  onUpdateMetaConfig: (metaConfig: MetaConfig) => Promise<void>;
  webhookLogs: WebhookDeliveryLog[];
  autoEngineRunning: boolean;
  lastEngineCheckAt: string | null;
  onDispatchWebhook: (params: {
    mode: "test" | "publish" | "auto_scheduled";
    triggerType: WebhookTriggerType;
    project: Project;
    item?: ContentItem | null;
    webhookUrlOverride?: string;
    attempt?: number;
    maxAttempts?: number;
  }) => Promise<{ ok: boolean; message: string; detail?: string; retryable: boolean }>;
  onTriggerAllDueWebhooks: (
    scope: "project" | "all"
  ) => Promise<{ attempted: number; succeeded: number; failed: number }>;
  onDeleteWebhookLog: (logId: string) => Promise<void>;
  onClearProjectWebhookLogs: () => Promise<void>;
  onNavigateApproval?: () => void;
  onNavigateTrendRadar?: () => void;
}

export default function CalendarPublishModule({
  activeProject,
  allProjects,
  projectContents,
  allContents,
  allLogs,
  trendBrief = null,
  onCacheTrendBrief,
  onAddPerformanceLog,
  onScheduleContent,
  onAutoScheduleAllApproved,
  onUpdateMetaConfig,
  webhookLogs,
  autoEngineRunning,
  lastEngineCheckAt,
  onDispatchWebhook,
  onTriggerAllDueWebhooks,
  onDeleteWebhookLog,
  onClearProjectWebhookLogs,
  onNavigateApproval,
  onNavigateTrendRadar,
}: CalendarPublishModuleProps) {
  const [tab, setTab] = useState<"calendar" | "webhooks" | "meta">("calendar");
  const [scope, setScope] = useState<"project" | "all">("project");
  const [selectedItemId, setSelectedItemId] = useState<string>("");
  const [scheduleDraftById, setScheduleDraftById] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [webhookBusy, setWebhookBusy] = useState(false);
  const [webhookResult, setWebhookResult] = useState<{
    ok: boolean;
    message: string;
    detail?: string;
  } | null>(null);

  // Meta API & Webhook Config Form (live-synced with activeProject.metaConfig)
  const metaIgBusinessId = activeProject.metaConfig.instagramBusinessId || "";
  const metaFbPageId = activeProject.metaConfig.facebookPageId || "";
  const metaPublishMode: MetaConfig["publishMode"] =
    activeProject.metaConfig.publishMode || "ready_package";
  const metaWebhookUrl = activeProject.metaConfig.webhookUrl || "";
  const metaAutoTriggerEnabled = Boolean(activeProject.metaConfig.autoTriggerEnabled);
  const metaAutoMarkPublished = activeProject.metaConfig.autoMarkPublished !== false;
  const metaMaxRetries = Math.min(
    3,
    Math.max(1, Number(activeProject.metaConfig.maxRetries) || 2)
  );
  const metaPlatformPreset: NonNullable<MetaConfig["platformPreset"]> =
    activeProject.metaConfig.platformPreset || "make";

  const [igBusinessId, setIgBusinessId] = useState(metaIgBusinessId);
  const [fbPageId, setFbPageId] = useState(metaFbPageId);
  const [publishMode, setPublishMode] = useState<MetaConfig["publishMode"]>(metaPublishMode);
  const [webhookUrl, setWebhookUrl] = useState(metaWebhookUrl);
  const [autoTriggerEnabled, setAutoTriggerEnabled] = useState<boolean>(
    metaAutoTriggerEnabled
  );
  const [autoMarkPublished, setAutoMarkPublished] = useState<boolean>(
    metaAutoMarkPublished
  );
  const [maxRetries, setMaxRetries] = useState<number>(metaMaxRetries);
  const [platformPreset, setPlatformPreset] = useState<
    NonNullable<MetaConfig["platformPreset"]>
  >(metaPlatformPreset);

  const metaSyncKey = `${activeProject.id}|${metaIgBusinessId}|${metaFbPageId}|${metaPublishMode}|${metaWebhookUrl}|${metaAutoTriggerEnabled}|${metaAutoMarkPublished}|${metaMaxRetries}|${metaPlatformPreset}`;
  const [prevMetaSyncKey, setPrevMetaSyncKey] = useState(metaSyncKey);
  if (prevMetaSyncKey !== metaSyncKey) {
    setPrevMetaSyncKey(metaSyncKey);
    setIgBusinessId(metaIgBusinessId);
    setFbPageId(metaFbPageId);
    setPublishMode(metaPublishMode);
    setWebhookUrl(metaWebhookUrl);
    setAutoTriggerEnabled(metaAutoTriggerEnabled);
    setAutoMarkPublished(metaAutoMarkPublished);
    setMaxRetries(metaMaxRetries);
    setPlatformPreset(metaPlatformPreset);
  }

  const pool = scope === "project" ? projectContents : allContents;
  const approvedUnscheduled = projectContents.filter(
    (c) => c.status === "approved" && !c.scheduledAt
  );
  const scheduledItems = pool.filter((c) => Boolean(c.scheduledAt?.trim()));

  const projectWebhookErrorCount = useMemo(
    () =>
      webhookLogs.filter(
        (l) =>
          l.status === "failed" &&
          (scope === "all" || l.projectId === activeProject.id)
      ).length,
    [webhookLogs, scope, activeProject.id]
  );

  const dueSummary = useMemo(
    () => getScheduledItemsSummary(pool, allProjects),
    [pool, allProjects]
  );

  const selectedItem =
    pool.find((c) => c.id === selectedItemId) ||
    scheduledItems[0] ||
    pool[0] ||
    null;

  // Per-post peak engagement hour recommendations
  const peakRecommendations = useMemo(
    () => buildCalendarPeakAlerts(pool, allProjects, allLogs, activeProject),
    [pool, allProjects, allLogs, activeProject]
  );

  const peakRecById = useMemo(() => {
    const map = new Map<string, PeakTimeRecommendation>();
    for (const r of peakRecommendations) map.set(r.contentId, r);
    return map;
  }, [peakRecommendations]);

  const selectedPeakRec = selectedItem ? peakRecById.get(selectedItem.id) || null : null;
  const selectedPerfLog = useMemo(
    () => (selectedItem ? findMatchingLogForContent(selectedItem, allLogs) : null),
    [selectedItem, allLogs]
  );

  const getDefaultScheduleSlot = () => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    const bestHour = activeProject.feedbackSummary.bestHours?.[0] || "19:30";
    return `${yyyy}-${mm}-${dd}T${bestHour}`;
  };

  const scheduleInput = selectedItem
    ? scheduleDraftById[selectedItem.id] ??
      selectedItem.scheduledAt ??
      selectedPeakRec?.recommendedIsoDateTime ??
      getDefaultScheduleSlot()
    : "";

  const setScheduleInput = (val: string) => {
    if (!selectedItem) return;
    setScheduleDraftById((prev) => ({ ...prev, [selectedItem.id]: val }));
  };

  const handleAutoSchedule = async () => {
    setBusy(true);
    setNotice(null);
    try {
      const count = await onAutoScheduleAllApproved();
      setNotice(
        count > 0
          ? `${count} onaylı içerik hedef kitlenizin en aktif gün ve saatlerine otomatik yerleştirildi.`
          : "Otomatik planlanacak yeni onaylı içerik bulunmuyor."
      );
    } finally {
      setBusy(false);
    }
  };

  const handleSaveSchedule = async (status?: ContentStatus) => {
    if (!selectedItem || !scheduleInput) return;
    setBusy(true);
    setNotice(null);
    try {
      const resolvedStatus: ContentStatus =
        status ??
        (selectedItem.status === "approved" ? "scheduled" : selectedItem.status);
      await onScheduleContent(selectedItem.id, scheduleInput, resolvedStatus);
      setNotice(
        resolvedStatus === "published"
          ? "İçerik yayınlandı olarak işaretlendi."
          : `Yayın tarihi güncellendi (${APPROVAL_STATUS_META[resolvedStatus].label}).`
      );
    } finally {
      setBusy(false);
    }
  };

  const handleDropItemOnDate = async (
    item: ContentItem,
    targetIsoDate: string
  ) => {
    setBusy(true);
    setNotice(null);
    try {
      const existingTime =
        (item.scheduledAt || "").split("T")[1]?.slice(0, 5) ||
        peakRecById.get(item.id)?.recommendedHour ||
        activeProject.feedbackSummary.bestHours?.[0] ||
        "19:30";
      const nextSlot = `${targetIsoDate}T${existingTime}`;
      const nextStatus: ContentStatus =
        item.status === "approved" ? "scheduled" : item.status;

      await onScheduleContent(item.id, nextSlot, nextStatus);
      setScheduleDraftById((prev) => ({ ...prev, [item.id]: nextSlot }));
      setSelectedItemId(item.id);
      const formattedDate = new Date(`${targetIsoDate}T12:00:00`).toLocaleDateString(
        "tr-TR",
        { day: "numeric", month: "long" }
      );
      setNotice(
        `“${item.title}” ${formattedDate} · ${existingTime} tarihine taşındı (${APPROVAL_STATUS_META[nextStatus].label}).`
      );
    } finally {
      setBusy(false);
    }
  };

  const handleUnscheduleItem = async (item: ContentItem) => {
    if (item.status === "published") return;
    setBusy(true);
    setNotice(null);
    try {
      const nextStatus: ContentStatus =
        item.status === "scheduled" ? "approved" : item.status;
      await onScheduleContent(item.id, "", nextStatus);
      setScheduleDraftById((prev) => {
        const copy = { ...prev };
        delete copy[item.id];
        return copy;
      });
      setNotice(`“${item.title}” takvimden çıkarılıp planlanmamış havuza alındı.`);
    } finally {
      setBusy(false);
    }
  };

  const handleApplyPeakTime = async (rec: PeakTimeRecommendation) => {
    setBusy(true);
    setNotice(null);
    try {
      await onScheduleContent(rec.contentId, rec.recommendedIsoDateTime, "scheduled");
      setScheduleDraftById((prev) => ({
        ...prev,
        [rec.contentId]: rec.recommendedIsoDateTime,
      }));
      setSelectedItemId(rec.contentId);
      setNotice(
        `“${rec.title}” günün en yüksek etkileşim saati (${rec.recommendedHour}) için güncellendi.`
      );
    } finally {
      setBusy(false);
    }
  };

  const handleApplyAllPeakTimes = async (recs: PeakTimeRecommendation[]) => {
    if (recs.length === 0) return;
    setBusy(true);
    setNotice(null);
    try {
      for (const rec of recs) {
        await onScheduleContent(rec.contentId, rec.recommendedIsoDateTime, "scheduled");
      }
      setNotice(
        `${recs.length} paylaşım günün en yüksek etkileşim saatlerine başarıyla taşındı.`
      );
    } finally {
      setBusy(false);
    }
  };

  const handleExportReadyPackage = async (item: ContentItem) => {
    const proj = allProjects.find((p) => p.id === item.projectId) || activeProject;
    const slug = item.title
      .toLowerCase()
      .replace(/[^a-z0-9ğüşıöç]+/gi, "_")
      .slice(0, 32);

    const briefText = [
      `KARE STÜDYO — HAZIR YAYIN PAKETİ`,
      `Proje: ${proj.name} (${proj.instagramHandle})`,
      `Başlık: ${item.title}`,
      `Format: ${item.type.toUpperCase()}`,
      `Planlı Zaman: ${item.scheduledAt || item.bestTimeSlot}`,
      ``,
      `--- 0-3 SN KANCA ---`,
      item.hook,
      ``,
      `--- INSTAGRAM AÇIKLAMA METNİ ---`,
      item.caption,
      ``,
      `--- ETİKETLER ---`,
      item.hashtags.join(" "),
      ``,
      `--- SAHNE PLANI ---`,
      ...item.scenes.map(
        (s) =>
          `Sahne ${s.sceneNumber} (${s.durationSec}sn | ${s.shotType}): Ekranda: "${s.onScreenText}" | Seslendirme: "${s.voiceoverLine}"`
      ),
    ].join("\n");

    triggerFileDownload(`${slug}_yayin_paketi.txt`, briefText, true);

    if (item.coverImageUrl) {
      triggerFileDownload(`${slug}_kapak.jpg`, item.coverImageUrl, false);
    }

    const [audio, video] = await Promise.all([
      loadMediaAsset(`audio_${item.id}`),
      loadMediaAsset(`video_${item.id}`),
    ]);

    if (audio) {
      triggerFileDownload(`${slug}_seslendirme.wav`, audio, false);
    }
    if (video) {
      triggerFileDownload(`${slug}_video.webm`, video, false);
    }

    const included: string[] = ["metin/etiket brifi"];
    if (item.coverImageUrl) included.push("kapak görseli");
    if (audio) included.push("WAV seslendirme");
    if (video) included.push("canlandırılmış video");

    setNotice(`Hazır yayın paketi indirildi (${included.join(", ")}).`);
  };

  const handleDispatchWebhook = async (
    mode: "test" | "publish",
    item?: ContentItem | null
  ) => {
    const targetProject =
      (item && allProjects.find((p) => p.id === item.projectId)) || activeProject;
    const targetUrl = (
      (targetProject.id === activeProject.id ? webhookUrl : targetProject.metaConfig.webhookUrl) ||
      targetProject.metaConfig.webhookUrl ||
      ""
    ).trim();

    if (!targetUrl) {
      setWebhookResult({
        ok: false,
        message:
          "Önce Meta API & Webhook sekmesinden geçerli bir HTTPS Webhook adresi kaydedin.",
      });
      return;
    }

    setWebhookBusy(true);
    setWebhookResult(null);
    setNotice(null);
    try {
      const outcome = await onDispatchWebhook({
        mode,
        triggerType: mode === "test" ? "test" : "manual",
        project: targetProject,
        item: item ?? null,
        webhookUrlOverride: targetUrl,
        attempt: 1,
      });

      setWebhookResult({
        ok: outcome.ok,
        message: outcome.message,
        detail: outcome.detail,
      });
      if (outcome.ok) {
        setNotice(outcome.message);
      }
    } finally {
      setWebhookBusy(false);
    }
  };

  const handleSaveMeta = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      const validIds =
        /^\d{6,25}$/.test(igBusinessId.trim()) && /^\d{6,25}$/.test(fbPageId.trim());
      const cleanWebhook = clampStr(webhookUrl, 240);
      await onUpdateMetaConfig({
        instagramBusinessId: clampStr(igBusinessId, 40),
        facebookPageId: clampStr(fbPageId, 40),
        publishMode,
        webhookUrl: cleanWebhook,
        connectionStatus: validIds ? "verified_format" : "not_configured",
        lastCheckedAt: new Date().toLocaleString("tr-TR", {
          day: "2-digit",
          month: "short",
          hour: "2-digit",
          minute: "2-digit",
        }),
        autoTriggerEnabled: Boolean(autoTriggerEnabled && cleanWebhook),
        autoMarkPublished,
        maxRetries,
        platformPreset,
      });
      setNotice(
        validIds
          ? "Meta hesap kimlikleri ve Webhook otomasyon ayarları kaydedildi."
          : cleanWebhook
            ? "Webhook adresi ve otomatik tetikleme ayarları kaydedildi."
            : "Yayın modu kaydedildi. Otomatik dış aktarım için geçerli bir HTTPS Webhook URL ekleyin."
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-900/[0.06]">
        <div>
          <p className="text-xs font-mono text-[#64748B]">
            {activeProject.name} · Akıllı Zamanlama, Zirve Saat Bildirimleri ve Meta API
          </p>
          <h1 className="font-display text-3xl sm:text-[40px] font-normal tracking-[-0.025em] leading-[1.08] text-[#111318] mt-1">
            Akıllı İçerik Takvimi
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-900/[0.04] rounded-xl">
            <button
              type="button"
              onClick={() => setTab("calendar")}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-all whitespace-nowrap shrink-0 ${
                tab === "calendar"
                  ? "bg-white text-[#111318] shadow-sm"
                  : "text-[#525866] hover:text-[#111318]"
              }`}
            >
              Yayın Takvimi
            </button>
            <button
              type="button"
              onClick={() => setTab("webhooks")}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-lg transition-all whitespace-nowrap shrink-0 ${
                tab === "webhooks"
                  ? "bg-white text-[#111318] shadow-sm"
                  : "text-[#525866] hover:text-[#111318]"
              }`}
            >
              <Webhook className="w-3.5 h-3.5" />
              <span>Webhook &amp; Hata Logları</span>
              {projectWebhookErrorCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-md text-[10px] font-mono bg-[#FEF2F2] text-[#DC2626] border border-[#FECACA] tabular-nums">
                  {projectWebhookErrorCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setTab("meta")}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-lg transition-all whitespace-nowrap shrink-0 ${
                tab === "meta"
                  ? "bg-white text-[#111318] shadow-sm"
                  : "text-[#525866] hover:text-[#111318]"
              }`}
            >
              <Settings2 className="w-3.5 h-3.5" />
              <span>Takvim Ayarları</span>
            </button>
          </div>

          {tab === "calendar" && (
            <button
              type="button"
              onClick={handleAutoSchedule}
              disabled={busy || approvedUnscheduled.length === 0}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#111318] text-white rounded-xl shadow-[0_6px_16px_-6px_rgba(15,23,42,0.3)] hover:bg-[#1E222B] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
            >
              <Wand2 className="w-3.5 h-3.5" />
              <span>Onaylıları Otomatik Planla ({approvedUnscheduled.length})</span>
            </button>
          )}
        </div>
      </div>

      {notice && (
        <div className="px-5 py-3.5 text-xs sm:text-sm text-[#15803D] studio-glass rounded-2xl flex items-center gap-2.5">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {tab === "calendar" ? (
        <div className="space-y-8">
          {/* Compact Webhook Automation & Error Quick Strip */}
          <div className="px-5 py-3.5 studio-glass rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 text-xs">
              <Webhook className="w-4 h-4 text-[#111318] shrink-0" />
              <span className="font-medium text-[#111318]">
                Otomatik Webhook Tetikleyici:
              </span>
              <span
                className={`px-2 py-0.5 rounded-md font-medium border ${
                  activeProject.metaConfig.autoTriggerEnabled &&
                  activeProject.metaConfig.webhookUrl?.trim()
                    ? "bg-[#F0FDF4] border-[#BBF7D0] text-[#15803D]"
                    : "bg-[#F8F9FA] border-slate-900/[0.08] text-[#525866]"
                }`}
              >
                {activeProject.metaConfig.autoTriggerEnabled &&
                activeProject.metaConfig.webhookUrl?.trim()
                  ? "Aktif (Planlı saatte otomatik iletir)"
                  : activeProject.metaConfig.webhookUrl?.trim()
                    ? "Beklemede (Manuel)"
                    : "URL Tanımlı Değil"}
              </span>
              <span className="text-[#64748B] font-mono tabular-nums">
                · Planlı: {dueSummary.totalScheduled} · Zamanı Gelen:{" "}
                {dueSummary.dueItems.length}
                {projectWebhookErrorCount > 0
                  ? ` · ${projectWebhookErrorCount} hata logu`
                  : ""}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setTab("meta")}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#111318] text-white rounded-xl hover:bg-[#1E222B] whitespace-nowrap"
              >
                <Settings2 className="w-3.5 h-3.5" />
                <span>Webhook URL &amp; Test</span>
              </button>
              <button
                type="button"
                onClick={() => setTab("webhooks")}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-slate-900/[0.1] text-[#111318] rounded-xl hover:bg-[#F7F6F3] whitespace-nowrap"
              >
                <span>Kuyruk &amp; Hata Logları</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Smart Peak Engagement Hour Notification Module */}
          <PeakTimeSmartAlerts
            recommendations={peakRecommendations}
            selectedContentId={selectedItem?.id}
            busy={busy}
            onSelectContent={(id) => setSelectedItemId(id)}
            onApplyPeakTime={handleApplyPeakTime}
            onApplyAllPeakTimes={handleApplyAllPeakTimes}
          />

          {/* Embedded Calendar Performance & Trend Radar Comparative Analytics Panel */}
          <CalendarPerformancePanel
            activeProject={activeProject}
            scope={scope}
            contents={pool}
            logs={allLogs}
            selectedItem={selectedItem}
            trendBrief={trendBrief}
            onCacheTrendBrief={(brief) => onCacheTrendBrief?.(brief)}
            onNavigateTrendRadar={onNavigateTrendRadar}
            onSelectCalendarItem={(id) => setSelectedItemId(id)}
            onAddPerformanceLog={onAddPerformanceLog}
          />

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            {/* Drag-and-Drop Monthly / Weekly Color-Coded Calendar Board (8 cols) */}
            <div className="xl:col-span-8">
              <DragDropCalendarBoard
                activeProject={activeProject}
                allProjects={allProjects}
                pool={pool}
                scope={scope}
                onScopeChange={setScope}
                selectedItemId={selectedItem?.id || ""}
                onSelectItem={(id) => setSelectedItemId(id)}
                peakRecById={peakRecById}
                busy={busy}
                onDropItemOnDate={handleDropItemOnDate}
                onUnscheduleItem={handleUnscheduleItem}
              />
            </div>

            {/* Right 4 cols: Selected Item Inspector, Status, Peak-Hour & Publisher */}
            <div className="xl:col-span-4 space-y-5">
              <section className="studio-glass rounded-3xl p-6 space-y-4">
                {!selectedItem ? (
                  <p className="text-xs text-[#64748B] py-6 text-center">
                    Takvimden veya planlanmamış havuzdan bir içerik seçin.
                  </p>
                ) : (
                  (() => {
                    const selectedMeta = APPROVAL_STATUS_META[selectedItem.status];
                    const SelectedStatusIcon = selectedMeta.icon;
                    return (
                      <>
                        <div className="flex items-start gap-3">
                          <div className="w-14 h-16 rounded-xl overflow-hidden bg-slate-100 border border-slate-900/[0.07] shrink-0">
                            {selectedItem.coverImageUrl && (
                              <img
                                src={selectedItem.coverImageUrl}
                                alt={selectedItem.title}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            )}
                          </div>
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-medium border ${selectedMeta.cardBg} ${selectedMeta.cardBorder} ${selectedMeta.textColor}`}
                              >
                                <SelectedStatusIcon className="w-3 h-3 shrink-0" />
                                <span>{selectedMeta.label}</span>
                              </span>
                              <span className="text-[11px] font-mono text-[#64748B]">
                                {selectedItem.type === "reels"
                                  ? "Reels"
                                  : selectedItem.type === "carousel"
                                    ? "Karusel"
                                    : "Gönderi"}
                              </span>
                            </div>
                            <h3 className="text-sm font-medium text-[#111318] leading-snug">
                              {selectedItem.title}
                            </h3>
                          </div>
                        </div>

                        {selectedItem.designSignature?.labelTr && (
                          <div className="px-3 py-2 rounded-xl bg-[#F7F6F3] border border-slate-900/[0.07] text-[11px] text-[#525866] flex items-start gap-2">
                            <Fingerprint className="w-3.5 h-3.5 text-[#111318] shrink-0 mt-0.5" />
                            <span>
                              <strong className="font-medium text-[#111318]">
                                Özgün Tasarım İmzası:
                              </strong>{" "}
                              {selectedItem.designSignature.labelTr}
                            </span>
                          </div>
                        )}

                        {selectedPerfLog && (
                          <div className="p-3.5 rounded-2xl bg-white/90 border border-slate-900/[0.08] space-y-2">
                            <div className="flex items-center justify-between text-[11px] font-mono text-[#64748B]">
                              <span>Kayıtlı İçerik Performansı</span>
                              <span className="tabular-nums">
                                {selectedPerfLog.publishedDate}
                              </span>
                            </div>
                            <div className="grid grid-cols-3 gap-2 text-center">
                              <div className="bg-[#F8F9FA] rounded-xl py-2 px-1">
                                <span className="block text-[10px] text-[#64748B]">
                                  İzlenme
                                </span>
                                <span className="font-mono text-xs font-semibold text-[#111318] tabular-nums">
                                  {selectedPerfLog.views.toLocaleString("tr-TR")}
                                </span>
                              </div>
                              <div className="bg-[#F8F9FA] rounded-xl py-2 px-1">
                                <span className="block text-[10px] text-[#64748B]">
                                  Etkileşim
                                </span>
                                <span className="font-mono text-xs font-semibold text-[#15803D] tabular-nums">
                                  %{computeEngagementRatePct(selectedPerfLog).toFixed(2)}
                                </span>
                              </div>
                              <div className="bg-[#F8F9FA] rounded-xl py-2 px-1">
                                <span className="block text-[10px] text-[#64748B]">
                                  3sn Tutma
                                </span>
                                <span className="font-mono text-xs font-semibold text-[#111318] tabular-nums">
                                  %{selectedPerfLog.hookRetention3sPct}
                                </span>
                              </div>
                            </div>
                          </div>
                        )}

                        {(selectedItem.status === "pending_approval" ||
                          selectedItem.status === "revision_requested") &&
                          onNavigateApproval && (
                            <button
                              type="button"
                              onClick={onNavigateApproval}
                              className="w-full inline-flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs font-medium bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E] rounded-xl hover:bg-[#FEF3C7] transition-colors"
                            >
                              <span>Onay &amp; Revize Ekranında İncele</span>
                              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                            </button>
                          )}

                        {/* Per-Post Peak Engagement Hour Recommendation Box */}
                        {selectedPeakRec && selectedItem.status !== "published" && (
                          <div className="p-4 rounded-2xl bg-slate-900/[0.03] border border-slate-900/[0.07] space-y-2.5">
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <span className="inline-flex items-center gap-1.5 font-medium text-[#111318]">
                                <Sparkles className="w-3.5 h-3.5 text-[#15803D]" />
                                Günün Zirve Saati
                              </span>
                              <span className="font-mono font-semibold text-[#111318] tabular-nums">
                                {selectedPeakRec.recommendedHour}
                              </span>
                            </div>
                            <p className="text-xs text-[#525866] leading-relaxed">
                              {selectedPeakRec.reason}
                            </p>
                            {!selectedPeakRec.isAlreadyOptimal && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleApplyPeakTime(selectedPeakRec)}
                                className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#111318] text-white rounded-xl hover:bg-[#1E222B] disabled:opacity-50 transition-colors"
                              >
                                <BellRing className="w-3.5 h-3.5" />
                                <span className="tabular-nums">
                                  Önerilen {selectedPeakRec.recommendedHour} Saatine Uygula
                                </span>
                              </button>
                            )}
                          </div>
                        )}

                        {selectedItem.status !== "published" && (
                          <div className="space-y-2.5 pt-3 border-t border-slate-900/[0.06]">
                            <div className="flex items-center justify-between gap-2">
                              <label className="block text-xs font-medium text-[#111318]">
                                Yayın Tarih ve Saati
                              </label>
                              {selectedItem.scheduledAt && (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => handleUnscheduleItem(selectedItem)}
                                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#525866] hover:text-[#111318]"
                                >
                                  <Undo2 className="w-3 h-3" />
                                  <span>Takvimden Çıkar</span>
                                </button>
                              )}
                            </div>
                            <input
                              type="datetime-local"
                              value={scheduleInput}
                              onChange={(e) => setScheduleInput(e.target.value)}
                              className="w-full min-h-[40px] px-3 py-2 text-xs font-mono bg-white/90 border border-slate-900/[0.08] rounded-xl focus:outline-none focus:border-[#111318]"
                            />
                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={() => handleSaveSchedule()}
                                disabled={busy}
                                className="flex-1 px-3 py-2.5 text-xs font-medium bg-[#111318] text-white rounded-xl shadow-[0_6px_16px_-6px_rgba(15,23,42,0.3)] hover:bg-[#1E222B] disabled:opacity-50 whitespace-nowrap"
                              >
                                Takvime Kaydet
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSaveSchedule("published")}
                                disabled={busy}
                                className="px-3 py-2.5 text-xs font-medium bg-white/90 border border-slate-900/[0.08] text-[#15803D] rounded-xl hover:bg-white whitespace-nowrap shrink-0"
                              >
                                Yayınlandı İşaretle
                              </button>
                            </div>
                          </div>
                        )}

                        <div className="pt-3 border-t border-slate-900/[0.06] space-y-2.5">
                          <p className="text-xs font-medium text-[#111318]">
                            Hazır Yayın Paketi &amp; Webhook Gönderimi
                          </p>
                          <div className="flex flex-col gap-2">
                            <button
                              type="button"
                              onClick={() => handleExportReadyPackage(selectedItem)}
                              className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 text-xs font-medium bg-[#2563EB] text-white rounded-xl hover:bg-[#1D4ED8] transition-colors"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>Hazır Yayın Paketini İndir (Görsel + Video + Ses + Metin)</span>
                            </button>

                            {(webhookUrl || activeProject.metaConfig.webhookUrl)?.trim() ? (
                              <button
                                type="button"
                                disabled={webhookBusy || busy}
                                onClick={() => handleDispatchWebhook("publish", selectedItem)}
                                className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 text-xs font-medium bg-[#111318] text-white rounded-xl hover:bg-[#1E222B] disabled:opacity-55 transition-colors"
                              >
                                {webhookBusy ? (
                                  <>
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                    <span>Webhook Gönderiliyor...</span>
                                  </>
                                ) : (
                                  <>
                                    <Send className="w-3.5 h-3.5" />
                                    <span>Webhook ile Yayınla</span>
                                  </>
                                )}
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setTab("meta")}
                                className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-medium bg-[#F8F9FA] border border-slate-900/[0.08] text-[#525866] rounded-xl hover:text-[#111318] hover:bg-white transition-colors"
                              >
                                <Link2 className="w-3.5 h-3.5" />
                                <span>Otomatik Yayın için Webhook Tanımla</span>
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard?.writeText(
                                  `${selectedItem.caption}\n\n${selectedItem.hashtags.join(" ")}`
                                );
                                setNotice("Açıklama metni ve hashtag seti panoya kopyalandı.");
                              }}
                              className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 text-xs font-medium bg-white/90 border border-slate-900/[0.08] text-[#111318] rounded-xl hover:bg-white transition-colors"
                            >
                              <Copy className="w-3.5 h-3.5" />
                              <span>Metin + Etiketleri Kopyala</span>
                            </button>
                          </div>

                          {webhookResult && (
                            <div
                              className={`p-3 rounded-xl text-xs border space-y-1 ${
                                webhookResult.ok
                                  ? "bg-[#F4F8F4] border-[#15803D]/20 text-[#14532D]"
                                  : "bg-[#FEF2F2] border-[#DC2626]/20 text-[#B91C1C]"
                              }`}
                            >
                              <div className="flex items-start gap-2">
                                {webhookResult.ok ? (
                                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#15803D]" />
                                ) : (
                                  <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#DC2626]" />
                                )}
                                <span>{webhookResult.message}</span>
                              </div>
                              {webhookResult.detail && (
                                <p className="font-mono text-[10px] opacity-80 break-all pl-5">
                                  Yanıt: {webhookResult.detail}
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      </>
                    );
                  })()
                )}
              </section>
            </div>
          </div>
        </div>
      ) : tab === "webhooks" ? (
        <WebhookAutomationLogsPanel
          activeProject={activeProject}
          allProjects={allProjects}
          poolContents={pool}
          webhookLogs={webhookLogs}
          scope={scope}
          autoEngineRunning={autoEngineRunning}
          lastEngineCheckAt={lastEngineCheckAt}
          onUpdateMetaConfig={async (nextCfg) => {
            setWebhookUrl(nextCfg.webhookUrl || "");
            setPlatformPreset(nextCfg.platformPreset || "zapier");
            setAutoTriggerEnabled(Boolean(nextCfg.autoTriggerEnabled));
            setAutoMarkPublished(nextCfg.autoMarkPublished !== false);
            setMaxRetries(
              Math.min(3, Math.max(1, Number(nextCfg.maxRetries) || 2))
            );
            await onUpdateMetaConfig(nextCfg);
          }}
          onTriggerContentWebhook={async ({ item, triggerType, attempt }) => {
            const targetProject =
              allProjects.find((p) => p.id === item.projectId) || activeProject;
            const res = await onDispatchWebhook({
              mode: "auto_scheduled",
              triggerType,
              project: targetProject,
              item,
              attempt,
            });
            return { ok: res.ok, message: res.message };
          }}
          onTriggerTestWebhook={async (overrideUrl?: string) => {
            const res = await onDispatchWebhook({
              mode: "test",
              triggerType: "test",
              project: activeProject,
              webhookUrlOverride:
                overrideUrl || webhookUrl || activeProject.metaConfig.webhookUrl,
            });
            return { ok: res.ok, message: res.message, detail: res.detail };
          }}
          onTriggerAllDue={() => onTriggerAllDueWebhooks(scope)}
          onDeleteWebhookLog={onDeleteWebhookLog}
          onClearProjectWebhookLogs={onClearProjectWebhookLogs}
          onOpenMetaSettings={() => setTab("meta")}
        />
      ) : (
        /* Tab 3: Calendar Settings — External Platform Webhook (Zapier/Make/n8n) & Meta API */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-7 studio-glass rounded-3xl p-6 sm:p-7">
            <div className="flex items-center gap-2 mb-1">
              <Settings2 className="w-4 h-4 text-[#111318]" />
              <h2 className="text-base font-medium text-[#111318]">
                İçerik Takvimi Ayarları &amp; Harici Webhook — {activeProject.instagramHandle}
              </h2>
            </div>
            <p className="text-xs text-[#64748B] mb-5">
              Zapier, Make, n8n veya kendi sunucunuzun HTTPS Webhook URL adresini bağlayın,
              bağlantıyı anında test edin ve yayın otomasyon kurallarını yapılandırın.
            </p>

            <form onSubmit={handleSaveMeta} className="space-y-5">
              {/* Primary Card: External Platform Webhook URL + Instant Test Trigger */}
              <div className="p-4 sm:p-5 rounded-2xl bg-[#F7F6F3] border border-slate-900/[0.08] space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Webhook className="w-4 h-4 text-[#111318]" />
                    <span className="text-xs font-semibold text-[#111318]">
                      Harici Platform Webhook URL
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1">
                    {(
                      [
                        { id: "zapier", label: "Zapier" },
                        { id: "make", label: "Make" },
                        { id: "n8n", label: "n8n" },
                        { id: "custom", label: "Özel HTTPS" },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setPlatformPreset(opt.id)}
                        className={`px-2.5 py-1 text-[11px] font-medium rounded-lg transition-colors ${
                          platformPreset === opt.id
                            ? "bg-[#111318] text-white"
                            : "bg-white border border-slate-900/[0.08] text-[#525866] hover:text-[#111318]"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[#111318]">
                    Webhook URL (HTTPS)
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="url"
                      value={webhookUrl}
                      onChange={(e) => setWebhookUrl(e.target.value)}
                      placeholder={
                        platformPreset === "zapier"
                          ? "https://hooks.zapier.com/hooks/catch/123456/abcdef/"
                          : platformPreset === "make"
                            ? "https://hook.eu1.make.com/abc123def456..."
                            : platformPreset === "n8n"
                              ? "https://n8n.alanadiniz.com/webhook/kare-studyo"
                              : "https://api.alanadiniz.com/webhooks/kare-studyo"
                      }
                      className="flex-1 min-h-[42px] px-3.5 py-2 text-sm font-mono bg-white border border-slate-900/[0.1] rounded-xl focus:outline-none focus:border-[#111318]"
                    />
                    <button
                      type="button"
                      disabled={webhookBusy || !webhookUrl.trim()}
                      onClick={() => handleDispatchWebhook("test")}
                      className="inline-flex items-center justify-center gap-2 min-h-[42px] px-4 py-2 text-xs sm:text-sm font-medium bg-white border border-slate-900/[0.14] text-[#111318] rounded-xl hover:bg-[#FAF9F6] disabled:opacity-45 whitespace-nowrap shrink-0"
                    >
                      {webhookBusy ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Test Ediliyor...</span>
                        </>
                      ) : (
                        <>
                          <Send className="w-4 h-4" />
                          <span>Test Tetikle</span>
                        </>
                      )}
                    </button>
                  </div>
                  <p className="text-[11px] text-[#64748B]">
                    {platformPreset === "zapier"
                      ? "Zapier'da 'Webhooks by Zapier → Catch Hook' tetikleyicisinin ürettiği HTTPS adresini yapıştırıp Test Tetikle'ye basın."
                      : platformPreset === "make"
                        ? "Make senaryonuzdaki 'Custom Webhook' modülünün HTTPS adresini girip örnek veri yapısını Test Tetikle ile gönderin."
                        : platformPreset === "n8n"
                          ? "n8n Webhook düğümünüzü POST yöntemine ayarlayın ve Production URL adresini buraya yapıştırın."
                          : "JSON POST kabul eden herkese açık bir HTTPS uç noktası tanımlayın."}
                  </p>
                </div>

                {webhookResult && (
                  <div
                    className={`p-3.5 rounded-xl text-xs border space-y-1 ${
                      webhookResult.ok
                        ? "bg-[#F0FDF4] border-[#BBF7D0] text-[#14532D]"
                        : "bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]"
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      {webhookResult.ok ? (
                        <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#15803D]" />
                      ) : (
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#DC2626]" />
                      )}
                      <span>{webhookResult.message}</span>
                    </div>
                    {webhookResult.detail && (
                      <p className="font-mono text-[11px] opacity-85 break-all pl-6">
                        Yanıt özeti: {webhookResult.detail}
                      </p>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-900/[0.06]">
                  <div>
                    <label className="block text-xs font-medium text-[#111318] mb-1">
                      Hata Durumunda Otomatik Tekrar
                    </label>
                    <select
                      value={maxRetries}
                      onChange={(e) => setMaxRetries(Number(e.target.value))}
                      className="w-full min-h-[38px] px-3 py-1.5 text-xs font-mono bg-white border border-slate-900/[0.08] rounded-xl"
                    >
                      <option value={1}>1 deneme (Tekrarsız)</option>
                      <option value={2}>2 deneme (30 sn beklemeli)</option>
                      <option value={3}>3 deneme (Artan beklemeli)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#111318] mb-1">
                      Yayın Çalışma Modu
                    </label>
                    <select
                      value={publishMode}
                      onChange={(e) =>
                        setPublishMode(e.target.value as MetaConfig["publishMode"])
                      }
                      className="w-full min-h-[38px] px-3 py-1.5 text-xs bg-white border border-slate-900/[0.08] rounded-xl"
                    >
                      <option value="hybrid">Hibrit — Takvim + Hazır Paket + Webhook</option>
                      <option value="ready_package">Hazır Yayın Paketi Öncelikli</option>
                      <option value="meta_graph_api">Doğrudan Meta Instagram Graph API</option>
                    </select>
                  </div>

                  <label className="sm:col-span-2 flex items-center gap-2.5 text-xs text-[#111318] cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={autoTriggerEnabled}
                      onChange={(e) => setAutoTriggerEnabled(e.target.checked)}
                      className="rounded border-slate-300"
                    />
                    <span>
                      <strong>Takvimde Planlı</strong> içerikler saati geldiğinde bu Webhook
                      adresine otomatik gönderilsin
                    </span>
                  </label>

                  <label className="sm:col-span-2 flex items-center gap-2.5 text-xs text-[#111318] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={autoMarkPublished}
                      onChange={(e) => setAutoMarkPublished(e.target.checked)}
                      className="rounded border-slate-300"
                    />
                    <span>
                      Dış platform HTTP 2xx yanıtı verdiğinde içeriği otomatik{" "}
                      <strong>Yayınlandı</strong> olarak işaretle
                    </span>
                  </label>
                </div>
              </div>

              {/* Secondary Card: Optional Meta Graph API Account IDs */}
              <div className="space-y-3 pt-1">
                <div className="flex items-center gap-2">
                  <Link2 className="w-3.5 h-3.5 text-[#525866]" />
                  <span className="text-xs font-medium text-[#111318]">
                    Meta Instagram Hesap Kimlikleri (İsteğe Bağlı)
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#525866] mb-1.5">
                      Instagram Business Account ID
                    </label>
                    <input
                      type="text"
                      value={igBusinessId}
                      onChange={(e) => setIgBusinessId(e.target.value)}
                      placeholder="Örn. 17841405829104218"
                      className="w-full min-h-[40px] px-3.5 py-2 text-xs sm:text-sm font-mono bg-white/90 border border-slate-900/[0.08] rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#525866] mb-1.5">
                      Bağlı Facebook Page ID
                    </label>
                    <input
                      type="text"
                      value={fbPageId}
                      onChange={(e) => setFbPageId(e.target.value)}
                      placeholder="Örn. 104829174620195"
                      className="w-full min-h-[40px] px-3.5 py-2 text-xs sm:text-sm font-mono bg-white/90 border border-slate-900/[0.08] rounded-xl"
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="submit"
                  disabled={busy}
                  className="px-5 py-2.5 text-sm font-medium bg-[#111318] text-white rounded-xl shadow-[0_6px_16px_-6px_rgba(15,23,42,0.3)] hover:bg-[#1E222B] disabled:opacity-60"
                >
                  {busy ? "Kaydediliyor..." : "Takvim ve Webhook Ayarlarını Kaydet"}
                </button>
                <button
                  type="button"
                  onClick={() => setTab("webhooks")}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium bg-white border border-slate-900/[0.1] text-[#111318] rounded-xl hover:bg-[#F8F9FA]"
                >
                  <span>Teslimat &amp; Hata Loglarını Gör</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </form>
          </section>

          <section className="lg:col-span-5 studio-glass rounded-3xl p-6 sm:p-7 space-y-4">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#16A34A]" />
              <h3 className="text-sm font-medium text-[#111318]">
                Güvenlik, Webhook ve Yayın Mimarisi
              </h3>
            </div>
            <div className="text-xs text-[#525866] space-y-2.5 leading-relaxed">
              <p>
                <strong className="text-[#111318]">Durum:</strong>{" "}
                <span className="font-mono text-[#111318]">
                  {activeProject.metaConfig.connectionStatus === "verified_format"
                    ? "Hesap kimlikleri doğrulandı"
                    : "Hazır Paket & Webhook Modu"}
                </span>{" "}
                · Son kontrol: {activeProject.metaConfig.lastCheckedAt}
              </p>
              <p>
                Webhook istekleri sunucu tarafında yalnızca geçerli <code className="font-mono">https://</code>{" "}
                adreslerine gönderilir; yerel ağ ve özel sunucu adresleri güvenlik gereği
                engellenir.
              </p>
              <p>
                Zapier, Make veya n8n akışlarınız aşağıdaki standart JSON yapısını alır:
              </p>
              <pre className="p-3 rounded-xl bg-[#09090B] text-white/85 font-mono text-[10px] overflow-x-auto leading-relaxed">
{`{
  "event": "kare_studyo.content_publish",
  "project": { "name": "${activeProject.name}", "instagramHandle": "${activeProject.instagramHandle}" },
  "content": { "type": "reels", "title": "...", "hook": "...", "caption": "...", "hashtags": [...], "scheduledAt": "..." }
}`}
              </pre>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
