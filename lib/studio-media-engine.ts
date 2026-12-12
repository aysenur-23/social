"use client";

export type StudioAspectRatio = "9:16" | "16:9" | "3:4" | "1:1";
export type VideoAspectRatio = "9:16" | "16:9";
export type MotionPreset =
  | "zoom_in"
  | "zoom_out"
  | "pan_left"
  | "pan_right"
  | "editorial_drift";

export interface EditorialRenderOptions {
  aspectRatio: StudioAspectRatio;
  brightness: number; // 75..135
  contrast: number; // 80..135
  saturation: number; // 65..140
  warmth: number; // -25..30
  vignette: number; // 0..55
  grain: number; // 0..35
  headline: string;
  subline: string;
  handleText: string;
  showTextOverlay: boolean;
  overlayPosition: "bottom" | "center" | "top";
  accentColor: string;
}

export interface VideoRenderOptions extends Omit<EditorialRenderOptions, "aspectRatio"> {
  aspectRatio: VideoAspectRatio;
  motionPreset: MotionPreset;
  durationSec: number;
}

export interface RenderedVideoOutput {
  blobUrl: string;
  dataUrl: string;
  mimeType: string;
  extension: string;
  durationSec: number;
  aspectRatio: VideoAspectRatio;
}

const ASPECT_DIMENSIONS: Record<StudioAspectRatio, { w: number; h: number }> = {
  "9:16": { w: 720, h: 1280 },
  "16:9": { w: 1280, h: 720 },
  "3:4": { w: 810, h: 1080 },
  "1:1": { w: 960, h: 960 },
};

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Kaynak görsel tuvale yüklenemedi."));
    img.src = src;
  });
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i += 1) {
    const test = `${current} ${words[i]}`;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);
  return lines.slice(0, 4);
}

function buildGrainPattern(
  width: number,
  height: number,
  amount: number
): HTMLCanvasElement {
  const tile = document.createElement("canvas");
  tile.width = Math.min(256, width);
  tile.height = Math.min(256, height);
  const gctx = tile.getContext("2d");
  if (!gctx) return tile;
  const imgData = gctx.createImageData(tile.width, tile.height);
  const d = imgData.data;
  const alphaMax = Math.round((amount / 35) * 34);
  for (let i = 0; i < d.length; i += 4) {
    const v = Math.random() > 0.5 ? 255 : 0;
    d[i] = v;
    d[i + 1] = v;
    d[i + 2] = v;
    d[i + 3] = Math.floor(Math.random() * alphaMax);
  }
  gctx.putImageData(imgData, 0, 0);
  return tile;
}

