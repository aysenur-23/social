"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowRight,
  Bell,
  BellOff,
  BellRing,
  CheckCircle2,
  Clock,
  Sparkles,
  Wand2,
  X,
} from "lucide-react";
import type { PeakTimeRecommendation } from "@/lib/peak-time-advisor";

interface PeakTimeSmartAlertsProps {
  recommendations: PeakTimeRecommendation[];
  selectedContentId?: string;
  busy: boolean;
  onSelectContent: (contentId: string) => void;
  onApplyPeakTime: (rec: PeakTimeRecommendation) => Promise<void>;
  onApplyAllPeakTimes: (recs: PeakTimeRecommendation[]) => Promise<void>;
}

type AlertFilter = "action_needed" | "optimal" | "all";
type LeadMinutes = 15 | 30 | 60;

const FORMAT_LABELS: Record<PeakTimeRecommendation["format"], string> = {
  reels: "Reels",
  carousel: "Karusel",
  post: "Gönderi",
};

export default function PeakTimeSmartAlerts({
  recommendations,
  selectedContentId,
  busy,
  onSelectContent,
  onApplyPeakTime,
  onApplyAllPeakTimes,
}: PeakTimeSmartAlertsProps) {
  const [filter, setFilter] = useState<AlertFilter>("action_needed");
  const [leadMinutes, setLeadMinutes] = useState<LeadMinutes>(30);
  const [dismissedIds, setDismissedIds] = useState<Record<string, boolean>>({});
  const [mutedIds, setMutedIds] = useState<Record<string, boolean>>({});
  const [applyingId, setApplyingId] = useState<string | null>(null);
  const [applyingAll, setApplyingAll] = useState(false);
  const [browserAlertState, setBrowserAlertState] = useState<
    "idle" | "granted" | "denied" | "unsupported"
  >(() => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      return "unsupported";
    }
    if (Notification.permission === "granted") return "granted";
    if (Notification.permission === "denied") return "denied";
    return "idle";
  });
  const [bannerNote, setBannerNote] = useState<string | null>(null);

  const visibleRecs = useMemo(
    () => recommendations.filter((r) => !dismissedIds[r.contentId]),
    [recommendations, dismissedIds]
  );

  const actionNeededRecs = useMemo(
    () => visibleRecs.filter((r) => r.priority === "action_needed"),
    [visibleRecs]
  );

  const optimalRecs = useMemo(
    () => visibleRecs.filter((r) => r.priority === "optimal"),
    [visibleRecs]
  );

  const filteredRecs = useMemo(() => {
    if (filter === "action_needed") return actionNeededRecs;
    if (filter === "optimal") return optimalRecs;
    return visibleRecs;
  }, [filter, actionNeededRecs, optimalRecs, visibleRecs]);

  const handleRequestBrowserAlerts = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      setBrowserAlertState("unsupported");
      setBannerNote(
        "Tarayıcı bildirimleri bu önizleme penceresinde kapalı; akıllı hatırlatmalar uygulama içi takvim bildirim merkezi üzerinden çalışmaya devam eder."
      );
      return;
    }
    try {
      const perm = await Notification.requestPermission();
      if (perm === "granted") {
        setBrowserAlertState("granted");
        setBannerNote(
          `Tarayıcı bildirimleri etkinleştirildi. Zirve saatten ${leadMinutes} dk önce hatırlatma alacaksınız.`
        );
      } else {
        setBrowserAlertState("denied");
        setBannerNote(
          "Tarayıcı bildirim izni verilmedi; zirve saat uyarıları takvim içinde aktif kalacaktır."
        );
      }
    } catch {
      setBrowserAlertState("unsupported");
      setBannerNote(
        "Bildirim izni bu çerçevede desteklenmiyor; uygulama içi akıllı bildirimler aktiftir."
      );
    }
  };

  const handleApplySingle = async (rec: PeakTimeRecommendation) => {
    setApplyingId(rec.contentId);
    setBannerNote(null);
    try {
      await onApplyPeakTime(rec);
      setBannerNote(
        `“${rec.title}” içeriği ${rec.dayLabelTr} · ${rec.recommendedHour} zirve saatine taşındı.`
      );
    } finally {
      setApplyingId(null);
    }
  };

  const handleApplyAll = async () => {
    if (actionNeededRecs.length === 0) return;
    setApplyingAll(true);
    setBannerNote(null);
    try {
      await onApplyAllPeakTimes(actionNeededRecs);
      setBannerNote(
        `${actionNeededRecs.length} paylaşım günün en yüksek etkileşim saatine otomatik hizalandı.`
      );
    } finally {
      setApplyingAll(false);
    }
  };

  const dismissedCount = Object.keys(dismissedIds).length;

  return (
    <section
      aria-label="Günün En Yüksek Etkileşim Saati Akıllı Bildirim Modülü"
      className="studio-glass rounded-3xl overflow-hidden"
    >
      {/* Header Bar */}
      <div className="px-6 sm:px-8 py-5 border-b border-slate-900/[0.06] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#111318]">
              <BellRing className="w-4 h-4 text-[#111318]" />
              Akıllı Etkileşim Saati Bildirimleri
            </span>
            <span className="text-[#CBD5E1]" aria-hidden="true">·</span>
            <span className="text-xs font-mono text-[#B45309] tabular-nums">
              {actionNeededRecs.length} saat önerisi
            </span>
            <span className="text-[#CBD5E1]" aria-hidden="true">·</span>
            <span className="text-xs font-mono text-[#15803D] tabular-nums">
              {optimalRecs.length} zirve saatinde
            </span>
          </div>
          <p className="text-xs text-[#525866] leading-relaxed">
            Her paylaşımın formatına, açılış kancasına ve geçmiş etkileşim kayıtlarına göre
            o güne özel en yüksek etkileşim saatini hesaplar ve hatırlatma kurar.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Reminder Lead Time Selector */}
          <label className="inline-flex items-center gap-1.5 px-3 py-2 text-xs bg-white/85 border border-slate-900/[0.08] rounded-xl text-[#525866]">
            <Clock className="w-3.5 h-3.5 text-[#64748B]" />
            <span className="sr-only">Hatırlatma süresi</span>
            <select
              value={leadMinutes}
              onChange={(e) => setLeadMinutes(Number(e.target.value) as LeadMinutes)}
              className="bg-transparent text-xs font-medium text-[#111318] focus:outline-none cursor-pointer"
            >
              <option value={15}>15 dk önce uyar</option>
              <option value={30}>30 dk önce uyar</option>
              <option value={60}>60 dk önce uyar</option>
            </select>
          </label>

          {/* Browser Notification Trigger */}
          <button
            type="button"
            onClick={handleRequestBrowserAlerts}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white/85 border border-slate-900/[0.08] text-[#111318] rounded-xl hover:bg-white transition-colors whitespace-nowrap shrink-0"
          >
            <Bell className="w-3.5 h-3.5 text-[#64748B]" />
            <span>
              {browserAlertState === "granted"
                ? "Bildirimler Açık"
                : "Hatırlatıcıyı Aç"}
            </span>
          </button>

          {/* 1-Click Align All */}
          {actionNeededRecs.length > 0 && (
            <button
              type="button"
              disabled={busy || applyingAll}
              onClick={handleApplyAll}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#111318] text-white rounded-xl shadow-[0_6px_16px_-6px_rgba(15,23,42,0.3)] hover:bg-[#1E222B] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
            >
              <Wand2 className="w-3.5 h-3.5" />
              <span>
                {applyingAll
                  ? "Hizalanıyor..."
                  : `Tümünü Zirve Saatine Taşı (${actionNeededRecs.length})`}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Inline Feedback Banner */}
      {bannerNote && (
        <div className="px-6 sm:px-8 py-3 bg-white/70 border-b border-slate-900/[0.06] flex items-center justify-between gap-3 text-xs text-[#111318]">
          <span className="inline-flex items-center gap-2">
            <Sparkles className="w-3.5 h-3.5 text-[#15803D] shrink-0" />
            <span>{bannerNote}</span>
          </span>
          <button
            type="button"
            onClick={() => setBannerNote(null)}
            aria-label="Bildirimi kapat"
            className="text-[#64748B] hover:text-[#111318]"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Filter Bar */}
      <div className="px-6 sm:px-8 py-3 bg-white/40 border-b border-slate-900/[0.06] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-900/[0.04] rounded-xl">
          {(
            [
              {
                id: "action_needed",
                label: `Saat Önerisi (${actionNeededRecs.length})`,
              },
              {
                id: "optimal",
                label: `Zirve Saatinde (${optimalRecs.length})`,
              },
              {
                id: "all",
                label: `Tüm Paylaşımlar (${visibleRecs.length})`,
              },
            ] as const
          ).map((tabItem) => (
            <button
              key={tabItem.id}
              type="button"
              onClick={() => setFilter(tabItem.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all whitespace-nowrap shrink-0 ${
                filter === tabItem.id
                  ? "bg-white text-[#111318] shadow-sm"
                  : "text-[#525866] hover:text-[#111318]"
              }`}
            >
              {tabItem.label}
            </button>
          ))}
        </div>

        {dismissedCount > 0 && (
          <button
            type="button"
            onClick={() => setDismissedIds({})}
            className="text-xs text-[#525866] hover:text-[#111318] hover:underline whitespace-nowrap"
          >
            Gizlenen {dismissedCount} öneriyi geri getir
          </button>
        )}
      </div>

      {/* Recommendations List */}
      {filteredRecs.length === 0 ? (
        <div className="px-6 sm:px-8 py-8 text-center space-y-1.5">
          <CheckCircle2 className="w-5 h-5 text-[#15803D] mx-auto" />
          <p className="text-sm font-medium text-[#111318]">
            {filter === "action_needed"
              ? "Tüm planlı paylaşımlar günün en yüksek etkileşim saatinde."
              : "Bu görünümde gösterilecek paylaşım bildirimi yok."}
          </p>
          <p className="text-xs text-[#64748B]">
            Yeni onaylı içerikler eklendikçe saat önerileri burada otomatik belirir.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-slate-900/[0.06] max-h-[340px] overflow-y-auto">
          {filteredRecs.map((rec) => {
            const isSelected = selectedContentId === rec.contentId;
            const isMuted = Boolean(mutedIds[rec.contentId]);
            const isApplying = applyingId === rec.contentId;

            return (
              <div
                key={rec.contentId}
                className={`px-6 sm:px-8 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 transition-colors ${
                  isSelected ? "bg-white/75" : "hover:bg-white/50"
                }`}
              >
                <div className="min-w-0 space-y-1.5 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono">
                    <span className="text-[#111318] font-medium">
                      {FORMAT_LABELS[rec.format]}
                    </span>
                    <span className="text-[#CBD5E1]" aria-hidden="true">·</span>
                    <span className="text-[#64748B]">{rec.dayLabelTr}</span>
                    <span className="text-[#CBD5E1]" aria-hidden="true">·</span>
                    {rec.isAlreadyOptimal ? (
                      <span className="text-[#15803D]">
                        Zirve Saatinde ({rec.recommendedHour})
                      </span>
                    ) : (
                      <span className="text-[#B45309] tabular-nums">
                        {rec.currentHour
                          ? `Mevcut ${rec.currentHour} → Önerilen ${rec.recommendedHour}`
                          : `Önerilen Zirve Saat: ${rec.recommendedHour}`}
                      </span>
                    )}
                    <span className="text-[#CBD5E1]" aria-hidden="true">·</span>
                    <span className="text-[#525866]">{rec.expectedLiftLabel}</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectContent(rec.contentId)}
                    className="text-left block group"
                  >
                    <p className="text-sm font-medium text-[#111318] group-hover:underline truncate">
                      {rec.title}
                    </p>
                  </button>

                  <p className="text-xs text-[#525866] leading-relaxed">
                    {rec.reason}{" "}
                    <span className="font-mono text-[11px] text-[#64748B]">
                      ({rec.confidenceLabel} · Alternatif: {rec.secondaryHour})
                    </span>
                  </p>
                </div>

                {/* Action Controls */}
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      setMutedIds((prev) => ({
                        ...prev,
                        [rec.contentId]: !prev[rec.contentId],
                      }))
                    }
                    title={
                      isMuted
                        ? "Hatırlatmayı yeniden aç"
                        : `${leadMinutes} dk önce hatırlatma aktif`
                    }
                    className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-xl border transition-colors whitespace-nowrap shrink-0 ${
                      isMuted
                        ? "bg-transparent border-slate-900/[0.07] text-[#94A3B8]"
                        : "bg-white/85 border-slate-900/[0.08] text-[#111318] hover:bg-white"
                    }`}
                  >
                    {isMuted ? (
                      <>
                        <BellOff className="w-3.5 h-3.5" />
                        <span>Sessiz</span>
                      </>
                    ) : (
                      <>
                        <Bell className="w-3.5 h-3.5 text-[#15803D]" />
                        <span className="tabular-nums">{leadMinutes} dk önce</span>
                      </>
                    )}
                  </button>

                  {!rec.isAlreadyOptimal ? (
                    <button
                      type="button"
                      disabled={busy || isApplying}
                      onClick={() => handleApplySingle(rec)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#111318] text-white rounded-xl hover:bg-[#1E222B] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                    >
                      <span className="tabular-nums">
                        {isApplying
                          ? "Taşınıyor..."
                          : `${rec.recommendedHour} Saatine Al`}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onSelectContent(rec.contentId)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white/85 border border-slate-900/[0.08] text-[#111318] rounded-xl hover:bg-white transition-colors whitespace-nowrap shrink-0"
                    >
                      <span>Takvimde Gör</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() =>
                      setDismissedIds((prev) => ({ ...prev, [rec.contentId]: true }))
                    }
                    aria-label="Öneriyi gizle"
                    className="p-2 text-[#94A3B8] hover:text-[#111318] rounded-lg hover:bg-slate-900/[0.04] transition-colors"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
