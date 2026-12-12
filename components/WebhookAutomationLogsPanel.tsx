"use client";

import React, { useMemo, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  Link2,
  Loader2,
  Play,
  RefreshCw,
  Save,
  Search,
  Send,
  Settings2,
  Trash2,
  Webhook,
} from "lucide-react";
import type {
  ContentItem,
  MetaConfig,
  Project,
  WebhookDeliveryLog,
  WebhookTriggerType,
} from "@/lib/types";
import {
  exportWebhookLogsCsv,
  getScheduledItemsSummary,
  isScheduledItemDue,
  WEBHOOK_ERROR_CATEGORY_LABELS,
  WEBHOOK_TRIGGER_TYPE_LABELS,
} from "@/lib/webhook-dispatcher";

interface WebhookAutomationLogsPanelProps {
  activeProject: Project;
  allProjects: Project[];
  poolContents: ContentItem[];
  webhookLogs: WebhookDeliveryLog[];
  scope: "project" | "all";
  autoEngineRunning: boolean;
  lastEngineCheckAt: string | null;
  onUpdateMetaConfig: (metaConfig: MetaConfig) => Promise<void>;
  onTriggerContentWebhook: (params: {
    item: ContentItem;
    triggerType: WebhookTriggerType;
    attempt?: number;
  }) => Promise<{ ok: boolean; message: string }>;
  onTriggerTestWebhook: (
    webhookUrlOverride?: string
  ) => Promise<{ ok: boolean; message: string; detail?: string }>;
  onTriggerAllDue: () => Promise<{ attempted: number; succeeded: number; failed: number }>;
  onDeleteWebhookLog: (logId: string) => Promise<void>;
  onClearProjectWebhookLogs: () => Promise<void>;
  onOpenMetaSettings: () => void;
}

const PLATFORM_PRESETS: Array<{
  id: NonNullable<MetaConfig["platformPreset"]>;
  label: string;
  placeholder: string;
  hint: string;
}> = [
  {
    id: "zapier",
    label: "Zapier",
    placeholder: "https://hooks.zapier.com/hooks/catch/123456/abcdef/",
    hint: "Zapier → Webhooks by Zapier → Catch Hook URL adresinizi yapıştırın.",
  },
  {
    id: "make",
    label: "Make",
    placeholder: "https://hook.eu1.make.com/abc123def456...",
    hint: "Make → Custom Webhook modülünden aldığınız HTTPS adresi yapıştırın.",
  },
  {
    id: "n8n",
    label: "n8n",
    placeholder: "https://n8n.alanadiniz.com/webhook/kare-studyo",
    hint: "n8n → Webhook (POST) düğümündeki Production URL adresini yapıştırın.",
  },
  {
    id: "custom",
    label: "Özel HTTPS",
    placeholder: "https://api.alanadiniz.com/webhooks/kare-studyo",
    hint: "JSON POST kabul eden kendi HTTPS sunucu uç noktanızı girin.",
  },
];

function formatLogTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString("tr-TR", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  } catch {
    return iso;
  }
}

