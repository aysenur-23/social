"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowRight,
  Check,
  CheckSquare,
  Clock,
  Copy,
  ExternalLink,
  Film,
  Globe,
  Layers,
  Loader2,
  Mic,
  Save,
  Sparkles,
  Square,
} from "lucide-react";
import {
  buildContentItemFromCampaignPiece,
  generateCampaignPack,
  type CampaignGoalKey,
  type CampaignPackItem,
  type CampaignPackResult,
} from "@/lib/services/campaign-pack-client";
import { safeExternalHref } from "@/lib/services/brand-dna-client";
import type {
  ContentItem,
  DesignFingerprint,
  Project,
  QualityAuditReport,
  WeeklyRecommendation,
} from "@/lib/types";
import { resolveSectorProfile } from "@/lib/sector-catalog";
import {
  allocateUniqueCampaignFingerprints,
  sanitizeDesignFingerprintForFirestore,
} from "@/lib/design-fingerprint";
import DraftQualityScorePanel from "./DraftQualityScorePanel";
import SectorSelector from "./SectorSelector";
import DesignFingerprintBadge from "./DesignFingerprintBadge";

interface CampaignEngineModuleProps {
  activeProject: Project;
  allProjects: Project[];
  allContents: ContentItem[];
  initialUrl?: string;
  onClearInitialUrl: () => void;
  onUpdateProjectSector: (sectorId: string, category: string) => Promise<void>;
  onSaveBatchToQueue: (
    items: Omit<ContentItem, "id" | "ownerId" | "createdAt" | "updatedAt">[]
  ) => Promise<number>;
  onOpenInReelsStudio: (url: string, rec: WeeklyRecommendation) => void;
  onNavigateApproval: () => void;
}

const PIECE_COUNT_OPTIONS: {
  count: 3 | 4 | 5;
  label: string;
  breakdown: string;
}[] = [
  { count: 3, label: "3 Parça", breakdown: "2 Reels + 1 Karusel" },
  { count: 4, label: "4 Parça", breakdown: "2 Reels + 2 Karusel" },
  { count: 5, label: "5 Parça", breakdown: "3 Reels + 2 Karusel" },
];

const GOAL_OPTIONS: { key: CampaignGoalKey; label: string }[] = [
  { key: "launch_awareness", label: "Ürün Lansmanı ve Farkındalık" },
  { key: "traffic_trial", label: "Site Trafiği ve Ücretsiz Deneme" },
  { key: "problem_solution", label: "Sorun-Çözüm ve Yüksek Kaydetme" },
  { key: "feature_comparison", label: "Özellik Kanıtı ve Karşılaştırma" },
];