function drawSceneFrame(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  width: number,
  height: number,
  options: EditorialRenderOptions,
  grainTile: HTMLCanvasElement | null,
  motionState?: {
    progress: number; // 0..1
    preset: MotionPreset;
  }
) {
  ctx.save();
  ctx.clearRect(0, 0, width, height);

  // Base editorial gradient backdrop (used when no photo or behind letterbox)
  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  bgGrad.addColorStop(0, "#1A1D24");
  bgGrad.addColorStop(0.55, options.accentColor || "#242936");
  bgGrad.addColorStop(1, "#0E1015");
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
    const t = motionState ? motionState.progress : 0;
    // Smooth ease-in-out
    const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

    let scaleBoost = 1.0;
    let offsetXRatio = 0;
    let offsetYRatio = 0;

    if (motionState) {
      switch (motionState.preset) {
        case "zoom_in":
          scaleBoost = 1.02 + eased * 0.14;
          break;
        case "zoom_out":
          scaleBoost = 1.16 - eased * 0.14;
          break;
        case "pan_left":
          scaleBoost = 1.14;
          offsetXRatio = 0.055 - eased * 0.11;
          break;
        case "pan_right":
          scaleBoost = 1.14;
          offsetXRatio = -0.055 + eased * 0.11;
          break;
        case "editorial_drift":
          scaleBoost = 1.08 + Math.sin(eased * Math.PI) * 0.05;
          offsetXRatio = -0.035 + eased * 0.07;
          offsetYRatio = 0.025 - eased * 0.05;
          break;
      }
    }

    const coverScale =
      Math.max(width / img.naturalWidth, height / img.naturalHeight) * scaleBoost;
    const drawW = img.naturalWidth * coverScale;
    const drawH = img.naturalHeight * coverScale;
    const dx = (width - drawW) / 2 + offsetXRatio * width;
    const dy = (height - drawH) / 2 + offsetYRatio * height;

    const filterParts = [
      `brightness(${options.brightness}%)`,
      `contrast(${options.contrast}%)`,
      `saturate(${options.saturation}%)`,
    ];
    ctx.filter = filterParts.join(" ");
    ctx.drawImage(img, dx, dy, drawW, drawH);
    ctx.filter = "none";
  }

  // Warmth / Daylight color temperature wash
  if (options.warmth !== 0) {
    const strength = Math.min(0.24, Math.abs(options.warmth) / 130);
    ctx.fillStyle =
      options.warmth > 0
        ? `rgba(255, 184, 108, ${strength})`
        : `rgba(120, 175, 255, ${strength})`;
    ctx.fillRect(0, 0, width, height);
  }

  // Subtle moving daylight light-leak during video motion
  if (motionState) {
    const leakX = width * (0.15 + motionState.progress * 0.7);
    const leakGrad = ctx.createRadialGradient(
      leakX,
      height * 0.18,
      width * 0.05,
      leakX,
      height * 0.18,
      width * 0.65
    );
    leakGrad.addColorStop(0, "rgba(255, 244, 224, 0.12)");
    leakGrad.addColorStop(1, "rgba(255, 244, 224, 0)");
    ctx.fillStyle = leakGrad;
    ctx.fillRect(0, 0, width, height);
  }

  // Natural editorial vignette
  if (options.vignette > 0) {
    const vigAlpha = Math.min(0.68, (options.vignette / 55) * 0.58);
    const rad = ctx.createRadialGradient(
      width / 2,
      height / 2,
      Math.min(width, height) * 0.28,
      width / 2,
      height / 2,
      Math.max(width, height) * 0.78
    );
    rad.addColorStop(0, "rgba(0,0,0,0)");
    rad.addColorStop(1, `rgba(9,9,11,${vigAlpha})`);
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, width, height);
  }

  // Subtle film grain texture
  if (grainTile && options.grain > 0) {
    const pat = ctx.createPattern(grainTile, "repeat");
    if (pat) {
      ctx.fillStyle = pat;
      ctx.fillRect(0, 0, width, height);
    }
  }

  // Scrim & editorial typography overlay
  if (
    options.showTextOverlay &&
    (options.headline.trim() || options.subline.trim() || options.handleText.trim())
  ) {
    const textFade = motionState
      ? Math.min(1, motionState.progress / 0.18)
      : 1;
    const textSlideY = motionState ? (1 - textFade) * 18 : 0;

    // Gentle readability scrim
    const scrim = ctx.createLinearGradient(0, height * 0.45, 0, height);
    scrim.addColorStop(0, "rgba(9, 9, 11, 0)");
    scrim.addColorStop(1, "rgba(9, 9, 11, 0.72)");
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, width, height);

    ctx.globalAlpha = textFade;

    const padX = Math.round(width * 0.08);
    const maxTextWidth = width - padX * 2;
    const isLandscape = width > height;

    // Handle tag top-left
    if (options.handleText.trim()) {
      ctx.font = `500 ${isLandscape ? 20 : 22}px ui-monospace, SFMono-Regular, Menlo, monospace`;
      ctx.fillStyle = "rgba(255, 255, 255, 0.88)";
      ctx.textAlign = "left";
      ctx.fillText(options.handleText.trim(), padX, Math.round(height * 0.065));
    }

    const headlineSize = isLandscape ? 48 : 50;
    const sublineSize = isLandscape ? 24 : 25;

    ctx.textAlign = options.overlayPosition === "center" ? "center" : "left";
    const anchorX = options.overlayPosition === "center" ? width / 2 : padX;

    ctx.font = `600 ${headlineSize}px Georgia, "Times New Roman", serif`;
    const headlineLines = wrapTextLines(ctx, options.headline, maxTextWidth);

    ctx.font = `400 ${sublineSize}px system-ui, -apple-system, sans-serif`;
    const sublineLines = wrapTextLines(ctx, options.subline, maxTextWidth);

    const headlineHeight = headlineLines.length * (headlineSize * 1.18);
    const sublineHeight = sublineLines.length * (sublineSize * 1.38);
    const totalBlockH =
      headlineHeight + (sublineLines.length > 0 ? 18 + sublineHeight : 0);

    let startY = height - Math.round(height * 0.1) - totalBlockH;
    if (options.overlayPosition === "center") {
      startY = (height - totalBlockH) / 2;
    } else if (options.overlayPosition === "top") {
      startY = Math.round(height * 0.16);
    }
    startY += textSlideY;

    // Draw headline
    ctx.font = `600 ${headlineSize}px Georgia, "Times New Roman", serif`;
    ctx.fillStyle = "#FFFFFF";
    ctx.shadowColor = "rgba(0,0,0,0.45)";
    ctx.shadowBlur = 14;
    let cursorY = startY + headlineSize;
    for (const line of headlineLines) {
      ctx.fillText(line, anchorX, cursorY);
      cursorY += headlineSize * 1.18;
    }

    // Draw subline
    if (sublineLines.length > 0) {
      cursorY += 6;
      ctx.font = `400 ${sublineSize}px system-ui, -apple-system, sans-serif`;
      ctx.fillStyle = "rgba(255, 255, 255, 0.88)";
      for (const line of sublineLines) {
        ctx.fillText(line, anchorX, cursorY);
        cursorY += sublineSize * 1.38;
      }
    }

    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
  }

  ctx.restore();
}