function formatScheduledSlot(slot?: string): string {
  if (!slot) return "—";
  try {
    return new Date(slot).toLocaleString("tr-TR", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return slot;
  }
}

export default function WebhookAutomationLogsPanel({
  activeProject,
  allProjects,
  poolContents,
  webhookLogs,
  scope,
  autoEngineRunning,
  lastEngineCheckAt,
  onUpdateMetaConfig,
  onTriggerContentWebhook,
  onTriggerTestWebhook,
  onTriggerAllDue,
  onDeleteWebhookLog,
  onClearProjectWebhookLogs,
  onOpenMetaSettings,
}: WebhookAutomationLogsPanelProps) {
  const [logFilter, setLogFilter] = useState<"all" | "failed" | "success">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);
  const [savingConfig, setSavingConfig] = useState(false);
  const [testingWebhook, setTestingWebhook] = useState(false);
  const [batchBusy, setBatchBusy] = useState(false);
  const [busyItemId, setBusyItemId] = useState<string | null>(null);
  const [busyRetryLogId, setBusyRetryLogId] = useState<string | null>(null);
  const [confirmClearLogs, setConfirmClearLogs] = useState(false);
  const savedWebhookUrl = activeProject.metaConfig.webhookUrl || "";
  const savedPlatformPreset: NonNullable<MetaConfig["platformPreset"]> =
    activeProject.metaConfig.platformPreset || "zapier";
  const [urlDraft, setUrlDraft] = useState(savedWebhookUrl);
  const [presetDraft, setPresetDraft] = useState<
    NonNullable<MetaConfig["platformPreset"]>
  >(savedPlatformPreset);
  const [panelFeedback, setPanelFeedback] = useState<{
    ok: boolean;
    message: string;
    detail?: string;
  } | null>(null);

  const configSyncKey = `${activeProject.id}|${savedWebhookUrl}|${savedPlatformPreset}`;
  const [prevConfigSyncKey, setPrevConfigSyncKey] = useState(configSyncKey);
  if (prevConfigSyncKey !== configSyncKey) {
    setPrevConfigSyncKey(configSyncKey);
    setUrlDraft(savedWebhookUrl);
    setPresetDraft(savedPlatformPreset);
  }

  const activePresetInfo =
    PLATFORM_PRESETS.find((p) => p.id === presetDraft) || PLATFORM_PRESETS[0];
  const hasWebhookUrl = Boolean(activeProject.metaConfig.webhookUrl?.trim());
  const effectiveUrlDraft = urlDraft.trim();
  const isHttpsUrlDraft =
    !effectiveUrlDraft || /^https:\/\/[^\s]+$/i.test(effectiveUrlDraft);
  const autoTriggerEnabled = Boolean(activeProject.metaConfig.autoTriggerEnabled);
  const autoMarkPublished = activeProject.metaConfig.autoMarkPublished !== false;
  const maxRetries = Math.min(3, Math.max(1, Number(activeProject.metaConfig.maxRetries) || 2));

  const scheduledSummary = useMemo(
    () => getScheduledItemsSummary(poolContents, allProjects),
    [poolContents, allProjects]
  );

  const scopedLogs = useMemo(() => {
    const base =
      scope === "project"
        ? webhookLogs.filter((l) => l.projectId === activeProject.id)
        : webhookLogs;
    return [...base].sort((a, b) =>
      String(b.triggeredAt || "").localeCompare(String(a.triggeredAt || ""))
    );
  }, [webhookLogs, scope, activeProject.id]);

  const errorCount = useMemo(
    () => scopedLogs.filter((l) => l.status === "failed").length,
    [scopedLogs]
  );
  const successCount = scopedLogs.length - errorCount;

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scopedLogs.filter((log) => {
      if (logFilter === "failed" && log.status !== "failed") return false;
      if (logFilter === "success" && log.status !== "success") return false;
      if (!q) return true;
      const catLabel =
        WEBHOOK_ERROR_CATEGORY_LABELS[log.errorCategory]?.label.toLowerCase() || "";
      return (
        log.contentTitle.toLowerCase().includes(q) ||
        (log.errorMessage || "").toLowerCase().includes(q) ||
        log.deliveryId.toLowerCase().includes(q) ||
        String(log.httpStatus).includes(q) ||
        catLabel.includes(q)
      );
    });
  }, [scopedLogs, logFilter, searchQuery]);

  const contentById = useMemo(
    () => new Map(poolContents.map((c) => [c.id, c])),
    [poolContents]
  );

  const projectNameById = useMemo(
    () => new Map(allProjects.map((p) => [p.id, p.name])),
    [allProjects]
  );

  const handleToggleAutomation = async (patch: Partial<MetaConfig>) => {
    setSavingConfig(true);
    setPanelFeedback(null);
    try {
      await onUpdateMetaConfig({
        ...activeProject.metaConfig,
        ...patch,
      });
    } finally {
      setSavingConfig(false);
    }
  };

  const handleSaveInlineWebhookUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = urlDraft.trim();
    if (cleaned && !/^https:\/\/[^\s]+$/i.test(cleaned)) {
      setPanelFeedback({
        ok: false,
        message: "Güvenlik gereği yalnızca geçerli bir HTTPS (https://...) Webhook URL adresi kaydedilebilir.",
      });
      return;
    }
    setSavingConfig(true);
    setPanelFeedback(null);
    try {
      await onUpdateMetaConfig({
        ...activeProject.metaConfig,
        webhookUrl: cleaned.slice(0, 240),
        platformPreset: presetDraft,
        autoTriggerEnabled: cleaned ? activeProject.metaConfig.autoTriggerEnabled : false,
        lastCheckedAt: new Date().toLocaleString("tr-TR", {
          day: "2-digit",
          month: "short",
          hour: "2-digit",
          minute: "2-digit",
        }),
      });
      setPanelFeedback({
        ok: true,
        message: cleaned
          ? `${activePresetInfo.label} Webhook URL adresi kaydedildi.`
          : "Webhook URL bağlantısı kaldırıldı.",
      });
    } finally {
      setSavingConfig(false);
    }
  };

  const handleInlineTestTrigger = async () => {
    const target = (urlDraft || activeProject.metaConfig.webhookUrl || "").trim();
    if (!target) {
      setPanelFeedback({
        ok: false,
        message: "Test tetiklemesi için önce bir HTTPS Webhook URL adresi girin.",
      });
      return;
    }
    setTestingWebhook(true);
    setPanelFeedback(null);
    try {
      const res = await onTriggerTestWebhook(target);
      setPanelFeedback(res);
    } finally {
      setTestingWebhook(false);
    }
  };

  const handleRunDueBatch = async () => {
    setBatchBusy(true);
    setPanelFeedback(null);
    try {
      const result = await onTriggerAllDue();
      if (result.attempted === 0) {
        setPanelFeedback({
          ok: true,
          message:
            "Şu anda tetiklenecek, zamanı gelmiş ve Webhook adresi tanımlı 'Takvimde Planlı' içerik bulunmuyor.",
        });
      } else {
        setPanelFeedback({
          ok: result.failed === 0,
          message: `${result.attempted} planlı içerik tetiklendi · ${result.succeeded} başarılı, ${result.failed} hata.`,
        });
      }
    } finally {
      setBatchBusy(false);
    }
  };

  const handleManualRowTrigger = async (item: ContentItem) => {
    setBusyItemId(item.id);
    setPanelFeedback(null);
    try {
      const res = await onTriggerContentWebhook({
        item,
        triggerType: "manual",
        attempt: 1,
      });
      setPanelFeedback(res);
    } finally {
      setBusyItemId(null);
    }
  };

  const handleRetryLog = async (log: WebhookDeliveryLog) => {
    setBusyRetryLogId(log.id);
    setPanelFeedback(null);
    try {
      if (log.triggerType === "test" || !log.contentId) {
        const res = await onTriggerTestWebhook();
        setPanelFeedback(res);
        return;
      }
      const matchedItem = contentById.get(log.contentId);
      if (!matchedItem) {
        setPanelFeedback({
          ok: false,
          message: "Bu loga bağlı içerik taslağı artık çalışma alanında bulunmuyor.",
        });
        return;
      }
      const res = await onTriggerContentWebhook({
        item: matchedItem,
        triggerType: "retry",
        attempt: Math.min(10, log.attempt + 1),
      });
      setPanelFeedback(res);
    } finally {
      setBusyRetryLogId(null);
    }
  };

  const scheduledQueueList = useMemo(
    () =>
      [...scheduledSummary.dueItems, ...scheduledSummary.upcomingItems].slice(0, 8),
    [scheduledSummary]
  );

  return (
    <section className="studio-glass rounded-3xl p-6 sm:p-7 space-y-6">
      {/* Header & Automation Toggles */}
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 pb-5 border-b border-slate-900/[0.06]">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Webhook className="w-4 h-4 text-[#111318]" />
            <h2 className="text-base sm:text-lg font-medium text-[#111318]">
              Otomatik Webhook Tetikleyici &amp; Hata Log Merkezi
            </h2>
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-[11px] font-medium border ${
                autoTriggerEnabled && hasWebhookUrl
                  ? "bg-[#F0FDF4] border-[#BBF7D0] text-[#15803D]"
                  : "bg-[#F8F9FA] border-slate-900/[0.08] text-[#525866]"
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  autoTriggerEnabled && hasWebhookUrl ? "bg-[#16A34A]" : "bg-[#94A3B8]"
                }`}
              />
              {autoTriggerEnabled && hasWebhookUrl
                ? "Otomatik Tetikleme Aktif"
                : hasWebhookUrl
                  ? "Otomatik Tetikleme Kapalı"
                  : "Webhook URL Tanımlanmadı"}
            </span>
          </div>
          <p className="text-xs text-[#64748B] max-w-2xl">
            &ldquo;Takvimde Planlı&rdquo; durumundaki içerikler yayın saati geldiğinde
            tanımlı dış platformlara (Make, n8n, Zapier veya özel sunucunuz) otomatik
            JSON POST olarak iletilir; tüm yanıt kodları ve hata kayıtları saklanır.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={batchBusy || autoEngineRunning || scheduledSummary.dueReadyItems.length === 0}
            onClick={handleRunDueBatch}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#111318] text-white rounded-xl hover:bg-[#1E222B] disabled:opacity-45 transition-colors whitespace-nowrap"
          >
            {batchBusy || autoEngineRunning ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Play className="w-3.5 h-3.5" />
            )}
            <span className="tabular-nums">
              Zamanı Gelenleri Tetikle ({scheduledSummary.dueReadyItems.length})
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenMetaSettings}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white/90 border border-slate-900/[0.08] text-[#111318] rounded-xl hover:bg-white transition-colors whitespace-nowrap"
          >
            <Settings2 className="w-3.5 h-3.5" />
            <span>Takvim Ayarları</span>
          </button>
        </div>
      </div>

      {/* Inline External Platform Webhook URL Input + Test Trigger Card */}
      <form
        onSubmit={handleSaveInlineWebhookUrl}
        className="p-4 sm:p-5 rounded-2xl bg-white/90 border border-slate-900/[0.08] space-y-3.5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2">
            <Link2 className="w-4 h-4 text-[#111318]" />
            <h3 className="text-xs sm:text-sm font-medium text-[#111318]">
              Harici Platform Webhook Bağlantısı (Zapier · Make · n8n)
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-1">
            {PLATFORM_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => setPresetDraft(preset.id)}
                className={`px-2.5 py-1 text-[11px] font-medium rounded-lg transition-colors ${
                  presetDraft === preset.id
                    ? "bg-[#111318] text-white"
                    : "bg-slate-900/[0.04] text-[#525866] hover:text-[#111318]"
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col md:flex-row gap-2.5">
          <div className="flex-1 space-y-1">
            <input
              type="url"
              value={urlDraft}
              onChange={(e) => setUrlDraft(e.target.value)}
              placeholder={activePresetInfo.placeholder}
              aria-label="Harici Platform Webhook URL"
              className={`w-full min-h-[42px] px-3.5 py-2 text-xs sm:text-sm font-mono bg-[#FAF9F6] border rounded-xl focus:outline-none ${
                isHttpsUrlDraft
                  ? "border-slate-900/[0.1] focus:border-[#111318]"
                  : "border-[#DC2626] focus:border-[#DC2626]"
              }`}
            />
            <p className="text-[11px] text-[#64748B]">
              {isHttpsUrlDraft
                ? activePresetInfo.hint
                : "Yalnızca https:// ile başlayan geçerli dış adresler desteklenir."}
            </p>
          </div>

          <div className="flex items-start gap-2 shrink-0">
            <button
              type="submit"
              disabled={savingConfig || !isHttpsUrlDraft}
              className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 py-2 text-xs font-medium bg-[#111318] text-white rounded-xl hover:bg-[#1E222B] disabled:opacity-50 whitespace-nowrap"
            >
              {savingConfig ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Save className="w-3.5 h-3.5" />
              )}
              <span>Kaydet</span>
            </button>

            <button
              type="button"
              disabled={testingWebhook || !effectiveUrlDraft || !isHttpsUrlDraft}
              onClick={handleInlineTestTrigger}
              className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 py-2 text-xs font-medium bg-white border border-slate-900/[0.12] text-[#111318] rounded-xl hover:bg-[#F7F6F3] disabled:opacity-45 whitespace-nowrap"
            >
              {testingWebhook ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Test Ediliyor...</span>
                </>
              ) : (
                <>
                  <Send className="w-3.5 h-3.5" />
                  <span>Test Tetikle</span>
                </>
              )}
            </button>
          </div>
        </div>
      </form>

      {/* Inline Automation Rules Bar */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center p-4 rounded-2xl bg-[#F7F6F3] border border-slate-900/[0.06]">
        <div className="md:col-span-5 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-[#111318]">
              Otomatik Zamanlayıcı Tetikleme
            </p>
            <p className="text-[11px] text-[#64748B]">
              Planlı saat geldiğinde 15 sn aralıkla otomatik gönder
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={autoTriggerEnabled}
            disabled={savingConfig || !hasWebhookUrl}
            onClick={() =>
              handleToggleAutomation({ autoTriggerEnabled: !autoTriggerEnabled })
            }
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:opacity-40 ${
              autoTriggerEnabled && hasWebhookUrl ? "bg-[#15803D]" : "bg-slate-300"
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                autoTriggerEnabled && hasWebhookUrl ? "translate-x-6" : "translate-x-1"
              }`}
            />
          </button>
        </div>

        <div className="md:col-span-4 flex items-center justify-between gap-3 md:border-l md:border-slate-900/[0.08] md:pl-4">
          <div>
            <p className="text-xs font-medium text-[#111318]">
              Gönderim Sonrası Yayınlandı Yap
            </p>
            <p className="text-[11px] text-[#64748B]">
              HTTP 2xx alındığında durumu otomatik güncelle
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={autoMarkPublished}
            disabled={savingConfig}
            onClick={() =>
              handleToggleAutomation({ autoMarkPublished: !autoMarkPublished })
            }
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:opacity-40 ${
              autoMarkPublished ? "bg-[#111318]" : "bg-slate-300"
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                autoMarkPublished ? "translate-x-6" : "translate-x-1"
              }`}
            />
          </button>
        </div>

        <div className="md:col-span-3 flex items-center justify-between gap-2 md:border-l md:border-slate-900/[0.08] md:pl-4">
          <label className="text-xs font-medium text-[#111318] whitespace-nowrap">
            Otomatik Tekrar:
          </label>
          <select
            value={maxRetries}
            disabled={savingConfig}
            onChange={(e) =>
              handleToggleAutomation({ maxRetries: Number(e.target.value) })
            }
            className="px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-900/[0.1] rounded-lg text-[#111318]"
          >
            <option value={1}>1 deneme (Tekrarsız)</option>
            <option value={2}>2 deneme</option>
            <option value={3}>3 deneme</option>
          </select>
        </div>
      </div>

      {!hasWebhookUrl && (
        <div className="px-4 py-3 rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] text-xs text-[#92400E] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#D97706]" />
            <span>
              <strong>{activeProject.name}</strong> projesi için henüz bir HTTPS Webhook
              adresi tanımlı değil. Otomatik dış platform aktarımı için Meta API &amp;
              Webhook sekmesinden hedef URL ekleyin.
            </span>
          </div>
          <button
            type="button"
            onClick={onOpenMetaSettings}
            className="px-3 py-1.5 text-xs font-medium bg-[#111318] text-white rounded-xl hover:bg-[#1E222B] whitespace-nowrap self-start sm:self-auto"
          >
            URL Tanımla
          </button>
        </div>
      )}

      {panelFeedback && (
        <div
          className={`px-4 py-3 rounded-2xl text-xs border space-y-1 ${
            panelFeedback.ok
              ? "bg-[#F0FDF4] border-[#BBF7D0] text-[#14532D]"
              : "bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]"
          }`}
        >
          <div className="flex items-start gap-2">
            {panelFeedback.ok ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#15803D]" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#DC2626]" />
            )}
            <span>{panelFeedback.message}</span>
          </div>
          {panelFeedback.detail && (
            <p className="font-mono text-[11px] opacity-85 break-all pl-6">
              Sunucu yanıtı: {panelFeedback.detail}
            </p>
          )}
        </div>
      )}

      {/* 4 Compact Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-4 rounded-2xl bg-white/85 border border-slate-900/[0.06]">
          <p className="text-[11px] font-mono text-[#64748B]">Takvimde Planlı</p>
          <p className="font-mono text-2xl font-semibold text-[#111318] tabular-nums mt-1">
            {scheduledSummary.totalScheduled}
          </p>
          <p className="text-[11px] text-[#64748B] mt-0.5">
            {scheduledSummary.upcomingItems.length} ileri tarihli
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-white/85 border border-slate-900/[0.06]">
          <p className="text-[11px] font-mono text-[#64748B]">Zamanı Gelen</p>
          <p
            className={`font-mono text-2xl font-semibold tabular-nums mt-1 ${
              scheduledSummary.dueItems.length > 0 ? "text-[#B45309]" : "text-[#111318]"
            }`}
          >
            {scheduledSummary.dueItems.length}
          </p>
          <p className="text-[11px] text-[#64748B] mt-0.5">
            {lastEngineCheckAt
              ? `Son kontrol: ${lastEngineCheckAt}`
              : "Otomatik tarama hazır"}
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-white/85 border border-slate-900/[0.06]">
          <p className="text-[11px] font-mono text-[#64748B]">Başarılı İletim</p>
          <p className="font-mono text-2xl font-semibold text-[#15803D] tabular-nums mt-1">
            {successCount}
          </p>
          <p className="text-[11px] text-[#64748B] mt-0.5">HTTP 2xx onaylı</p>
        </div>

        <div className="p-4 rounded-2xl bg-white/85 border border-slate-900/[0.06]">
          <p className="text-[11px] font-mono text-[#64748B]">Hata Kayıtları</p>
          <p
            className={`font-mono text-2xl font-semibold tabular-nums mt-1 ${
              errorCount > 0 ? "text-[#DC2626]" : "text-[#111318]"
            }`}
          >
            {errorCount}
          </p>
          <p className="text-[11px] text-[#64748B] mt-0.5">
            {errorCount > 0 ? "Yeniden denenebilir" : "Aktif hata yok"}
          </p>
        </div>
      </div>

      {/* Scheduled Queue Preview */}
      {scheduledQueueList.length > 0 && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
              Tetikleme Kuyruğu — Takvimde Planlı Öğeler ({scheduledSummary.totalScheduled})
            </h3>
          </div>
          <div className="divide-y divide-slate-900/[0.06] rounded-2xl border border-slate-900/[0.07] bg-white/80 overflow-hidden">
            {scheduledQueueList.map((item) => {
              const due = isScheduledItemDue(item);
              const itemProj = allProjects.find((p) => p.id === item.projectId);
              const itemHasUrl = Boolean(itemProj?.metaConfig.webhookUrl?.trim());
              const isRowBusy = busyItemId === item.id;
              return (
                <div
                  key={item.id}
                  className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium border ${
                          due
                            ? "bg-[#FEF3C7] border-[#FCD34D] text-[#92400E]"
                            : "bg-[#EFF6FF] border-[#BFDBFE] text-[#1D4ED8]"
                        }`}
                      >
                        <Clock className="w-2.5 h-2.5" />
                        {due ? "Zamanı Geldi" : "Planlı Bekliyor"}
                      </span>
                      <span className="text-xs font-medium text-[#111318] truncate">
                        {item.title}
                      </span>
                      {scope === "all" && itemProj && (
                        <span className="text-[10px] font-mono text-[#64748B]">
                          · {itemProj.name}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] font-mono text-[#64748B] tabular-nums">
                      Planlı Saat: {formatScheduledSlot(item.scheduledAt)} · Format:{" "}
                      {item.type.toUpperCase()}
                      {!itemHasUrl ? " · Webhook URL eksik" : ""}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={isRowBusy || !itemHasUrl}
                    onClick={() => handleManualRowTrigger(item)}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-slate-900/[0.1] text-[#111318] rounded-xl hover:bg-[#F7F6F3] disabled:opacity-45 whitespace-nowrap shrink-0"
                  >
                    {isRowBusy ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Send className="w-3.5 h-3.5" />
                    )}
                    <span>Şimdi Tetikle</span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Delivery & Error Log Table */}
      <div className="space-y-3 pt-2 border-t border-slate-900/[0.06]">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: "all", label: `Tüm Loglar (${scopedLogs.length})` },
                { id: "failed", label: `Hata Logları (${errorCount})` },
                { id: "success", label: `Başarılı (${successCount})` },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setLogFilter(f.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-xl transition-colors whitespace-nowrap ${
                  logFilter === f.id
                    ? "bg-[#111318] text-white"
                    : "bg-slate-900/[0.04] text-[#525866] hover:text-[#111318]"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:w-56">
              <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Başlık, HTTP kodu veya hata ara..."
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-white/90 border border-slate-900/[0.08] rounded-xl focus:outline-none focus:border-[#111318]"
              />
            </div>

            <button
              type="button"
              disabled={scopedLogs.length === 0}
              onClick={() => exportWebhookLogsCsv(scopedLogs, activeProject.name)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white/90 border border-slate-900/[0.08] text-[#111318] rounded-xl hover:bg-white disabled:opacity-45 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>CSV İndir</span>
            </button>

            {scopedLogs.length > 0 && !confirmClearLogs && (
              <button
                type="button"
                onClick={() => setConfirmClearLogs(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white/90 border border-slate-900/[0.08] text-[#B91C1C] rounded-xl hover:bg-[#FEF2F2] whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Temizle</span>
              </button>
            )}
          </div>
        </div>

        {confirmClearLogs && (
          <div className="px-4 py-3 rounded-2xl bg-[#FEF2F2] border border-[#FECACA] flex flex-wrap items-center justify-between gap-3 text-xs text-[#991B1B]">
            <span>
              Bu projeye ait tüm Webhook teslimat ve hata logları kalıcı olarak silinecek.
              Onaylıyor musunuz?
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmClearLogs(false)}
                className="px-3 py-1.5 rounded-lg bg-white border border-slate-900/[0.1] text-[#111318] font-medium"
              >
                Vazgeç
              </button>
              <button
                type="button"
                onClick={async () => {
                  setConfirmClearLogs(false);
                  await onClearProjectWebhookLogs();
                }}
                className="px-3 py-1.5 rounded-lg bg-[#DC2626] text-white font-medium hover:bg-[#B91C1C]"
              >
                Evet, Logları Sil
              </button>
            </div>
          </div>
        )}

        {filteredLogs.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-900/[0.12] bg-white/60 p-8 text-center space-y-1.5">
            <p className="text-sm font-medium text-[#111318]">
              {scopedLogs.length === 0
                ? "Henüz Webhook teslimat veya hata kaydı oluşmadı"
                : "Seçili filtreye uyan log kaydı bulunamadı"}
            </p>
            <p className="text-xs text-[#64748B]">
              Planlı bir içerik tetiklendiğinde veya Webhook testi gönderildiğinde HTTP
              durumu, yanıt süresi ve hata detayları burada otomatik listelenir.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {filteredLogs.map((log) => {
              const isFailed = log.status === "failed";
              const isExpanded = expandedLogId === log.id;
              const catInfo =
                WEBHOOK_ERROR_CATEGORY_LABELS[log.errorCategory] ||
                WEBHOOK_ERROR_CATEGORY_LABELS.network_error;
              const isRetrying = busyRetryLogId === log.id;
              const canRetry =
                isFailed &&
                (log.triggerType === "test" ||
                  Boolean(log.contentId && contentById.has(log.contentId)));

              return (
                <div
                  key={log.id}
                  className={`rounded-2xl border transition-colors ${
                    isFailed
                      ? "bg-[#FFFDFD] border-[#FECACA]"
                      : "bg-white/90 border-slate-900/[0.07]"
                  }`}
                >
                  <div className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {isFailed ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA]">
                            <AlertCircle className="w-3 h-3" />
                            <span>
                              {log.httpStatus > 0 ? `HTTP ${log.httpStatus}` : "Bağlantı Hatası"}
                            </span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-[#F0FDF4] text-[#15803D] border border-[#BBF7D0]">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>HTTP {log.httpStatus || 200}</span>
                          </span>
                        )}

                        <span className="text-xs font-medium text-[#111318] truncate">
                          {log.contentTitle}
                        </span>

                        <span className="px-2 py-0.5 rounded-md text-[10px] font-mono bg-slate-900/[0.05] text-[#525866]">
                          {WEBHOOK_TRIGGER_TYPE_LABELS[log.triggerType] || log.triggerType}
                        </span>

                        {isFailed && (
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
                            {catInfo.label}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono text-[#64748B] tabular-nums">
                        <span>{formatLogTime(log.triggeredAt)}</span>
                        <span>· {log.durationMs} ms</span>
                        <span>
                          · Deneme {log.attempt}/{log.maxAttempts}
                        </span>
                        {scope === "all" && projectNameById.get(log.projectId) && (
                          <span>· {projectNameById.get(log.projectId)}</span>
                        )}
                      </div>

                      {isFailed && log.errorMessage && (
                        <p className="text-xs text-[#B91C1C] leading-snug pt-0.5">
                          {log.errorMessage}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {canRetry && (
                        <button
                          type="button"
                          disabled={isRetrying}
                          onClick={() => handleRetryLog(log)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-[#111318] text-white rounded-xl hover:bg-[#1E222B] disabled:opacity-50 whitespace-nowrap"
                        >
                          {isRetrying ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <RefreshCw className="w-3 h-3" />
                          )}
                          <span>Yeniden Dene</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() =>
                          setExpandedLogId(isExpanded ? null : log.id)
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-white border border-slate-900/[0.08] text-[#525866] hover:text-[#111318] rounded-xl"
                      >
                        <span>Detay</span>
                        {isExpanded ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </button>

                      <button
                        type="button"
                        aria-label="Log kaydını sil"
                        onClick={() => onDeleteWebhookLog(log.id)}
                        className="p-1.5 text-[#94A3B8] hover:text-[#DC2626] rounded-lg transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="px-4 pb-4 pt-2 border-t border-slate-900/[0.06] bg-[#FAF9F6] rounded-b-2xl space-y-2 text-xs">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 font-mono text-[11px] text-[#525866]">
                        <div>
                          <span className="text-[#94A3B8]">Teslimat ID: </span>
                          <span className="text-[#111318]">{log.deliveryId}</span>
                        </div>
                        <div>
                          <span className="text-[#94A3B8]">Olay: </span>
                          <span className="text-[#111318]">{log.event}</span>
                        </div>
                        <div className="sm:col-span-2 break-all">
                          <span className="text-[#94A3B8]">Hedef (Maskeli): </span>
                          <span className="text-[#111318]">{log.targetUrlMasked}</span>
                        </div>
                        {log.scheduledAt && (
                          <div>
                            <span className="text-[#94A3B8]">Planlı Zaman: </span>
                            <span className="text-[#111318]">
                              {formatScheduledSlot(log.scheduledAt)}
                            </span>
                          </div>
                        )}
                        <div>
                          <span className="text-[#94A3B8]">Tekrarlanabilir: </span>
                          <span className="text-[#111318]">
                            {log.retryable ? "Evet" : "Hayır"}
                          </span>
                        </div>
                      </div>

                      {isFailed && (
                        <p className="text-[11px] text-[#92400E] bg-[#FFFBEB] border border-[#FDE68A] rounded-xl px-3 py-2">
                          <strong className="font-medium">Öneri:</strong> {catInfo.hint}
                        </p>
                      )}

                      {log.responseSnippet && (
                        <div className="space-y-1">
                          <p className="text-[10px] font-mono uppercase tracking-wider text-[#64748B]">
                            Dış Platform Yanıt Özeti
                          </p>
                          <pre className="p-2.5 rounded-xl bg-[#09090B] text-white/85 font-mono text-[10px] overflow-x-auto whitespace-pre-wrap break-all">
                            {log.responseSnippet}
                          </pre>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
