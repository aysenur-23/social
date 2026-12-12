"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Fingerprint,
  Layers,
  Play,
  RefreshCw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";
import type {
  BrandTemplate,
  ContentFormat,
  ContentItem,
  DesignFingerprint,
  Project,
} from "@/lib/types";
import {
  allocateUniqueDesignFingerprint,
  buildDesignUniquenessAudit,
  buildDesignUniquenessPromptBlock,
  compareTwoDesignFingerprints,
  DESIGN_AXIS_DEFINITIONS,
  DESIGN_FINGERPRINT_TOTAL_SPACE,
  getEffectiveContentFingerprint,
  type AuditedContentFingerprintRow,
} from "@/lib/design-fingerprint";
import {
  resolveSectorProfile,
  SECTOR_CATALOG,
} from "@/lib/sector-catalog";

interface DesignUniquenessReportModuleProps {
  activeProject: Project;
  allProjects: Project[];
  allContents: ContentItem[];
  allTemplates: BrandTemplate[];
  onUpdateContentDesignSignature: (
    contentId: string,
    fingerprint: DesignFingerprint
  ) => Promise<void>;
  onSelectProject: (projectId: string) => void;
  onNavigateStudio: () => void;
}

interface SimulatedPeerEntry {
  id: string;
  firmName: string;
  topic: string;
  sectorLabel: string;
  fingerprint: DesignFingerprint;
  checkedBlockedCount: number;
  createdAt: string;
}

const PALETTE_SWATCH_MAP: Record<
  string,
  { bg: string; accent: string; ink: string }
> = {
  "warm-clay-linen": { bg: "#F4EFE9", accent: "#B86B4B", ink: "#2C2622" },
  "cool-stone-mist": { bg: "#EEF1F4", accent: "#475569", ink: "#0F172A" },
  "forest-cream": { bg: "#F5F3EC", accent: "#2D4F3C", ink: "#1C2A22" },
  "anthracite-ivory": { bg: "#F7F6F2", accent: "#1F2329", ink: "#111318" },
  "sun-terracotta": { bg: "#F6EFE7", accent: "#C25934", ink: "#2E1F19" },
  "cobalt-chalk": { bg: "#F4F6FA", accent: "#2454D4", ink: "#0F172A" },
  "sage-sand": { bg: "#F2F3EE", accent: "#6C806A", ink: "#252B24" },
  "espresso-parchment": { bg: "#F3EDE4", accent: "#4A3224", ink: "#231710" },
};

const FORMAT_LABELS: Record<ContentFormat, string> = {
  reels: "Reels",
  carousel: "Karusel",
  post: "Gönderi",
};

const TEMPLATE_FORMAT_LABELS: Record<BrandTemplate["format"], string> = {
  reels_cover: "Reels Kapağı",
  editorial_post: "Editoryal Gönderi",
  carousel_frame: "Karusel Çerçevesi",
  story_frame: "Hikâye Çerçevesi",
};

function TemplateWireframePreview({
  fingerprint,
  size = "md",
}: {
  fingerprint: DesignFingerprint;
  size?: "sm" | "md";
}) {
  const parts = fingerprint.signatureKey.split("|");
  const compId = parts[0] || "asym-thirds";
  const layoutId = parts[4] || "magazine-band";
  const paletteId = parts[5] || "cool-stone-mist";
  const swatch = PALETTE_SWATCH_MAP[paletteId] || {
    bg: "#F3F4F6",
    accent: "#111318",
    ink: "#111318",
  };

  const dims = size === "sm" ? "w-11 h-14 rounded-lg p-1.5" : "w-16 h-20 rounded-xl p-2";

  return (
    <div
      className={`${dims} shrink-0 border border-slate-900/10 flex flex-col justify-between relative overflow-hidden`}
      style={{ backgroundColor: swatch.bg }}
      aria-hidden="true"
    >
      {/* Composition geometry indicator */}
      {compId === "arch-center" ? (
        <div
          className="w-2/3 h-1/2 mx-auto rounded-t-full opacity-85"
          style={{ backgroundColor: swatch.accent }}
        />
      ) : compId === "diag-flow" ? (
        <div
          className="w-full h-1/2 rounded-sm -rotate-6 origin-left opacity-80"
          style={{ backgroundColor: swatch.accent }}
        />
      ) : compId === "frame-in-frame" ? (
        <div
          className="w-full h-3/5 border-2 rounded-sm p-1 flex items-center justify-center"
          style={{ borderColor: swatch.accent }}
        >
          <div
            className="w-2/3 h-2/3 rounded-[2px] opacity-75"
            style={{ backgroundColor: swatch.accent }}
          />
        </div>
      ) : compId === "split-horizon" ? (
        <div className="grid grid-cols-2 gap-1 h-1/2">
          <div
            className="rounded-[2px] opacity-85"
            style={{ backgroundColor: swatch.accent }}
          />
          <div
            className="rounded-[2px] opacity-30"
            style={{ backgroundColor: swatch.ink }}
          />
        </div>
      ) : compId === "neg-space-editorial" ? (
        <div className="flex justify-end items-start h-1/2">
          <div
            className="w-1/2 h-4/5 rounded-[2px] opacity-80"
            style={{ backgroundColor: swatch.accent }}
          />
        </div>
      ) : compId === "layered-depth" ? (
        <div className="relative h-1/2">
          <div
            className="w-3/4 h-3/4 rounded-[2px] opacity-30"
            style={{ backgroundColor: swatch.ink }}
          />
          <div
            className="w-2/3 h-3/4 rounded-[2px] absolute bottom-0 right-0 opacity-85"
            style={{ backgroundColor: swatch.accent }}
          />
        </div>
      ) : compId === "candid-hand-anchor" ? (
        <div className="flex items-end gap-1 h-1/2">
          <div
            className="w-2/5 h-3/5 rounded-full opacity-75"
            style={{ backgroundColor: swatch.accent }}
          />
          <div
            className="flex-1 h-full rounded-[2px] opacity-35"
            style={{ backgroundColor: swatch.ink }}
          />
        </div>
      ) : (
        <div className="flex items-start gap-1 h-1/2">
          <div
            className="w-3/5 h-full rounded-[2px] opacity-85"
            style={{ backgroundColor: swatch.accent }}
          />
          <div
            className="flex-1 h-1/2 rounded-[2px] opacity-25"
            style={{ backgroundColor: swatch.ink }}
          />
        </div>
      )}

      {/* Typography layout rhythm */}
      <div className="space-y-1">
        {layoutId === "two-column-compare" ? (
          <div className="grid grid-cols-2 gap-1">
            <div
              className="h-1 rounded-full opacity-75"
              style={{ backgroundColor: swatch.ink }}
            />
            <div
              className="h-1 rounded-full opacity-40"
              style={{ backgroundColor: swatch.ink }}
            />
          </div>
        ) : layoutId === "center-quiet-plate" ? (
          <div className="flex flex-col items-center gap-0.5">
            <div
              className="w-3/4 h-1 rounded-full opacity-80"
              style={{ backgroundColor: swatch.ink }}
            />
            <div
              className="w-1/2 h-0.5 rounded-full opacity-40"
              style={{ backgroundColor: swatch.ink }}
            />
          </div>
        ) : (
          <>
            <div
              className="w-4/5 h-1 rounded-full opacity-80"
              style={{ backgroundColor: swatch.ink }}
            />
            <div
              className="w-1/2 h-0.5 rounded-full opacity-40"
              style={{ backgroundColor: swatch.ink }}
            />
          </>
        )}
      </div>
    </div>
  );
}

