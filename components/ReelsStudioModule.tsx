"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  Copy,
  Download,
  Film,
  Globe,
  ImagePlus,
  Loader2,
  Pause,
  Play,
  Plus,
  Send,
  Sparkles,
  Trash2,
  TrendingUp,
  Upload,
  Volume2,
  Wand2,
  X,
} from "lucide-react";
import type {
  BrandTemplate,
  ContentFormat,
  ContentItem,
  Project,
  QualityAuditReport,
  ReelScene,
  TrendInjectionPayload,
  WeeklyRecommendation,
} from "@/lib/types";
import { clampStr, safeId } from "@/lib/types";
import {
  compressImageDataUrl,
  saveMediaAsset,
  triggerFileDownload,
} from "@/lib/media-store";
import { resolveSectorProfile } from "@/lib/sector-catalog";
import {
  allocateUniqueDesignFingerprint,
  sanitizeDesignFingerprintForFirestore,
} from "@/lib/design-fingerprint";
import DraftQualityScorePanel from "./DraftQualityScorePanel";
import SectorSelector from "./SectorSelector";
import DesignFingerprintBadge from "./DesignFingerprintBadge";
import MediaWorkbenchPanel from "./MediaWorkbenchPanel";

interface ReelsStudioModuleProps {
  activeProject: Project;
  allProjects: Project[];
  allContents: ContentItem[];
  projectTemplates: BrandTemplate[];
  initialRecommendation: WeeklyRecommendation | null;
  initialSourceUrl?: string;
  initialTrend?: TrendInjectionPayload | null;
  onClearRecommendation: () => void;
  onClearSourceUrl?: () => void;
  onClearTrend?: () => void;
  onOpenTrendRadar?: () => void;
  onUpdateProjectSector: (sectorId: string, category: string) => Promise<void>;
  onSaveContentToQueue: (
    item: Omit<ContentItem, "id" | "ownerId" | "createdAt" | "updatedAt">,
    extraMedia?: {
      audioDataUrl?: string | null;
      videoDataUrl?: string | null;
      sceneImages?: Record<string, string>;
    }
  ) => Promise<string>;
}

const VOICE_OPTIONS = [
  { id: "Kore", label: "Kore — Sakin ve net kurucu anlatımı" },
  { id: "Zephyr", label: "Zephyr — Yumuşak editoryal ton" },
  { id: "Puck", label: "Puck — Enerjik ve akıcı tempo" },
  { id: "Charon", label: "Charon — Derin ve otoriter belgesel" },
  { id: "Fenrir", label: "Fenrir — Doğal gündelik sohbet" },
];