export default function CampaignEngineModule({
  activeProject,
  allProjects,
  allContents,
  initialUrl = "",
  onClearInitialUrl,
  onUpdateProjectSector,
  onSaveBatchToQueue,
  onOpenInReelsStudio,
  onNavigateApproval,
}: CampaignEngineModuleProps) {
  const [urlInput, setUrlInput] = useState(
    initialUrl || activeProject.websiteUrl || ""
  );
  const [pieceCount, setPieceCount] = useState<3 | 4 | 5>(4);
  const [campaignGoal, setCampaignGoal] =
    useState<CampaignGoalKey>("launch_awareness");
  const [extraNotes, setExtraNotes] = useState("");
  const [fingerprintNonce, setFingerprintNonce] = useState(0);

  const [generating, setGenerating] = useState(false);
  const [savingBatch, setSavingBatch] = useState(false);
  const [savingSingleId, setSavingSingleId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [pack, setPack] = useState<CampaignPackResult | null>(null);
  const [items, setItems] = useState<CampaignPackItem[]>([]);
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});
  const [savedIds, setSavedIds] = useState<Record<string, boolean>>({});
  const [qualityAudits, setQualityAudits] = useState<
    Record<string, QualityAuditReport>
  >({});
  const [pieceFingerprints, setPieceFingerprints] = useState<
    Record<string, DesignFingerprint>
  >({});
  const [activeLocalId, setActiveLocalId] = useState<string>("");

  const sectorProfile = useMemo(
    () => resolveSectorProfile(activeProject.sectorId, activeProject.category),
    [activeProject.sectorId, activeProject.category]
  );

  const plannedPackAllocation = useMemo(
    () =>
      allocateUniqueCampaignFingerprints({
        count: pieceCount,
        activeProject,
        allProjects,
        allContents,
        topicSeed: `${campaignGoal}_${urlInput.slice(0, 40)}_v${fingerprintNonce}`,
      }),
    [
      pieceCount,
      activeProject,
      allProjects,
      allContents,
      campaignGoal,
      urlInput,
      fingerprintNonce,
    ]
  );

  const forbiddenDesignSummaries = useMemo(
    () => [
      ...plannedPackAllocation.registry.peerSectorFingerprints
        .slice(0, 8)
        .map((fp) => `${fp.labelTr} (${fp.framing} · ${fp.typographyLayout})`),
      ...plannedPackAllocation.registry.sameProjectFingerprints
        .slice(0, 4)
        .map((fp) => `${fp.labelTr} (${fp.framing})`),
    ],
    [plannedPackAllocation.registry]
  );

  const activeItem = useMemo(() => {
    if (items.length === 0) return null;
    return items.find((i) => i.localId === activeLocalId) || items[0];
  }, [items, activeLocalId]);

  const selectedUnsavedItems = useMemo(
    () =>
      items.filter(
        (item) => selectedIds[item.localId] && !savedIds[item.localId]
      ),
    [items, selectedIds, savedIds]
  );

  const savedCount = useMemo(
    () => items.filter((item) => savedIds[item.localId]).length,
    [items, savedIds]
  );

  const reelsCount = useMemo(
    () => items.filter((i) => i.type === "reels").length,
    [items]
  );
  const carouselCount = useMemo(
    () => items.filter((i) => i.type === "carousel").length,
    [items]
  );

  const handleGenerate = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const targetUrl = urlInput.trim();
    if (!targetUrl) {
      setError("Lütfen kampanya üretmek için geçerli bir proje URL'si girin.");
      return;
    }

    setGenerating(true);
    setError(null);
    setNotice(null);

    try {
      const assignedList = plannedPackAllocation.fingerprints;
      const result = await generateCampaignPack({
        url: targetUrl,
        project: activeProject,
        pieceCount,
        campaignGoal,
        extraNotes,
        sectorId: sectorProfile.id,
        assignedFingerprints: assignedList,
        forbiddenDesignSummaries,
      });

      setPack(result);
      setItems(result.items);
      setUrlInput(result.url);

      const initialSelection: Record<string, boolean> = {};
      const fpMap: Record<string, DesignFingerprint> = {};
      result.items.forEach((item, idx) => {
        initialSelection[item.localId] = true;
        if (assignedList[idx]) {
          fpMap[item.localId] = assignedList[idx];
        }
      });
      setSelectedIds(initialSelection);
      setSavedIds({});
      setQualityAudits({});
      setPieceFingerprints(fpMap);
      setActiveLocalId(result.items[0]?.localId || "");
      if (initialUrl) onClearInitialUrl();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Kampanya paketi üretilirken bir hata oluştu."
      );
    } finally {
      setGenerating(false);
    }
  };

  const toggleItemSelected = (localId: string) => {
    setSelectedIds((prev) => ({
      ...prev,
      [localId]: !prev[localId],
    }));
  };

  const toggleSelectAll = () => {
    const unsaved = items.filter((i) => !savedIds[i.localId]);
    const allSelected =
      unsaved.length > 0 && unsaved.every((i) => selectedIds[i.localId]);
    const next: Record<string, boolean> = { ...selectedIds };
    for (const item of unsaved) {
      next[item.localId] = !allSelected;
    }
    setSelectedIds(next);
  };

  const updateActiveItemField = (
    localId: string,
    field: "title" | "hook" | "bestTimeSlot",
    value: string
  ) => {
    setItems((prev) =>
      prev.map((item) =>
        item.localId === localId ? { ...item, [field]: value } : item
      )
    );
  };

  const handleSaveSelectedBatch = async () => {
    if (selectedUnsavedItems.length === 0) return;
    setSavingBatch(true);
    setError(null);
    setNotice(null);
    try {
      const payloads = selectedUnsavedItems.map((piece) => {
        const base = buildContentItemFromCampaignPiece(
          piece,
          activeProject.id,
          pack?.campaignTitle
        );
        const audit = qualityAudits[piece.localId];
        const sig = sanitizeDesignFingerprintForFirestore(
          pieceFingerprints[piece.localId]
        );
        return {
          ...base,
          ...(audit ? { qualityAudit: audit } : {}),
          ...(sig ? { designSignature: sig } : {}),
        };
      });
      const count = await onSaveBatchToQueue(payloads);
      const nextSaved: Record<string, boolean> = { ...savedIds };
      for (const piece of selectedUnsavedItems) {
        nextSaved[piece.localId] = true;
      }
      setSavedIds(nextSaved);
      setFingerprintNonce((n) => n + 1);
      setNotice(
        `${count} kampanya taslağı özgün tasarım imzalarıyla manuel onay kuyruğuna kaydedildi. Onay & Marka Şablonları sekmesinden inceleyip takvime alabilirsiniz.`
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Taslaklar onay kuyruğuna kaydedilemedi."
      );
    } finally {
      setSavingBatch(false);
    }
  };

  const handleSaveSinglePiece = async (piece: CampaignPackItem) => {
    if (savedIds[piece.localId]) return;
    setSavingSingleId(piece.localId);
    setError(null);
    setNotice(null);
    try {
      const basePayload = buildContentItemFromCampaignPiece(
        piece,
        activeProject.id,
        pack?.campaignTitle
      );
      const audit = qualityAudits[piece.localId];
      const sig = sanitizeDesignFingerprintForFirestore(
        pieceFingerprints[piece.localId]
      );
      await onSaveBatchToQueue([
        {
          ...basePayload,
          ...(audit ? { qualityAudit: audit } : {}),
          ...(sig ? { designSignature: sig } : {}),
        },
      ]);
      setSavedIds((prev) => ({ ...prev, [piece.localId]: true }));
      setNotice(`"${piece.title}" özgün tasarım imzasıyla onay kuyruğuna kaydedildi.`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Taslak onay kuyruğuna kaydedilemedi."
      );
    } finally {
      setSavingSingleId(null);
    }
  };

  const handleOpenStudio = (piece: CampaignPackItem) => {
    const rec: WeeklyRecommendation = {
      id: `camp_${piece.localId}`,
      title: piece.title,
      format: piece.type,
      hookIdea: piece.hook,
      hookType: piece.hookType,
      rationale: piece.algorithmRationale,
      targetGoal: GOAL_OPTIONS.find((g) => g.key === campaignGoal)?.label || "",
      suggestedSlot: piece.bestTimeSlot,
    };
    onOpenInReelsStudio(pack?.url || urlInput, rec);
  };

  const handleCopyCaption = (piece: CampaignPackItem) => {
    const fullText = `${piece.caption}\n\n${piece.hashtags.join(" ")}`;
    navigator.clipboard?.writeText(fullText);
    setNotice("Açıklama metni ve etiket seti panoya kopyalandı.");
  };

  const packHref = safeExternalHref(pack?.url);

  return (
    <div className="space-y-10">
      {/* Editorial Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-900/[0.07]">
        <div className="space-y-1">
          <p className="text-[11px] font-mono text-[#64748B]">
            {activeProject.name} · {activeProject.instagramHandle} · Çoklu Format Kampanya Paketi
          </p>
          <h1 className="font-display text-3xl sm:text-[40px] font-normal tracking-[-0.025em] leading-[1.08] text-[#111318]">
            Kampanya Üretim Motoru
          </h1>
          <p className="text-sm text-[#525866] max-w-2xl">
            Tek bir proje bağlantısından, projenin Marka DNA&apos;sı ve kazanan kanca hafızasıyla
            eşleşen 3–5 parçalık Reels ve Karusel gönderi paketini tek seferde oluşturun.
          </p>
        </div>

        {savedCount > 0 && (
          <button
            type="button"
            onClick={onNavigateApproval}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-white border border-slate-900/[0.07] text-[#111318] rounded-lg hover:bg-[#F1F3F5] transition-colors whitespace-nowrap shrink-0"
          >
            <span>Onay Kuyruğuna Git ({savedCount})</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Campaign Input Control Surface */}
      <section
        aria-label="Kampanya paketi parametreleri"
        className="studio-glass rounded-3xl overflow-hidden"
      >
        <form onSubmit={handleGenerate} className="p-5 sm:p-6 space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
            {/* Project URL Input */}
            <div className="lg:col-span-5 space-y-1.5">
              <label
                htmlFor="campaign-url-input"
                className="block text-xs font-medium text-[#111318]"
              >
                Proje veya Ürün Web Bağlantısı
              </label>
              <div className="relative">
                <Globe className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="campaign-url-input"
                  type="text"
                  value={urlInput}
                  onChange={(e) => {
                    setUrlInput(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="https://projeniz.com"
                  className="w-full bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg pl-9 pr-3 py-2.5 text-sm text-[#111318] placeholder:text-[#64748B] focus:outline-none focus:border-[#09090B] transition-colors"
                />
              </div>
            </div>

            {/* Piece Count Selector (3, 4, or 5) */}
            <div className="lg:col-span-4 space-y-1.5">
              <span className="block text-xs font-medium text-[#111318]">
                Paket Boyutu ve Format Dengesi
              </span>
              <div
                role="group"
                aria-label="Parça sayısı"
                className="grid grid-cols-3 gap-1 p-1 bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg"
              >
                {PIECE_COUNT_OPTIONS.map((opt) => {
                  const active = pieceCount === opt.count;
                  return (
                    <button
                      key={opt.count}
                      type="button"
                      onClick={() => setPieceCount(opt.count)}
                      className={`px-2 py-1.5 rounded-md text-center transition-colors whitespace-nowrap ${
                        active
                          ? "bg-[#09090B] text-white"
                          : "text-[#525866] hover:text-[#111318]"
                      }`}
                    >
                      <span className="block text-xs font-medium tabular-nums">
                        {opt.label}
                      </span>
                      <span
                        className={`block text-[10px] font-mono ${
                          active ? "text-white/75" : "text-[#64748B]"
                        }`}
                      >
                        {opt.breakdown}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Primary Generate CTA */}
            <div className="lg:col-span-3">
              <button
                type="submit"
                disabled={generating}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-medium bg-[#111318] text-white rounded-xl shadow-[0_6px_16px_-6px_rgba(15,23,42,0.3)] hover:bg-[#1E1E22] disabled:opacity-60 transition-colors whitespace-nowrap"
              >
                {generating ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Paket Üretiliyor...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>Kampanya Paketini Üret</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Secondary Row: Campaign Goal + Optional Creative Focus */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-4 border-t border-slate-900/[0.07]">
            <div className="lg:col-span-5 space-y-1.5">
              <label
                htmlFor="campaign-goal-select"
                className="block text-xs font-medium text-[#111318]"
              >
                Kampanya Hedefi
              </label>
              <select
                id="campaign-goal-select"
                value={campaignGoal}
                onChange={(e) =>
                  setCampaignGoal(e.target.value as CampaignGoalKey)
                }
                className="w-full bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg px-3 py-2 text-xs text-[#111318] focus:outline-none focus:border-[#09090B]"
              >
                {GOAL_OPTIONS.map((g) => (
                  <option key={g.key} value={g.key}>
                    {g.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-7 space-y-1.5">
              <label
                htmlFor="campaign-extra-notes"
                className="block text-xs font-medium text-[#111318]"
              >
                Özel Odak veya Teklif Notu (İsteğe Bağlı)
              </label>
              <input
                id="campaign-extra-notes"
                type="text"
                value={extraNotes}
                onChange={(e) => setExtraNotes(e.target.value)}
                maxLength={400}
                placeholder="Örn. 14 gün ücretsiz deneme vurgusu yap, kurucuların zaman kaybına odaklan..."
                className="w-full bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg px-3 py-2 text-xs text-[#111318] placeholder:text-[#64748B] focus:outline-none focus:border-[#09090B]"
              />
            </div>
          </div>
          {/* Sector Selector + Unique Multi-Piece Fingerprint Guard */}
          <div className="pt-4 border-t border-slate-900/[0.07] space-y-4">
            <SectorSelector
              sectorId={activeProject.sectorId}
              category={activeProject.category}
              variant="compact"
              label="Kampanya Sektörü ve Öneri Kütüphanesi"
              helperText="Sektöre özel kanca kalıpları seçilir ve benzer sektördeki diğer firmaların tasarım parmak izleri otomatik engellenir."
              onChange={async (sel) => {
                await onUpdateProjectSector(sel.sectorId, sel.category);
                setFingerprintNonce((n) => n + 1);
                setNotice(
                  `Sektör "${sel.category}" olarak güncellendi; kampanya parçalarına yeni özgün tasarım imzaları atandı.`
                );
              }}
            />

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-medium text-[#64748B] mr-1">
                {sectorProfile.label} öneri odakları:
              </span>
              {sectorProfile.hookArchetypes.map((arch) => (
                <button
                  key={arch}
                  type="button"
                  onClick={() =>
                    setExtraNotes((prev) =>
                      prev.includes(arch)
                        ? prev
                        : prev
                          ? `${prev} · ${arch}`
                          : `${sectorProfile.label} için ${arch} yaklaşımını vurgula`
                    )
                  }
                  className="px-2.5 py-1 text-[11px] bg-[#F8F9FA] hover:bg-white border border-slate-900/[0.08] text-[#111318] rounded-lg transition-colors"
                >
                  + {arch}
                </button>
              ))}
            </div>

            {plannedPackAllocation.fingerprints[0] && (
              <DesignFingerprintBadge
                fingerprint={plannedPackAllocation.fingerprints[0]}
                totalProtectedCount={
                  plannedPackAllocation.registry.totalProtectedCount
                }
                peerBrandCount={plannedPackAllocation.registry.peerBrandCount}
                onRotate={() => setFingerprintNonce((n) => n + 1)}
                compact
              />
            )}
          </div>
        </form>

        {/* Context Injection Strip */}
        <div className="px-5 sm:px-6 py-3 bg-[#F8F9FA] border-t border-slate-900/[0.07] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#525866]">
          <span>
            Bağlam:{" "}
            <strong className="font-medium text-[#111318]">
              {activeProject.name}
            </strong>{" "}
            · Sektör: <strong className="font-medium text-[#111318]">{sectorProfile.label}</strong> · Kazanan kanca:{" "}
            <span className="font-mono text-[#111318]">
              {activeProject.feedbackSummary.winningHookType}
            </span>
          </span>
          <span className="font-mono text-[#64748B]">
            {pieceCount} farklı özgün görsel parmak izi · Sıfır tekrar garantisi
          </span>
        </div>
      </section>

      {/* Error & Success Feedback */}
      {error && (
        <div className="px-5 py-3.5 bg-[#FEF2F2] border border-[#FECACA] rounded-xl text-xs text-[#991B1B]">
          {error}
        </div>
      )}

      {notice && (
        <div className="px-5 py-3.5 studio-glass rounded-3xl flex flex-wrap items-center justify-between gap-3 text-xs text-[#15803D]">
          <span className="inline-flex items-center gap-2">
            <Check className="w-4 h-4 shrink-0" />
            <span>{notice}</span>
          </span>
          <button
            type="button"
            onClick={onNavigateApproval}
            className="inline-flex items-center gap-1 font-medium text-[#111318] hover:underline whitespace-nowrap shrink-0"
          >
            <span>Onay Kuyruğunu Aç</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Loading Skeleton State */}
      {generating && (
        <section
          aria-busy="true"
          className="studio-glass rounded-3xl p-6 space-y-5"
        >
          <div className="flex items-center gap-3">
            <Loader2 className="w-4 h-4 animate-spin text-[#111318]" />
            <div className="space-y-0.5">
              <p className="text-sm font-medium text-[#111318]">
                Canlı proje bağlantısı inceleniyor ve {pieceCount} parçalı kampanya paketi
                oluşturuluyor...
              </p>
              <p className="text-xs text-[#64748B]">
                Reels sahne planları, seslendirme metinleri ve eşleşen 5 slaytlık karusel
                taslakları Marka DNA&apos;nıza göre hazırlanıyor.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-slate-900/[0.07]">
            {[0, 1, 2].map((idx) => (
              <div
                key={idx}
                className="p-4 bg-[#F8F9FA] rounded-lg space-y-2.5 animate-pulse"
              >
                <div className="h-3 w-24 bg-[#E6E8EC] rounded" />
                <div className="h-4 w-4/5 bg-[#E6E8EC] rounded" />
                <div className="h-3 w-full bg-[#E6E8EC] rounded" />
                <div className="h-3 w-2/3 bg-[#E6E8EC] rounded" />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Empty State Before First Generation */}
      {!generating && !pack && (
        <section className="studio-glass rounded-3xl overflow-hidden">
          <div className="p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-7 space-y-3">
              <p className="text-[11px] font-mono text-[#64748B]">
                Nasıl Çalışır · Eşleşen Çoklu Format Akışı
              </p>
              <h2 className="font-display text-2xl font-normal text-[#111318]">
                Tek bağlantıyla bir haftalık Reels ve Karusel reklam serisi
              </h2>
              <p className="text-sm text-[#525866] leading-relaxed">
                Motor, verdiğiniz proje URL&apos;sini canlı okuyarak ürününüzün somut özelliklerini
                çıkarır. Her dikey <strong>Reels</strong> kancası için aynı mesajı derinleştiren ve
                kaydetme oranını artıran eşleşen bir <strong>Karusel</strong> slayt destesi kurgular.
              </p>
            </div>

            <div className="lg:col-span-5 divide-y divide-slate-900/[0.06] border-t lg:border-t-0 lg:border-l border-slate-900/[0.07] lg:pl-6">
              <div className="py-3 flex items-baseline gap-3">
                <span className="text-xs font-mono text-[#64748B] tabular-nums">01</span>
                <div>
                  <p className="text-xs font-medium text-[#111318]">
                    Canlı URL ve Marka DNA Sentezi
                  </p>
                  <p className="text-xs text-[#525866] mt-0.5">
                    Sitedeki gerçek değer önerisi, fiyat/teklif ve ekran detayları okunur.
                  </p>
                </div>
              </div>
              <div className="py-3 flex items-baseline gap-3">
                <span className="text-xs font-mono text-[#64748B] tabular-nums">02</span>
                <div>
                  <p className="text-xs font-medium text-[#111318]">
                    Eşleşen Reels + 5 Slaytlık Karusel Çiftleri
                  </p>
                  <p className="text-xs text-[#525866] mt-0.5">
                    Reels keşfet erişimini çekerken eşleşen Karusel kaydetme ve dönüşümü kapatır.
                  </p>
                </div>
              </div>
              <div className="py-3 flex items-baseline gap-3">
                <span className="text-xs font-mono text-[#64748B] tabular-nums">03</span>
                <div>
                  <p className="text-xs font-medium text-[#111318]">
                    Toplu Onay Kuyruğu ve Stüdyo Aktarımı
                  </p>
                  <p className="text-xs text-[#525866] mt-0.5">
                    Seçtiğiniz tüm taslaklar tek tıkla Firestore onay kuyruğuna kaydedilir.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Generated Campaign Pack Results */}
      {!generating && pack && items.length > 0 && (
        <div className="space-y-6">
          {/* Campaign Summary & Batch Save Bar */}
          <section className="studio-glass rounded-3xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-mono text-[#64748B]">
                <span className="tabular-nums">{items.length} Parça Üretildi</span>
                <span>·</span>
                <span className="tabular-nums">{reelsCount} Reels</span>
                <span>·</span>
                <span className="tabular-nums">{carouselCount} Karusel</span>
                {packHref && (
                  <>
                    <span>·</span>
                    <a
                      href={packHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#525866] hover:text-[#111318] hover:underline"
                    >
                      <span>Kaynak URL</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </>
                )}
              </div>
              <h2 className="font-display text-2xl font-normal text-[#111318]">
                {pack.campaignTitle}
              </h2>
              <p className="text-xs text-[#525866] leading-relaxed max-w-3xl">
                {pack.campaignAngle}
              </p>
              <p className="text-xs text-[#64748B] leading-relaxed max-w-3xl">
                {pack.urlSummary}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={toggleSelectAll}
                className="px-3.5 py-2 text-xs font-medium bg-[#F8F9FA] border border-slate-900/[0.07] text-[#111318] rounded-lg hover:bg-[#F1F3F5] transition-colors whitespace-nowrap shrink-0"
              >
                {selectedUnsavedItems.length ===
                items.filter((i) => !savedIds[i.localId]).length
                  ? "Seçimi Temizle"
                  : "Tümünü Seç"}
              </button>
              <button
                type="button"
                onClick={handleSaveSelectedBatch}
                disabled={savingBatch || selectedUnsavedItems.length === 0}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#111318] text-white rounded-xl shadow-[0_6px_16px_-6px_rgba(15,23,42,0.3)] hover:bg-[#1E1E22] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
              >
                {savingBatch ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Kaydediliyor...</span>
                  </>
                ) : (
                  <>
                    <Save className="w-3.5 h-3.5" />
                    <span>
                      Seçilenleri Onay Kuyruğuna Kaydet ({selectedUnsavedItems.length})
                    </span>
                  </>
                )}
              </button>
            </div>
          </section>

          {/* Split Master-Detail Campaign Workspace */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            {/* Left 5 Cols: Coordinated Reels + Paired Carousel Piece List */}
            <section
              aria-label="Üretilen kampanya parçaları"
              className="xl:col-span-5 studio-glass rounded-3xl overflow-hidden divide-y divide-slate-900/[0.06]"
            >
              <div className="px-5 py-3.5 bg-[#F8F9FA] flex items-center justify-between text-xs">
                <span className="font-medium text-[#111318]">
                  Kampanya Akışı (Reels + Eşleşen Karusel)
                </span>
                <span className="font-mono text-[11px] text-[#64748B] tabular-nums">
                  {savedCount}/{items.length} kuyrukta
                </span>
              </div>

              {items.map((item) => {
                const isSelected = activeItem?.localId === item.localId;
                const isChecked = Boolean(selectedIds[item.localId]);
                const isSaved = Boolean(savedIds[item.localId]);

                return (
                  <div
                    key={item.localId}
                    className={`p-4 transition-colors flex items-start gap-3 ${
                      isSelected ? "bg-[#F8F9FA]" : "bg-white hover:bg-[#F8F9FA]"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleItemSelected(item.localId)}
                      disabled={isSaved}
                      aria-label={`${item.title} seçimini değiştir`}
                      className="mt-0.5 text-[#525866] hover:text-[#111318] disabled:opacity-50 shrink-0"
                    >
                      {isSaved || isChecked ? (
                        <CheckSquare className="w-4 h-4 text-[#111318]" />
                      ) : (
                        <Square className="w-4 h-4" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveLocalId(item.localId)}
                      className="flex-1 min-w-0 text-left space-y-1.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
                        <span className="inline-flex items-center gap-1.5 text-[#111318] font-medium">
                          <span className="text-[#64748B] tabular-nums">
                            0{item.orderIndex}
                          </span>
                          {item.type === "reels" ? (
                            <Film className="w-3 h-3 text-[#111318]" />
                          ) : (
                            <Layers className="w-3 h-3 text-[#2563EB]" />
                          )}
                          <span>
                            {item.type === "reels" ? "Reels" : "Karusel"}
                          </span>
                          <span className="text-[#D4D4D8]">·</span>
                          <span className="text-[#525866] font-normal">
                            {item.pairGroup}
                          </span>
                        </span>

                        {isSaved ? (
                          <span className="text-[#15803D] inline-flex items-center gap-1">
                            <Check className="w-3 h-3" />
                            Kuyrukta
                          </span>
                        ) : (
                          <span className="text-[#64748B] tabular-nums">
                            {item.bestTimeSlot}
                          </span>
                        )}
                      </div>

                      <p className="text-sm font-medium text-[#111318] leading-snug">
                        {item.title}
                      </p>

                      <p className="text-xs text-[#525866] line-clamp-2 leading-relaxed">
                        {item.hook}
                      </p>

                      <p className="text-[11px] font-mono text-[#64748B]">
                        {item.dayLabel} · {item.hookType} ·{" "}
                        {item.scenes.length}{" "}
                        {item.type === "reels" ? "sahne" : "slayt"}
                        {qualityAudits[item.localId] && (
                          <>
                            {" "}
                            ·{" "}
                            <span
                              className={
                                qualityAudits[item.localId].overallScore >= 82
                                  ? "text-[#16A34A]"
                                  : qualityAudits[item.localId].overallScore >= 65
                                    ? "text-[#D97706]"
                                    : "text-[#DC2626]"
                              }
                            >
                              AI: {qualityAudits[item.localId].overallScore}/100
                            </span>
                          </>
                        )}
                      </p>
                    </button>
                  </div>
                );
              })}
            </section>

            {/* Right 7 Cols: Detailed Piece Editor & Scene/Slide Blueprint */}
            {activeItem && (
              <section
                aria-label="Seçili kampanya parçası detayı"
                className="xl:col-span-7 studio-glass rounded-3xl overflow-hidden"
              >
                {/* Piece Header */}
                <div className="px-6 py-4 border-b border-slate-900/[0.07] flex flex-wrap items-center justify-between gap-3 bg-[#F8F9FA]">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-mono text-[#525866]">
                    <span className="font-medium text-[#111318]">
                      0{activeItem.orderIndex} ·{" "}
                      {activeItem.type === "reels"
                        ? "Dikey Reels Taslağı"
                        : "Eşleşen Karusel Slayt Paketi"}
                    </span>
                    <span className="text-[#D4D4D8]">·</span>
                    <span>{activeItem.pairGroup}</span>
                    <span className="text-[#D4D4D8]">·</span>
                    <span>{activeItem.dayLabel}</span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleOpenStudio(activeItem)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-slate-900/[0.07] text-[#111318] rounded-lg hover:bg-[#F1F3F5] transition-colors whitespace-nowrap shrink-0"
                    >
                      <Film className="w-3.5 h-3.5" />
                      <span>Stüdyoda Aç</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSaveSinglePiece(activeItem)}
                      disabled={
                        Boolean(savedIds[activeItem.localId]) ||
                        savingSingleId === activeItem.localId
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium bg-[#111318] text-white rounded-xl shadow-[0_6px_16px_-6px_rgba(15,23,42,0.3)] hover:bg-[#1E1E22] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
                    >
                      {savingSingleId === activeItem.localId ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : savedIds[activeItem.localId] ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Save className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {savedIds[activeItem.localId]
                          ? "Kuyruğa Kaydedildi"
                          : "Kuyruğa Kaydet"}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Editable Metadata Fields */}
                <div className="p-6 space-y-5">
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
                    <div className="sm:col-span-8 space-y-1.5">
                      <label className="block text-[11px] font-mono text-[#64748B]">
                        Taslak Başlığı
                      </label>
                      <input
                        type="text"
                        value={activeItem.title}
                        onChange={(e) =>
                          updateActiveItemField(
                            activeItem.localId,
                            "title",
                            e.target.value
                          )
                        }
                        maxLength={138}
                        className="w-full bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg px-3 py-2 text-sm font-medium text-[#111318] focus:outline-none focus:border-[#09090B]"
                      />
                    </div>
                    <div className="sm:col-span-4 space-y-1.5">
                      <label className="block text-[11px] font-mono text-[#64748B]">
                        Önerilen Yayın Slotu
                      </label>
                      <div className="relative">
                        <Clock className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          value={activeItem.bestTimeSlot}
                          onChange={(e) =>
                            updateActiveItemField(
                              activeItem.localId,
                              "bestTimeSlot",
                              e.target.value
                            )
                          }
                          maxLength={58}
                          className="w-full bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg pl-8 pr-3 py-2 text-xs font-mono text-[#111318] focus:outline-none focus:border-[#09090B]"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-[11px] font-mono text-[#64748B]">
                      {activeItem.type === "reels"
                        ? "0–3 Saniye Kanca Cümlesi"
                        : "Kapak Slaytı Durdurucu Başlığı"}{" "}
                      · {activeItem.hookType}
                    </label>
                    <input
                      type="text"
                      value={activeItem.hook}
                      onChange={(e) =>
                        updateActiveItemField(
                          activeItem.localId,
                          "hook",
                          e.target.value
                        )
                      }
                      maxLength={295}
                      className="w-full bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg px-3 py-2 text-sm text-[#111318] focus:outline-none focus:border-[#09090B]"
                    />
                  </div>

                  {pieceFingerprints[activeItem.localId] && (
                    <DesignFingerprintBadge
                      fingerprint={pieceFingerprints[activeItem.localId]}
                      totalProtectedCount={
                        plannedPackAllocation.registry.totalProtectedCount
                      }
                      peerBrandCount={
                        plannedPackAllocation.registry.peerBrandCount
                      }
                    />
                  )}

                  {/* AI Visual / Text Quality Score for Engine Draft */}
                  <DraftQualityScorePanel
                    activeProject={activeProject}
                    draft={{
                      type: activeItem.type,
                      title: activeItem.title,
                      hook: activeItem.hook,
                      hookType: activeItem.hookType,
                      caption: activeItem.caption,
                      hashtags: activeItem.hashtags,
                      voiceScript: activeItem.voiceScript,
                      bestTimeSlot: activeItem.bestTimeSlot,
                      scenes: activeItem.scenes,
                    }}
                    audit={qualityAudits[activeItem.localId] || null}
                    onAuditComputed={(audit) => {
                      setQualityAudits((prev) => ({
                        ...prev,
                        [activeItem.localId]: audit,
                      }));
                    }}
                    variant="full"
                  />

                  {/* Scenes (for Reels) OR Slide Deck (for Carousel) */}
                  <div className="space-y-3 pt-4 border-t border-slate-900/[0.07]">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-medium text-[#111318]">
                        {activeItem.type === "reels"
                          ? `Sahne Akışı (${activeItem.scenes.length} Sahne)`
                          : `Karusel Slayt Akışı (${activeItem.scenes.length} Slayt)`}
                      </h3>
                      {activeItem.type === "reels" && (
                        <span className="text-[11px] font-mono text-[#64748B] tabular-nums">
                          Toplam{" "}
                          {activeItem.scenes.reduce(
                            (acc, s) => acc + (s.durationSec || 0),
                            0
                          )}{" "}
                          sn
                        </span>
                      )}
                    </div>

                    <div className="divide-y divide-slate-900/[0.06] border-t border-b border-slate-900/[0.07]">
                      {activeItem.scenes.map((scene) => (
                        <div key={scene.id} className="py-3.5 space-y-1.5">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[#64748B]">
                            <span className="text-[#111318] font-medium">
                              {activeItem.type === "reels"
                                ? `Sahne ${scene.sceneNumber}`
                                : `Slayt ${scene.sceneNumber}`}{" "}
                              · {scene.shotType}
                            </span>
                            <span className="tabular-nums">
                              {activeItem.type === "reels"
                                ? `${scene.durationSec} sn · ${scene.pacingNote}`
                                : scene.pacingNote}
                            </span>
                          </div>
                          <p className="text-sm font-medium text-[#111318]">
                            {scene.onScreenText}
                          </p>
                          <p className="text-xs text-[#525866] leading-relaxed">
                            <span className="font-mono text-[11px] text-[#64748B]">
                              {activeItem.type === "reels"
                                ? "Seslendirme:"
                                : "Slayt Metni:"}
                            </span>{" "}
                            {scene.voiceoverLine}
                          </p>
                          <p className="text-xs text-[#64748B] leading-relaxed">
                            <span className="font-mono text-[11px]">Görsel:</span>{" "}
                            {scene.visualDirection}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Voiceover Summary (Reels) */}
                  {activeItem.type === "reels" && activeItem.voiceScript && (
                    <div className="space-y-1.5 pt-2">
                      <p className="inline-flex items-center gap-1.5 text-[11px] font-mono text-[#64748B]">
                        <Mic className="w-3.5 h-3.5 text-[#111318]" />
                        <span>
                          Tam Seslendirme Metni · {activeItem.voiceName} ·{" "}
                          {activeItem.voiceStyle}
                        </span>
                      </p>
                      <p className="text-xs text-[#111318] leading-relaxed bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg p-3.5">
                        {activeItem.voiceScript}
                      </p>
                    </div>
                  )}

                  {/* Caption, Hashtags & Algorithm Rationale */}
                  <div className="space-y-3 pt-4 border-t border-slate-900/[0.07]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-[#111318]">
                        Instagram Açıklama ve Etiket Seti
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopyCaption(activeItem)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#525866] hover:text-[#111318] whitespace-nowrap shrink-0"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>Kopyala</span>
                      </button>
                    </div>
                    <p className="text-xs text-[#111318] whitespace-pre-line leading-relaxed">
                      {activeItem.caption}
                    </p>
                    {activeItem.hashtags.length > 0 && (
                      <p className="text-xs font-mono text-[#525866] leading-relaxed">
                        {activeItem.hashtags.join(" ")}
                      </p>
                    )}
                    {activeItem.algorithmRationale && (
                      <p className="text-xs text-[#64748B] pt-2 border-t border-slate-900/[0.07]/70 leading-relaxed">
                        <span className="font-mono text-[11px] text-[#525866]">
                          Strateji Notu:
                        </span>{" "}
                        {activeItem.algorithmRationale}
                      </p>
                    )}
                  </div>
                </div>
              </section>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
