import { NextRequest, NextResponse } from "next/server";
import { Type } from "@google/genai";
import { getGeminiServerClient, formatGeminiError } from "@/lib/gemini-server";
import { resolveSectorProfile } from "@/lib/sector-catalog";
import { getEnglishArtDirectivesForFingerprint } from "@/lib/design-fingerprint";
import type { DesignFingerprint } from "@/lib/types";

interface VisualPlanSpec {
  headline: string;
  subline: string;
  lightingLabel: string;
  surfaceLabel: string;
  cameraLabel: string;
  bgTopHex: string;
  bgBottomHex: string;
  accentHex: string;
  textHex: string;
  lightDirection: "left" | "right" | "top" | "diagonal";
  editorialStyle: "minimal_frame" | "split_magazine" | "daylight_card" | "cinema_lower_third";
}

const ASPECT_DIMENSIONS: Record<string, { w: number; h: number }> = {
  "1:1": { w: 1000, h: 1000 },
  "3:4": { w: 900, h: 1200 },
  "4:3": { w: 1200, h: 900 },
  "9:16": { w: 900, h: 1600 },
  "16:9": { w: 1280, h: 720 },
};

const ALLOWED_IMAGE_MIMES = new Set(["image/jpeg", "image/jpg", "image/png", "image/webp"]);

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function safeHex(candidate: unknown, fallback: string): string {
  if (typeof candidate === "string" && /^#[0-9a-fA-F]{6}$/.test(candidate.trim())) {
    return candidate.trim();
  }
  return fallback;
}

