"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  Dna,
  ExternalLink,
  Film,
  Globe,
  Layers,
  Loader2,
  Palette,
  Radar,
  Save,
  Sparkles,
  Users,
} from "lucide-react";
import {
  extractBrandDnaFromUrl,
  isValidHexSwatch,
  safeExternalHref,
  type BrandDnaServiceResult,
} from "@/lib/services/brand-dna-client";
import type { Project, WeeklyRecommendation } from "@/lib/types";

interface BrandDnaCardProps {
  project: Project;
  mode?: "full" | "compact";
  onApplyBrandDna: (result: BrandDnaServiceResult) => Promise<void>;
  onLaunchReels: (url: string, recommendation?: WeeklyRecommendation) => void;
  onLaunchCampaignPack: (url: string) => void;
  onLaunchCompetitorRadar?: () => void;
}

const FORMAT_LABELS: Record<string, string> = {
  reels: "Reels",
  post: "Gönderi",
  carousel: "Karusel",
};

function parsePillars(raw?: string): string[] {
  if (!raw) return [];
  return raw
    .split(/[·|,\n]+/)
    .map((p) => p.trim())
    .filter(Boolean)
    .slice(0, 5);
}

function getDomainLabel(url?: string): string {
  const href = safeExternalHref(url);
  if (!href) return "";
  try {
    return new URL(href).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

export default function BrandDnaCard({
  project,
  mode = "full",
  onApplyBrandDna,
  onLaunchReels,
  onLaunchCampaignPack,
  onLaunchCompetitorRadar,
}: BrandDnaCardProps) {
  const [urlInput, setUrlInput] = useState(project.websiteUrl || "");
  const [expanded, setExpanded] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [extracted, setExtracted] = useState<BrandDnaServiceResult | null>(null);
  const [savedMarker, setSavedMarker] = useState(false);

  const handleExtract = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!urlInput.trim()) {
      setError("Lütfen marka veya proje web sitesi bağlantısı girin.");
      return;
    }
    setExtracting(true);
    setError(null);
    setSavedMarker(false);
    setExpanded(true);
    try {
      const result = await extractBrandDnaFromUrl(urlInput);
      setExtracted(result);
      setUrlInput(result.url);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "URL incelenirken beklenmeyen bir hata oluştu."
      );
    } finally {
      setExtracting(false);
    }
  };

  const handlePersistExtracted = async () => {
    if (!extracted) return;
    setSaving(true);
    setError(null);
    try {
      await onApplyBrandDna(extracted);
      setSavedMarker(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Brand DNA bilgileri projeye kaydedilemedi."
      );
    } finally {
      setSaving(false);
    }
  };

  const isLivePreview = Boolean(extracted);
  const activeUrl = extracted?.url || project.websiteUrl || "";
  const activeHref = safeExternalHref(activeUrl);
  const activeDomain = getDomainLabel(activeUrl);

  const colors = (
    extracted?.data.brandColors?.length
      ? extracted.data.brandColors
      : project.brandColors || ["#111318", "#F5F6F8", "#2563EB", "#525866"]
  )
    .filter((c) => isValidHexSwatch(c))
    .slice(0, 4);

  const styleSummary =
    extracted?.data.styleSummary || project.designDna.styleSummary;
  const approvedTraits = (
    extracted?.data.approvedTraits?.length
      ? extracted.data.approvedTraits
      : project.designDna.approvedTraits || []
  ).slice(0, 4);
  const avoidTraits = (
    extracted?.data.avoidTraits?.length
      ? extracted.data.avoidTraits
      : project.designDna.rejectedTraits || []
  ).slice(0, 3);

  const audience = extracted?.data.audienceProfile || project.audienceProfile;
  const positioning =
    extracted?.data.brandPositioning || project.productSummary;
  const strategySummary =
    extracted?.data.contentStrategySummary ||
    project.feedbackSummary.nextCycleDirective;
  const pillars = parsePillars(
    extracted?.data.contentPillars || project.contentPillars
  );
  const winningHook =
    extracted?.data.recommendedHookType ||
    project.feedbackSummary.winningHookType;
  const winningFormatRaw =
    extracted?.data.recommendedFormat || project.feedbackSummary.winningFormat;
  const winningFormat =
    FORMAT_LABELS[winningFormatRaw.toLowerCase()] || winningFormatRaw || "Reels";

  const topRecommendation: WeeklyRecommendation | null =
    extracted?.data.weeklyRecommendations?.[0]
      ? {
          id: "extracted_rec_0",
          ...extracted.data.weeklyRecommendations[0],
        }
      : project.weeklyRecommendations?.[0] || null;

  const isCompact = mode === "compact";

  return (
    <section
      aria-label="Marka DNA ve İçerik Stratejisi"
      className={`studio-glass overflow-hidden ${
        isCompact ? "rounded-2xl mb-7" : "rounded-3xl mb-9"
      }`}
    >
      {/* Compact Single-Line Summary Bar (used on non-overview tabs) */}
      {isCompact ? (
        <div className="px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 min-w-0 text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium text-[#111318] shrink-0">
              <Dna className="w-3.5 h-3.5 text-[#525866]" />
              <span>{project.name} DNA</span>
            </span>
            {colors.length > 0 && (
              <span className="inline-flex items-center gap-1 shrink-0" aria-label="Marka paleti">
                {colors.map((hex) => (
                  <span
                    key={hex}
                    title={hex}
                    className="w-3 h-3 rounded-full border border-black/10 inline-block"
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </span>
            )}
            <span className="text-[#CBD5E1] hidden sm:inline" aria-hidden="true">·</span>
            <span className="text-[#525866] truncate max-w-[220px] hidden md:inline">
              {winningFormat} · {winningHook}
            </span>
            {activeDomain && activeHref && (
              <>
                <span className="text-[#CBD5E1] hidden lg:inline" aria-hidden="true">·</span>
                <a
                  href={activeHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hidden lg:inline-flex items-center gap-1 font-mono text-[11px] text-[#64748B] hover:text-[#111318] hover:underline"
                >
                  <span>{activeDomain}</span>
                  <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                </a>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            aria-expanded={expanded}
            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-[#525866] hover:text-[#111318] rounded-lg hover:bg-white/80 transition-colors whitespace-nowrap shrink-0"
          >
            <span>{expanded ? "Özeti Kapat" : "DNA'yı Aç"}</span>
            {expanded ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      ) : (
        /* Full Editorial Header + Inline URL Extractor (Overview Tab) */
        <div className="px-6 sm:px-8 py-5 flex flex-col xl:flex-row xl:items-center justify-between gap-5">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-[#64748B]">
                <Dna className="w-3.5 h-3.5 text-[#111318]" />
                Marka DNA
              </span>
              <span className="text-[#CBD5E1]" aria-hidden="true">·</span>
              <h2 className="font-display text-lg sm:text-xl font-normal text-[#111318] tracking-[-0.02em]">
                {project.name} Kimliği &amp; Stratejisi
              </h2>
              {isLivePreview && !savedMarker && (
                <>
                  <span className="text-[#CBD5E1]" aria-hidden="true">·</span>
                  <span className="text-[11px] font-mono text-[#B45309]">
                    Yeni canlı analiz hazır
                  </span>
                </>
              )}
              {savedMarker && (
                <>
                  <span className="text-[#CBD5E1]" aria-hidden="true">·</span>
                  <span className="text-[11px] font-mono text-[#166534]">
                    Projeye işlendi
                  </span>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#525866]">
              <span>{extracted?.data.category || project.category}</span>
              {activeDomain && activeHref && (
                <>
                  <span className="text-[#CBD5E1]" aria-hidden="true">·</span>
                  <a
                    href={activeHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-mono text-[11px] text-[#525866] hover:text-[#111318] hover:underline"
                  >
                    <Globe className="w-3 h-3 shrink-0" />
                    <span>{activeDomain}</span>
                    <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                  </a>
                </>
              )}
              {colors.length > 0 && (
                <>
                  <span className="text-[#CBD5E1]" aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1.5" aria-label="Marka renk paleti">
                    {colors.map((hex) => (
                      <span
                        key={hex}
                        title={hex}
                        className="w-3.5 h-3.5 rounded-full border border-black/15 inline-block shrink-0"
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Inline Project URL Extraction Form + Actions */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
            <form
              onSubmit={handleExtract}
              className="flex items-center gap-2 flex-1 sm:flex-initial"
            >
              <div className="relative flex-1 sm:w-[235px]">
                <Globe className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={urlInput}
                  onChange={(e) => {
                    setUrlInput(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="https://projeniz.com"
                  aria-label="Marka DNA analizi için proje bağlantısı"
                  className="w-full min-h-[40px] bg-white/90 border border-slate-900/[0.08] rounded-xl pl-9 pr-3.5 py-2 text-xs text-[#111318] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#111318] transition-colors"
                />
              </div>
              <button
                type="submit"
                disabled={extracting}
                className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#111318] text-white rounded-xl shadow-[0_6px_16px_-6px_rgba(15,23,42,0.3)] hover:bg-[#1E222B] disabled:opacity-60 transition-all whitespace-nowrap shrink-0"
              >
                {extracting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>İnceleniyor...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>URL Analiz Et</span>
                  </>
                )}
              </button>
            </form>

            {onLaunchCompetitorRadar && (
              <button
                type="button"
                onClick={onLaunchCompetitorRadar}
                className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#111318] bg-white/85 border border-slate-900/[0.08] rounded-xl hover:bg-white transition-all whitespace-nowrap shrink-0"
              >
                <Radar className="w-3.5 h-3.5 text-[#64748B]" />
                <span>Rakip IG Tara</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              aria-expanded={expanded}
              className="min-h-[40px] inline-flex items-center justify-center gap-1 px-3.5 py-2 text-xs font-medium text-[#525866] bg-white/60 border border-slate-900/[0.07] rounded-xl hover:text-[#111318] hover:bg-white transition-all whitespace-nowrap shrink-0"
            >
              <span>{expanded ? "Daralt" : "DNA Detayları"}</span>
              {expanded ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </div>
      )}

      {/* Inline Error Message */}
      {error && (
        <div
          role="alert"
          className="px-6 sm:px-8 py-3 bg-[#FEF2F2]/90 border-t border-[#FECACA] text-xs text-[#991B1B]"
        >
          {error}
        </div>
      )}

      {/* Collapsible Brand DNA Editorial Grid */}
      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="overflow-hidden border-t border-slate-900/[0.06]"
          >
            {/* Compact mode inline URL re-scan row when expanded */}
            {isCompact && (
              <div className="px-5 sm:px-6 py-3.5 bg-white/55 border-b border-slate-900/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <form onSubmit={handleExtract} className="flex items-center gap-2 flex-1 max-w-md">
                  <div className="relative flex-1">
                    <Globe className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={urlInput}
                      onChange={(e) => {
                        setUrlInput(e.target.value);
                        if (error) setError(null);
                      }}
                      placeholder="https://projeniz.com"
                      className="w-full bg-white border border-slate-900/[0.08] rounded-xl pl-8 pr-3 py-2 text-xs font-mono text-[#111318] focus:outline-none focus:border-[#111318]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={extracting}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#111318] text-white rounded-xl hover:bg-[#1E222B] disabled:opacity-60 whitespace-nowrap shrink-0"
                  >
                    {extracting ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5" />
                    )}
                    <span>{extracting ? "Taranıyor..." : "Yeniden Tara"}</span>
                  </button>
                </form>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onLaunchCampaignPack(urlInput.trim() || activeUrl)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-slate-900/[0.08] text-[#111318] rounded-xl hover:bg-slate-50 whitespace-nowrap shrink-0"
                  >
                    <Layers className="w-3.5 h-3.5 text-[#64748B]" />
                    <span>3–5&apos;li Kampanya</span>
                  </button>
                  {onLaunchCompetitorRadar && (
                    <button
                      type="button"
                      onClick={onLaunchCompetitorRadar}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-slate-900/[0.08] text-[#111318] rounded-xl hover:bg-slate-50 whitespace-nowrap shrink-0"
                    >
                      <Radar className="w-3.5 h-3.5 text-[#64748B]" />
                      <span>Rakip IG Tara</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Fresh Extraction Action Banner */}
            {extracted && (
              <div className="px-5 sm:px-8 py-4 bg-white/60 border-b border-slate-900/[0.06] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="min-w-0 space-y-0.5">
                  <p className="text-xs font-medium text-[#111318]">
                    Canlı Site İncelemesi Tamamlandı · {extracted.data.name}
                  </p>
                  <p className="text-xs text-[#525866] leading-relaxed">
                    {extracted.data.analyzedSummary}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handlePersistExtracted}
                    disabled={saving || savedMarker}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#111318] text-white rounded-xl hover:bg-[#1E222B] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
                  >
                    {saving ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Kaydediliyor...</span>
                      </>
                    ) : savedMarker ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Projeye Kaydedildi</span>
                      </>
                    ) : (
                      <>
                        <Save className="w-3.5 h-3.5" />
                        <span>Projeye Kaydet</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => onLaunchCampaignPack(extracted.url)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white border border-slate-900/[0.08] text-[#111318] rounded-xl hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Layers className="w-3.5 h-3.5" />
                    <span>3–5&apos;li Kampanya</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onLaunchReels(extracted.url, topRecommendation || undefined)
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white border border-slate-900/[0.08] text-[#111318] rounded-xl hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Film className="w-3.5 h-3.5" />
                    <span>Reels Üret</span>
                  </button>
                </div>
              </div>
            )}

            {/* 3-Column Editorial Brand DNA Grid (Single elevation, clean hairlines) */}
            <div className="grid grid-cols-1 lg:grid-cols-3 divide-y lg:divide-y-0 lg:divide-x divide-slate-900/[0.06]">
              {/* Column 1: Visual Identity & Brand Palette */}
              <div className="p-6 sm:p-7 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#111318]">
                    <Palette className="w-3.5 h-3.5 text-[#64748B]" />
                    Görsel Kimlik &amp; Palet
                  </span>
                  <span className="text-[11px] font-mono text-[#64748B] tabular-nums">
                    {colors.length} renk
                  </span>
                </div>

                {/* Unboxed Color Swatch Strip */}
                <div className="flex flex-wrap items-center gap-4">
                  {colors.map((hex) => (
                    <div key={hex} className="inline-flex items-center gap-2">
                      <span
                        className="w-4 h-4 rounded-full border border-black/10 shrink-0"
                        style={{ backgroundColor: hex }}
                      />
                      <span className="text-[11px] font-mono text-[#111318] tabular-nums">
                        {hex}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="space-y-1.5">
                  <p className="text-[11px] font-mono text-[#64748B]">
                    Doğal Görsel Yönelim
                  </p>
                  <p className="text-xs text-[#111318] leading-relaxed">
                    {styleSummary}
                  </p>
                </div>

                {approvedTraits.length > 0 && (
                  <ul className="space-y-1.5 pt-3 border-t border-slate-900/[0.06]">
                    {approvedTraits.map((trait, idx) => (
                      <li
                        key={`${trait}_${idx}`}
                        className="flex items-start gap-2 text-xs text-[#525866] leading-snug"
                      >
                        <Check className="w-3.5 h-3.5 text-[#111318] shrink-0 mt-0.5" />
                        <span>{trait}</span>
                      </li>
                    ))}
                  </ul>
                )}

                {avoidTraits.length > 0 && (
                  <p className="text-[11px] text-[#64748B] leading-relaxed pt-1">
                    <span className="font-mono text-[#525866]">Kaçınılanlar:</span>{" "}
                    {avoidTraits.join(" · ")}
                  </p>
                )}
              </div>

              {/* Column 2: Audience Profile & Brand Voice */}
              <div className="p-6 sm:p-7 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#111318]">
                    <Users className="w-3.5 h-3.5 text-[#64748B]" />
                    Hedef Kitle &amp; Marka Sesi
                  </span>
                  <span className="text-[11px] font-mono text-[#64748B] tabular-nums">
                    {audience.ageRange || "24-40"} yaş
                  </span>
                </div>

                <div className="space-y-1">
                  <p className="text-[11px] font-mono text-[#64748B]">
                    Konumlandırma
                  </p>
                  <p className="text-xs text-[#111318] leading-relaxed">
                    {positioning}
                  </p>
                </div>

                <div className="space-y-1 pt-3 border-t border-slate-900/[0.06]">
                  <p className="text-[11px] font-mono text-[#64748B]">
                    Birincil Segment
                  </p>
                  <p className="text-xs text-[#111318] font-medium leading-snug">
                    {audience.segment}
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3 pt-3 border-t border-slate-900/[0.06]">
                  <div className="space-y-1">
                    <p className="text-[11px] font-mono text-[#64748B]">
                      Konuşma Tonu
                    </p>
                    <p className="text-xs text-[#525866] leading-relaxed">
                      {audience.toneOfVoice}
                    </p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-[11px] font-mono text-[#64748B]">
                      Temel Ağrı Noktası
                    </p>
                    <p className="text-xs text-[#525866] leading-relaxed">
                      {audience.painPoints}
                    </p>
                  </div>
                </div>
              </div>

              {/* Column 3: Content Strategy & Pillars */}
              <div className="p-6 sm:p-7 space-y-4 flex flex-col justify-between">
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#111318]">
                      <Compass className="w-3.5 h-3.5 text-[#64748B]" />
                      İçerik Stratejisi
                    </span>
                    <span className="text-[11px] font-mono text-[#525866] truncate">
                      {winningFormat} · {winningHook}
                    </span>
                  </div>

                  <p className="text-xs text-[#111318] leading-relaxed">
                    {strategySummary}
                  </p>

                  {pillars.length > 0 && (
                    <div className="space-y-2 pt-3 border-t border-slate-900/[0.06]">
                      <p className="text-[11px] font-mono text-[#64748B]">
                        İçerik Sütunları
                      </p>
                      <ol className="space-y-1.5">
                        {pillars.map((pillar, idx) => (
                          <li
                            key={`${pillar}_${idx}`}
                            className="flex items-baseline gap-2.5 text-xs text-[#111318]"
                          >
                            <span className="text-[10px] font-mono text-[#64748B] tabular-nums shrink-0">
                              0{idx + 1}
                            </span>
                            <span className="leading-snug">{pillar}</span>
                          </li>
                        ))}
                      </ol>
                    </div>
                  )}
                </div>

                {topRecommendation && (
                  <div className="pt-3 border-t border-slate-900/[0.06] flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[11px] font-mono text-[#64748B]">
                        Öne Çıkan Kanca · {topRecommendation.suggestedSlot}
                      </p>
                      <p className="text-xs font-medium text-[#111318] truncate mt-0.5">
                        {topRecommendation.title}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onLaunchReels(activeUrl, topRecommendation)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#111318] hover:underline whitespace-nowrap shrink-0"
                    >
                      <span>Üret</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
