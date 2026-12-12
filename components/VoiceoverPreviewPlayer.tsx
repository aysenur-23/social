"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import {
  AlertCircle,
  Download,
  Headphones,
  Loader2,
  Pause,
  Play,
  RefreshCw,
  Volume2,
} from "lucide-react";
import type { ContentItem, Project } from "@/lib/types";
import {
  loadMediaAsset,
  saveMediaAsset,
  triggerFileDownload,
} from "@/lib/media-store";

interface VoiceoverPreviewPlayerProps {
  activeProject: Project;
  item: ContentItem;
  initialSavedAudioUrl?: string | null;
}

type TextSourceKey = "voice_script" | "hook_caption" | "hook_only";

type VoiceName = "Kore" | "Zephyr" | "Puck" | "Charon" | "Fenrir";

const VOICE_OPTIONS: Array<{
  id: VoiceName;
  label: string;
  descriptor: string;
}> = [
  { id: "Kore", label: "Kore", descriptor: "Doğal & dengeli kadın sesi" },
  { id: "Zephyr", label: "Zephyr", descriptor: "Sıcak & samimi anlatım" },
  { id: "Puck", label: "Puck", descriptor: "Dinamik & hızlı Reels temposu" },
  { id: "Charon", label: "Charon", descriptor: "Sakin & güven veren erkek sesi" },
  { id: "Fenrir", label: "Fenrir", descriptor: "Derin & editoryal ton" },
];

const DELIVERY_STYLES: Array<{ id: string; label: string; prompt: string }> = [
  {
    id: "natural_founder",
    label: "Doğal Kurucu Dili",
    prompt:
      "Doğal, samimi, akıcı, abartısız ve reklam kokmayan Türkçe konuşma dili",
  },
  {
    id: "editorial_calm",
    label: "Editoryal & Sakin",
    prompt:
      "Sakin, zarif, duraklamaları dengeli dergi belgeseli tonunda akıcı Türkçe anlatım",
  },
  {
    id: "reels_energetic",
    label: "Dinamik Reels",
    prompt:
      "İlk 3 saniyede dikkat çeken, ritmik, doğal ve akıcı sosyal medya Reels Türkçe anlatımı",
  },
  {
    id: "warm_lifestyle",
    label: "Sıcak & Samimi",
    prompt:
      "Yakın bir arkadaşla sohbet eder gibi içten, sıcak ve güven veren Türkçe seslendirme",
  },
];

const PLAYBACK_RATES = [1, 1.15, 1.25, 0.9] as const;

const WAVEFORM_BARS = [
  28, 46, 72, 54, 88, 62, 40, 76, 94, 58, 44, 82, 68, 96, 52, 38, 74, 86, 60,
  48, 90, 66, 42, 78, 56, 64, 48, 34,
];