function wrapLines(text: string, maxCharsPerLine: number, maxLines: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = "";
  for (const w of words) {
    const next = current ? `${current} ${w}` : w;
    if (next.length <= maxCharsPerLine) {
      current = next;
    } else {
      if (current) lines.push(current);
      current = w;
      if (lines.length >= maxLines) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines.slice(0, maxLines);
}

function buildEditorialStudioSvg(params: {
  aspectRatio: string;
  projectName: string;
  sectorLabel: string;
  plan: VisualPlanSpec;
  referenceDataUrl?: string;
}): string {
  const { w, h } = ASPECT_DIMENSIONS[params.aspectRatio] || ASPECT_DIMENSIONS["3:4"];
  const { plan, projectName, sectorLabel, referenceDataUrl } = params;

  const headlineLines = wrapLines(plan.headline, w >= 1200 ? 34 : 24, 3);
  const sublineLines = wrapLines(plan.subline, w >= 1200 ? 52 : 38, 2);

  const gradCoords =
    plan.lightDirection === "left"
      ? { x1: "0%", y1: "25%", x2: "100%", y2: "85%" }
      : plan.lightDirection === "right"
        ? { x1: "100%", y1: "20%", x2: "0%", y2: "90%" }
        : plan.lightDirection === "top"
          ? { x1: "50%", y1: "0%", x2: "50%", y2: "100%" }
          : { x1: "10%", y1: "0%", x2: "90%", y2: "100%" };

  const pad = Math.round(w * 0.065);
  const titleSize = Math.round(w * (w >= 1200 ? 0.044 : 0.056));
  const subSize = Math.round(w * (w >= 1200 ? 0.019 : 0.024));
  const metaSize = Math.round(w * (w >= 1200 ? 0.014 : 0.018));

  const titleStartY = h - pad - sublineLines.length * (subSize + 10) - headlineLines.length * (titleSize + 8) - 24;
  const subStartY = titleStartY + headlineLines.length * (titleSize + 8) + 18;

  const photoLayer = referenceDataUrl
    ? `
      <image href="${referenceDataUrl}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice" />
      <rect x="0" y="0" width="${w}" height="${h}" fill="url(#daylightWash)" opacity="0.28" />
      <rect x="0" y="0" width="${w}" height="${h}" fill="url(#bottomScrim)" />
    `
    : `
      <rect x="0" y="0" width="${w}" height="${h}" fill="url(#studioSurface)" />
      <!-- Natural architectural window shadow & daylight shafts -->
      <polygon points="${Math.round(w * 0.08)},0 ${Math.round(w * 0.54)},0 ${Math.round(w * 0.34)},${h} 0,${h}" fill="#FFFFFF" opacity="0.10" />
      <polygon points="${Math.round(w * 0.58)},0 ${Math.round(w * 0.86)},0 ${Math.round(w * 0.72)},${h} ${Math.round(w * 0.44)},${h}" fill="#FFFFFF" opacity="0.06" />
      <!-- Architectural Editorial Frame -->
      <rect x="${pad}" y="${Math.round(h * 0.13)}" width="${w - pad * 2}" height="${Math.round(h * 0.52)}" rx="20" fill="${plan.accentHex}" opacity="0.16" stroke="${plan.textHex}" stroke-opacity="0.22" stroke-width="1.5" />
      <circle cx="${Math.round(w * 0.68)}" cy="${Math.round(h * 0.36)}" r="${Math.round(Math.min(w, h) * 0.19)}" fill="${plan.accentHex}" opacity="0.24" />
      <line x1="${pad + 36}" y1="${Math.round(h * 0.24)}" x2="${w - pad - 36}" y2="${Math.round(h * 0.24)}" stroke="${plan.textHex}" stroke-opacity="0.18" stroke-width="1" />
      <text x="${pad + 36}" y="${Math.round(h * 0.21)}" fill="${plan.textHex}" fill-opacity="0.72" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="${metaSize}" letter-spacing="1.4">${escapeXml(plan.cameraLabel.toUpperCase())}</text>
      <text x="${pad + 36}" y="${Math.round(h * 0.34)}" fill="${plan.textHex}" fill-opacity="0.92" font-family="Georgia, 'Times New Roman', serif" font-size="${Math.round(titleSize * 0.72)}">${escapeXml(plan.surfaceLabel)}</text>
      <text x="${pad + 36}" y="${Math.round(h * 0.41)}" fill="${plan.textHex}" fill-opacity="0.75" font-family="system-ui, -apple-system, sans-serif" font-size="${subSize}">${escapeXml(plan.lightingLabel)}</text>
      <rect x="0" y="0" width="${w}" height="${h}" fill="url(#bottomScrim)" opacity="0.75" />
    `;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
    <defs>
      <linearGradient id="studioSurface" x1="${gradCoords.x1}" y1="${gradCoords.y1}" x2="${gradCoords.x2}" y2="${gradCoords.y2}">
        <stop offset="0%" stop-color="${plan.bgTopHex}" />
        <stop offset="100%" stop-color="${plan.bgBottomHex}" />
      </linearGradient>
      <linearGradient id="daylightWash" x1="${gradCoords.x1}" y1="${gradCoords.y1}" x2="${gradCoords.x2}" y2="${gradCoords.y2}">
        <stop offset="0%" stop-color="${plan.accentHex}" stop-opacity="0.45" />
        <stop offset="100%" stop-color="${plan.bgBottomHex}" stop-opacity="0.15" />
      </linearGradient>
      <linearGradient id="bottomScrim" x1="0%" y1="35%" x2="0%" y2="100%">
        <stop offset="0%" stop-color="#09090B" stop-opacity="0" />
        <stop offset="65%" stop-color="#09090B" stop-opacity="0.48" />
        <stop offset="100%" stop-color="#09090B" stop-opacity="0.86" />
      </linearGradient>
      <filter id="filmGrain" x="0%" y="0%" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency="0.78" numOctaves="2" stitchTiles="stitch" result="noise" />
        <feColorMatrix type="saturate" values="0" in="noise" result="grayNoise" />
        <feComponentTransfer in="grayNoise" result="softNoise">
          <feFuncA type="linear" slope="0.06" />
        </feComponentTransfer>
      </filter>
    </defs>

    ${photoLayer}

    <!-- Subtle 35mm film grain layer -->
    <rect x="0" y="0" width="${w}" height="${h}" filter="url(#filmGrain)" opacity="0.7" />

    <!-- Top editorial header strip -->
    <text x="${pad}" y="${pad + metaSize}" fill="#FFFFFF" fill-opacity="0.90" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="${metaSize}" letter-spacing="1.2">${escapeXml(projectName.toUpperCase())}</text>
    <text x="${w - pad}" y="${pad + metaSize}" text-anchor="end" fill="#FFFFFF" fill-opacity="0.74" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="${metaSize}">${escapeXml(sectorLabel)}</text>

    <!-- Bottom editorial copy overlay -->
    ${headlineLines
      .map(
        (line, idx) =>
          `<text x="${pad}" y="${titleStartY + idx * (titleSize + 8)}" fill="#FFFFFF" font-family="Georgia, 'Times New Roman', serif" font-size="${titleSize}" font-weight="400">${escapeXml(line)}</text>`
      )
      .join("\n    ")}
    ${sublineLines
      .map(
        (line, idx) =>
          `<text x="${pad}" y="${subStartY + idx * (subSize + 9)}" fill="#FFFFFF" fill-opacity="0.84" font-family="system-ui, -apple-system, sans-serif" font-size="${subSize}">${escapeXml(line)}</text>`
      )
      .join("\n    ")}
  </svg>`;

  return `data:image/svg+xml;base64,${Buffer.from(svg, "utf8").toString("base64")}`;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      visualDirection,
      projectName,
      category,
      sectorId,
      designDna,
      designFingerprint,
      forbiddenDesignSummaries = [],
      aspectRatio = "3:4",
      referenceImageBase64,
      referenceImageMimeType,
    } = body;

    if (!visualDirection || typeof visualDirection !== "string" || !visualDirection.trim()) {
      return NextResponse.json(
        { error: "Görsel yönergesi boş olamaz." },
        { status: 400 }
      );
    }

    const ai = getGeminiServerClient();
    const sectorProfile = resolveSectorProfile(
      typeof sectorId === "string" ? sectorId : undefined,
      typeof category === "string" ? category : undefined
    );

    const fp = designFingerprint as DesignFingerprint | undefined;
    const uniqueSignatureDirective = fp?.signatureKey
      ? `Benzersiz Tasarım Parmak İzi: ${getEnglishArtDirectivesForFingerprint(fp)}.`
      : "";
    const forbiddenList = Array.isArray(forbiddenDesignSummaries)
      ? forbiddenDesignSummaries
          .filter((s: unknown): s is string => typeof s === "string" && s.trim().length > 0)
          .slice(0, 6)
      : [];

    const validAspect = ["1:1", "3:4", "4:3", "9:16", "16:9"].includes(aspectRatio)
      ? aspectRatio
      : "3:4";

    const cleanRefMime =
      typeof referenceImageMimeType === "string" &&
      ALLOWED_IMAGE_MIMES.has(referenceImageMimeType.toLowerCase())
        ? referenceImageMimeType.toLowerCase()
        : null;
    const cleanRefBase64 =
      typeof referenceImageBase64 === "string" &&
      referenceImageBase64.length > 40 &&
      referenceImageBase64.length < 6_000_000 &&
      /^[A-Za-z0-9+/=]+$/.test(referenceImageBase64.replace(/\s+/g, ""))
        ? referenceImageBase64.replace(/\s+/g, "")
        : null;

    const promptText = `Sen Türkiye'nin en iyi editoryal Instagram sanat yönetmenisin.
Marka: "${String(projectName || "Kare Stüdyo").slice(0, 80)}"
Sektör: "${sectorProfile.label}"
Sahne Yönergesi: ${visualDirection.trim().slice(0, 600)}
Marka Stil Özeti: ${String(designDna?.styleSummary || "Doğal gün ışığında sade editoryal fotoğrafçılık").slice(0, 300)}
${uniqueSignatureDirective}
${forbiddenList.length > 0 ? `Kaçınılacak benzer marka düzenleri: ${forbiddenList.join(" | ")}` : ""}

Bu sahne için yapay zeka kokmayan, doğal 35mm dergi kalitesinde bir görsel kompozisyon reçetesi üret.
- headline: Türkçe, kısa ve etkili kapak cümlesi (maks 48 karakter).
- subline: Türkçe, tamamlayıcı editoryal alt not (maks 76 karakter).
- lightingLabel: Doğal ışık tarif notu (ör. "Sabah pencere ışığı · 35mm yumuşak gölge").
- surfaceLabel: Dokusal yüzey tarifi (ör. "Sıcak keten ve kireçtaşı doku").
- cameraLabel: Kadraj notu (ör. "35mm · Doğal Belgesel Kadraj").
- bgTopHex, bgBottomHex, accentHex, textHex: Geçerli 6 haneli HEX renkler (plastik neon renkler YASAK; organik taş, keten, bazalt, zeytin, terracotta, derin kömür gibi editoryal tonlar seç).`;

    const parts: Array<Record<string, unknown>> = [];
    if (cleanRefBase64 && cleanRefMime) {
      parts.push({
        inlineData: {
          data: cleanRefBase64,
          mimeType: cleanRefMime,
        },
      });
    }
    parts.push({ text: promptText });

    const response = await ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: { parts: parts as never },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            headline: { type: Type.STRING },
            subline: { type: Type.STRING },
            lightingLabel: { type: Type.STRING },
            surfaceLabel: { type: Type.STRING },
            cameraLabel: { type: Type.STRING },
            bgTopHex: { type: Type.STRING },
            bgBottomHex: { type: Type.STRING },
            accentHex: { type: Type.STRING },
            textHex: { type: Type.STRING },
            lightDirection: { type: Type.STRING },
            editorialStyle: { type: Type.STRING },
          },
          required: [
            "headline",
            "subline",
            "lightingLabel",
            "surfaceLabel",
            "cameraLabel",
            "bgTopHex",
            "bgBottomHex",
            "accentHex",
            "textHex",
          ],
        },
      },
    });

    const parsed = JSON.parse(response.text || "{}") as Partial<VisualPlanSpec>;
    const safePlan: VisualPlanSpec = {
      headline: String(parsed.headline || visualDirection).trim().slice(0, 64),
      subline: String(parsed.subline || sectorProfile.visualArtDirection).trim().slice(0, 96),
      lightingLabel: String(parsed.lightingLabel || "Doğal pencere gün ışığı · Yumuşak kontrast").trim().slice(0, 64),
      surfaceLabel: String(parsed.surfaceLabel || "Doğal keten ve taş doku").trim().slice(0, 48),
      cameraLabel: String(parsed.cameraLabel || "35mm · Editoryal Belgesel").trim().slice(0, 40),
      bgTopHex: safeHex(parsed.bgTopHex, "#262420"),
      bgBottomHex: safeHex(parsed.bgBottomHex, "#141311"),
      accentHex: safeHex(parsed.accentHex, "#C8A986"),
      textHex: safeHex(parsed.textHex, "#F7F5F0"),
      lightDirection:
        parsed.lightDirection === "left" ||
        parsed.lightDirection === "right" ||
        parsed.lightDirection === "top" ||
        parsed.lightDirection === "diagonal"
          ? parsed.lightDirection
          : "diagonal",
      editorialStyle:
        parsed.editorialStyle === "minimal_frame" ||
        parsed.editorialStyle === "split_magazine" ||
        parsed.editorialStyle === "daylight_card" ||
        parsed.editorialStyle === "cinema_lower_third"
          ? parsed.editorialStyle
          : "minimal_frame",
    };

    const referenceDataUrl =
      cleanRefBase64 && cleanRefMime
        ? `data:${cleanRefMime};base64,${cleanRefBase64}`
        : undefined;

    const imageDataUrl = buildEditorialStudioSvg({
      aspectRatio: validAspect,
      projectName: String(projectName || "Kare Stüdyo").slice(0, 60),
      sectorLabel: sectorProfile.label,
      plan: safePlan,
      referenceDataUrl,
    });

    return NextResponse.json({
      imageDataUrl,
      artDirection: safePlan,
      usedReferencePhoto: Boolean(referenceDataUrl),
    });
  } catch (err) {
    const formatted = formatGeminiError(err);
    return NextResponse.json({ error: formatted.message }, { status: formatted.status });
  }
}
