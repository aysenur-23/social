"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  Clapperboard,
  Download,
  Film,
  Image as ImageIcon,
  Loader2,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Upload,
  Wand2,
} from "lucide-react";
import type { ContentFormat, Project } from "@/lib/types";
import { compressImageDataUrl, triggerFileDownload } from "@/lib/media-store";
import {
  renderEditorialPhotoToDataUrl,
  renderPhotoToVideoBlob,
  type MotionPreset,
  type RenderedVideoOutput,
  type StudioAspectRatio,
  type VideoAspectRatio,
} from "@/lib/studio-media-engine";

interface MediaWorkbenchPanelProps {
  activeProject: Project;
  format: ContentFormat;
  defaultSourceImage: string | null;
  defaultHeadline: string;
  defaultPrompt: string;
  defaultAspectRatio?: StudioAspectRatio;
  onApplyEditedImageToScene: (dataUrl: string) => void;
  onAttachVideoToDraft: (video: {
    dataUrl: string;
    blobUrl: string;
    aspectRatio: VideoAspectRatio;
    durationSec: number;
    extension: string;
  }) => void;
}

const MOTION_PRESETS: Array<{ id: MotionPreset; label: string; desc: string }> = [
  { id: "zoom_in", label: "Sinematik Yakınlaşma", desc: "Ürüne yumuşak odaklanma" },
  { id: "zoom_out", label: "Geniş Açı Açılım", desc: "Detaydan ortama açılma" },
  { id: "pan_left", label: "Sola Yatay Kaydırma", desc: "Editoryal kamera sürüşü" },
  { id: "pan_right", label: "Sağa Yatay Kaydırma", desc: "Doğal vitrin akışı" },
  { id: "editorial_drift", label: "Editoryal Akış", desc: "Hafif derinlik + ışık kayması" },
];

