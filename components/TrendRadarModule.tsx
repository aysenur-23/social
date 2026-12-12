"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowUpRight,
  Check,
  Copy,
  ExternalLink,
  Film,
  Hash,
  Loader2,
  Music2,
  RefreshCw,
  Sparkles,
  TrendingUp,
  Video,
} from "lucide-react";
import type {
  Project,
  TrendAudioItem,
  TrendHashtagPack,
  TrendInjectionPayload,
  TrendRadarBrief,
  TrendVisualFormat,
} from "@/lib/types";
import { safeId } from "@/lib/types";
import { resolveSectorProfile } from "@/lib/sector-catalog";
import SectorSelector from "./SectorSelector";

interface TrendRadarModuleProps {
  activeProject: Project;
  cachedBrief: TrendRadarBrief | null;
  onCacheBrief: (cacheKey: string, brief: TrendRadarBrief) => void;
  onUpdateProjectSector: (sectorId: string, category: string) => Promise<void>;
  onApplyTrendToStudio: (payload: TrendInjectionPayload) => void;
}

export default function TrendRadarModule({
  activeProject,
  cachedBrief,
  onCacheBrief,
  onUpdateProjectSector,
  onApplyTrendToStudio,
}: TrendRadarModuleProps) {
  const sectorProfile = useMemo(
    () => resolveSectorProfile(activeProject.sectorId, activeProject.category),
    [activeProject.sectorId, activeProject.category]
  );

  const cacheKey = `${activeProject.id}__${sectorProfile.id}`;
  const [localBrief, setLocalBrief] = useState<TrendRadarBrief | null>(null);
  const brief = localBrief ?? cachedBrief;
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedPackId, setCopiedPackId] = useState<string | null>(null);

  const autoFetchedKeyRef = useRef<string>("");
  const projectName = activeProject.name;
  const projectCategory = activeProject.category;
  const projectProductSummary = activeProject.productSummary;
  const audienceSegment = activeProject.audienceProfile?.segment || "";
  const activeSectorId = sectorProfile.id;

  const fetchWeeklyTrends = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/ai/trend-radar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectName,
          sectorId: activeSectorId,
          category: projectCategory,
          productSummary: projectProductSummary,
          audienceSegment,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Haftalık trendler alınamadı.");
      }
      const nextBrief = json.data as TrendRadarBrief;
      setLocalBrief(nextBrief);
      onCacheBrief(cacheKey, nextBrief);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Trend Radar taraması sırasında bir hata oluştu."
      );
    } finally {
      setLoading(false);
    }
  }, [
    projectName,
    activeSectorId,
    projectCategory,
    projectProductSummary,
    audienceSegment,
    cacheKey,
    onCacheBrief,
  ]);

  useEffect(() => {
    if (cachedBrief) {
      autoFetchedKeyRef.current = cacheKey;
      return;
    }
    if (autoFetchedKeyRef.current === cacheKey) return;
    autoFetchedKeyRef.current = cacheKey;
    const timer = window.setTimeout(() => {
      void fetchWeeklyTrends();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [cacheKey, cachedBrief, fetchWeeklyTrends]);

  const handleApplyAudio = (audio: TrendAudioItem) => {
    onApplyTrendToStudio({
      id: safeId("inj"),
      kind: "audio",
      title: `${audio.title} — ${audio.artistOrOrigin}`,
      sectorLabel: sectorProfile.label,
      recommendedFormat: audio.fitFormat || "reels",
      topicPrompt: `${audio.hookIdea} (Ses akımı: ${audio.title} · ${audio.mood}. ${audio.usageTip})`,
      goalPrompt: "3 sn ses senkronlu kanca, tekrar izlenme ve keşfet erişimi",
      hookType: "Trend Ses + Hızlı Kanca",
      audioNote: `${audio.title} (${audio.artistOrOrigin}) · ${audio.mood} · ${audio.bpmNote}`,
      aspectRatio: "9:16",
    });
  };

  const handleApplyHashtagPack = (pack: TrendHashtagPack) => {
    onApplyTrendToStudio({
      id: safeId("inj"),
      kind: "hashtags",
      title: pack.packTitle,
      sectorLabel: sectorProfile.label,
      recommendedFormat: pack.bestForFormat || "reels",
      topicPrompt: `${pack.packTitle} odaklı içerik — ${pack.intent}`,
      goalPrompt: pack.reachMixNote,
      hashtags: pack.hashtags,
      aspectRatio: pack.bestForFormat === "post" ? "3:4" : "9:16",
    });
  };

  const handleApplyVisualTrend = (visual: TrendVisualFormat) => {
    onApplyTrendToStudio({
      id: safeId("inj"),
      kind: "visual",
      title: visual.name,
      sectorLabel: sectorProfile.label,
      recommendedFormat:
        visual.aspectRatioRecommendation === "9:16" ? "reels" : "post",
      topicPrompt: `${visual.name} görsel akımı — ${visual.shotIdea}`,
      goalPrompt: `Görsel kurgu temposu: ${visual.pacingNote}`,
      visualDirectionPrompt: `${visual.visualDirection}. Işık ve atmosfer: ${visual.lightingNote}. Kadraj: ${visual.shotIdea}`,
      aspectRatio: visual.aspectRatioRecommendation,
    });
  };

  const handleApplyFullPack = () => {
    if (!brief) return;
    const topAudio = brief.audioTrends[0];
    const topPack = brief.hashtagPacks[0];
    const topVisual = brief.visualTrends[0];

    const topicParts: string[] = [];
    if (topAudio) {
      topicParts.push(
        `Ses akımı: ${topAudio.title} (${topAudio.mood}) — Kanca: ${topAudio.hookIdea}`
      );
    }
    if (topVisual) {
      topicParts.push(`Görsel akım: ${topVisual.name} (${topVisual.shotIdea})`);
    }

    onApplyTrendToStudio({
      id: safeId("inj"),
      kind: "full_pack",
      title: `${brief.sectorLabel} Haftalık Trend Paketi`,
      sectorLabel: brief.sectorLabel,
      recommendedFormat: "reels",
      topicPrompt:
        topicParts.join(" | ") || `${brief.sectorLabel} haftalık trend Reels kurgusu`,
      goalPrompt: "Haftalık yükselen ses, etiket ve görsel kurguyla keşfet erişimi",
      hookType: "Haftalık Trend Paketi",
      visualDirectionPrompt: topVisual
        ? `${topVisual.visualDirection}. Işık: ${topVisual.lightingNote}. Tempo: ${topVisual.pacingNote}`
        : undefined,
      audioNote: topAudio
        ? `${topAudio.title} (${topAudio.artistOrOrigin}) · ${topAudio.bpmNote}`
        : undefined,
      hashtags: topPack?.hashtags || [],
      aspectRatio: "9:16",
    });
  };

  const handleCopyPack = async (pack: TrendHashtagPack) => {
    try {
      await navigator.clipboard?.writeText(pack.hashtags.join(" "));
      setCopiedPackId(pack.id);
      setTimeout(() => {
        setCopiedPackId((cur) => (cur === pack.id ? null : cur));
      }, 2200);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div className="space-y-8">
      {/* Editorial Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 pb-5 border-b border-slate-900/[0.07]">
        <div className="space-y-1.5">
          <p className="text-[12px] font-medium text-[#64748B] flex items-center gap-1.5">
            <TrendingUp className="w-3.5 h-3.5 text-[#C85A32]" />
            <span>
              {activeProject.name} · Canlı Web Araması Destekli Haftalık Radar
            </span>
          </p>
          <h1 className="font-display text-3xl sm:text-[40px] font-normal tracking-[-0.025em] leading-[1.08] text-[#111318]">
            Haftalık Trend Radar
          </h1>
          <p className="text-sm text-[#525866] max-w-2xl leading-relaxed">
            Seçili sektörünüz için bu hafta Instagram Reels ve gönderilerde yükselen
            müzikleri, etiket paketlerini ve görsel kurgu akımlarını canlı web aramasıyla
            çeker; tek tıkla stüdyoya aktarır.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={fetchWeeklyTrends}
            disabled={loading}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium bg-white/90 border border-slate-900/[0.09] text-[#111318] rounded-xl hover:bg-white disabled:opacity-60 transition-colors whitespace-nowrap"
          >
            {loading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5" />
            )}
            <span>{loading ? "Web Taranıyor..." : "Trendleri Yenile"}</span>
          </button>

          {brief && (
            <button
              type="button"
              onClick={handleApplyFullPack}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium bg-[#111318] text-white rounded-xl shadow-[0_6px_16px_-6px_rgba(15,23,42,0.35)] hover:bg-[#1E222B] transition-colors whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Haftalık Paketi Reels&apos;e Aktar</span>
            </button>
          )}
        </div>
      </div>

      {/* Sector Selector & Weekly Summary Strip */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-5 studio-glass rounded-3xl p-5">
          <SectorSelector
            sectorId={activeProject.sectorId}
            category={activeProject.category}
            variant="compact"
            label="Trend Taraması İçin Aktif Sektör"
            onChange={async (sel) => {
              await onUpdateProjectSector(sel.sectorId, sel.category);
            }}
          />
        </div>

        <div className="lg:col-span-7 studio-glass rounded-3xl p-5 flex flex-col justify-between gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[#64748B]">
            <span className="text-[#111318] font-medium">
              Sektör: {sectorProfile.label}
            </span>
            {brief ? (
              <span className="tabular-nums">
                {brief.weekLabel} · Güncellendi {brief.fetchedAt}
              </span>
            ) : (
              <span>Canlı Google Arama Temellendirmesi</span>
            )}
          </div>

          {loading && !brief ? (
            <div className="space-y-2 py-1">
              <div className="h-3.5 bg-slate-900/[0.07] rounded w-11/12 animate-pulse" />
              <div className="h-3.5 bg-slate-900/[0.06] rounded w-3/4 animate-pulse" />
            </div>
          ) : brief?.summary ? (
            <p className="text-sm text-[#1E222B] leading-relaxed">{brief.summary}</p>
          ) : (
            <p className="text-sm text-[#525866] leading-relaxed">
              Sektörünüz için bu haftanın popüler Reels seslerini, etiket kümelerini ve
              görsel kurgularını taramak üzere yukarıdan yenilemeyi başlatabilirsiniz.
            </p>
          )}

          {brief && (
            <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-slate-900/[0.06] text-[12px] font-mono tabular-nums text-[#525866]">
              <span>
                <strong className="text-[#111318]">{brief.audioTrends.length}</strong>{" "}
                Reels Sesi
              </span>
              <span aria-hidden="true">·</span>
              <span>
                <strong className="text-[#111318]">{brief.hashtagPacks.length}</strong>{" "}
                Etiket Paketi
              </span>
              <span aria-hidden="true">·</span>
              <span>
                <strong className="text-[#111318]">{brief.visualTrends.length}</strong>{" "}
                Görsel Akım
              </span>
              <span aria-hidden="true">·</span>
              <span>
                <strong className="text-[#111318]">{brief.sources.length}</strong>{" "}
                Web Kaynağı
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Error State — Honest, No Fake Fallbacks */}
      {error && (
        <div className="px-5 py-4 rounded-2xl bg-[#FEF2F2] border border-[#FECACA] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-sm text-[#B91C1C]">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={fetchWeeklyTrends}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white text-[#B91C1C] border border-[#FECACA] rounded-xl hover:bg-[#FFF5F5] shrink-0 self-start sm:self-auto"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Yeniden Dene
          </button>
        </div>
      )}

      {/* Loading Skeleton State */}
      {loading && !brief && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {[0, 1, 2].map((col) => (
            <div
              key={col}
              className="studio-glass rounded-3xl p-6 space-y-4 animate-pulse"
            >
              <div className="h-4 w-40 bg-slate-900/[0.08] rounded" />
              <div className="space-y-3 pt-2">
                <div className="h-24 bg-slate-900/[0.05] rounded-2xl" />
                <div className="h-24 bg-slate-900/[0.05] rounded-2xl" />
                <div className="h-24 bg-slate-900/[0.05] rounded-2xl" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Main 3-Section Trend Radar Results */}
      {brief && (
        <div className="space-y-8">
          {/* Section 1: Popüler Reels Müzikleri */}
          <section className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Music2 className="w-4 h-4 text-[#111318]" />
                <h2 className="font-display text-xl font-medium text-[#111318]">
                  01. Popüler Reels Müzikleri ve Ses Akımları
                </h2>
              </div>
              <span className="text-xs font-mono text-[#64748B] tabular-nums">
                9:16 Reels Odaklı
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {brief.audioTrends.map((audio) => (
                <article
                  key={audio.id}
                  className="studio-glass rounded-3xl p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="text-[15px] font-semibold text-[#111318] leading-snug">
                          {audio.title}
                        </h3>
                        <p className="text-xs text-[#64748B] mt-0.5">
                          {audio.artistOrOrigin}
                        </p>
                      </div>
                      <span className="text-[11px] font-mono text-[#525866] shrink-0 text-right">
                        {audio.bpmNote}
                      </span>
                    </div>

                    <p className="text-xs font-mono text-[#525866] border-t border-slate-900/[0.06] pt-2.5">
                      Atmosfer: <span className="text-[#111318]">{audio.mood}</span>
                    </p>

                    <div className="bg-[#F8F9FA] border border-slate-900/[0.06] rounded-xl p-3 space-y-1">
                      <p className="text-[11px] font-medium text-[#64748B]">
                        İlk 3 sn Kanca Fikri
                      </p>
                      <p className="text-xs text-[#111318] leading-relaxed">
                        {audio.hookIdea}
                      </p>
                    </div>

                    <p className="text-xs text-[#525866] leading-relaxed">
                      {audio.usageTip}
                    </p>
                  </div>

                  <div className="pt-2 border-t border-slate-900/[0.06] flex items-center justify-between gap-2">
                    <span className="text-[11px] font-mono text-[#64748B]">
                      {audio.fitFormat === "reels"
                        ? "Reels (9:16)"
                        : audio.fitFormat === "carousel"
                          ? "Karusel"
                          : "Gönderi"}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleApplyAudio(audio)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#111318] text-white rounded-xl hover:bg-[#1E222B] transition-colors whitespace-nowrap"
                    >
                      <Film className="w-3.5 h-3.5" />
                      <span>Reels&apos;te Kullan</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </section>

          {/* Section 2: Yükselen Etiket Setleri */}
          <section className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Hash className="w-4 h-4 text-[#111318]" />
                <h2 className="font-display text-xl font-medium text-[#111318]">
                  02. Haftanın Yükselen Etiket Setleri
                </h2>
              </div>
              <span className="text-xs font-mono text-[#64748B]">
                Niş + Orta + Keşfet Dengesi
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {brief.hashtagPacks.map((pack) => (
                <article
                  key={pack.id}
                  className="studio-glass rounded-3xl p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div>
                      <h3 className="text-[15px] font-semibold text-[#111318]">
                        {pack.packTitle}
                      </h3>
                      <p className="text-xs text-[#64748B] mt-0.5 leading-relaxed">
                        {pack.intent}
                      </p>
                    </div>

                    <div className="bg-[#F8F9FA] border border-slate-900/[0.06] rounded-xl p-3 font-mono text-xs text-[#111318] leading-relaxed break-words">
                      {pack.hashtags.join(" ")}
                    </div>

                    <p className="text-[11px] text-[#525866] leading-relaxed">
                      {pack.reachMixNote}
                    </p>
                  </div>

                  <div className="pt-2 border-t border-slate-900/[0.06] flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => handleCopyPack(pack)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#525866] bg-white border border-slate-900/[0.08] rounded-lg hover:text-[#111318] transition-colors"
                    >
                      {copiedPackId === pack.id ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-[#15803D]" />
                          <span className="text-[#15803D]">Kopyalandı</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Kopyala</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleApplyHashtagPack(pack)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium bg-[#111318] text-white rounded-xl hover:bg-[#1E222B] transition-colors whitespace-nowrap"
                    >
                      <span>Stüdyoya Aktar</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </section>

          {/* Section 3: Haftanın Görsel & Kurgu Akımları */}
          <section className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Video className="w-4 h-4 text-[#111318]" />
                <h2 className="font-display text-xl font-medium text-[#111318]">
                  03. Haftanın Görsel ve Kurgu Akımları
                </h2>
              </div>
              <span className="text-xs font-mono text-[#64748B]">
                Görsel Düzenleme &amp; Video Canlandırmaya Hazır
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {brief.visualTrends.map((visual) => (
                <article
                  key={visual.id}
                  className="studio-glass rounded-3xl p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="text-[15px] font-semibold text-[#111318] leading-snug">
                        {visual.name}
                      </h3>
                      <span className="text-[11px] font-mono text-[#111318] tabular-nums shrink-0">
                        Oran {visual.aspectRatioRecommendation}
                      </span>
                    </div>

                    <p className="text-xs text-[#1E222B] leading-relaxed">
                      {visual.visualDirection}
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1 text-xs">
                      <div className="bg-[#F8F9FA] border border-slate-900/[0.06] rounded-xl p-2.5">
                        <span className="block text-[10px] font-mono text-[#64748B] mb-0.5">
                          Kadraj &amp; Çekim
                        </span>
                        <span className="text-[#111318]">{visual.shotIdea}</span>
                      </div>
                      <div className="bg-[#F8F9FA] border border-slate-900/[0.06] rounded-xl p-2.5">
                        <span className="block text-[10px] font-mono text-[#64748B] mb-0.5">
                          Işık &amp; Tempo
                        </span>
                        <span className="text-[#111318]">
                          {visual.lightingNote} · {visual.pacingNote}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-900/[0.06] flex items-center justify-between gap-2">
                    <span className="text-[11px] font-mono text-[#64748B]">
                      {visual.aspectRatioRecommendation === "9:16"
                        ? "Dikey Reels & Video"
                        : visual.aspectRatioRecommendation === "16:9"
                          ? "Yatay Tanıtım (16:9)"
                          : "Editoryal Gönderi (3:4)"}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleApplyVisualTrend(visual)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#111318] text-white rounded-xl hover:bg-[#1E222B] transition-colors whitespace-nowrap"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Stüdyoda Uygula</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </section>

          {/* Verified Live Web Grounding Sources */}
          {brief.sources.length > 0 && (
            <section className="studio-glass rounded-3xl p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-medium text-[#111318]">
                  Doğrulanan Canlı Web Kaynakları
                </h3>
                <span className="text-[11px] font-mono text-[#64748B] tabular-nums">
                  {brief.sources.length} kaynak
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {brief.sources.map((src) => (
                  <a
                    key={src.url}
                    href={src.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/85 border border-slate-900/[0.07] hover:border-[#111318] text-xs text-[#111318] transition-colors"
                  >
                    <span className="truncate">{src.title}</span>
                    <ExternalLink className="w-3.5 h-3.5 text-[#64748B] shrink-0" />
                  </a>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