export default function DesignUniquenessReportModule({
  activeProject,
  allProjects,
  allContents,
  allTemplates,
  onUpdateContentDesignSignature,
  onSelectProject,
  onNavigateStudio,
}: DesignUniquenessReportModuleProps) {
  const activeSector = useMemo(
    () => resolveSectorProfile(activeProject.sectorId, activeProject.category),
    [activeProject.sectorId, activeProject.category]
  );

  const audit = useMemo(
    () =>
      buildDesignUniquenessAudit({
        allProjects,
        allContents,
        activeProject,
      }),
    [allProjects, allContents, activeProject]
  );

  const [scope, setScope] = useState<"sector" | "all">("all");
  const [selectedSectorFilter, setSelectedSectorFilter] = useState<string>("all");
  const [formatFilter, setFormatFilter] = useState<"all" | ContentFormat>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [rotatingContentId, setRotatingContentId] = useState<string | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [showPromptProof, setShowPromptProof] = useState(false);
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  // Live same-sector peer-company proof simulator state
  const activeLatestContent = useMemo(
    () => allContents.find((c) => c.projectId === activeProject.id) || null,
    [allContents, activeProject.id]
  );

  const activeReferenceFingerprint = useMemo(() => {
    if (activeLatestContent) {
      return getEffectiveContentFingerprint(activeLatestContent, activeProject);
    }
    return allocateUniqueDesignFingerprint({
      activeProject,
      allProjects,
      allContents,
      topicSeed: activeProject.name,
      nonce: 0,
    }).fingerprint;
  }, [activeLatestContent, activeProject, allProjects, allContents]);

  const [simFirmName, setSimFirmName] = useState<string>(
    `${activeSector.label.split("&")[0].trim()} Rakip Stüdyo`
  );
  const [simTopic, setSimTopic] = useState<string>(
    activeLatestContent?.title ||
      activeSector.starterIdeas[0]?.title ||
      "Aynı konuda yeni Instagram Reels kampanyası"
  );
  const [simRunCounter, setSimRunCounter] = useState<number>(0);
  const [simulatedPeers, setSimulatedPeers] = useState<SimulatedPeerEntry[]>([]);

  const availableSectors = useMemo(() => {
    const map = new Map<string, string>();
    for (const row of audit.rows) {
      map.set(row.sectorId, row.sectorLabel);
    }
    return Array.from(map.entries()).map(([id, label]) => ({ id, label }));
  }, [audit.rows]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLocaleLowerCase("tr-TR");
    return audit.rows.filter((row) => {
      if (scope === "sector" && !row.isPeerSectorMatch) return false;
      if (
        selectedSectorFilter !== "all" &&
        row.sectorId !== selectedSectorFilter
      ) {
        return false;
      }
      if (formatFilter !== "all" && row.format !== formatFilter) return false;
      if (q) {
        const hay =
          `${row.projectName} ${row.title} ${row.sectorLabel} ${row.fingerprint.labelTr} ${row.fingerprint.typographyLayout} ${row.fingerprint.paletteMood}`.toLocaleLowerCase(
            "tr-TR"
          );
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [audit.rows, scope, selectedSectorFilter, formatFilter, searchQuery]);

  const comparedRows = useMemo(() => {
    const found = compareIds
      .map((id) => audit.rows.find((r) => r.contentId === id))
      .filter((r): r is AuditedContentFingerprintRow => Boolean(r));
    if (found.length === 2) return found;

    // Default intelligent pair: active project's first item vs first different project's item
    const activeRow = audit.rows.find((r) => r.projectId === activeProject.id);
    const otherPeerRow =
      audit.rows.find(
        (r) => r.projectId !== activeProject.id && r.isPeerSectorMatch
      ) || audit.rows.find((r) => r.projectId !== activeProject.id);
    if (activeRow && otherPeerRow) return [activeRow, otherPeerRow];
    if (audit.rows.length >= 2) return [audit.rows[0], audit.rows[1]];
    return [];
  }, [compareIds, audit.rows, activeProject.id]);

  const pairComparison = useMemo(() => {
    if (comparedRows.length !== 2) return null;
    return compareTwoDesignFingerprints(
      comparedRows[0].fingerprint,
      comparedRows[1].fingerprint
    );
  }, [comparedRows]);

  const handleToggleCompare = (contentId: string) => {
    setCompareIds((prev) => {
      if (prev.includes(contentId)) {
        return prev.filter((id) => id !== contentId);
      }
      if (prev.length >= 2) {
        return [prev[1], contentId];
      }
      return [...prev, contentId];
    });
  };

  const handleRotateRowFingerprint = async (row: AuditedContentFingerprintRow) => {
    const targetProject =
      allProjects.find((p) => p.id === row.projectId) || activeProject;
    setRotatingContentId(row.contentId);
    try {
      const { fingerprint } = allocateUniqueDesignFingerprint({
        activeProject: targetProject,
        allProjects,
        allContents,
        topicSeed: `${row.title}_refresh_${Date.now()}`,
        nonce: Math.floor(Math.random() * 1000) + 1,
        extraBlockedKeys: [row.fingerprint.signatureKey],
      });
      await onUpdateContentDesignSignature(row.contentId, fingerprint);
    } finally {
      setRotatingContentId(null);
    }
  };

  const runPeerSimulation = (batchSize: number) => {
    const nextEntries: SimulatedPeerEntry[] = [];
    const accumulatedKeys = simulatedPeers.map((s) => s.fingerprint.signatureKey);
    const virtualContents: ContentItem[] = [
      ...allContents,
      ...simulatedPeers.map((s, idx) => ({
        id: s.id,
        ownerId: activeProject.ownerId,
        projectId: `sim_peer_${idx}`,
        type: "reels" as ContentFormat,
        status: "approved" as const,
        title: s.topic,
        hook: s.topic,
        hookType: "Kanıt Testi",
        caption: s.topic,
        hashtags: [],
        scenes: [],
        bestTimeSlot: "19:30",
        designSignature: s.fingerprint,
      })),
    ];
    const virtualProjects: Project[] = [
      ...allProjects,
      ...simulatedPeers.map((s, idx) => ({
        ...activeProject,
        id: `sim_peer_${idx}`,
        name: s.firmName,
        instagramHandle: `@sim_firma_${idx + 1}`,
      })),
    ];

    for (let i = 0; i < batchSize; i += 1) {
      const stepIndex = simRunCounter + i + 1;
      const peerId = `sim_peer_run_${stepIndex}`;
      const peerLabel =
        batchSize === 1
          ? simFirmName.trim() || `${activeSector.label} Benzer Firma #${stepIndex}`
          : `${activeSector.label.split("&")[0].trim()} Firma #${stepIndex}`;

      const simProject: Project = {
        ...activeProject,
        id: peerId,
        name: peerLabel,
        instagramHandle: `@benzer_firma_${stepIndex}`,
      };

      const { fingerprint, registry } = allocateUniqueDesignFingerprint({
        activeProject: simProject,
        allProjects: [...virtualProjects, simProject],
        allContents: virtualContents,
        topicSeed: simTopic.trim() || activeProject.name,
        nonce: stepIndex,
        extraBlockedKeys: [
          activeReferenceFingerprint.signatureKey,
          ...accumulatedKeys,
        ],
      });

      accumulatedKeys.push(fingerprint.signatureKey);
      virtualProjects.push(simProject);
      virtualContents.push({
        id: `sim_content_${stepIndex}`,
        ownerId: activeProject.ownerId,
        projectId: peerId,
        type: "reels",
        status: "approved",
        title: simTopic.trim() || activeProject.name,
        hook: simTopic.trim() || activeProject.name,
        hookType: "Kanıt Testi",
        caption: simTopic.trim() || activeProject.name,
        hashtags: [],
        scenes: [],
        bestTimeSlot: "19:30",
        designSignature: fingerprint,
      });

      nextEntries.push({
        id: `sim_${stepIndex}_${Date.now()}`,
        firmName: peerLabel,
        topic: simTopic.trim() || activeProject.name,
        sectorLabel: activeSector.label,
        fingerprint,
        checkedBlockedCount: registry.totalProtectedCount + accumulatedKeys.length - 1,
        createdAt: new Date().toLocaleTimeString("tr-TR", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        }),
      });
    }

    setSimRunCounter((c) => c + batchSize);
    setSimulatedPeers((prev) => [...nextEntries.reverse(), ...prev].slice(0, 8));
  };

  const latestSimulatedPeer = simulatedPeers[0] || null;
  const liveSimComparison = useMemo(() => {
    if (!latestSimulatedPeer) return null;
    return compareTwoDesignFingerprints(
      activeReferenceFingerprint,
      latestSimulatedPeer.fingerprint
    );
  }, [activeReferenceFingerprint, latestSimulatedPeer]);

  const livePromptProofText = useMemo(() => {
    const targetFp =
      latestSimulatedPeer?.fingerprint || activeReferenceFingerprint;
    const forbiddenList = audit.rows
      .filter((r) => r.fingerprint.signatureKey !== targetFp.signatureKey)
      .slice(0, 8)
      .map(
        (r) =>
          `[${r.projectName} · ${r.sectorLabel}] ${r.fingerprint.labelTr} (${r.fingerprint.framing} / ${r.fingerprint.typographyLayout})`
      );
    return buildDesignUniquenessPromptBlock(targetFp, forbiddenList);
  }, [latestSimulatedPeer, activeReferenceFingerprint, audit.rows]);

  const handleCopyPromptProof = () => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(livePromptProofText);
      setCopiedPrompt(true);
      setTimeout(() => setCopiedPrompt(false), 1800);
    }
  };

  const peerTemplates = useMemo(() => {
    const projById = new Map(allProjects.map((p) => [p.id, p]));
    return allTemplates.map((tpl) => {
      const proj = projById.get(tpl.projectId);
      const sec = resolveSectorProfile(proj?.sectorId, proj?.category);
      return {
        template: tpl,
        projectName: proj?.name || "Proje",
        sectorLabel: sec.label,
        isSameOrSimilarSector:
          sec.id === activeSector.id || sec.groupId === activeSector.groupId,
      };
    });
  }, [allTemplates, allProjects, activeSector]);

  return (
    <div className="space-y-8">
      {/* Editorial Report Header */}
      <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b border-slate-900/[0.08]">
        <div className="space-y-2 max-w-3xl">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
            <span>Tasarım Parmak İzi Hafızası</span>
            <span aria-hidden="true">·</span>
            <span>{activeSector.label}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {SECTOR_CATALOG.length} sektör profili korumalı
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-medium tracking-tight text-[#111318]">
            Tasarım Özgünlük Raporu
          </h1>
          <p className="text-sm text-[#525866] leading-relaxed">
            Aynı veya benzer sektördeki firmalar aynı konuyu işlese bile 6 eksenli
            görsel parmak izi kilidiyle tasarım şablonlarının nasıl ayrıştırıldığını
            canlı verilerle doğrulayın ve firmaları yan yana karşılaştırın.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => runPeerSimulation(1)}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium bg-[#111318] text-white rounded-xl hover:bg-[#1E222B] transition-colors whitespace-nowrap shrink-0"
          >
            <Play className="w-3.5 h-3.5" />
            <span>Canlı Çakışma Testi Çalıştır</span>
          </button>
          <button
            type="button"
            onClick={onNavigateStudio}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium bg-white border border-slate-900/[0.1] text-[#111318] rounded-xl hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            <span>Stüdyoda Üret</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </section>

      {/* 4-Column Quantitative Proof Strip (Single-Elevation, Tabular Numerals) */}
      <section
        aria-label="Özgünlük özet göstergeleri"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
      >
        <div className="bg-white border border-slate-900/[0.08] rounded-2xl p-5 space-y-1.5">
          <p className="text-xs text-[#64748B]">Benzersiz İmza Oranı</p>
          <p className="text-2xl font-semibold text-[#111318] font-mono tabular-nums">
            %{audit.uniquenessRatePct}
          </p>
          <p className="text-xs text-[#525866] tabular-nums">
            {audit.uniqueSignatureCount} / {audit.totalItems} içerik tamamen özgün
          </p>
        </div>

        <div className="bg-white border border-slate-900/[0.08] rounded-2xl p-5 space-y-1.5">
          <p className="text-xs text-[#64748B]">Birebir Tasarım Çakışması</p>
          <div className="flex items-baseline gap-2">
            <p className="text-2xl font-semibold text-[#111318] font-mono tabular-nums">
              {audit.exactDuplicatePairs}
            </p>
            <span
              className={`inline-flex items-center gap-1 text-xs font-medium ${
                audit.exactDuplicatePairs === 0
                  ? "text-[#15803D]"
                  : "text-[#B45309]"
              }`}
            >
              {audit.exactDuplicatePairs === 0 ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Sıfır kopya</span>
                </>
              ) : (
                <>
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>Yenileme önerilir</span>
                </>
              )}
            </span>
          </div>
          <p className="text-xs text-[#525866]">
            3 çift-eksen kilidi çalışma alanı genelinde aktif
          </p>
        </div>

        <div className="bg-white border border-slate-900/[0.08] rounded-2xl p-5 space-y-1.5">
          <p className="text-xs text-[#64748B]">Benzer Sektör İzolasyonu</p>
          <p className="text-2xl font-semibold text-[#111318] font-mono tabular-nums">
            {audit.peerBrandCount > 0
              ? `${audit.peerBrandCount} firma`
              : `${allProjects.length} proje`}
          </p>
          <p className="text-xs text-[#525866] tabular-nums">
            En yakın benzer firma örtüşmesi: {audit.maxPeerOverlap}/6 eksen
          </p>
        </div>

        <div className="bg-white border border-slate-900/[0.08] rounded-2xl p-5 space-y-1.5">
          <p className="text-xs text-[#64748B]">Tasarım Parmak İzi Uzayı</p>
          <p className="text-2xl font-semibold text-[#111318] font-mono tabular-nums">
            {DESIGN_FINGERPRINT_TOTAL_SPACE.toLocaleString("tr-TR")}
          </p>
          <p className="text-xs text-[#525866] tabular-nums">
            6 bağımsız görsel eksen × 8 editoryal varyasyon
          </p>
        </div>
      </section>

      {/* Section 1: Live Same-Sector Peer Company Proof Simulator */}
      <section className="bg-white border border-slate-900/[0.08] rounded-2xl overflow-hidden">
        <div className="p-6 border-b border-slate-900/[0.07] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-lg font-medium text-[#111318]">
              01. Canlı Benzer Firma Çakışma Kanıtı
            </h2>
            <p className="text-xs sm:text-sm text-[#525866]">
              <span className="font-medium text-[#111318]">
                {activeProject.name}
              </span>{" "}
              ile aynı sektörde ({activeSector.label}) ve birebir aynı konu başlığında
              yeni bir firma için tasarım üretildiğinde hafızanın aynı şablonu nasıl
              engellediğini anlık test edin.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => runPeerSimulation(1)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#111318] text-white rounded-xl hover:bg-[#1E222B] transition-colors whitespace-nowrap shrink-0"
            >
              <Fingerprint className="w-3.5 h-3.5" />
              <span>1 Benzer Firma Test Et</span>
            </button>
            <button
              type="button"
              onClick={() => runPeerSimulation(3)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#F5F6F8] border border-slate-900/[0.1] text-[#111318] rounded-xl hover:bg-slate-200/70 transition-colors whitespace-nowrap shrink-0"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>3 Benzer Firma Toplu Kanıt</span>
            </button>
          </div>
        </div>

        {/* Simulation Inputs Row */}
        <div className="px-6 py-4 bg-[#FAFBFD] border-b border-slate-900/[0.06] grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="sim-firm-name"
              className="block text-xs font-medium text-[#525866] mb-1.5"
            >
              Simüle Edilecek Benzer Sektör Firması ({activeSector.label})
            </label>
            <input
              id="sim-firm-name"
              type="text"
              value={simFirmName}
              onChange={(e) => setSimFirmName(e.target.value)}
              placeholder="Örn: Aynı Sektörde İkinci Marka"
              className="w-full px-3.5 py-2 text-xs bg-white border border-slate-900/[0.1] rounded-xl text-[#111318] focus:outline-none focus:border-[#111318]"
            />
          </div>
          <div>
            <label
              htmlFor="sim-topic"
              className="block text-xs font-medium text-[#525866] mb-1.5"
            >
              Birebir Aynı İçerik Konusu / Kampanya Başlığı
            </label>
            <input
              id="sim-topic"
              type="text"
              value={simTopic}
              onChange={(e) => setSimTopic(e.target.value)}
              placeholder="Aynı konuda test edilecek başlık..."
              className="w-full px-3.5 py-2 text-xs bg-white border border-slate-900/[0.1] rounded-xl text-[#111318] focus:outline-none focus:border-[#111318]"
            />
          </div>
        </div>

        {/* Live Proof Comparison Area */}
        <div className="p-6 space-y-6">
          {!latestSimulatedPeer || !liveSimComparison ? (
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-5 py-2">
              <div className="flex items-start gap-4">
                <TemplateWireframePreview fingerprint={activeReferenceFingerprint} />
                <div className="space-y-1">
                  <p className="text-xs text-[#64748B]">
                    Referans Aktif Tasarım · {activeProject.name}
                  </p>
                  <p className="text-sm font-medium text-[#111318]">
                    {activeReferenceFingerprint.labelTr}
                  </p>
                  <p className="text-xs text-[#525866]">
                    Kadraj: {activeReferenceFingerprint.framing} · Yerleşim:{" "}
                    {activeReferenceFingerprint.typographyLayout} · Ton:{" "}
                    {activeReferenceFingerprint.paletteMood}
                  </p>
                  <p className="text-[11px] font-mono text-[#64748B]">
                    İmza kodu: {activeReferenceFingerprint.signatureKey}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => runPeerSimulation(1)}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium bg-[#111318] text-white rounded-xl hover:bg-[#1E222B] transition-colors whitespace-nowrap shrink-0"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Aynı Konuda Benzer Firmayı Test Et</span>
              </button>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Guard Verification Strip */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-900/[0.06]">
                <div className="flex items-center gap-2 text-xs">
                  <ShieldCheck className="w-4 h-4 text-[#15803D] shrink-0" />
                  <span className="font-medium text-[#111318]">
                    Parmak İzi Kanıtı Doğrulandı:
                  </span>
                  <span className="text-[#525866] tabular-nums">
                    6 eksenden{" "}
                    <strong className="text-[#111318]">
                      {liveSimComparison.distinctCount} eksen farklı
                    </strong>{" "}
                    ({liveSimComparison.overlapCount}/6 ortak) ·{" "}
                    {latestSimulatedPeer.checkedBlockedCount} mevcut imza tarandı
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs text-[#525866]">
                  <span className="inline-flex items-center gap-1 text-[#15803D]">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Birebir Kopya Yok</span>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span
                    className={`inline-flex items-center gap-1 ${
                      liveSimComparison.compSurfaceLockPassed
                        ? "text-[#15803D]"
                        : "text-[#B45309]"
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Kompozisyon+Yüzey Ayrık</span>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span
                    className={`inline-flex items-center gap-1 ${
                      liveSimComparison.lightFrameLockPassed
                        ? "text-[#15803D]"
                        : "text-[#B45309]"
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Işık+Kadraj Ayrık</span>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span
                    className={`inline-flex items-center gap-1 ${
                      liveSimComparison.layoutPaletteLockPassed
                        ? "text-[#15803D]"
                        : "text-[#B45309]"
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Düzen+Palet Ayrık</span>
                  </span>
                </div>
              </div>

              {/* Side-by-Side Wireframe & 6-Axis Table */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className="flex items-start gap-4 pb-4 lg:pb-0 lg:pr-5 border-b lg:border-b-0 lg:border-r border-slate-900/[0.07]">
                  <TemplateWireframePreview fingerprint={activeReferenceFingerprint} />
                  <div className="min-w-0 space-y-1">
                    <p className="text-xs text-[#64748B]">
                      Firma A (Mevcut Marka) · {activeSector.label}
                    </p>
                    <p className="text-sm font-semibold text-[#111318] truncate">
                      {activeProject.name}
                    </p>
                    <p className="text-xs text-[#525866] line-clamp-2">
                      {activeLatestContent?.title || activeReferenceFingerprint.labelTr}
                    </p>
                    <p className="text-[11px] font-mono text-[#64748B] truncate">
                      {activeReferenceFingerprint.signatureKey}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-4">
                  <TemplateWireframePreview
                    fingerprint={latestSimulatedPeer.fingerprint}
                  />
                  <div className="min-w-0 space-y-1">
                    <p className="text-xs text-[#15803D] font-medium">
                      Firma B (Yeni Tahsis Edilen) · {latestSimulatedPeer.createdAt}
                    </p>
                    <p className="text-sm font-semibold text-[#111318] truncate">
                      {latestSimulatedPeer.firmName}
                    </p>
                    <p className="text-xs text-[#525866] line-clamp-2">
                      Konu: {latestSimulatedPeer.topic}
                    </p>
                    <p className="text-[11px] font-mono text-[#64748B] truncate">
                      {latestSimulatedPeer.fingerprint.signatureKey}
                    </p>
                  </div>
                </div>
              </div>

              {/* 6-Axis Comparison Matrix */}
              <div className="overflow-x-auto border-t border-slate-900/[0.07]">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-900/[0.07] text-[#64748B]">
                      <th className="py-2.5 pr-4 font-medium">Görsel Eksen</th>
                      <th className="py-2.5 px-4 font-medium">{activeProject.name}</th>
                      <th className="py-2.5 px-4 font-medium">
                        {latestSimulatedPeer.firmName}
                      </th>
                      <th className="py-2.5 pl-4 font-medium text-right">Durum</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-900/[0.05]">
                    {liveSimComparison.axisDiffs.map((axis) => (
                      <tr key={axis.key} className="hover:bg-slate-50/70">
                        <td className="py-2.5 pr-4 font-medium text-[#525866] whitespace-nowrap">
                          {axis.labelTr}
                        </td>
                        <td className="py-2.5 px-4 text-[#111318]">{axis.valueA}</td>
                        <td className="py-2.5 px-4 text-[#111318] font-medium">
                          {axis.valueB}
                        </td>
                        <td className="py-2.5 pl-4 text-right whitespace-nowrap">
                          {axis.isDifferent ? (
                            <span className="inline-flex items-center gap-1 text-[#15803D] font-medium">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Ayrıştırıldı</span>
                            </span>
                          ) : (
                            <span className="text-[#B45309] font-medium">
                              Ortak Eksen
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Multi-run Proof History */}
              {simulatedPeers.length > 1 && (
                <div className="pt-4 border-t border-slate-900/[0.07] space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-medium text-[#111318] tabular-nums">
                      Aynı Sektörde Ardışık Test Geçmişi ({simulatedPeers.length} firma ·{" "}
                      {new Set(simulatedPeers.map((s) => s.fingerprint.signatureKey)).size}{" "}
                      farklı şablon)
                    </p>
                    <button
                      type="button"
                      onClick={() => setSimulatedPeers([])}
                      className="text-xs text-[#64748B] hover:text-[#111318] transition-colors"
                    >
                      Test geçmişini temizle
                    </button>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                    {simulatedPeers.map((sim) => {
                      const cmp = compareTwoDesignFingerprints(
                        activeReferenceFingerprint,
                        sim.fingerprint
                      );
                      return (
                        <div
                          key={sim.id}
                          className="flex items-start gap-3 p-3 rounded-xl bg-[#FAFBFD] border border-slate-900/[0.06]"
                        >
                          <TemplateWireframePreview
                            fingerprint={sim.fingerprint}
                            size="sm"
                          />
                          <div className="min-w-0 space-y-0.5">
                            <p className="text-xs font-medium text-[#111318] truncate">
                              {sim.firmName}
                            </p>
                            <p className="text-[11px] text-[#525866] line-clamp-1">
                              {sim.fingerprint.composition} · {sim.fingerprint.surface}
                            </p>
                            <p className="text-[11px] text-[#15803D] font-mono tabular-nums">
                              {cmp.distinctCount}/6 eksen farklı
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Collapsible Real Gemini Prompt Guard Proof */}
          <div className="pt-4 border-t border-slate-900/[0.07]">
            <button
              type="button"
              onClick={() => setShowPromptProof((v) => !v)}
              className="flex items-center justify-between w-full text-left text-xs font-medium text-[#525866] hover:text-[#111318] transition-colors"
            >
              <span>
                Üretim anında yapay zekaya enjekte edilen gerçek yasaklı tasarım
                talimatını incele
              </span>
              {showPromptProof ? (
                <ChevronUp className="w-4 h-4 shrink-0" />
              ) : (
                <ChevronDown className="w-4 h-4 shrink-0" />
              )}
            </button>

            {showPromptProof && (
              <div className="mt-3 space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] text-[#64748B]">
                    Reels Stüdyosu, Kampanya Motoru ve Görsel Üretim API rotalarına
                    otomatik eklenen koruma bloğu:
                  </p>
                  <button
                    type="button"
                    onClick={handleCopyPromptProof}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#111318] hover:underline"
                  >
                    <Copy className="w-3 h-3" />
                    <span>{copiedPrompt ? "Kopyalandı" : "Talimatı Kopyala"}</span>
                  </button>
                </div>
                <pre className="p-4 rounded-xl bg-[#111318] text-[#E2E8F0] text-[11px] font-mono leading-relaxed overflow-x-auto whitespace-pre-wrap">
                  {livePromptProofText}
                </pre>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Section 2: Comparative Table Across Real Projects & Peer Sectors */}
      <section className="bg-white border border-slate-900/[0.08] rounded-2xl overflow-hidden">
        <div className="p-6 border-b border-slate-900/[0.07] space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="space-y-1">
              <h2 className="text-lg font-medium text-[#111318]">
                02. Firmalar Arası İçerik Tasarım Şablonu Karşılaştırması
              </h2>
              <p className="text-xs sm:text-sm text-[#525866]">
                Kayıtlı projelerinizdeki tüm içeriklerin 6 eksenli tasarım imzalarını
                karşılaştırın. İki satır seçerek yan yana eksen analizi açabilir veya
                tek tıkla yeni özgün imza atayabilirsiniz.
              </p>
            </div>

            {/* Interactive Scope Segmented Control */}
            <div className="flex items-center gap-1 p-1 bg-[#F1F3F6] rounded-xl self-start lg:self-auto shrink-0">
              <button
                type="button"
                onClick={() => setScope("all")}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                  scope === "all"
                    ? "bg-white text-[#111318] shadow-xs"
                    : "text-[#525866] hover:text-[#111318]"
                }`}
              >
                Tüm Projeler ({audit.rows.length})
              </button>
              <button
                type="button"
                onClick={() => setScope("sector")}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                  scope === "sector"
                    ? "bg-white text-[#111318] shadow-xs"
                    : "text-[#525866] hover:text-[#111318]"
                }`}
              >
                Aktif Sektör Kümesi (
                {audit.rows.filter((r) => r.isPeerSectorMatch).length})
              </button>
            </div>
          </div>

          {/* Search & Filters */}
          <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Marka, içerik başlığı, kompozisyon veya yüzey dokusu ara..."
                className="w-full pl-9 pr-3.5 py-2 text-xs bg-[#FAFBFD] border border-slate-900/[0.09] rounded-xl text-[#111318] focus:outline-none focus:border-[#111318]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1.5 text-xs text-[#64748B]">
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <select
                  aria-label="Sektör filtresi"
                  value={selectedSectorFilter}
                  onChange={(e) => setSelectedSectorFilter(e.target.value)}
                  className="px-3 py-2 text-xs bg-white border border-slate-900/[0.09] rounded-xl text-[#111318] focus:outline-none focus:border-[#111318]"
                >
                  <option value="all">Tüm Sektörler</option>
                  {availableSectors.map((sec) => (
                    <option key={sec.id} value={sec.id}>
                      {sec.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-1 p-1 bg-[#F1F3F6] rounded-xl">
                {(["all", "reels", "carousel", "post"] as const).map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => setFormatFilter(fmt)}
                    className={`px-2.5 py-1 text-[11px] font-medium rounded-lg transition-colors whitespace-nowrap ${
                      formatFilter === fmt
                        ? "bg-white text-[#111318] shadow-xs"
                        : "text-[#525866] hover:text-[#111318]"
                    }`}
                  >
                    {fmt === "all" ? "Tümü" : FORMAT_LABELS[fmt]}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Selected Two-Item Side-by-Side Diff Bar */}
        {comparedRows.length === 2 && pairComparison && (
          <div className="px-6 py-5 bg-[#FAFBFD] border-b border-slate-900/[0.07] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs text-[#525866]">
                <span className="font-semibold text-[#111318]">
                  Yan Yana Şablon Karşılaştırması:
                </span>{" "}
                {comparedRows[0].projectName} vs {comparedRows[1].projectName}
              </div>
              <div className="flex items-center gap-3 text-xs tabular-nums">
                <span
                  className={`inline-flex items-center gap-1 font-medium ${
                    pairComparison.allGuardsPassed
                      ? "text-[#15803D]"
                      : "text-[#B45309]"
                  }`}
                >
                  {pairComparison.allGuardsPassed ? (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  ) : (
                    <AlertTriangle className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {pairComparison.distinctCount}/6 eksen farklı (
                    {pairComparison.overlapCount} ortak)
                  </span>
                </span>
                {compareIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setCompareIds([])}
                    className="text-[#64748B] hover:text-[#111318] underline"
                  >
                    Seçimi sıfırla
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {comparedRows.map((row, idx) => (
                <div
                  key={row.contentId}
                  className="flex items-start gap-3.5 p-3.5 bg-white border border-slate-900/[0.07] rounded-xl"
                >
                  <TemplateWireframePreview fingerprint={row.fingerprint} size="sm" />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-2 text-[11px] text-[#64748B]">
                      <span className="font-medium text-[#111318]">
                        {idx === 0 ? "Şablon A" : "Şablon B"}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">{row.projectName}</span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">{row.sectorLabel}</span>
                    </div>
                    <p className="text-xs font-medium text-[#111318] truncate">
                      {row.title}
                    </p>
                    <p className="text-[11px] text-[#525866] leading-relaxed">
                      {row.fingerprint.composition} · {row.fingerprint.lighting} ·{" "}
                      {row.fingerprint.surface} · {row.fingerprint.framing}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-[11px]">
              {pairComparison.axisDiffs.map((axis) => (
                <div
                  key={axis.key}
                  className="p-2.5 rounded-xl bg-white border border-slate-900/[0.06] space-y-1"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[#64748B] truncate">{axis.labelTr}</span>
                    <span
                      className={`font-medium shrink-0 ${
                        axis.isDifferent ? "text-[#15803D]" : "text-[#B45309]"
                      }`}
                    >
                      {axis.isDifferent ? "Farklı" : "Aynı"}
                    </span>
                  </div>
                  <p className="text-[#111318] truncate" title={axis.valueA}>
                    A: {axis.valueA}
                  </p>
                  <p className="text-[#525866] truncate" title={axis.valueB}>
                    B: {axis.valueB}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* High-Density Comparison Table */}
        {filteredRows.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm font-medium text-[#111318]">
              Seçili filtreye uygun içerik tasarımı bulunamadı.
            </p>
            <p className="text-xs text-[#64748B]">
              Filtreleri temizleyebilir veya Stüdyo üzerinden yeni bir özgün içerik
              üretebilirsiniz.
            </p>
            <div className="flex items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setScope("all");
                  setSelectedSectorFilter("all");
                  setFormatFilter("all");
                  setSearchQuery("");
                }}
                className="px-3.5 py-2 text-xs font-medium bg-[#F5F6F8] text-[#111318] rounded-xl hover:bg-slate-200/70 transition-colors"
              >
                Filtreleri Temizle
              </button>
              <button
                type="button"
                onClick={onNavigateStudio}
                className="px-3.5 py-2 text-xs font-medium bg-[#111318] text-white rounded-xl hover:bg-[#1E222B] transition-colors"
              >
                Yeni İçerik Üret
              </button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-900/[0.07] text-[#64748B] bg-white">
                  <th className="py-3 pl-6 pr-3 font-medium">Firma &amp; İçerik</th>
                  <th className="py-3 px-3 font-medium">Kompozisyon &amp; Kadraj</th>
                  <th className="py-3 px-3 font-medium">Işık &amp; Yüzey</th>
                  <th className="py-3 px-3 font-medium">Tipografi &amp; Ton</th>
                  <th className="py-3 px-3 font-medium text-right">
                    Benzer Firma Örtüşmesi
                  </th>
                  <th className="py-3 pl-3 pr-6 font-medium text-right">İşlem</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-900/[0.06]">
                {filteredRows.map((row) => {
                  const isSelectedForCompare = compareIds.includes(row.contentId);
                  const isRotating = rotatingContentId === row.contentId;
                  return (
                    <tr
                      key={row.contentId}
                      className={`transition-colors ${
                        isSelectedForCompare
                          ? "bg-[#F4F7FC]"
                          : "hover:bg-slate-50/70"
                      }`}
                    >
                      <td className="py-3.5 pl-6 pr-3 align-top">
                        <div className="flex items-start gap-3 min-w-[240px]">
                          <TemplateWireframePreview
                            fingerprint={row.fingerprint}
                            size="sm"
                          />
                          <div className="min-w-0 space-y-0.5">
                            <button
                              type="button"
                              onClick={() => onSelectProject(row.projectId)}
                              className="text-left text-xs font-semibold text-[#111318] hover:underline truncate block max-w-[210px]"
                            >
                              {row.projectName}
                            </button>
                            <p className="text-xs text-[#334155] line-clamp-1 max-w-[230px]">
                              {row.title}
                            </p>
                            <p className="text-[11px] text-[#64748B]">
                              {row.sectorLabel} · {FORMAT_LABELS[row.format]} ·{" "}
                              {row.isPersistedExplicitly
                                ? "Kayıtlı İmza"
                                : "Korumalı İmza"}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-3 align-top min-w-[175px]">
                        <p className="font-medium text-[#111318]">
                          {row.fingerprint.composition}
                        </p>
                        <p className="text-[11px] text-[#64748B] mt-0.5">
                          {row.fingerprint.framing}
                        </p>
                      </td>

                      <td className="py-3.5 px-3 align-top min-w-[175px]">
                        <p className="font-medium text-[#111318]">
                          {row.fingerprint.lighting}
                        </p>
                        <p className="text-[11px] text-[#64748B] mt-0.5">
                          {row.fingerprint.surface}
                        </p>
                      </td>

                      <td className="py-3.5 px-3 align-top min-w-[175px]">
                        <p className="font-medium text-[#111318]">
                          {row.fingerprint.typographyLayout}
                        </p>
                        <p className="text-[11px] text-[#64748B] mt-0.5">
                          {row.fingerprint.paletteMood}
                        </p>
                      </td>

                      <td className="py-3.5 px-3 align-top text-right whitespace-nowrap">
                        {row.hasExactDuplicate ? (
                          <span className="inline-flex items-center gap-1 text-[#B45309] font-medium font-mono tabular-nums">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            <span>Çakışma</span>
                          </span>
                        ) : row.closestPeerProjectName ? (
                          <div>
                            <span
                              className={`font-mono font-medium tabular-nums ${
                                row.closestPeerOverlap <= 2
                                  ? "text-[#15803D]"
                                  : "text-[#B45309]"
                              }`}
                            >
                              {row.closestPeerOverlap}/6 eksen
                            </span>
                            <p className="text-[11px] text-[#64748B] max-w-[140px] truncate ml-auto">
                              En yakın: {row.closestPeerProjectName}
                            </p>
                          </div>
                        ) : (
                          <span className="text-[#15803D] font-mono tabular-nums">
                            0/6 · Tekil
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 pl-3 pr-6 align-top text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleToggleCompare(row.contentId)}
                            className={`px-2.5 py-1.5 text-[11px] font-medium rounded-lg border transition-colors whitespace-nowrap ${
                              isSelectedForCompare
                                ? "bg-[#111318] text-white border-[#111318]"
                                : "bg-white text-[#111318] border-slate-900/[0.1] hover:bg-slate-50"
                            }`}
                          >
                            {isSelectedForCompare ? "Seçildi" : "Kıyasla"}
                          </button>
                          <button
                            type="button"
                            disabled={isRotating || row.status === "published"}
                            onClick={() => handleRotateRowFingerprint(row)}
                            title={
                              row.status === "published"
                                ? "Yayınlanan içeriklerin tasarım imzası kilitlidir"
                                : "Mevcut tüm imzalardan ayrışan yeni özgün tasarım ata"
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium rounded-lg bg-[#F5F6F8] text-[#111318] hover:bg-slate-200/70 disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
                          >
                            <RefreshCw
                              className={`w-3 h-3 ${isRotating ? "animate-spin" : ""}`}
                            />
                            <span>Yenile</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Section 3: Brand Template Comparison + 6-Axis Spread */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Saved Brand Templates Across Firms */}
        <div className="xl:col-span-7 bg-white border border-slate-900/[0.08] rounded-2xl overflow-hidden">
          <div className="p-6 border-b border-slate-900/[0.07]">
            <h2 className="text-lg font-medium text-[#111318]">
              03. Firma Marka Şablonları Karşılaştırması
            </h2>
            <p className="text-xs text-[#525866] mt-1">
              Projelerin onaylı renk, tipografi, logo konumu ve düzen şablonlarının
              birbirinden nasıl ayrıştığını inceleyin.
            </p>
          </div>

          {peerTemplates.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#64748B]">
              Henüz kayıtlı marka şablonu bulunmuyor. Onay &amp; Şablonlar
              sekmesinden yeni şablon ekleyebilirsiniz.
            </div>
          ) : (
            <div className="divide-y divide-slate-900/[0.06]">
              {peerTemplates.map(({ template, projectName, sectorLabel }) => (
                <div
                  key={template.id}
                  className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/60 transition-colors"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div
                      className="w-11 h-11 rounded-xl border border-slate-900/10 shrink-0 flex flex-col items-center justify-center gap-1"
                      style={{ backgroundColor: template.surfaceColor || "#F5F6F8" }}
                      aria-hidden="true"
                    >
                      <span
                        className="w-5 h-1.5 rounded-full"
                        style={{ backgroundColor: template.primaryColor || "#111318" }}
                      />
                      <span
                        className="w-3.5 h-1 rounded-full opacity-60"
                        style={{ backgroundColor: template.textColor || "#111318" }}
                      />
                    </div>
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-xs font-semibold text-[#111318] truncate">
                        {template.name}
                      </p>
                      <p className="text-[11px] text-[#64748B]">
                        {projectName} · {sectorLabel} ·{" "}
                        {TEMPLATE_FORMAT_LABELS[template.format]}
                      </p>
                      <p className="text-[11px] text-[#525866]">
                        Tipografi: {template.typographyStyle} · Düzen:{" "}
                        {template.layoutStyle}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0 text-[11px] font-mono text-[#64748B] tabular-nums">
                    <span>Logo: {template.logoPosition}</span>
                    <span aria-hidden="true">·</span>
                    <span>{template.approvalCount} onay</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 6-Axis Diversity Distribution */}
        <div className="xl:col-span-5 bg-white border border-slate-900/[0.08] rounded-2xl overflow-hidden">
          <div className="p-6 border-b border-slate-900/[0.07]">
            <h2 className="text-lg font-medium text-[#111318]">
              04. 6 Eksenli Çeşitlilik Dağılımı
            </h2>
            <p className="text-xs text-[#525866] mt-1">
              Üretim hafızasının tek bir görsel kalıba sıkışmadan eksenlere nasıl
              yayıldığını gösterir.
            </p>
          </div>

          <div className="divide-y divide-slate-900/[0.06]">
            {audit.axisSpread.map((axis) => {
              const coveragePct = Math.round(
                (axis.usedVariants / axis.totalVariants) * 100
              );
              const def = DESIGN_AXIS_DEFINITIONS.find(
                (d) => d.key === axis.axisKey
              );
              return (
                <div key={axis.axisKey} className="px-6 py-4 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-[#111318]">
                      {def?.labelTr || axis.labelTr}
                    </span>
                    <span className="font-mono text-[11px] text-[#525866] tabular-nums">
                      {axis.usedVariants}/{axis.totalVariants} varyasyon (%{coveragePct})
                    </span>
                  </div>

                  <div className="h-1.5 w-full bg-[#EEF0F4] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#111318] rounded-full transition-all duration-300"
                      style={{ width: `${Math.max(coveragePct, 6)}%` }}
                    />
                  </div>

                  {axis.topEntries.length > 0 && (
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#64748B]">
                      {axis.topEntries.slice(0, 3).map((entry) => (
                        <span key={entry.label} className="tabular-nums">
                          {entry.label}{" "}
                          <span className="font-mono text-[#111318]">
                            ({entry.count})
                          </span>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