export default function MediaWorkbenchPanel({
  activeProject,
  format,
  defaultSourceImage,
  defaultHeadline,
  defaultPrompt,
  defaultAspectRatio,
  onApplyEditedImageToScene,
  onAttachVideoToDraft,
}: MediaWorkbenchPanelProps) {
  const [tab, setTab] = useState<"photo" | "video">("photo");
  const [sourceOverride, setSourceOverride] = useState<string | null | undefined>(
    undefined
  );
  const [customUpload, setCustomUpload] = useState<string | null>(null);
  const sourceImage =
    sourceOverride !== undefined ? sourceOverride : defaultSourceImage;
  const setSourceImage = (next: string | null) => setSourceOverride(next);

  // Aspect ratios: default 9:16 for Reels, selectable 9:16 / 16:9 (plus 3:4 / 1:1 for photos)
  const [photoRatioOverride, setPhotoRatioOverride] =
    useState<StudioAspectRatio | null>(null);
  const [videoRatioOverride, setVideoRatioOverride] =
    useState<VideoAspectRatio | null>(null);
  const photoRatio: StudioAspectRatio =
    photoRatioOverride ?? defaultAspectRatio ?? (format === "reels" ? "9:16" : "3:4");
  const videoRatio: VideoAspectRatio =
    videoRatioOverride ?? (defaultAspectRatio === "16:9" ? "16:9" : "9:16");
  const setPhotoRatio = (next: StudioAspectRatio) => setPhotoRatioOverride(next);
  const setVideoRatio = (next: VideoAspectRatio) => setVideoRatioOverride(next);

  // Prompt & AI Director state
  const [promptOverride, setPromptOverride] = useState<string | null>(null);
  const promptText = promptOverride ?? defaultPrompt;
  const setPromptText = (next: string) => setPromptOverride(next);
  const [aiDirecting, setAiDirecting] = useState(false);
  const [directorNote, setDirectorNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Color, light, grain & overlay controls
  const [brightness, setBrightness] = useState(104);
  const [contrast, setContrast] = useState(106);
  const [saturation, setSaturation] = useState(102);
  const [warmth, setWarmth] = useState(6);
  const [vignette, setVignette] = useState(16);
  const [grain, setGrain] = useState(10);
  const [showTextOverlay, setShowTextOverlay] = useState(true);
  const [headlineOverride, setHeadlineOverride] = useState<string | null>(null);
  const headline = headlineOverride ?? defaultHeadline;
  const setHeadline = (next: string) => setHeadlineOverride(next);
  const [subline, setSubline] = useState("");
  const [overlayPosition, setOverlayPosition] = useState<"bottom" | "center" | "top">(
    "bottom"
  );
  const [accentColor, setAccentColor] = useState(
    activeProject.brandColors?.[0] || "#111318"
  );

  // Video motion controls
  const [motionPreset, setMotionPreset] = useState<MotionPreset>("zoom_in");
  const [durationSec, setDurationSec] = useState<number>(6);
  const [renderingPhoto, setRenderingPhoto] = useState(false);
  const [renderedPhotoUrl, setRenderedPhotoUrl] = useState<string | null>(null);
  const [renderingVideo, setRenderingVideo] = useState(false);
  const [videoProgress, setVideoProgress] = useState(0);
  const [renderedVideo, setRenderedVideo] = useState<RenderedVideoOutput | null>(null);

  const prevBlobUrlRef = useRef<string | null>(null);

  useEffect(() => {
    return () => {
      if (prevBlobUrlRef.current) {
        URL.revokeObjectURL(prevBlobUrlRef.current);
      }
    };
  }, []);

  const renderOptions = useMemo(
    () => ({
      aspectRatio: photoRatio,
      brightness,
      contrast,
      saturation,
      warmth,
      vignette,
      grain,
      headline,
      subline,
      handleText: activeProject.instagramHandle || "",
      showTextOverlay,
      overlayPosition,
      accentColor,
    }),
    [
      photoRatio,
      brightness,
      contrast,
      saturation,
      warmth,
      vignette,
      grain,
      headline,
      subline,
      activeProject.instagramHandle,
      showTextOverlay,
      overlayPosition,
      accentColor,
    ]
  );

  // Live debounced high-DPI canvas preview for photo tab
  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      setRenderingPhoto(true);
      renderEditorialPhotoToDataUrl(sourceImage, renderOptions)
        .then((url) => {
          if (active) setRenderedPhotoUrl(url);
        })
        .catch(() => {
          // Keep previous preview if load fails
        })
        .finally(() => {
          if (active) setRenderingPhoto(false);
        });
    }, 140);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [sourceImage, renderOptions]);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Lütfen PNG, JPG veya WebP formatında bir fotoğraf yükleyin.");
      return;
    }
    setError(null);
    const reader = new FileReader();
    reader.onload = async () => {
      const raw = typeof reader.result === "string" ? reader.result : "";
      if (!raw) return;
      const optimized = await compressImageDataUrl(raw, 1200, 0.85);
      setCustomUpload(optimized);
      setSourceImage(optimized);
      setNotice("Fotoğraf stüdyoya yüklendi. Şimdi komutla düzenleyebilir veya videoya canlandırabilirsiniz.");
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  async function resolveImageBase64(src: string | null): Promise<{
    base64: string | null;
    mimeType: string | null;
  }> {
    if (!src) return { base64: null, mimeType: null };
    if (src.startsWith("data:image")) {
      const m = src.match(/^data:([^;]+);base64,(.+)$/);
      return m ? { base64: m[2], mimeType: m[1] } : { base64: null, mimeType: null };
    }
    try {
      const res = await fetch(src);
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

  const handleRunAiDirector = async () => {
    const cleanPrompt = promptText.trim();
    if (!cleanPrompt) {
      setError(
        tab === "video"
          ? "Lütfen fotoğrafın nasıl canlandırılacağını tarif eden bir hareket komutu yazın."
          : "Lütfen görselde yapmak istediğiniz düzenlemeyi veya sahne atmosferini yazın."
      );
      return;
    }

    setAiDirecting(true);
    setError(null);
    setNotice(null);
    try {
      const imgData = await resolveImageBase64(sourceImage);
      const res = await fetch("/api/ai/visual-director", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: cleanPrompt,
          mode: tab === "video" ? "animate_video" : "edit_photo",
          aspectRatio: tab === "video" ? videoRatio : photoRatio,
          projectName: activeProject.name,
          sectorId: activeProject.sectorId,
          category: activeProject.category,
          brandColor: activeProject.brandColors?.[0] || "#111318",
          imageBase64: imgData.base64,
          imageMimeType: imgData.mimeType,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "AI görsel yönlendirmesi uygulanamadı.");
      }

      const r = json.data;
      setBrightness(r.brightness);
      setContrast(r.contrast);
      setSaturation(r.saturation);
      setWarmth(r.warmth);
      setVignette(r.vignette);
      setGrain(r.grain);
      if (r.headline) setHeadline(r.headline);
      setSubline(r.subline || "");
      setOverlayPosition(r.overlayPosition || "bottom");
      setAccentColor(r.accentColor || accentColor);
      setMotionPreset(r.motionPreset || "zoom_in");
      setDurationSec(r.durationSec || 6);
      setDirectorNote(r.directorSummary || null);
      setNotice(
        tab === "video"
          ? "AI kamera hareketi ve ışık reçetesi hazırlandı. Aşağıdan videoyu canlandırabilirsiniz."
          : "AI renk, ışık ve tipografi düzenlemesi tuvale uygulandı."
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "AI düzenleme sırasında hata oluştu."
      );
    } finally {
      setAiDirecting(false);
    }
  };

  const handleAnimateVideo = async () => {
    setRenderingVideo(true);
    setVideoProgress(5);
    setError(null);
    setNotice(null);
    try {
      const output = await renderPhotoToVideoBlob(
        sourceImage,
        {
          aspectRatio: videoRatio,
          brightness,
          contrast,
          saturation,
          warmth,
          vignette,
          grain,
          headline,
          subline,
          handleText: activeProject.instagramHandle || "",
          showTextOverlay,
          overlayPosition,
          accentColor,
          motionPreset,
          durationSec,
        },
        (pct) => setVideoProgress(pct)
      );

      if (prevBlobUrlRef.current) {
        URL.revokeObjectURL(prevBlobUrlRef.current);
      }
      prevBlobUrlRef.current = output.blobUrl;
      setRenderedVideo(output);
      onAttachVideoToDraft({
        dataUrl: output.dataUrl,
        blobUrl: output.blobUrl,
        aspectRatio: output.aspectRatio,
        durationSec: output.durationSec,
        extension: output.extension,
      });
      setNotice(
        `${output.aspectRatio} (${output.durationSec} sn) canlandırılmış video oluşturuldu ve taslağa bağlandı.`
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Fotoğraftan video canlandırılırken hata oluştu."
      );
    } finally {
      setRenderingVideo(false);
    }
  };

  const handleResetAdjustments = () => {
    setBrightness(100);
    setContrast(100);
    setSaturation(100);
    setWarmth(0);
    setVignette(12);
    setGrain(6);
    setDirectorNote(null);
  };

  return (
    <section className="studio-glass rounded-3xl overflow-hidden">
      {/* Header & Mode Switcher */}
      <div className="px-6 py-4 border-b border-slate-900/[0.07] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-mono text-[#64748B]">
            04. Entegre Görsel Düzenleme &amp; Fotoğraftan Video Tezgahı
          </p>
          <h2 className="font-display text-xl font-medium text-[#111318] mt-0.5">
            Görsel Oluştur, Düzenle ve Fotoğraftan Video Canlandır
          </h2>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#F1F3F5] border border-slate-900/[0.07] rounded-xl self-start">
          <button
            type="button"
            onClick={() => setTab("photo")}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
              tab === "photo"
                ? "bg-white text-[#111318] shadow-[0_1px_2px_rgba(15,23,42,0.06)]"
                : "text-[#525866] hover:text-[#111318]"
            }`}
          >
            <ImageIcon className="w-3.5 h-3.5" />
            <span>Görsel Düzenle</span>
          </button>
          <button
            type="button"
            onClick={() => setTab("video")}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
              tab === "video"
                ? "bg-white text-[#111318] shadow-[0_1px_2px_rgba(15,23,42,0.06)]"
                : "text-[#525866] hover:text-[#111318]"
            }`}
          >
            <Clapperboard className="w-3.5 h-3.5" />
            <span>Fotoğraftan Video (9:16 / 16:9)</span>
          </button>
        </div>
      </div>

      <div className="p-6 space-y-5">
        {error && (
          <div className="px-4 py-3 text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-xl">
            {error}
          </div>
        )}
        {notice && (
          <div className="px-4 py-3 text-xs text-[#15803D] bg-[#F0FDF4] border border-[#BBF7D0] rounded-xl flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{notice}</span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left 7 cols: Source Photo + Prompt + Aspect Ratio + Fine-Tuning */}
          <div className="lg:col-span-7 space-y-5">
            {/* Photo Source Picker */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-medium text-[#111318]">
                  Kaynak Fotoğraf veya Ürün Karesi
                </label>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setCustomUpload(null);
                      setSourceImage(null);
                    }}
                    className="text-[11px] text-[#64748B] hover:text-[#111318]"
                  >
                    Sade Tipografi Tuvali
                  </button>
                  <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#111318] hover:underline cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Fotoğraf Yükle</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handlePhotoUpload}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {(activeProject.productAssets || []).slice(0, 4).map((asset) => {
                  const selected = sourceImage === asset.imageUrl;
                  return (
                    <button
                      key={asset.id}
                      type="button"
                      onClick={() => {
                        setCustomUpload(null);
                        setSourceImage(asset.imageUrl);
                      }}
                      className={`w-20 rounded-xl overflow-hidden border text-left transition-colors ${
                        selected
                          ? "border-[#111318] ring-1 ring-[#111318]"
                          : "border-slate-900/[0.08]"
                      }`}
                    >
                      <img
                        src={asset.imageUrl}
                        alt={asset.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-12 object-cover"
                      />
                      <span className="block px-1.5 py-0.5 text-[10px] truncate bg-white text-[#111318]">
                        {asset.name}
                      </span>
                    </button>
                  );
                })}
                {customUpload && (
                  <button
                    type="button"
                    onClick={() => setSourceImage(customUpload)}
                    className={`w-20 rounded-xl overflow-hidden border text-left ${
                      sourceImage === customUpload
                        ? "border-[#111318] ring-1 ring-[#111318]"
                        : "border-slate-900/[0.08]"
                    }`}
                  >
                    <img
                      src={customUpload}
                      alt="Yüklenen fotoğraf"
                      referrerPolicy="no-referrer"
                      className="w-full h-12 object-cover"
                    />
                    <span className="block px-1.5 py-0.5 text-[10px] truncate bg-white text-[#111318]">
                      Yüklenen
                    </span>
                  </button>
                )}
              </div>
            </div>

            {/* Natural-Language AI Prompt Bar */}
            <div className="space-y-2">
              <label className="block text-xs font-medium text-[#111318]">
                {tab === "video"
                  ? "Video Hareket ve Atmosfer Komutu"
                  : "Metinle Görsel Düzenleme Komutu"}
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={promptText}
                  onChange={(e) => setPromptText(e.target.value)}
                  placeholder={
                    tab === "video"
                      ? "Örn. Ürüne yavaşça yaklaşan sinematik kamera, sıcak sabah gün ışığı ve sade başlık"
                      : "Örn. Gün ışığını artır, 35mm sıcak film tonu ver, alt kısma sade başlık ekle"
                  }
                  className="flex-1 px-3.5 py-2.5 text-xs bg-[#F8F9FA] border border-slate-900/[0.08] rounded-xl text-[#111318] focus:outline-none focus:border-[#111318]"
                />
                <button
                  type="button"
                  onClick={handleRunAiDirector}
                  disabled={aiDirecting}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-medium bg-[#111318] text-white rounded-xl hover:bg-[#1E222B] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
                >
                  {aiDirecting ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Analiz Ediliyor...</span>
                    </>
                  ) : (
                    <>
                      <Wand2 className="w-3.5 h-3.5" />
                      <span>AI ile Uygula</span>
                    </>
                  )}
                </button>
              </div>
              {directorNote && (
                <p className="text-[11px] text-[#525866] bg-[#F8F9FA] border border-slate-900/[0.06] rounded-xl px-3 py-2 flex items-start gap-2">
                  <Sparkles className="w-3.5 h-3.5 text-[#C85A32] shrink-0 mt-0.5" />
                  <span>{directorNote}</span>
                </p>
              )}
            </div>

            {/* Aspect Ratio Selector */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <span className="block text-xs font-medium text-[#111318]">
                  En-Boy Oranı
                </span>
                {tab === "video" ? (
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        { id: "9:16", label: "9:16 Dikey (Reels)" },
                        { id: "16:9", label: "16:9 Yatay" },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setVideoRatio(opt.id)}
                        className={`px-3 py-2 text-xs font-mono rounded-xl border transition-colors ${
                          videoRatio === opt.id
                            ? "bg-[#111318] text-white border-[#111318]"
                            : "bg-white text-[#525866] border-slate-900/[0.08] hover:text-[#111318]"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="grid grid-cols-4 gap-1.5">
                    {(["9:16", "16:9", "3:4", "1:1"] as const).map((ratio) => (
                      <button
                        key={ratio}
                        type="button"
                        onClick={() => setPhotoRatio(ratio)}
                        className={`px-2 py-2 text-xs font-mono tabular-nums rounded-xl border transition-colors ${
                          photoRatio === ratio
                            ? "bg-[#111318] text-white border-[#111318]"
                            : "bg-white text-[#525866] border-slate-900/[0.08] hover:text-[#111318]"
                        }`}
                      >
                        {ratio}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {tab === "video" ? (
                <div className="space-y-1.5">
                  <span className="block text-xs font-medium text-[#111318]">
                    Video Süresi
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {[4, 6, 8].map((sec) => (
                      <button
                        key={sec}
                        type="button"
                        onClick={() => setDurationSec(sec)}
                        className={`px-3 py-2 text-xs font-mono tabular-nums rounded-xl border transition-colors ${
                          durationSec === sec
                            ? "bg-[#111318] text-white border-[#111318]"
                            : "bg-white text-[#525866] border-slate-900/[0.08] hover:text-[#111318]"
                        }`}
                      >
                        {sec} sn
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <span className="block text-xs font-medium text-[#111318]">
                    Başlık Konumu
                  </span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: "bottom", label: "Alt" },
                        { id: "center", label: "Orta" },
                        { id: "top", label: "Üst" },
                      ] as const
                    ).map((pos) => (
                      <button
                        key={pos.id}
                        type="button"
                        onClick={() => setOverlayPosition(pos.id)}
                        className={`px-2 py-2 text-xs rounded-xl border transition-colors ${
                          overlayPosition === pos.id
                            ? "bg-[#111318] text-white border-[#111318]"
                            : "bg-white text-[#525866] border-slate-900/[0.08] hover:text-[#111318]"
                        }`}
                      >
                        {pos.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Video Motion Presets */}
            {tab === "video" && (
              <div className="space-y-2">
                <span className="block text-xs font-medium text-[#111318]">
                  Kamera Hareket Stili
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {MOTION_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setMotionPreset(preset.id)}
                      className={`text-left px-3 py-2 rounded-xl border transition-colors ${
                        motionPreset === preset.id
                          ? "bg-[#111318] text-white border-[#111318]"
                          : "bg-white/85 text-[#111318] border-slate-900/[0.08] hover:border-[#111318]"
                      }`}
                    >
                      <span className="block text-xs font-medium">{preset.label}</span>
                      <span
                        className={`block text-[10px] mt-0.5 ${
                          motionPreset === preset.id ? "text-white/75" : "text-[#64748B]"
                        }`}
                      >
                        {preset.desc}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Editorial Headline & Subline Overlay Inputs */}
            <div className="bg-[#F8F9FA] border border-slate-900/[0.07] rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-[#111318] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showTextOverlay}
                    onChange={(e) => setShowTextOverlay(e.target.checked)}
                    className="accent-[#111318]"
                  />
                  <span>Görsel / Video Üzeri Tipografi Katmanı</span>
                </label>
                <button
                  type="button"
                  onClick={handleResetAdjustments}
                  className="inline-flex items-center gap-1 text-[11px] text-[#64748B] hover:text-[#111318]"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Renkleri Sıfırla</span>
                </button>
              </div>

              {showTextOverlay && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={headline}
                    onChange={(e) => setHeadline(e.target.value)}
                    placeholder="Kısa editoryal başlık..."
                    className="px-3 py-2 text-xs bg-white border border-slate-900/[0.08] rounded-xl text-[#111318] focus:outline-none focus:border-[#111318]"
                  />
                  <input
                    type="text"
                    value={subline}
                    onChange={(e) => setSubline(e.target.value)}
                    placeholder="Alt satır (opsiyonel)..."
                    className="px-3 py-2 text-xs bg-white border border-slate-900/[0.08] rounded-xl text-[#111318] focus:outline-none focus:border-[#111318]"
                  />
                </div>
              )}

              {/* Light & Film Sliders */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                <label className="space-y-1 text-[11px] text-[#525866]">
                  <span className="flex justify-between font-mono tabular-nums">
                    <span>Işık</span>
                    <span>{brightness}%</span>
                  </span>
                  <input
                    type="range"
                    min={75}
                    max={135}
                    value={brightness}
                    onChange={(e) => setBrightness(Number(e.target.value))}
                    className="w-full accent-[#111318]"
                  />
                </label>

                <label className="space-y-1 text-[11px] text-[#525866]">
                  <span className="flex justify-between font-mono tabular-nums">
                    <span>Kontrast</span>
                    <span>{contrast}%</span>
                  </span>
                  <input
                    type="range"
                    min={80}
                    max={135}
                    value={contrast}
                    onChange={(e) => setContrast(Number(e.target.value))}
                    className="w-full accent-[#111318]"
                  />
                </label>

                <label className="space-y-1 text-[11px] text-[#525866]">
                  <span className="flex justify-between font-mono tabular-nums">
                    <span>Sıcaklık</span>
                    <span>{warmth > 0 ? `+${warmth}` : warmth}</span>
                  </span>
                  <input
                    type="range"
                    min={-25}
                    max={30}
                    value={warmth}
                    onChange={(e) => setWarmth(Number(e.target.value))}
                    className="w-full accent-[#111318]"
                  />
                </label>

                <label className="space-y-1 text-[11px] text-[#525866]">
                  <span className="flex justify-between font-mono tabular-nums">
                    <span>35mm Gren</span>
                    <span>{grain}</span>
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={35}
                    value={grain}
                    onChange={(e) => setGrain(Number(e.target.value))}
                    className="w-full accent-[#111318]"
                  />
                </label>
              </div>
            </div>
          </div>

          {/* Right 5 cols: Live Preview Canvas or Rendered Video Player */}
          <div className="lg:col-span-5 bg-[#09090B] text-white rounded-2xl p-4 space-y-4">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 font-medium">
                {tab === "video" ? (
                  <Film className="w-3.5 h-3.5" />
                ) : (
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                )}
                <span>
                  {tab === "video"
                    ? `Video Çıktısı (${videoRatio})`
                    : `Düzenlenen Kare (${photoRatio})`}
                </span>
              </span>
              {renderingPhoto && tab === "photo" && (
                <span className="text-[11px] font-mono text-white/60">
                  Güncelleniyor...
                </span>
              )}
            </div>

            {tab === "photo" ? (
              <div className="space-y-3">
                <div
                  className={`mx-auto rounded-xl overflow-hidden bg-black border border-white/15 flex items-center justify-center ${
                    photoRatio === "16:9"
                      ? "aspect-video w-full"
                      : photoRatio === "1:1"
                        ? "aspect-square w-full max-w-[300px]"
                        : photoRatio === "3:4"
                          ? "aspect-[3/4] w-full max-w-[260px]"
                          : "aspect-[9/16] w-full max-w-[230px]"
                  }`}
                >
                  {renderedPhotoUrl ? (
                    <img
                      src={renderedPhotoUrl}
                      alt="Düzenlenen editoryal görsel"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="p-6 text-center text-xs text-white/60">
                      Önizleme hazırlanıyor...
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={!renderedPhotoUrl}
                    onClick={() => {
                      if (!renderedPhotoUrl) return;
                      onApplyEditedImageToScene(renderedPhotoUrl);
                      setNotice("Düzenlenen görsel aktif sahneye ve kapak önizlemesine uygulandı.");
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium bg-white text-[#111318] rounded-xl hover:bg-white/90 disabled:opacity-50 transition-colors"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Sahneye Uygula</span>
                  </button>
                  <button
                    type="button"
                    disabled={!renderedPhotoUrl}
                    onClick={() => {
                      if (!renderedPhotoUrl) return;
                      triggerFileDownload(
                        `kare_studyo_${photoRatio.replace(":", "x")}.png`,
                        renderedPhotoUrl
                      );
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium bg-white/10 text-white border border-white/15 rounded-xl hover:bg-white/15 disabled:opacity-50 transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>PNG İndir</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div
                  className={`mx-auto rounded-xl overflow-hidden bg-black border border-white/15 flex items-center justify-center ${
                    videoRatio === "16:9"
                      ? "aspect-video w-full"
                      : "aspect-[9/16] w-full max-w-[230px]"
                  }`}
                >
                  {renderedVideo ? (
                    <video
                      key={renderedVideo.blobUrl}
                      src={renderedVideo.blobUrl}
                      controls
                      playsInline
                      loop
                      className="w-full h-full object-cover"
                    />
                  ) : renderedPhotoUrl ? (
                    <img
                      src={renderedPhotoUrl}
                      alt="Video başlangıç karesi"
                      className="w-full h-full object-cover opacity-80"
                    />
                  ) : (
                    <div className="p-6 text-center text-xs text-white/60">
                      Başlangıç karesi seçin veya fotoğraf yükleyin
                    </div>
                  )}
                </div>

                {renderingVideo && (
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-[11px] font-mono text-white/80 tabular-nums">
                      <span>Kareler canlandırılıyor...</span>
                      <span>%{videoProgress}</span>
                    </div>
                    <div className="h-1.5 w-full bg-white/15 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-white transition-all duration-150"
                        style={{ width: `${videoProgress}%` }}
                      />
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleAnimateVideo}
                    disabled={renderingVideo}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-medium bg-white text-[#111318] rounded-xl hover:bg-white/90 disabled:opacity-60 transition-colors"
                  >
                    {renderingVideo ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Canlandırılıyor...</span>
                      </>
                    ) : (
                      <>
                        <Clapperboard className="w-3.5 h-3.5" />
                        <span>Videoyu Canlandır</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={!renderedVideo}
                    onClick={() => {
                      if (!renderedVideo) return;
                      triggerFileDownload(
                        `kare_studyo_${renderedVideo.aspectRatio.replace(":", "x")}_${renderedVideo.durationSec}s.${renderedVideo.extension}`,
                        renderedVideo.blobUrl
                      );
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-medium bg-white/10 text-white border border-white/15 rounded-xl hover:bg-white/15 disabled:opacity-45 transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Videoyu İndir</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