export default function ReelsStudioModule({
  activeProject,
  allProjects,
  allContents,
  projectTemplates,
  initialRecommendation,
  initialSourceUrl,
  initialTrend,
  onClearRecommendation,
  onClearSourceUrl,
  onClearTrend,
  onOpenTrendRadar,
  onUpdateProjectSector,
  onSaveContentToQueue,
}: ReelsStudioModuleProps) {
  const [activeTrendBanner, setActiveTrendBanner] =
    useState<TrendInjectionPayload | null>(initialTrend || null);
  const [format, setFormat] = useState<ContentFormat>(
    initialTrend?.recommendedFormat || initialRecommendation?.format || "reels"
  );
  const projectWebsiteUrl = activeProject.websiteUrl || "";
  const firstTemplateId = projectTemplates[0]?.id || "";
  const firstAssetUrl = activeProject.productAssets?.[0]?.imageUrl || "";

  const [sourceUrl, setSourceUrl] = useState(
    initialSourceUrl || projectWebsiteUrl
  );
  const [inspectLiveUrl, setInspectLiveUrl] = useState(
    Boolean(initialSourceUrl || projectWebsiteUrl)
  );
  const [topic, setTopic] = useState(
    initialTrend
      ? initialTrend.topicPrompt
      : initialRecommendation
        ? `${initialRecommendation.title} — Kanca fikri: ${initialRecommendation.hookIdea}`
        : ""
  );
  const [goal, setGoal] = useState(
    initialTrend?.goalPrompt ||
      initialRecommendation?.targetGoal ||
      "3 sn tutma, kaydetme ve takipçi dışı erişim"
  );
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(
    firstTemplateId
  );
  const [useFeedbackLoop, setUseFeedbackLoop] = useState(true);
  const [selectedAssetUrl, setSelectedAssetUrl] = useState<string>(
    firstAssetUrl
  );
  const [uploadedBase64, setUploadedBase64] = useState<string | null>(null);
  const [uploadedMime, setUploadedMime] = useState<string | null>(null);
  const [uploadedPreview, setUploadedPreview] = useState<string | null>(null);

  const studioSyncKey = `${activeProject.id}|${projectWebsiteUrl}|${firstTemplateId}|${firstAssetUrl}`;
  const [prevStudioSyncKey, setPrevStudioSyncKey] = useState(studioSyncKey);
  if (prevStudioSyncKey !== studioSyncKey) {
    setPrevStudioSyncKey(studioSyncKey);
    if (projectWebsiteUrl && !initialSourceUrl && !sourceUrl.trim()) {
      setSourceUrl(projectWebsiteUrl);
      setInspectLiveUrl(true);
    }
    if (firstTemplateId && !selectedTemplateId) {
      setSelectedTemplateId(firstTemplateId);
    }
    if (firstAssetUrl && !selectedAssetUrl) {
      setSelectedAssetUrl(firstAssetUrl);
    }
  }

  // Draft state
  const [title, setTitle] = useState("");
  const [hook, setHook] = useState("");
  const [hookType, setHookType] = useState(
    initialTrend?.hookType ||
      initialRecommendation?.hookType ||
      activeProject.feedbackSummary.winningHookType
  );
  const [caption, setCaption] = useState("");
  const [hashtagsText, setHashtagsText] = useState(
    initialTrend?.hashtags?.length ? initialTrend.hashtags.join(" ") : ""
  );
  const [bestTimeSlot, setBestTimeSlot] = useState(
    initialRecommendation?.suggestedSlot ||
      `${activeProject.feedbackSummary.bestDays?.[0] || "Salı"} · ${activeProject.feedbackSummary.bestHours?.[0] || "19:30"}`
  );
  const [algorithmRationale, setAlgorithmRationale] = useState("");
  const [scenes, setScenes] = useState<ReelScene[]>([]);
  const [voiceName, setVoiceName] = useState("Kore");
  const [voiceStyle, setVoiceStyle] = useState(
    "Doğal, samimi, reklam kokmayan Türkçe kurucu anlatımı"
  );
  const [voiceScript, setVoiceScript] = useState("");
  const [audioDataUrl, setAudioDataUrl] = useState<string | null>(null);
  const [attachedVideo, setAttachedVideo] = useState<{
    dataUrl: string;
    blobUrl: string;
    aspectRatio: "9:16" | "16:9";
    durationSec: number;
    extension: string;
  } | null>(null);

  // Loading & interactive player state
  const [generatingScript, setGeneratingScript] = useState(false);
  const [generatingSceneId, setGeneratingSceneId] = useState<string | null>(null);
  const [generatingAudio, setGeneratingAudio] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [draftQualityAudit, setDraftQualityAudit] =
    useState<QualityAuditReport | null>(null);
  const [fingerprintNonce, setFingerprintNonce] = useState(0);

  const sectorProfile = useMemo(
    () => resolveSectorProfile(activeProject.sectorId, activeProject.category),
    [activeProject.sectorId, activeProject.category]
  );

  const designAllocation = useMemo(
    () =>
      allocateUniqueDesignFingerprint({
        activeProject,
        allProjects,
        allContents,
        topicSeed: `${format}_${topic.slice(0, 60)}`,
        nonce: fingerprintNonce,
      }),
    [activeProject, allProjects, allContents, format, topic, fingerprintNonce]
  );

  const assignedFingerprint = designAllocation.fingerprint;
  const forbiddenDesignSummaries = useMemo(
    () => [
      ...designAllocation.registry.peerSectorFingerprints
        .slice(0, 8)
        .map((fp) => `${fp.labelTr} (${fp.framing} · ${fp.typographyLayout})`),
      ...designAllocation.registry.sameProjectFingerprints
        .slice(0, 4)
        .map((fp) => `${fp.labelTr} (${fp.framing})`),
    ],
    [designAllocation.registry]
  );

  // 9:16 Live Preview player state
  const [activeSceneIndex, setActiveSceneIndex] = useState(0);
  const [isPlayingPreview, setIsPlayingPreview] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const previewTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (initialRecommendation) {
      onClearRecommendation();
    }
  }, [initialRecommendation, onClearRecommendation]);

  useEffect(() => {
    if (initialSourceUrl && onClearSourceUrl) {
      onClearSourceUrl();
    }
  }, [initialSourceUrl, onClearSourceUrl]);

  useEffect(() => {
    if (initialTrend && onClearTrend) {
      onClearTrend();
    }
  }, [initialTrend, onClearTrend]);

  useEffect(() => {
    return () => {
      if (previewTimerRef.current) clearInterval(previewTimerRef.current);
    };
  }, []);

  const handleProductPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const raw = typeof reader.result === "string" ? reader.result : "";
      if (!raw) return;
      const compressed = await compressImageDataUrl(raw, 800, 0.78);
      const match = compressed.match(/^data:([^;]+);base64,(.+)$/);
      if (match) {
        setUploadedMime(match[1]);
        setUploadedBase64(match[2]);
        setUploadedPreview(compressed);
        setSelectedAssetUrl(compressed);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  async function resolveReferenceImageBase64(): Promise<{
    base64: string | null;
    mimeType: string | null;
  }> {
    if (uploadedBase64 && uploadedMime && selectedAssetUrl === uploadedPreview) {
      return { base64: uploadedBase64, mimeType: uploadedMime };
    }
    if (!selectedAssetUrl) return { base64: null, mimeType: null };
    if (selectedAssetUrl.startsWith("data:")) {
      const m = selectedAssetUrl.match(/^data:([^;]+);base64,(.+)$/);
      return m ? { base64: m[2], mimeType: m[1] } : { base64: null, mimeType: null };
    }
    try {
      const res = await fetch(selectedAssetUrl);
      const blob = await res.blob();
      return await new Promise((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          const dataUrl = typeof reader.result === "string" ? reader.result : "";
          const m = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
          resolve(m ? { base64: m[2], mimeType: m[1] } : { base64: null, mimeType: null });
        };
        reader.readAsDataURL(blob);
      });
    } catch {
      return { base64: null, mimeType: null };
    }
  }

  const handleGenerateScript = async () => {
    setGeneratingScript(true);
    setError(null);
    setNotice(null);
    try {
      const refImg = await resolveReferenceImageBase64();
      const tpl = projectTemplates.find((t) => t.id === selectedTemplateId) || null;
      const activeUrlToInspect = inspectLiveUrl ? sourceUrl.trim() : "";

      const res = await fetch("/api/ai/generate-reel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          project: activeProject,
          format,
          topic: topic.trim(),
          goal: goal.trim(),
          sourceUrl: activeUrlToInspect,
          template: tpl,
          useFeedbackLoop,
          sectorId: sectorProfile.id,
          designFingerprint: assignedFingerprint,
          forbiddenDesignSummaries,
          productImageBase64: refImg.base64,
          productImageMimeType: refImg.mimeType,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "İçerik taslağı üretilemedi.");
      }

      const d = json.data;
      setTitle(d.title || "Yeni Taslak");
      setHook(d.hook || "");
      setHookType(d.hookType || activeProject.feedbackSummary.winningHookType);
      setCaption(d.caption || "");
      const generatedTags = Array.isArray(d.hashtags) ? d.hashtags : [];
      const trendTags = activeTrendBanner?.hashtags || [];
      const mergedTags = Array.from(new Set([...trendTags, ...generatedTags])).slice(0, 18);
      setHashtagsText(mergedTags.join(" "));
      setBestTimeSlot(d.bestTimeSlot || bestTimeSlot);
      setAlgorithmRationale(d.algorithmRationale || "");
      setVoiceStyle(d.voiceStyle || voiceStyle);
      setVoiceScript(d.voiceScript || "");
      setAudioDataUrl(null);
      setDraftQualityAudit(null);
      setActiveSceneIndex(0);

      const fallbackImg = selectedAssetUrl || activeProject.productAssets?.[0]?.imageUrl || "";
      const mappedScenes: ReelScene[] = (Array.isArray(d.scenes) ? d.scenes : []).map(
        (s: Omit<ReelScene, "id">, i: number) => ({
          id: safeId(`sc${i + 1}`),
          sceneNumber: s.sceneNumber || i + 1,
          durationSec: Number(s.durationSec) || 5,
          shotType: s.shotType || "Doğal Pencere Işığı",
          visualDirection: s.visualDirection || "",
          onScreenText: s.onScreenText || "",
          voiceoverLine: s.voiceoverLine || "",
          pacingNote: s.pacingNote || "",
          imageUrl: i === 0 ? fallbackImg : undefined,
        })
      );
      setScenes(mappedScenes);
      setNotice(
        json.inspectedUrl
          ? `${json.inspectedUrl} canlı olarak incelendi ve doğal Reels senaryosu hazırlandı. Şimdi kare taslaklarını ve WAV seslendirmeyi üretebilirsiniz.`
          : "Doğal senaryo, kanca ve metin hazırlandı. Şimdi dilediğiniz sahneler için AI görsel taslağı ve WAV seslendirme üretebilirsiniz."
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Üretim sırasında hata oluştu.");
    } finally {
      setGeneratingScript(false);
    }
  };

  const handleGenerateSceneVisual = async (scene: ReelScene) => {
    setGeneratingSceneId(scene.id);
    setError(null);
    try {
      const refImg = await resolveReferenceImageBase64();
      const aspectRatio = format === "reels" ? "3:4" : format === "carousel" ? "3:4" : "4:3";
      const res = await fetch("/api/ai/generate-visual", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          visualDirection: scene.visualDirection,
          projectName: activeProject.name,
          category: activeProject.category,
          sectorId: sectorProfile.id,
          designDna: activeProject.designDna,
          designFingerprint: assignedFingerprint,
          forbiddenDesignSummaries,
          aspectRatio,
          referenceImageBase64: refImg.base64,
          referenceImageMimeType: refImg.mimeType,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Görsel taslak üretilemedi.");
      }

      setScenes((prev) =>
        prev.map((s) => (s.id === scene.id ? { ...s, imageUrl: json.imageDataUrl } : s))
      );
      const idx = scenes.findIndex((s) => s.id === scene.id);
      if (idx >= 0) setActiveSceneIndex(idx);
      setNotice(`Sahne ${scene.sceneNumber} için doğal editoryal kare taslağı üretildi.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Görsel taslak üretilirken hata oluştu.");
    } finally {
      setGeneratingSceneId(null);
    }
  };

  const handleGenerateVoiceover = async () => {
    const combinedScript =
      voiceScript.trim() ||
      scenes
        .map((s) => s.voiceoverLine)
        .filter(Boolean)
        .join(" ");

    if (!combinedScript) {
      setError("Seslendirme üretmek için önce senaryo üretin veya seslendirme metni girin.");
      return;
    }

    setGeneratingAudio(true);
    setError(null);
    try {
      const res = await fetch("/api/ai/generate-voiceover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          script: combinedScript,
          voiceName,
          style: voiceStyle,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Seslendirme üretilemedi.");
      }
      setVoiceScript(combinedScript);
      setAudioDataUrl(json.audioDataUrl);
      setNotice("Doğal WAV seslendirme oluşturuldu. 9:16 önizleyicide senkronize dinleyebilirsiniz.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Seslendirme oluşturulamadı.");
    } finally {
      setGeneratingAudio(false);
    }
  };

  const toggleLivePreview = () => {
    if (isPlayingPreview) {
      setIsPlayingPreview(false);
      if (previewTimerRef.current) clearInterval(previewTimerRef.current);
      if (audioRef.current) audioRef.current.pause();
      return;
    }
    if (scenes.length === 0) return;

    setIsPlayingPreview(true);
    setActiveSceneIndex(0);
    if (audioRef.current && audioDataUrl) {
      audioRef.current.currentTime = 0;
      audioRef.current.play().catch(() => {});
    }

    let step = 0;
    if (previewTimerRef.current) clearInterval(previewTimerRef.current);
    previewTimerRef.current = setInterval(() => {
      step += 1;
      if (step >= scenes.length) {
        if (previewTimerRef.current) clearInterval(previewTimerRef.current);
        setIsPlayingPreview(false);
      } else {
        setActiveSceneIndex(step);
      }
    }, 3600);
  };

  const handleSaveToApprovalQueue = async () => {
    if (!title.trim() || scenes.length === 0) {
      setError("Onay kuyruğuna göndermeden önce en az bir taslak üretin.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const rawCover =
        scenes.find((s) => s.imageUrl)?.imageUrl ||
        selectedAssetUrl ||
        "/images/reel_desk_morning.jpg";
      const compressedCover = rawCover.startsWith("data:image")
        ? await compressImageDataUrl(rawCover, 680, 0.7)
        : rawCover;

      const sceneImages: Record<string, string> = {};
      const firestoreScenes: ReelScene[] = await Promise.all(
        scenes.slice(0, 10).map(async (s) => {
          let storedImg = s.imageUrl || "";
          if (storedImg.startsWith("data:image")) {
            sceneImages[s.id] = storedImg;
            storedImg = await compressImageDataUrl(storedImg, 360, 0.55);
          }
          return {
            id: s.id,
            sceneNumber: s.sceneNumber,
            durationSec: s.durationSec,
            shotType: clampStr(s.shotType, 80),
            visualDirection: clampStr(s.visualDirection, 400),
            onScreenText: clampStr(s.onScreenText, 160),
            voiceoverLine: clampStr(s.voiceoverLine, 400),
            pacingNote: clampStr(s.pacingNote, 140),
            imageUrl: storedImg.length < 30000 ? storedImg : "",
          };
        })
      );

      const parsedHashtags = hashtagsText
        .split(/[\s,]+/)
        .map((t) => t.trim())
        .filter(Boolean)
        .map((t) => (t.startsWith("#") ? t : `#${t}`))
        .slice(0, 20);

      const cleanDesignSignature =
        sanitizeDesignFingerprintForFirestore(assignedFingerprint);

      const createdId = await onSaveContentToQueue(
        {
          projectId: activeProject.id,
          templateId: selectedTemplateId || "",
          type: format,
          status: "pending_approval",
          title: clampStr(title, 140),
          hook: clampStr(hook, 300),
          hookType: clampStr(hookType, 80),
          caption: clampStr(caption, 2400),
          hashtags: parsedHashtags,
          scenes: firestoreScenes,
          voiceName: clampStr(voiceName, 40),
          voiceStyle: clampStr(voiceStyle, 160),
          voiceScript: clampStr(voiceScript, 2400),
          coverImageUrl: compressedCover.slice(0, 250000),
          bestTimeSlot: clampStr(bestTimeSlot, 60),
          scheduledAt: "",
          algorithmRationale: clampStr(algorithmRationale, 800),
          feedbackNote: "",
          ...(draftQualityAudit ? { qualityAudit: draftQualityAudit } : {}),
          ...(cleanDesignSignature ? { designSignature: cleanDesignSignature } : {}),
        },
        {
          audioDataUrl,
          videoDataUrl: attachedVideo?.dataUrl || null,
          sceneImages,
        }
      );
      setFingerprintNonce((n) => n + 1);

      if (audioDataUrl) {
        await saveMediaAsset(`audio_${createdId}`, audioDataUrl);
      }
      if (attachedVideo?.dataUrl) {
        await saveMediaAsset(`video_${createdId}`, attachedVideo.dataUrl);
      }
      for (const [scId, img] of Object.entries(sceneImages)) {
        await saveMediaAsset(`scene_${createdId}_${scId}`, img);
      }

      setNotice(
        attachedVideo
          ? "Taslak ve canlandırılmış video Manuel Onay Kuyruğuna gönderildi."
          : "Taslak Manuel Onay Kuyruğuna gönderildi. Onayladığınızda tasarım stiliniz otomatik güncellenecektir."
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Onay kuyruğuna kaydedilemedi.");
    } finally {
      setSubmitting(false);
    }
  };

  const currentScene = scenes[activeSceneIndex] || scenes[0];
  const currentPreviewImage =
    currentScene?.imageUrl ||
    selectedAssetUrl ||
    activeProject.productAssets?.[0]?.imageUrl ||
    "/images/reel_desk_morning.jpg";

  const selectedTemplate = projectTemplates.find((t) => t.id === selectedTemplateId);

  return (
    <div className="space-y-10">
      {/* Editorial Studio Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-900/[0.07]">
        <div>
          <p className="text-[12px] font-medium text-[#64748B]">
            {activeProject.name} · Canlı Link Analizi · Doğal Reels &amp; Seslendirme
          </p>
          <h1 className="font-display text-3xl sm:text-[40px] font-normal tracking-[-0.025em] leading-[1.08] text-[#111318] mt-1">
            Reels ve Görsel Taslak Stüdyosu
          </h1>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#F1F3F5] border border-slate-900/[0.07] rounded-lg self-start">
          {(
            [
              { id: "reels", label: "Reels (9:16 + Ses)" },
              { id: "post", label: "Editoryal Gönderi" },
              { id: "carousel", label: "Karusel Akışı" },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFormat(item.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                format === item.id
                  ? "bg-white text-[#111318]"
                  : "text-[#525866] hover:text-[#111318]"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {activeTrendBanner && (
        <div className="studio-glass rounded-2xl px-5 py-3.5 border border-slate-900/[0.09] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5 min-w-0">
            <p className="text-[11px] font-mono text-[#C85A32] flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5" />
              <span>Trend Radar&apos;dan Aktarıldı · {activeTrendBanner.sectorLabel}</span>
            </p>
            <p className="text-sm font-medium text-[#111318] truncate">
              {activeTrendBanner.title}
            </p>
            {(activeTrendBanner.audioNote || activeTrendBanner.visualDirectionPrompt) && (
              <p className="text-xs text-[#525866] line-clamp-2">
                {activeTrendBanner.audioNote || activeTrendBanner.visualDirectionPrompt}
              </p>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {onOpenTrendRadar && (
              <button
                type="button"
                onClick={onOpenTrendRadar}
                className="px-3 py-1.5 text-xs font-medium bg-white border border-slate-900/[0.08] text-[#111318] rounded-lg hover:bg-[#F8F9FA]"
              >
                Trend Radar&apos;a Dön
              </button>
            )}
            <button
              type="button"
              onClick={() => setActiveTrendBanner(null)}
              aria-label="Trend bağlamını kapat"
              className="p-1.5 text-[#64748B] hover:text-[#111318] rounded-lg"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="px-4 py-3 text-sm text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-xl">
          {error}
        </div>
      )}
      {notice && (
        <div className="px-4 py-3 text-sm text-[#15803D] studio-glass rounded-3xl flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* 12-Column Editorial Studio Layout */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left 4 cols: Brief, Live URL Inspector, Product Reference Photo, Feedback Loop */}
        <section className="xl:col-span-4 studio-glass rounded-3xl p-5 space-y-5">
          <div>
            <h2 className="font-display text-lg font-medium text-[#111318]">
              01. Kampanya Brifi ve Kaynak Link
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Web linkiniz, hedef kitleniz ve onaylı tasarım tarzınız otomatik işlenir.
            </p>
          </div>

          <div className="space-y-3.5">
            {/* Inline Sector Selector & Sector-Tailored Recommendations */}
            <div className="space-y-2.5 pb-3.5 border-b border-slate-900/[0.07]">
              <SectorSelector
                sectorId={activeProject.sectorId}
                category={activeProject.category}
                variant="compact"
                label="Aktif Sektör ve Öneri Profili"
                onChange={async (sel) => {
                  await onUpdateProjectSector(sel.sectorId, sel.category);
                  setFingerprintNonce((n) => n + 1);
                  setNotice(
                    `Proje sektörü "${sel.category}" olarak güncellendi; öneriler ve özgün tasarım imzası yenilendi.`
                  );
                }}
              />

              <div className="space-y-1.5">
                <p className="text-[11px] font-medium text-[#525866] flex items-center gap-1.5">
                  <Sparkles className="w-3 h-3 text-[#C85A32]" />
                  <span>{sectorProfile.label} için Hızlı İçerik Önerileri</span>
                </p>
                <div className="space-y-1.5">
                  {sectorProfile.starterIdeas.map((idea, idx) => (
                    <button
                      key={`${sectorProfile.id}_idea_${idx}`}
                      type="button"
                      onClick={() => {
                        setFormat(idea.format);
                        setTopic(`${idea.title} — Kanca: ${idea.hookIdea}`);
                        setGoal(idea.targetGoal);
                        setHookType(idea.hookType);
                        setBestTimeSlot(idea.suggestedSlot);
                        setFingerprintNonce((n) => n + 1);
                      }}
                      className="w-full text-left px-3 py-2 rounded-xl bg-white/85 border border-slate-900/[0.07] hover:border-[#111318] transition-colors space-y-0.5"
                    >
                      <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-[#64748B]">
                        <span>
                          {idea.format === "reels"
                            ? "Reels"
                            : idea.format === "carousel"
                              ? "Karusel"
                              : "Gönderi"}{" "}
                          · {idea.hookType}
                        </span>
                        <span className="tabular-nums">{idea.suggestedSlot}</span>
                      </div>
                      <p className="text-xs font-medium text-[#111318] line-clamp-1">
                        {idea.title}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Guaranteed Unique 6-Axis Design Fingerprint */}
            <DesignFingerprintBadge
              fingerprint={assignedFingerprint}
              totalProtectedCount={designAllocation.registry.totalProtectedCount}
              peerBrandCount={designAllocation.registry.peerBrandCount}
              onRotate={() => setFingerprintNonce((n) => n + 1)}
              compact
            />

            {/* Live Campaign / Product URL Inspector */}
            <div className="bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#111318]">
                  <Globe className="w-3.5 h-3.5" />
                  Proje / Ürün Linki
                </label>
                <label className="inline-flex items-center gap-1.5 text-[11px] text-[#525866] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={inspectLiveUrl}
                    onChange={(e) => setInspectLiveUrl(e.target.checked)}
                    className="accent-[#09090B]"
                  />
                  Canlı incele
                </label>
              </div>
              <input
                type="text"
                value={sourceUrl}
                onChange={(e) => {
                  setSourceUrl(e.target.value);
                  if (e.target.value.trim()) setInspectLiveUrl(true);
                }}
                placeholder="https://projeniz.com/urun-veya-kampanya"
                className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-900/[0.07] rounded-md text-[#111318] focus:outline-none focus:border-[#09090B]"
              />
              <p className="text-[11px] text-[#64748B] leading-relaxed">
                Aktif olduğunda yapay zeka bu sayfayı canlı okuyup gerçek özellikleri ve teklifi
                Reels senaryosuna taşır.
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#111318] mb-1.5">
                Konu / Reklam Açısı (Boş bırakabilirsiniz)
              </label>
              <textarea
                rows={3}
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="Örn. Linkteki yeni özelliğin kullanıcının sabah 2 saatini nasıl kurtardığı..."
                className="w-full px-3 py-2 text-sm bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg focus:outline-none focus:border-[#09090B]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#111318] mb-1.5">
                Algoritma Hedefi
              </label>
              <input
                type="text"
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg focus:outline-none focus:border-[#09090B]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#111318] mb-1.5">
                Marka Şablonu
              </label>
              <select
                value={selectedTemplateId}
                onChange={(e) => setSelectedTemplateId(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg focus:outline-none focus:border-[#09090B]"
              >
                {projectTemplates.length === 0 && (
                  <option value="">Varsayılan Doğal Editoryal</option>
                )}
                {projectTemplates.map((tpl) => (
                  <option key={tpl.id} value={tpl.id}>
                    {tpl.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Product Reference Selector + Real Upload */}
          <div className="pt-4 border-t border-slate-900/[0.07] space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#111318]">
                Ürün / Yazılım Referans Görseli
              </span>
              <label className="inline-flex items-center gap-1 text-xs font-medium text-[#111318] hover:underline cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                Yeni Yükle
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleProductPhotoUpload}
                  className="hidden"
                />
              </label>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {(activeProject.productAssets || []).map((asset) => {
                const active = selectedAssetUrl === asset.imageUrl;
                return (
                  <button
                    key={asset.id}
                    type="button"
                    onClick={() => setSelectedAssetUrl(asset.imageUrl)}
                    className={`relative rounded-lg overflow-hidden border text-left transition-colors ${
                      active ? "border-[#09090B] ring-1 ring-[#09090B]" : "border-slate-900/[0.07]"
                    }`}
                  >
                    <img
                      src={asset.imageUrl}
                      alt={asset.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-16 object-cover"
                    />
                    <span className="block px-1.5 py-1 text-[11px] truncate text-[#111318] bg-white">
                      {asset.name}
                    </span>
                  </button>
                );
              })}

              {uploadedPreview && (
                <button
                  type="button"
                  onClick={() => setSelectedAssetUrl(uploadedPreview)}
                  className={`relative rounded-lg overflow-hidden border text-left ${
                    selectedAssetUrl === uploadedPreview
                      ? "border-[#09090B] ring-1 ring-[#09090B]"
                      : "border-slate-900/[0.07]"
                  }`}
                >
                  <img
                    src={uploadedPreview}
                    alt="Yüklenen ürün görseli"
                    referrerPolicy="no-referrer"
                    className="w-full h-16 object-cover"
                  />
                  <span className="block px-1.5 py-1 text-[11px] truncate text-[#111318] bg-white">
                    Yüklenen Görsel
                  </span>
                </button>
              )}
            </div>
          </div>

          {/* Feedback Loop Injection Toggle */}
          <div className="pt-4 border-t border-slate-900/[0.07] space-y-3">
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={useFeedbackLoop}
                onChange={(e) => setUseFeedbackLoop(e.target.checked)}
                className="mt-1 accent-[#09090B]"
              />
              <span className="text-xs text-[#3D3B36] leading-relaxed">
                <strong className="text-[#111318]">Geri Besleme Hafızasını Dahil Et</strong> — En
                çok tutan{" "}
                <span className="underline">{activeProject.feedbackSummary.winningHookType}</span>{" "}
                kancasını ve onayladığınız tasarım tarzını otomatik uygula.
              </span>
            </label>

            <button
              type="button"
              onClick={handleGenerateScript}
              disabled={generatingScript}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium bg-[#111318] text-white rounded-xl shadow-[0_6px_16px_-6px_rgba(15,23,42,0.3)] hover:bg-[#1E1E22] disabled:opacity-60 transition-colors"
            >
              {generatingScript ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  {inspectLiveUrl && sourceUrl.trim()
                    ? "Link İnceleniyor ve Senaryo Kuruluyor..."
                    : "Doğal Senaryo ve Kanca Üretiliyor..."}
                </>
              ) : (
                <>
                  <Wand2 className="w-4 h-4" />
                  {inspectLiveUrl && sourceUrl.trim()
                    ? "Linki İncele & Senaryo Üret"
                    : "Senaryo, Kanca ve Metin Üret"}
                </>
              )}
            </button>
          </div>
        </section>

        {/* Center 5 cols: Scene-by-Scene Storyboard + AI Visual Draft Generator + Caption/Hashtags */}
        <section className="xl:col-span-5 studio-glass rounded-3xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-900/[0.07] flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-medium text-[#111318]">
                02. Sahne Kurgusu, Doğal Kareler ve Metin
              </h2>
              <p className="text-xs text-[#64748B] mt-0.5">
                Her sahneyi düzenleyebilir veya ürün görselinizden doğal AI karesi üretebilirsiniz.
              </p>
            </div>
            {scenes.length > 0 && (
              <button
                type="button"
                onClick={() =>
                  setScenes((prev) => [
                    ...prev,
                    {
                      id: safeId("sc"),
                      sceneNumber: prev.length + 1,
                      durationSec: 5,
                      shotType: "Doğal Gün Işığı · Orta Plan",
                      visualDirection: "Ürün kullanım anı, doğal pencere ışığı ve sade arka plan",
                      onScreenText: "Yeni sahne metni",
                      voiceoverLine: "",
                      pacingNote: "Sakin geçiş",
                    },
                  ])
                }
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg hover:bg-[#F1F3F5] whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                Sahne Ekle
              </button>
            )}
          </div>

          {scenes.length === 0 ? (
            <div className="p-12 text-center space-y-3">
              <Film className="w-7 h-7 text-[#64748B] mx-auto" />
              <h3 className="font-display text-lg font-medium text-[#111318]">
                Henüz taslak sahne üretilmedi
              </h3>
              <p className="text-xs text-[#525866] max-w-sm mx-auto leading-relaxed">
                Soldaki alandan proje linkinizi bırakıp &ldquo;Linki İncele &amp; Senaryo
                Üret&rdquo; butonuna basın. Projenizin gerçek vaatlerine göre yapay zeka kokmayan
                sahne planı hazırlanacaktır.
              </p>
            </div>
          ) : (
            <div className="p-5 space-y-5">
              <div className="space-y-3">
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3.5 py-2.5 font-display text-lg font-medium bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg focus:outline-none focus:border-[#09090B]"
                  placeholder="İçerik Başlığı"
                />
                <div className="text-xs text-[#64748B] flex flex-wrap items-center gap-2 font-mono">
                  <span className="text-[#111318]">Kanca: {hookType}</span>
                  <span aria-hidden="true">·</span>
                  <span>Önerilen Saat: {bestTimeSlot}</span>
                </div>
                {algorithmRationale && (
                  <p className="text-xs text-[#525866] bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg px-3.5 py-2.5 leading-relaxed">
                    <strong className="text-[#111318]">Algoritma Gerekçesi:</strong>{" "}
                    {algorithmRationale}
                  </p>
                )}

                <DraftQualityScorePanel
                  activeProject={activeProject}
                  draft={{
                    type: format,
                    title,
                    hook,
                    hookType,
                    caption,
                    hashtags: hashtagsText
                      .split(/[\s,]+/)
                      .map((t) => t.trim())
                      .filter(Boolean),
                    voiceScript,
                    bestTimeSlot,
                    coverImageUrl:
                      scenes.find((s) => s.imageUrl)?.imageUrl ||
                      selectedAssetUrl ||
                      "",
                    scenes,
                  }}
                  template={selectedTemplate}
                  audit={draftQualityAudit}
                  onAuditComputed={(audit) => setDraftQualityAudit(audit)}
                  variant="compact"
                />
              </div>

              <div className="divide-y divide-slate-900/[0.06] border-t border-b border-slate-900/[0.07]">
                {scenes.map((scene, idx) => (
                  <div
                    key={scene.id}
                    onClick={() => setActiveSceneIndex(idx)}
                    className={`py-4 space-y-2.5 cursor-pointer transition-colors ${
                      activeSceneIndex === idx ? "bg-[#F8F9FA]/80 -mx-5 px-5" : ""
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-mono text-[#64748B]">
                        <span className="font-semibold text-[#111318]">
                          Sahne 0{idx + 1}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{scene.durationSec} sn</span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate max-w-[170px]">{scene.shotType}</span>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleGenerateSceneVisual(scene);
                          }}
                          disabled={generatingSceneId === scene.id}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium bg-[#09090B] text-white rounded-md hover:bg-[#1E1E22] disabled:opacity-60 whitespace-nowrap shrink-0"
                        >
                          {generatingSceneId === scene.id ? (
                            <>
                              <Loader2 className="w-3 h-3 animate-spin" />
                              Üretiliyor...
                            </>
                          ) : (
                            <>
                              <ImagePlus className="w-3 h-3" />
                              Doğal Kare Üret
                            </>
                          )}
                        </button>
                        {scenes.length > 1 && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setScenes((prev) => prev.filter((item) => item.id !== scene.id));
                            }}
                            aria-label="Sahneyi sil"
                            className="p-1 text-[#64748B] hover:text-[#B91C1C]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-start">
                      {scene.imageUrl && (
                        <div className="sm:col-span-3 rounded-lg overflow-hidden border border-slate-900/[0.07] bg-[#F1F3F5] aspect-[3/4]">
                          <img
                            src={scene.imageUrl}
                            alt={`Sahne ${idx + 1}`}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        </div>
                      )}
                      <div className={scene.imageUrl ? "sm:col-span-9 space-y-2" : "sm:col-span-12 space-y-2"}>
                        <input
                          type="text"
                          value={scene.onScreenText}
                          onChange={(e) =>
                            setScenes((prev) =>
                              prev.map((s) =>
                                s.id === scene.id ? { ...s, onScreenText: e.target.value } : s
                              )
                            )
                          }
                          placeholder="Ekrandaki kısa altyazı"
                          className="w-full px-2.5 py-1.5 text-xs font-medium bg-white border border-slate-900/[0.07] rounded-md focus:outline-none focus:border-[#09090B]"
                        />
                        <textarea
                          rows={2}
                          value={scene.visualDirection}
                          onChange={(e) =>
                            setScenes((prev) =>
                              prev.map((s) =>
                                s.id === scene.id ? { ...s, visualDirection: e.target.value } : s
                              )
                            )
                          }
                          placeholder="Doğal ışık ve kadraj yönergesi"
                          className="w-full px-2.5 py-1.5 text-xs text-[#525866] bg-white border border-slate-900/[0.07] rounded-md focus:outline-none focus:border-[#09090B]"
                        />
                        {format === "reels" && (
                          <input
                            type="text"
                            value={scene.voiceoverLine}
                            onChange={(e) =>
                              setScenes((prev) =>
                                prev.map((s) =>
                                  s.id === scene.id
                                    ? { ...s, voiceoverLine: e.target.value }
                                    : s
                                )
                              )
                            }
                            placeholder="Seslendirme cümlesi..."
                            className="w-full px-2.5 py-1.5 text-xs text-[#111318] bg-[#F8F9FA] border border-slate-900/[0.07] rounded-md focus:outline-none focus:border-[#09090B]"
                          />
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-[#111318]">
                    Instagram Açıklama Metni
                  </label>
                  <button
                    type="button"
                    onClick={() => navigator.clipboard?.writeText(`${caption}\n\n${hashtagsText}`)}
                    className="inline-flex items-center gap-1 text-xs text-[#525866] hover:text-[#111318]"
                  >
                    <Copy className="w-3 h-3" />
                    Metni Kopyala
                  </button>
                </div>
                <textarea
                  rows={4}
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg focus:outline-none focus:border-[#09090B]"
                />
                <div>
                  <label className="block text-xs font-medium text-[#111318] mb-1">
                    Özel Etiketler (Hashtag Seti)
                  </label>
                  <input
                    type="text"
                    value={hashtagsText}
                    onChange={(e) => setHashtagsText(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg focus:outline-none focus:border-[#09090B]"
                  />
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Right 3 cols: Director Monitor 9:16 Preview + Real Gemini TTS Voiceover + Send to Approval */}
        <section className="xl:col-span-3 space-y-5">
          <div className="bg-[#09090B] text-white border border-[#09090B] rounded-xl p-4 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-normal text-white">
                03. Yönetmen Monitörü
              </h2>
              {scenes.length > 0 && (
                <span className="text-[11px] font-mono text-white/70 tabular-nums">
                  {activeSceneIndex + 1}/{scenes.length}
                </span>
              )}
            </div>

            {/* 9:16 Vertical Canvas */}
            <div className="relative aspect-[9/16] w-full max-w-[260px] mx-auto rounded-lg overflow-hidden bg-black border border-white/15">
              <img
                src={currentPreviewImage}
                alt={title || "Reels önizleme karesi"}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover transition-opacity duration-300"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-black/25 pointer-events-none" />

              {selectedTemplate?.logoPosition !== "none" && (
                <div className="absolute top-3.5 left-3.5 text-[11px] font-mono text-white/90 tracking-tight">
                  {activeProject.instagramHandle}
                </div>
              )}

              <div className="absolute inset-x-4 bottom-12 text-center space-y-1.5">
                <p className="font-display text-base font-normal text-white leading-snug drop-shadow-sm">
                  {currentScene?.onScreenText || hook || "Önizleme burada görünecek"}
                </p>
                {currentScene?.voiceoverLine && (
                  <p className="text-[11px] text-white/85 leading-snug line-clamp-2">
                    {currentScene.voiceoverLine}
                  </p>
                )}
              </div>

              {scenes.length > 0 && (
                <div className="absolute inset-x-3 bottom-3 flex gap-1">
                  {scenes.map((s, i) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setActiveSceneIndex(i)}
                      aria-label={`Sahne ${i + 1}`}
                      className={`h-1 flex-1 rounded-full transition-opacity ${
                        i <= activeSceneIndex ? "bg-white" : "bg-white/35"
                      }`}
                    />
                  ))}
                </div>
              )}
            </div>

            {scenes.length > 0 && (
              <button
                type="button"
                onClick={toggleLivePreview}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium bg-white/10 hover:bg-white/15 border border-white/15 text-white rounded-lg transition-colors"
              >
                {isPlayingPreview ? (
                  <>
                    <Pause className="w-3.5 h-3.5" />
                    Önizlemeyi Durdur
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5" />
                    Sahneleri Sesle Oynat
                  </>
                )}
              </button>
            )}
          </div>

          {/* Real Gemini 3.8 TTS Voiceover Panel */}
          <div className="studio-glass rounded-3xl p-4 space-y-3.5">
            <div className="flex items-center gap-2">
              <Volume2 className="w-4 h-4 text-[#111318]" />
              <h2 className="font-display text-base font-medium text-[#111318]">
                Reels Seslendirme (WAV)
              </h2>
            </div>

            <div className="space-y-2.5">
              <div>
                <label className="block text-xs text-[#64748B] mb-1">Ses Karakteri</label>
                <select
                  value={voiceName}
                  onChange={(e) => setVoiceName(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg"
                >
                  {VOICE_OPTIONS.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs text-[#64748B] mb-1">Anlatım Tonu</label>
                <input
                  type="text"
                  value={voiceStyle}
                  onChange={(e) => setVoiceStyle(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs text-[#64748B] mb-1">Seslendirme Metni</label>
                <textarea
                  rows={3}
                  value={voiceScript}
                  onChange={(e) => setVoiceScript(e.target.value)}
                  placeholder="Senaryodan otomatik dolar veya buraya özel metin yazabilirsiniz..."
                  className="w-full px-2.5 py-1.5 text-xs bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg"
                />
              </div>

              <button
                type="button"
                onClick={handleGenerateVoiceover}
                disabled={generatingAudio}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium bg-[#111318] text-white rounded-xl shadow-[0_6px_16px_-6px_rgba(15,23,42,0.3)] hover:bg-[#1E1E22] disabled:opacity-60 transition-colors"
              >
                {generatingAudio ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Seslendirme Üretiliyor...
                  </>
                ) : (
                  <>
                    <Volume2 className="w-3.5 h-3.5" />
                    Seslendirme Üret (WAV)
                  </>
                )}
              </button>

              {audioDataUrl && (
                <div className="pt-2 space-y-2">
                  <audio
                    ref={audioRef}
                    src={audioDataUrl}
                    controls
                    className="w-full h-9"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      triggerFileDownload(
                        `${(title || "reels").slice(0, 30).replace(/\s+/g, "_")}_seslendirme.wav`,
                        audioDataUrl
                      )
                    }
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs text-[#111318] bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg hover:bg-[#F1F3F5]"
                  >
                    <Download className="w-3.5 h-3.5" />
                    WAV Ses Dosyasını İndir
                  </button>
                </div>
              )}
            </div>
          </div>

          {attachedVideo && (
            <div className="studio-glass rounded-2xl px-4 py-3 text-xs text-[#111318] flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] text-[#15803D]">
                Video bağlı · {attachedVideo.aspectRatio} · {attachedVideo.durationSec} sn
              </span>
              <button
                type="button"
                onClick={() => setAttachedVideo(null)}
                className="text-[11px] text-[#64748B] hover:text-[#B91C1C]"
              >
                Kaldır
              </button>
            </div>
          )}

          {/* Submit to Manual Approval Queue */}
          <button
            type="button"
            onClick={handleSaveToApprovalQueue}
            disabled={submitting || scenes.length === 0}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-medium bg-[#1D4ED8] text-white rounded-xl hover:bg-[#1E40AF] disabled:opacity-50 transition-colors"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Kuyruğa Gönderiliyor...
              </>
            ) : (
              <>
                <Send className="w-4 h-4" />
                Manuel Onay Kuyruğuna Gönder
              </>
            )}
          </button>
        </section>
      </div>

      {/* Integrated Image Editor & 9:16 / 16:9 Photo-to-Video Animator Workbench */}
      <MediaWorkbenchPanel
        activeProject={activeProject}
        format={format}
        defaultSourceImage={currentPreviewImage}
        defaultHeadline={currentScene?.onScreenText || hook || title}
        defaultPrompt={
          activeTrendBanner?.visualDirectionPrompt ||
          currentScene?.visualDirection ||
          ""
        }
        defaultAspectRatio={activeTrendBanner?.aspectRatio}
        onApplyEditedImageToScene={(editedDataUrl) => {
          setUploadedPreview(editedDataUrl);
          setSelectedAssetUrl(editedDataUrl);
          if (scenes.length > 0) {
            const targetIdx = activeSceneIndex < scenes.length ? activeSceneIndex : 0;
            setScenes((prev) =>
              prev.map((sc, idx) =>
                idx === targetIdx ? { ...sc, imageUrl: editedDataUrl } : sc
              )
            );
          }
          setNotice("Düzenlenen görsel aktif sahneye uygulandı.");
        }}
        onAttachVideoToDraft={(video) => {
          setAttachedVideo(video);
        }}
      />
    </div>
  );
}