function stripHashtags(text: string): string {
  return text
    .replace(/(^|\s)#[\p{L}\p{N}_]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function formatSeconds(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return "00:00";
  const mins = Math.floor(sec / 60);
  const rem = Math.floor(sec % 60);
  return `${String(mins).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
}

function estimateSpokenSeconds(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  if (words === 0) return 0;
  // Average natural Turkish Reels voiceover cadence (~2.2 words/sec)
  return Math.max(2, Math.round(words / 2.2));
}

function resolveInitialVoice(voiceName?: string): VoiceName {
  if (
    voiceName === "Kore" ||
    voiceName === "Zephyr" ||
    voiceName === "Puck" ||
    voiceName === "Charon" ||
    voiceName === "Fenrir"
  ) {
    return voiceName;
  }
  return "Kore";
}

export default function VoiceoverPreviewPlayer({
  activeProject,
  item,
  initialSavedAudioUrl = null,
}: VoiceoverPreviewPlayerProps) {
  const scriptSegments = useMemo(() => {
    const sceneVoiceovers = (item.scenes || [])
      .map((s) => (s.voiceoverLine || "").trim())
      .filter(Boolean)
      .join(" ");

    const voiceScript = (item.voiceScript || "").trim() || sceneVoiceovers;
    const cleanCaption = stripHashtags(item.caption || "");
    const hookText = (item.hook || "").trim();
    const hookAndCaption = [hookText, cleanCaption].filter(Boolean).join(". ");

    return {
      voice_script: voiceScript,
      hook_caption: hookAndCaption,
      hook_only: hookText,
    };
  }, [item.voiceScript, item.scenes, item.caption, item.hook]);

  const defaultSource: TextSourceKey = scriptSegments.voice_script
    ? "voice_script"
    : scriptSegments.hook_caption
      ? "hook_caption"
      : "hook_only";

  const [sourceKey, setSourceKey] = useState<TextSourceKey>(defaultSource);
  const [voiceName, setVoiceName] = useState<VoiceName>(() =>
    resolveInitialVoice(item.voiceName)
  );
  const [styleId, setStyleId] = useState<string>("natural_founder");
  const [playbackRateIdx, setPlaybackRateIdx] = useState<number>(0);

  // Cache generated audio per (sourceKey + voiceName + styleId) so switching back is instant
  const [audioCache, setAudioCache] = useState<Record<string, string>>(() => {
    if (initialSavedAudioUrl && defaultSource === "voice_script") {
      const key = `voice_script__${resolveInitialVoice(item.voiceName)}__natural_founder`;
      return { [key]: initialSavedAudioUrl };
    }
    return {};
  });

  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [showScriptPreview, setShowScriptPreview] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const pendingAutoPlayRef = useRef(false);

  const activeText = scriptSegments[sourceKey] || "";
  const cacheKey = `${sourceKey}__${voiceName}__${styleId}`;
  const mediaVaultKey = `voice_preview_${item.id}_${cacheKey}`;
  const activeAudioUrl = audioCache[cacheKey] || null;
  const playbackRate = PLAYBACK_RATES[playbackRateIdx];

  const activeStyleObj =
    DELIVERY_STYLES.find((s) => s.id === styleId) || DELIVERY_STYLES[0];

  // Hydrate previously cached IndexedDB preview for this specific voice/source if present
  useEffect(() => {
    if (audioCache[cacheKey]) return;
    let cancelled = false;
    (async () => {
      const fromVault =
        (await loadMediaAsset(mediaVaultKey)) ||
        (sourceKey === "voice_script" &&
        voiceName === resolveInitialVoice(item.voiceName) &&
        styleId === "natural_founder"
          ? await loadMediaAsset(`audio_${item.id}`)
          : null);
      if (!cancelled && fromVault) {
        setAudioCache((prev) =>
          prev[cacheKey] ? prev : { ...prev, [cacheKey]: fromVault }
        );
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [audioCache, cacheKey, mediaVaultKey, sourceKey, voiceName, styleId, item.id, item.voiceName]);

  // Keep HTMLAudioElement playbackRate synced
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate, activeAudioUrl]);

  // Auto-play right after a fresh generation finishes
  useEffect(() => {
    const el = audioRef.current;
    if (!el || !activeAudioUrl || !pendingAutoPlayRef.current) return;
    pendingAutoPlayRef.current = false;
    el.currentTime = 0;
    el.playbackRate = playbackRate;
    void el.play().catch(() => {
      // Browser autoplay restriction fallback — user can click play
    });
  }, [activeAudioUrl, playbackRate]);

  const stopAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    setIsPlaying(false);
    setCurrentTime(0);
  };

  const handleGenerateVoiceover = async (autoPlay: boolean) => {
    if (!activeText || activeText.trim().length < 5) {
      setError("Seslendirme önizlemesi için en az 5 karakterlik Türkçe metin gerekli.");
      return;
    }
    stopAudio();
    setGenerating(true);
    setError(null);
    pendingAutoPlayRef.current = autoPlay;

    try {
      const brandToneHint = activeProject.audienceProfile?.toneOfVoice
        ? ` Marka tonu: ${activeProject.audienceProfile.toneOfVoice}.`
        : "";
      const res = await fetch("/api/ai/generate-voiceover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          script: activeText,
          voiceName,
          style: `${activeStyleObj.prompt}.${brandToneHint}`,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.audioDataUrl) {
        throw new Error(json.error || "Yapay zeka seslendirme üretilemedi.");
      }

      const dataUrl = String(json.audioDataUrl);
      setAudioCache((prev) => ({ ...prev, [cacheKey]: dataUrl }));
      await saveMediaAsset(mediaVaultKey, dataUrl);
      if (sourceKey === "voice_script") {
        await saveMediaAsset(`audio_${item.id}`, dataUrl);
      }
    } catch (err) {
      pendingAutoPlayRef.current = false;
      setError(
        err instanceof Error
          ? err.message
          : "Seslendirme oluşturulurken bir hata oluştu."
      );
    } finally {
      setGenerating(false);
    }
  };

  const handlePrimaryPlayToggle = async () => {
    if (generating) return;
    if (!activeAudioUrl) {
      await handleGenerateVoiceover(true);
      return;
    }
    const el = audioRef.current;
    if (!el) return;
    if (isPlaying) {
      el.pause();
    } else {
      el.playbackRate = playbackRate;
      await el.play().catch(() => {
        setError("Tarayıcı ses oynatmayı engelledi; lütfen tekrar tıklayın.");
      });
    }
  };

  const handleSeek = (fraction: number) => {
    const el = audioRef.current;
    if (!el || !duration) return;
    const target = Math.max(0, Math.min(duration, fraction * duration));
    el.currentTime = target;
    setCurrentTime(target);
  };

  const handleDownloadWav = () => {
    if (!activeAudioUrl) return;
    const slug = item.title
      .toLowerCase()
      .replace(/[^a-z0-9ğüşıöç]+/gi, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 36);
    triggerFileDownload(
      `${slug || "kare-studyo"}-${voiceName.toLowerCase()}.wav`,
      activeAudioUrl
    );
  };

  const progressRatio = duration > 0 ? Math.min(1, currentTime / duration) : 0;
  const estSec = estimateSpokenSeconds(activeText);

  const sourceTabs: Array<{ key: TextSourceKey; label: string; available: boolean }> = [
    {
      key: "voice_script",
      label: "Seslendirme Metni",
      available: scriptSegments.voice_script.length >= 5,
    },
    {
      key: "hook_caption",
      label: "Kanca + Açıklama",
      available: scriptSegments.hook_caption.length >= 5,
    },
    {
      key: "hook_only",
      label: "0–3 sn Kanca",
      available: scriptSegments.hook_only.length >= 5,
    },
  ];

  return (
    <div className="bg-white/75 border border-slate-900/[0.08] rounded-2xl overflow-hidden">
      {/* Hidden native audio engine */}
      {activeAudioUrl && (
        <audio
          ref={audioRef}
          src={activeAudioUrl}
          preload="metadata"
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          onEnded={() => {
            setIsPlaying(false);
            setCurrentTime(0);
          }}
          onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
          onLoadedMetadata={(e) => {
            setDuration(e.currentTarget.duration || 0);
          }}
        />
      )}

      {/* Header Band */}
      <div className="px-5 py-4 border-b border-slate-900/[0.06] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-8 h-8 rounded-xl bg-[#111318] text-white flex items-center justify-center shrink-0">
            <Headphones className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold text-[#111318]">
                Sesli Dinle · Türkçe AI Seslendirme Önizlemesi
              </h3>
            </div>
            <p className="text-[11px] text-[#64748B] truncate">
              Üretilen Türkçe metinleri onaylamadan önce doğal yapay zeka sesiyle dinleyin
            </p>
          </div>
        </div>

        {/* Source Segmented Switcher */}
        <div className="flex items-center gap-1 p-1 bg-slate-900/[0.04] border border-slate-900/[0.06] rounded-xl overflow-x-auto max-w-full">
          {sourceTabs
            .filter((t) => t.available)
            .map((tab) => {
              const active = sourceKey === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => {
                    stopAudio();
                    setSourceKey(tab.key);
                    setError(null);
                  }}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all whitespace-nowrap shrink-0 ${
                    active
                      ? "bg-white text-[#111318] shadow-[0_1px_4px_rgba(15,23,42,0.08)]"
                      : "text-[#64748B] hover:text-[#111318]"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
        </div>
      </div>

      {/* Main Studio Audio Transport & Controls */}
      <div className="p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center gap-4">
          {/* Primary Play / Generate Button */}
          <button
            type="button"
            onClick={() => void handlePrimaryPlayToggle()}
            disabled={generating || activeText.length < 5}
            className="inline-flex items-center justify-center gap-2.5 px-5 py-3 text-xs font-medium bg-[#111318] text-white rounded-xl hover:bg-[#1E222B] disabled:opacity-55 transition-colors shadow-[0_6px_16px_-6px_rgba(15,23,42,0.3)] whitespace-nowrap shrink-0"
          >
            {generating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Seslendiriliyor...</span>
              </>
            ) : isPlaying ? (
              <>
                <Pause className="w-4 h-4" />
                <span>Duraklat</span>
              </>
            ) : activeAudioUrl ? (
              <>
                <Play className="w-4 h-4" />
                <span>Sesli Dinle</span>
              </>
            ) : (
              <>
                <Volume2 className="w-4 h-4" />
                <span>Sesli Dinle</span>
              </>
            )}
          </button>

          {/* Interactive Acoustic Waveform Scrubber */}
          <div className="flex-1 min-w-0 bg-[#F8F9FA] border border-slate-900/[0.06] rounded-xl px-4 py-2.5 flex items-center gap-3.5">
            <div
              role="slider"
              tabIndex={activeAudioUrl ? 0 : -1}
              aria-label="Seslendirme ilerleme çubuğu"
              aria-valuemin={0}
              aria-valuemax={Math.round(duration || estSec)}
              aria-valuenow={Math.round(currentTime)}
              onClick={(e) => {
                if (!activeAudioUrl || !duration) return;
                const rect = e.currentTarget.getBoundingClientRect();
                const ratio = (e.clientX - rect.left) / Math.max(rect.width, 1);
                handleSeek(ratio);
              }}
              onKeyDown={(e) => {
                if (!activeAudioUrl || !duration) return;
                if (e.key === "ArrowRight") handleSeek((currentTime + 2) / duration);
                if (e.key === "ArrowLeft") handleSeek((currentTime - 2) / duration);
              }}
              className={`flex-1 flex items-center justify-between gap-[3px] h-8 ${
                activeAudioUrl ? "cursor-pointer" : "cursor-default opacity-60"
              }`}
            >
              {WAVEFORM_BARS.map((heightPct, idx) => {
                const barPos = (idx + 0.5) / WAVEFORM_BARS.length;
                const filled = activeAudioUrl && barPos <= progressRatio;
                return (
                  <motion.span
                    key={idx}
                    animate={
                      isPlaying
                        ? {
                            scaleY: [
                              0.85,
                              1.12,
                              0.92,
                            ],
                          }
                        : { scaleY: 1 }
                    }
                    transition={
                      isPlaying
                        ? {
                            duration: 0.65 + (idx % 5) * 0.12,
                            repeat: Infinity,
                            repeatType: "reverse",
                            ease: "easeInOut",
                          }
                        : { duration: 0.2 }
                    }
                    style={{ height: `${heightPct}%` }}
                    className={`w-1 rounded-full transition-colors origin-center ${
                      filled
                        ? "bg-[#111318]"
                        : generating
                          ? "bg-[#94A3B8]"
                          : "bg-slate-900/[0.14]"
                    }`}
                  />
                );
              })}
            </div>

            <span className="font-mono text-[11px] text-[#525866] tabular-nums whitespace-nowrap shrink-0">
              {activeAudioUrl && duration > 0
                ? `${formatSeconds(currentTime)} / ${formatSeconds(duration)}`
                : `~${formatSeconds(estSec)}`}
            </span>
          </div>

          {/* Secondary Transport Controls: Speed, Regenerate, Download */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() =>
                setPlaybackRateIdx((prev) => (prev + 1) % PLAYBACK_RATES.length)
              }
              title="Oynatma hızı"
              className="px-2.5 py-2 text-xs font-mono tabular-nums bg-white border border-slate-900/[0.08] text-[#111318] rounded-xl hover:border-[#111318] transition-colors whitespace-nowrap shrink-0"
            >
              {playbackRate}x
            </button>

            {activeAudioUrl && (
              <>
                <button
                  type="button"
                  onClick={() => void handleGenerateVoiceover(true)}
                  disabled={generating}
                  title="Seçili ses ve tonla yeniden seslendir"
                  aria-label="Yeniden seslendir"
                  className="p-2 bg-white border border-slate-900/[0.08] text-[#525866] hover:text-[#111318] hover:border-[#111318] rounded-xl disabled:opacity-50 transition-colors shrink-0"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleDownloadWav}
                  title="WAV ses dosyasını indir"
                  aria-label="WAV indir"
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-slate-900/[0.08] text-[#111318] hover:border-[#111318] rounded-xl transition-colors whitespace-nowrap shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">WAV</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Voice Persona & Delivery Tone Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <label className="flex items-center justify-between gap-3 bg-[#F8F9FA] border border-slate-900/[0.06] rounded-xl px-3.5 py-2">
            <span className="text-[11px] font-medium text-[#64748B] whitespace-nowrap shrink-0">
              Ses Sanatçısı
            </span>
            <select
              aria-label="Ses sanatçısı seçimi"
              value={voiceName}
              onChange={(e) => {
                stopAudio();
                setVoiceName(e.target.value as VoiceName);
                setError(null);
              }}
              className="bg-transparent text-xs font-medium text-[#111318] focus:outline-none text-right min-w-0 truncate"
            >
              {VOICE_OPTIONS.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.label} — {v.descriptor}
                </option>
              ))}
            </select>
          </label>

          <label className="flex items-center justify-between gap-3 bg-[#F8F9FA] border border-slate-900/[0.06] rounded-xl px-3.5 py-2">
            <span className="text-[11px] font-medium text-[#64748B] whitespace-nowrap shrink-0">
              Anlatım Tonu
            </span>
            <select
              aria-label="Anlatım tonu seçimi"
              value={styleId}
              onChange={(e) => {
                stopAudio();
                setStyleId(e.target.value);
                setError(null);
              }}
              className="bg-transparent text-xs font-medium text-[#111318] focus:outline-none text-right min-w-0 truncate"
            >
              {DELIVERY_STYLES.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        {error && (
          <div className="flex items-start gap-2 text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-xl px-3.5 py-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* Spoken Script Preview Toggle & Metadata Strip */}
        <div className="pt-2 border-t border-slate-900/[0.06] space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[#64748B] tabular-nums">
            <span>
              Okunacak Türkçe metin · {activeText.trim().split(/\s+/).filter(Boolean).length} kelime · ~{estSec} sn
            </span>
            <button
              type="button"
              onClick={() => setShowScriptPreview((prev) => !prev)}
              className="font-sans text-xs font-medium text-[#111318] hover:underline whitespace-nowrap shrink-0"
            >
              {showScriptPreview ? "Metni gizle" : "Okunacak metni gör"}
            </button>
          </div>

          {showScriptPreview && (
            <p className="text-xs text-[#525866] leading-relaxed bg-[#F8F9FA] border border-slate-900/[0.06] rounded-xl px-3.5 py-2.5 whitespace-pre-line">
              {activeText}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