export async function renderEditorialPhotoToDataUrl(
  imageSrc: string | null,
  options: EditorialRenderOptions
): Promise<string> {
  const { w, h } = ASPECT_DIMENSIONS[options.aspectRatio];
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Tarayıcı 2D görsel motoru başlatılamadı.");
  }

  const img = imageSrc ? await loadImageElement(imageSrc) : null;
  const grainTile = options.grain > 0 ? buildGrainPattern(w, h, options.grain) : null;

  drawSceneFrame(ctx, img, w, h, options, grainTile);
  return canvas.toDataURL("image/png");
}

function pickBestVideoMimeType(): { mimeType: string; extension: string } {
  const candidates = [
    { mimeType: "video/mp4;codecs=avc1.42E01E", extension: "mp4" },
    { mimeType: "video/mp4", extension: "mp4" },
    { mimeType: "video/webm;codecs=vp9", extension: "webm" },
    { mimeType: "video/webm;codecs=vp8", extension: "webm" },
    { mimeType: "video/webm", extension: "webm" },
  ];
  if (typeof MediaRecorder === "undefined") {
    return { mimeType: "video/webm", extension: "webm" };
  }
  for (const c of candidates) {
    if (MediaRecorder.isTypeSupported(c.mimeType)) {
      return c;
    }
  }
  return { mimeType: "video/webm", extension: "webm" };
}

export async function renderPhotoToVideoBlob(
  imageSrc: string | null,
  options: VideoRenderOptions,
  onProgress?: (pct: number) => void
): Promise<RenderedVideoOutput> {
  if (typeof window === "undefined" || typeof MediaRecorder === "undefined") {
    throw new Error(
      "Tarayıcınız video kayıt motorunu (MediaRecorder) desteklemiyor."
    );
  }

  const { w, h } = ASPECT_DIMENSIONS[options.aspectRatio];
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Video tuvali oluşturulamadı.");
  }

  const img = imageSrc ? await loadImageElement(imageSrc) : null;
  const grainTile = options.grain > 0 ? buildGrainPattern(w, h, options.grain) : null;

  const { mimeType, extension } = pickBestVideoMimeType();
  const stream = canvas.captureStream(30);
  const recorder = new MediaRecorder(stream, {
    mimeType,
    videoBitsPerSecond: 4_500_000,
  });

  const chunks: Blob[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  const durationMs = Math.max(3, Math.min(10, options.durationSec)) * 1000;

  return new Promise<RenderedVideoOutput>((resolve, reject) => {
    recorder.onerror = () => {
      reject(new Error("Video canlandırma sırasında kayıt hatası oluştu."));
    };

    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: mimeType });
      const blobUrl = URL.createObjectURL(blob);
      const reader = new FileReader();
      reader.onloadend = () => {
        const dataUrl = typeof reader.result === "string" ? reader.result : "";
        onProgress?.(100);
        resolve({
          blobUrl,
          dataUrl,
          mimeType,
          extension,
          durationSec: options.durationSec,
          aspectRatio: options.aspectRatio,
        });
      };
      reader.onerror = () => {
        resolve({
          blobUrl,
          dataUrl: "",
          mimeType,
          extension,
          durationSec: options.durationSec,
          aspectRatio: options.aspectRatio,
        });
      };
      reader.readAsDataURL(blob);
    };

    recorder.start(120);
    const startTs = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTs;
      const progress = Math.min(1, elapsed / durationMs);

      drawSceneFrame(
        ctx,
        img,
        w,
        h,
        { ...options, aspectRatio: options.aspectRatio },
        grainTile,
        { progress, preset: options.motionPreset }
      );

      onProgress?.(Math.min(98, Math.round(progress * 98)));

      if (progress < 1) {
        window.requestAnimationFrame(step);
      } else {
        setTimeout(() => {
          if (recorder.state !== "inactive") {
            recorder.stop();
          }
        }, 120);
      }
    };

    window.requestAnimationFrame(step);
  });
}
