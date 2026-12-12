"use client";

import React, { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  FileText,
  Gauge,
  Loader2,
  Plus,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import type {
  BrandTemplate,
  Project,
  QualityAuditIssue,
  QualityAuditReport,
} from "@/lib/types";
import {
  requestDraftQualityAudit,
  REVISION_CATEGORY_LABELS,
  type QualityScoreRequestDraft,
} from "@/lib/services/quality-score-client";

interface DraftQualityScorePanelProps {
  activeProject: Project;
  draft: QualityScoreRequestDraft;
  template?: BrandTemplate | null;
  audit?: QualityAuditReport | null;
  onAuditComputed: (audit: QualityAuditReport) => Promise<void> | void;
  onAddSuggestionToNote?: (
    area: QualityAuditIssue["area"],
    suggestion: string
  ) => void;
  variant?: "full" | "compact";
  disabled?: boolean;
}

function getScoreTone(score: number): {
  textColor: string;
  barColor: string;
} {
  if (score >= 82) {
    return { textColor: "text-[#16A34A]", barColor: "bg-[#16A34A]" };
  }
  if (score >= 65) {
    return { textColor: "text-[#D97706]", barColor: "bg-[#D97706]" };
  }
  return { textColor: "text-[#DC2626]", barColor: "bg-[#DC2626]" };
}

function formatAuditTime(iso?: string): string {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleString("tr-TR", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

export default function DraftQualityScorePanel({
  activeProject,
  draft,
  template,
  audit,
  onAuditComputed,
  onAddSuggestionToNote,
  variant = "full",
  disabled = false,
}: DraftQualityScorePanelProps) {
  const [evaluating, setEvaluating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(variant === "full");

  const hasContent = Boolean(
    draft.title.trim() || draft.hook.trim() || draft.caption.trim()
  );

  const handleEvaluate = async () => {
    if (!hasContent || evaluating) return;
    setEvaluating(true);
    setError(null);
    try {
      const nextAudit = await requestDraftQualityAudit(
        activeProject,
        draft,
        template
      );
      await onAuditComputed(nextAudit);
      setExpanded(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Kalite puanı hesaplanırken bir hata oluştu."
      );
    } finally {
      setEvaluating(false);
    }
  };

  const overallTone = audit ? getScoreTone(audit.overallScore) : null;
  const visualTone = audit ? getScoreTone(audit.visualScore) : null;
  const textTone = audit ? getScoreTone(audit.textScore) : null;
  const brandTone = audit ? getScoreTone(audit.brandFitScore) : null;

  return (
    <div className="rounded-2xl border border-slate-900/[0.08] bg-[#F8F9FA]/85 overflow-hidden">
      {/* Header Row */}
      <div className="px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-900/[0.06] bg-white/75">
        <div className="flex items-center gap-2.5 min-w-0">
          <Gauge className="w-4 h-4 text-[#111318] shrink-0" />
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#111318] truncate">
              Yapay Zeka Görsel / Metin Kalite Skoru
            </p>
            <p className="text-[11px] text-[#64748B] truncate">
              {audit
                ? `${audit.readinessLevel} · ${
                    audit.inspectedCoverImage
                      ? "Kapak görseli + metin incelendi"
                      : "Görsel yönerge + metin incelendi"
                  }${audit.evaluatedAt ? ` · ${formatAuditTime(audit.evaluatedAt)}` : ""}`
                : "Kanca, açıklama, görsel doğallık ve Marka DNA uyumu ölçümü"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {audit && overallTone && (
            <div className="flex items-baseline gap-1 pr-1 font-mono tabular-nums">
              <span className={`text-lg font-semibold ${overallTone.textColor}`}>
                {audit.overallScore}
              </span>
              <span className="text-[11px] text-[#64748B]">/100</span>
            </div>
          )}

          {audit && variant === "compact" && (
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              aria-label={expanded ? "Kalite detaylarını daralt" : "Kalite detaylarını göster"}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium text-[#525866] hover:text-[#111318] bg-white border border-slate-900/[0.08] rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <span>{expanded ? "Daralt" : "Detay"}</span>
              {expanded ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
          )}

          <button
            type="button"
            onClick={handleEvaluate}
            disabled={disabled || evaluating || !hasContent}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#111318] text-white rounded-lg hover:bg-[#23252D] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
          >
            {evaluating ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Puanlanıyor...</span>
              </>
            ) : audit ? (
              <>
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Yeniden Puanla</span>
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5" />
                <span>AI Skoru Hesapla</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Error State */}
      {error && (
        <div className="px-4 py-3 bg-[#FEF2F2] border-b border-[#DC2626]/15 flex items-start gap-2 text-xs text-[#991B1B]">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#DC2626]" />
          <span>{error}</span>
        </div>
      )}

      {/* Loading Skeleton */}
      {evaluating && !audit && (
        <div className="p-4 space-y-3 animate-pulse">
          <div className="grid grid-cols-3 gap-4">
            <div className="h-10 bg-slate-200/70 rounded-lg" />
            <div className="h-10 bg-slate-200/70 rounded-lg" />
            <div className="h-10 bg-slate-200/70 rounded-lg" />
          </div>
          <div className="h-4 w-3/4 bg-slate-200/70 rounded" />
          <div className="h-3 w-1/2 bg-slate-200/70 rounded" />
        </div>
      )}

      {/* Empty State */}
      {!audit && !evaluating && (
        <div className="px-4 py-3.5 text-xs text-[#64748B] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <span>
            Bu taslak için henüz yapay zeka kalite denetimi yapılmadı. Tek tıkla görsel doğallık ve metin kanca skorunu ölçün.
          </span>
        </div>
      )}

      {/* Compact Metric Strip (Always visible when scored) */}
      {audit && visualTone && textTone && brandTone && (
        <div className="px-4 py-3.5 grid grid-cols-1 sm:grid-cols-3 gap-4 border-b border-slate-900/[0.06]">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 text-[#525866]">
                <Eye className="w-3.5 h-3.5 text-[#64748B]" />
                <span>Görsel Kalite</span>
              </span>
              <span className={`font-mono font-semibold tabular-nums ${visualTone.textColor}`}>
                {audit.visualScore}/100
              </span>
            </div>
            <div className="h-1.5 w-full bg-slate-200/80 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${visualTone.barColor}`}
                style={{ width: `${audit.visualScore}%` }}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 text-[#525866]">
                <FileText className="w-3.5 h-3.5 text-[#64748B]" />
                <span>Metin &amp; Kanca</span>
              </span>
              <span className={`font-mono font-semibold tabular-nums ${textTone.textColor}`}>
                {audit.textScore}/100
              </span>
            </div>
            <div className="h-1.5 w-full bg-slate-200/80 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${textTone.barColor}`}
                style={{ width: `${audit.textScore}%` }}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 text-[#525866]">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#64748B]" />
                <span>Marka DNA</span>
              </span>
              <span className={`font-mono font-semibold tabular-nums ${brandTone.textColor}`}>
                {audit.brandFitScore}/100
              </span>
            </div>
            <div className="h-1.5 w-full bg-slate-200/80 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${brandTone.barColor}`}
                style={{ width: `${audit.brandFitScore}%` }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Expanded Editorial Details */}
      {audit && expanded && (
        <div className="p-4 space-y-4">
          <p className="text-xs text-[#111318] leading-relaxed">
            {audit.verdictSummary}
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-slate-900/[0.06]">
            <div className="space-y-1">
              <p className="text-[11px] font-medium text-[#64748B]">
                Görsel Değerlendirme
              </p>
              <p className="text-xs text-[#525866] leading-relaxed">
                {audit.visualFeedback}
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-[11px] font-medium text-[#64748B]">
                Metin &amp; Kanca Değerlendirmesi
              </p>
              <p className="text-xs text-[#525866] leading-relaxed">
                {audit.textFeedback}
              </p>
            </div>
          </div>

          {/* Strengths & Actionable Improvements */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-slate-900/[0.06]">
            {audit.strengths.length > 0 && (
              <div className="space-y-2">
                <p className="text-[11px] font-semibold text-[#16A34A]">
                  Güçlü Yönler
                </p>
                <ul className="space-y-1.5 text-xs text-[#334155]">
                  {audit.strengths.map((item, idx) => (
                    <li key={idx} className="leading-snug flex items-start gap-1.5">
                      <span className="text-[#16A34A] font-mono shrink-0">+</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {audit.improvements.length > 0 && (
              <div className="space-y-2">
                <p className="text-[11px] font-semibold text-[#D97706]">
                  Revize &amp; İyileştirme Önerileri
                </p>
                <ul className="space-y-2 text-xs text-[#334155]">
                  {audit.improvements.map((item, idx) => (
                    <li
                      key={idx}
                      className="flex items-start justify-between gap-2 leading-snug"
                    >
                      <div className="min-w-0">
                        <span className="font-mono text-[11px] text-[#64748B] mr-1.5">
                          {REVISION_CATEGORY_LABELS[item.area]} ·
                        </span>
                        <span>{item.suggestion}</span>
                      </div>
                      {onAddSuggestionToNote && !disabled && (
                        <button
                          type="button"
                          onClick={() =>
                            onAddSuggestionToNote(item.area, item.suggestion)
                          }
                          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-[#111318] bg-white border border-slate-900/[0.08] rounded-md hover:bg-[#F1F3F5] transition-colors whitespace-nowrap shrink-0"
                        >
                          <Plus className="w-3 h-3" />
                          <span>Nota Ekle</span>
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
