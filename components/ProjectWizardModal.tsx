"use client";

import React, { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Globe,
  Loader2,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import type {
  ProductAsset,
  Project,
  WeeklyRecommendation,
} from "@/lib/types";
import { clampStr, safeId } from "@/lib/types";
import { compressImageDataUrl } from "@/lib/media-store";
import { extractBrandDnaFromUrl } from "@/lib/services/brand-dna-client";
import {
  buildSectorWeeklyRecommendations,
  resolveSectorProfile,
  type SectorProfile,
} from "@/lib/sector-catalog";
import SectorSelector from "./SectorSelector";

interface ProjectWizardModalProps {
  open: boolean;
  initialUrl?: string;
  onClose: () => void;
  onCreateProject: (
    projectData: Omit<Project, "id" | "ownerId" | "createdAt" | "updatedAt">
  ) => Promise<void>;
}

function normalizeHex(val: string | undefined, fallback: string): string {
  if (!val) return fallback;
  const trimmed = val.trim();
  return /^#[0-9a-fA-F]{6}$/.test(trimmed) ? trimmed : fallback;
}

export default function ProjectWizardModal({
  open,
  initialUrl = "",
  onClose,
  onCreateProject,
}: ProjectWizardModalProps) {
  const initialTrimmedUrl = initialUrl.trim();
  const [step, setStep] = useState<1 | 2>(1);
  const [websiteUrl, setWebsiteUrl] = useState(initialTrimmedUrl);
  const [analyzingUrl, setAnalyzingUrl] = useState(
    Boolean(open && initialTrimmedUrl)
  );
  const [analyzedSummary, setAnalyzedSummary] = useState<string | null>(null);
  const [analyzedStyleSummary, setAnalyzedStyleSummary] = useState("");
  const [analyzedTraits, setAnalyzedTraits] = useState<string[]>([]);
  const [analyzedRecs, setAnalyzedRecs] = useState<WeeklyRecommendation[]>([]);

  const [name, setName] = useState("");
  const [instagramHandle, setInstagramHandle] = useState("");
  const [sectorId, setSectorId] = useState("saas_software");
  const [category, setCategory] = useState("Yazılım & SaaS");
  const [productSummary, setProductSummary] = useState("");
  const [softwareInfo, setSoftwareInfo] = useState("");
  const [contentPillars, setContentPillars] = useState("");
  const [ageRange, setAgeRange] = useState("24–38");
  const [segment, setSegment] = useState("");
  const [painPoints, setPainPoints] = useState("");
  const [viewingHabits, setViewingHabits] = useState(
    "Akşam 19:30–21:30 ve sabah kahve molası"
  );
  const [toneOfVoice, setToneOfVoice] = useState(
    "Doğal, samimi, reklam kokmayan kurucu dili"
  );
  const [primaryColor, setPrimaryColor] = useState("#111318");
  const [accentColor, setAccentColor] = useState("#2563EB");
  const [assets, setAssets] = useState<ProductAsset[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Shown under the URL box, next to the button that started the analysis.
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!open || !initialTrimmedUrl) return;
    let cancelled = false;
    (async () => {
      try {
        const json = await extractBrandDnaFromUrl(initialTrimmedUrl);
        if (cancelled) return;
        const d = json.data;
        if (json.url) setWebsiteUrl(json.url);
        if (d.name) setName(clampStr(d.name, 80));
        if (d.instagramHandle) setInstagramHandle(clampStr(d.instagramHandle, 60));
        if (d.category) {
          const matchedSector = resolveSectorProfile(undefined, d.category);
          setSectorId(matchedSector.id);
          setCategory(clampStr(matchedSector.label, 60));
        }
        if (d.productSummary) setProductSummary(clampStr(d.productSummary, 2000));
        if (d.softwareInfo) setSoftwareInfo(clampStr(d.softwareInfo, 2000));
        if (d.contentPillars) setContentPillars(clampStr(d.contentPillars, 1000));

        if (d.audienceProfile && typeof d.audienceProfile === "object") {
          if (d.audienceProfile.ageRange)
            setAgeRange(clampStr(d.audienceProfile.ageRange, 40));
          if (d.audienceProfile.segment)
            setSegment(clampStr(d.audienceProfile.segment, 300));
          if (d.audienceProfile.painPoints)
            setPainPoints(clampStr(d.audienceProfile.painPoints, 400));
          if (d.audienceProfile.viewingHabits)
            setViewingHabits(clampStr(d.audienceProfile.viewingHabits, 240));
          if (d.audienceProfile.toneOfVoice)
            setToneOfVoice(clampStr(d.audienceProfile.toneOfVoice, 240));
        }

        if (Array.isArray(d.brandColors) && d.brandColors.length > 0) {
          setPrimaryColor(normalizeHex(d.brandColors[0], "#111318"));
          setAccentColor(normalizeHex(d.brandColors[2] || d.brandColors[1], "#2563EB"));
        }

        if (d.styleSummary) setAnalyzedStyleSummary(clampStr(d.styleSummary, 500));
        if (Array.isArray(d.approvedTraits)) {
          setAnalyzedTraits(
            d.approvedTraits
              .filter((t: unknown): t is string => typeof t === "string" && t.trim().length > 0)
              .slice(0, 6)
              .map((t: string) => clampStr(t, 120))
          );
        }

        if (Array.isArray(d.weeklyRecommendations) && d.weeklyRecommendations.length > 0) {
          const recs: WeeklyRecommendation[] = d.weeklyRecommendations
            .slice(0, 4)
            .map((r: Omit<WeeklyRecommendation, "id">) => ({
              id: safeId("rec"),
              title: clampStr(r.title, 120),
              format:
                r.format === "post" || r.format === "carousel" ? r.format : "reels",
              hookIdea: clampStr(r.hookIdea, 240),
              hookType: clampStr(r.hookType, 80),
              rationale: clampStr(r.rationale, 300),
              targetGoal: clampStr(r.targetGoal, 140),
              suggestedSlot: clampStr(r.suggestedSlot, 60),
            }));
          setAnalyzedRecs(recs);
        }

        setAnalyzedSummary(
          d.analyzedSummary ||
            "Site başarıyla incelendi; marka kimliği, hedef kitle ve ilk kampanya önerileri dolduruldu."
        );
      } catch (err) {
        if (!cancelled) {
          setAnalyzeError(
            err instanceof Error ? err.message : "Bağlantı incelemesi başarısız oldu."
          );
        }
      } finally {
        if (!cancelled) setAnalyzingUrl(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [open, initialTrimmedUrl]);

  if (!open) return null;

  const handleAnalyzeUrl = async () => {
    if (!websiteUrl.trim()) {
      setAnalyzeError("Lütfen önce projenizin web sitesi veya ürün sayfası linkini girin.");
      return;
    }
    setAnalyzingUrl(true);
    setError(null);
    setAnalyzeError(null);
    setAnalyzedSummary(null);

    try {
      const json = await extractBrandDnaFromUrl(websiteUrl.trim());
      const d = json.data;
      setWebsiteUrl(json.url || websiteUrl.trim());
      if (d.name) setName(clampStr(d.name, 80));
      if (d.instagramHandle) setInstagramHandle(clampStr(d.instagramHandle, 60));
      if (d.category) {
        const matchedSector = resolveSectorProfile(undefined, d.category);
        setSectorId(matchedSector.id);
        setCategory(clampStr(matchedSector.label, 60));
      }
      if (d.productSummary) setProductSummary(clampStr(d.productSummary, 2000));
      if (d.softwareInfo) setSoftwareInfo(clampStr(d.softwareInfo, 2000));
      if (d.contentPillars) setContentPillars(clampStr(d.contentPillars, 1000));

      if (d.audienceProfile && typeof d.audienceProfile === "object") {
        if (d.audienceProfile.ageRange)
          setAgeRange(clampStr(d.audienceProfile.ageRange, 40));
        if (d.audienceProfile.segment)
          setSegment(clampStr(d.audienceProfile.segment, 300));
        if (d.audienceProfile.painPoints)
          setPainPoints(clampStr(d.audienceProfile.painPoints, 400));
        if (d.audienceProfile.viewingHabits)
          setViewingHabits(clampStr(d.audienceProfile.viewingHabits, 240));
        if (d.audienceProfile.toneOfVoice)
          setToneOfVoice(clampStr(d.audienceProfile.toneOfVoice, 240));
      }

      if (Array.isArray(d.brandColors) && d.brandColors.length > 0) {
        setPrimaryColor(normalizeHex(d.brandColors[0], "#111318"));
        setAccentColor(normalizeHex(d.brandColors[2] || d.brandColors[1], "#2563EB"));
      }

      if (d.styleSummary) setAnalyzedStyleSummary(clampStr(d.styleSummary, 500));
      if (Array.isArray(d.approvedTraits)) {
        setAnalyzedTraits(
          d.approvedTraits
            .filter((t: unknown): t is string => typeof t === "string" && t.trim().length > 0)
            .slice(0, 6)
            .map((t: string) => clampStr(t, 120))
        );
      }

      if (Array.isArray(d.weeklyRecommendations) && d.weeklyRecommendations.length > 0) {
        const recs: WeeklyRecommendation[] = d.weeklyRecommendations
          .slice(0, 4)
          .map((r: Omit<WeeklyRecommendation, "id">) => ({
            id: safeId("rec"),
            title: clampStr(r.title, 120),
            format:
              r.format === "post" || r.format === "carousel" ? r.format : "reels",
            hookIdea: clampStr(r.hookIdea, 240),
            hookType: clampStr(r.hookType, 80),
            rationale: clampStr(r.rationale, 300),
            targetGoal: clampStr(r.targetGoal, 140),
            suggestedSlot: clampStr(r.suggestedSlot, 60),
          }));
        setAnalyzedRecs(recs);
      }

      setAnalyzedSummary(
        d.analyzedSummary ||
          "Site başarıyla incelendi; marka kimliği, hedef kitle ve ilk kampanya önerileri dolduruldu."
      );
    } catch (err) {
      setAnalyzeError(err instanceof Error ? err.message : "Bağlantı incelemesi başarısız oldu.");
    } finally {
      setAnalyzingUrl(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const remaining = 6 - assets.length;
    const selected = Array.from(files).slice(0, remaining);

    for (const file of selected) {
      const reader = new FileReader();
      reader.onload = async () => {
        const raw = typeof reader.result === "string" ? reader.result : "";
        if (!raw) return;
        const compressed = await compressImageDataUrl(raw, 640, 0.7);
        setAssets((prev) => [
          ...prev,
          {
            id: safeId("asset"),
            name: file.name.replace(/\.[^/.]+$/, "").slice(0, 50),
            category: "product_photo",
            imageUrl: compressed,
            note: "Kullanıcı tarafından yüklenen gerçek ürün/ekran görseli",
          },
        ]);
      };
      reader.readAsDataURL(file);
    }
    e.target.value = "";
  };

  const handleNextStep = () => {
    if (!name.trim() || !instagramHandle.trim() || !productSummary.trim()) {
      setError("Devam etmek için proje adı, Instagram hesabı ve ürün özeti gereklidir.");
      return;
    }
    setError(null);
    setStep(2);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !instagramHandle.trim() || !productSummary.trim()) {
      setStep(1);
      setError("Proje adı, Instagram kullanıcı adı ve ürün özeti zorunludur.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const handle = instagramHandle.trim().startsWith("@")
        ? instagramHandle.trim()
        : `@${instagramHandle.trim()}`;

      const cleanUrl = websiteUrl.trim()
        ? /^https?:\/\//i.test(websiteUrl.trim())
          ? websiteUrl.trim()
          : `https://${websiteUrl.trim()}`
        : "";

      const activeSectorProfile = resolveSectorProfile(sectorId, category);
      const defaultRecs: WeeklyRecommendation[] =
        analyzedRecs.length > 0
          ? analyzedRecs
          : buildSectorWeeklyRecommendations(activeSectorProfile).map((r) => ({
              ...r,
              id: safeId("rec"),
            }));

      await onCreateProject({
        name: clampStr(name, 80),
        instagramHandle: clampStr(handle, 60),
        websiteUrl: clampStr(cleanUrl, 300),
        sectorId: clampStr(activeSectorProfile.id, 64),
        category: clampStr(category || activeSectorProfile.label, 60),
        productSummary: clampStr(productSummary, 2000),
        softwareInfo: clampStr(softwareInfo, 2000),
        contentPillars: clampStr(
          contentPillars || activeSectorProfile.defaultPillars,
          1000
        ),
        audienceProfile: {
          ageRange: clampStr(ageRange, 40),
          segment: clampStr(segment || "Hedef müşteri ve erken benimseyenler", 300),
          painPoints: clampStr(painPoints || "Zaman kaybı ve karmaşık çözümler", 400),
          viewingHabits: clampStr(viewingHabits, 240),
          toneOfVoice: clampStr(toneOfVoice || activeSectorProfile.defaultTone, 240),
        },
        brandColors: [primaryColor, "#F5F6F8", accentColor, "#64748B"],
        productAssets:
          assets.length > 0
            ? assets
            : [
                {
                  id: safeId("asset"),
                  name: "Varsayılan Editoryal Referans",
                  category: "lifestyle",
                  imageUrl: "/images/post_studio_workspace.jpg",
                  note: "Doğal gün ışığında sade stüdyo atmosferi",
                },
              ],
        designDna: {
          approvedTraits:
            analyzedTraits.length > 0
              ? analyzedTraits
              : [
                  "Doğal pencere ışığı ve gerçek doku",
                  "Sade ve kısa Türkçe altyazı",
                  "Yapay efekt içermeyen belgesel kadraj",
                ],
          rejectedTraits: [
            ...activeSectorProfile.clichesToAvoid.slice(0, 2),
            "Stok reklam klişeleri",
          ],
          styleSummary:
            analyzedStyleSummary || activeSectorProfile.visualArtDirection.slice(0, 480),
          approvalRatePct: 0,
          approvedCount: 0,
        },
        feedbackSummary: {
          winningHookType:
            activeSectorProfile.hookArchetypes[0] || "Problem Tespiti / İlk Gözlem",
          winningFormat:
            activeSectorProfile.recommendedFormats[0] === "carousel"
              ? "5 Slayt Kaydedilebilir Karusel"
              : "20–26 sn Seslendirmeli Reels",
          optimalDurationSec: "22 sn",
          bestDays: activeSectorProfile.peakDays,
          bestHours: activeSectorProfile.peakHours,
          nextCycleDirective: `${activeSectorProfile.label} sektöründe "${activeSectorProfile.hookArchetypes[0]}" yaklaşımıyla ilk 3 saniyede net değer sunun; benzer firmalardan ayrışan özgün tasarım imzası otomatik korunur.`,
          lastCalibratedAt: analyzedSummary
            ? "Linkten analiz edildi"
            : `${activeSectorProfile.label} oyun kitabı`,
        },
        weeklyRecommendations: defaultRecs,
        metaConfig: {
          instagramBusinessId: "",
          facebookPageId: "",
          publishMode: "ready_package",
          webhookUrl: "",
          connectionStatus: "not_configured",
          lastCheckedAt: "Henüz doğrulanmadı",
        },
      });

      setStep(1);
      setWebsiteUrl("");
      setAnalyzedSummary(null);
      setAnalyzedStyleSummary("");
      setAnalyzedTraits([]);
      setAnalyzedRecs([]);
      setName("");
      setInstagramHandle("");
      setProductSummary("");
      setSoftwareInfo("");
      setContentPillars("");
      setSegment("");
      setPainPoints("");
      setAssets([]);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Proje oluşturulamadı.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="project-wizard-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="bg-white/96 backdrop-blur-2xl border border-white/90 shadow-[0_24px_64px_-16px_rgba(15,23,42,0.28)] rounded-3xl w-full max-w-2xl my-6 overflow-hidden">
        <div className="px-6 sm:px-8 py-5 border-b border-slate-900/[0.06] flex items-start justify-between gap-4 bg-white/75">
          <div className="space-y-1">
            <p className="text-xs font-mono text-[#64748B]">
              Yeni Çalışma Alanı · Adım {step} / 2
            </p>
            <h2
              id="project-wizard-title"
              className="font-display text-2xl font-normal text-[#111318]"
            >
              Yeni Instagram Projesi Ekle
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="p-2 text-[#525866] hover:text-[#111318] rounded-xl hover:bg-slate-900/[0.05] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 sm:px-8 py-3 bg-[#F8F9FA] border-b border-slate-900/[0.06] flex items-center gap-2 overflow-x-auto">
          <button
            type="button"
            onClick={() => setStep(1)}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              step === 1
                ? "bg-white text-[#111318] shadow-sm"
                : "text-[#64748B] hover:text-[#111318]"
            }`}
          >
            1. Web Bağlantısı &amp; Marka Kimliği
          </button>
          <button
            type="button"
            onClick={handleNextStep}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              step === 2
                ? "bg-white text-[#111318] shadow-sm"
                : "text-[#64748B] hover:text-[#111318]"
            }`}
          >
            2. Hedef Kitle &amp; Görseller
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="p-6 sm:p-8 space-y-6 max-h-[75vh] overflow-y-auto"
        >
          {step === 1 ? (
            <>
              <div className="bg-[#F8F9FA] border border-slate-900/[0.07] rounded-2xl p-4 sm:p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-medium text-[#111318]">
                    <Globe className="w-4 h-4 text-[#64748B]" />
                    <span>Proje Linkinden Otomatik Marka DNA Doldur</span>
                  </div>
                  <span className="text-[11px] font-mono text-[#64748B]">
                    İsteğe Bağlı
                  </span>
                </div>
                <p className="text-xs text-[#525866] leading-relaxed">
                  Web sitenizi yapıştırıp tarattığınızda marka özeti, hedef kitle, renk
                  paleti ve ilk Reels fikirleri otomatik hazırlanır.
                </p>
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    type="text"
                    value={websiteUrl}
                    onChange={(e) => setWebsiteUrl(e.target.value)}
                    placeholder="https://projeniz.com"
                    className="flex-1 min-h-[42px] px-3.5 py-2 text-xs sm:text-sm font-mono bg-white border border-slate-900/[0.08] rounded-xl text-[#111318] focus:outline-none focus:border-[#111318]"
                  />
                  <button
                    type="button"
                    onClick={handleAnalyzeUrl}
                    disabled={analyzingUrl}
                    className="min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium bg-[#111318] text-white rounded-xl hover:bg-[#1E222B] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
                  >
                    {analyzingUrl ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>İnceleniyor...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Siteyi İncele</span>
                      </>
                    )}
                  </button>
                </div>

                {analyzedSummary && (
                  <div className="bg-white border border-[#BBF7D0] rounded-xl px-3.5 py-2.5 text-xs text-[#15803D] flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                    <span className="leading-relaxed">
                      {analyzedSummary}
                      {analyzedRecs.length > 0 &&
                        ` (${analyzedRecs.length} kampanya önerisi hazırlandı.)`}
                    </span>
                  </div>
                )}

                {analyzeError && !analyzingUrl && (
                  <div
                    role="alert"
                    className="bg-[#FEF2F2] border border-[#FECACA] rounded-xl px-3.5 py-2.5 text-xs text-[#B91C1C] flex flex-wrap items-center justify-between gap-2"
                  >
                    <span className="leading-relaxed flex-1 min-w-[12rem]">{analyzeError}</span>
                    {websiteUrl.trim() && (
                      <button
                        type="button"
                        onClick={handleAnalyzeUrl}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-[#FECACA] rounded-lg text-[#B91C1C] hover:bg-[#FEE2E2] transition-colors shrink-0"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Yeniden Dene
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#111318] mb-1.5">
                    Proje / Marka Adı *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Örn. Rota — Seyahat Planlayıcı"
                    className="w-full min-h-[42px] px-3.5 py-2 text-sm bg-[#F8F9FA] border border-slate-900/[0.08] rounded-xl focus:outline-none focus:border-[#111318]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#111318] mb-1.5">
                    Instagram Hesabı *
                  </label>
                  <input
                    type="text"
                    required
                    value={instagramHandle}
                    onChange={(e) => setInstagramHandle(e.target.value)}
                    placeholder="@hesapadi"
                    className="w-full min-h-[42px] px-3.5 py-2 text-sm font-mono bg-[#F8F9FA] border border-slate-900/[0.08] rounded-xl focus:outline-none focus:border-[#111318]"
                  />
                </div>
              </div>

              <div className="space-y-4">
                <SectorSelector
                  sectorId={sectorId}
                  category={category}
                  variant="compact"
                  label="Sektör ve Dikey Seçimi *"
                  helperText="Seçtiğiniz sektöre göre kanca kalıpları, görsel sanat dili ve ilk içerik önerileri otomatik ayarlanır."
                  onChange={(sel: {
                    sectorId: string;
                    category: string;
                    profile: SectorProfile;
                  }) => {
                    setSectorId(sel.sectorId);
                    setCategory(sel.category);
                    if (!contentPillars.trim()) {
                      setContentPillars(sel.profile.defaultPillars);
                    }
                    setToneOfVoice(sel.profile.defaultTone);
                  }}
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#111318] mb-1.5">
                      Ana Marka Rengi
                    </label>
                    <div className="flex items-center gap-2.5 min-h-[42px]">
                      <input
                        type="color"
                        value={primaryColor}
                        onChange={(e) => setPrimaryColor(e.target.value)}
                        className="w-9 h-9 rounded-lg border border-slate-900/[0.08] bg-white cursor-pointer"
                      />
                      <span className="text-xs font-mono text-[#64748B] tabular-nums">
                        {primaryColor}
                      </span>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#111318] mb-1.5">
                      Vurgu Rengi
                    </label>
                    <div className="flex items-center gap-2.5 min-h-[42px]">
                      <input
                        type="color"
                        value={accentColor}
                        onChange={(e) => setAccentColor(e.target.value)}
                        className="w-9 h-9 rounded-lg border border-slate-900/[0.08] bg-white cursor-pointer"
                      />
                      <span className="text-xs font-mono text-[#64748B] tabular-nums">
                        {accentColor}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#111318] mb-1.5">
                  Ürün / Girişim Özeti *
                </label>
                <textarea
                  required
                  rows={2}
                  value={productSummary}
                  onChange={(e) => setProductSummary(e.target.value)}
                  placeholder="Ürününüz kimin hangi problemini nasıl çözüyor?"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F8F9FA] border border-slate-900/[0.08] rounded-xl focus:outline-none focus:border-[#111318]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#111318] mb-1.5">
                  İçerik Sütunları
                </label>
                <input
                  type="text"
                  value={contentPillars}
                  onChange={(e) => setContentPillars(e.target.value)}
                  placeholder="Örn. Kullanım ipuçları · Kurucu günlükleri · Müşteri hikayeleri"
                  className="w-full min-h-[42px] px-3.5 py-2 text-sm bg-[#F8F9FA] border border-slate-900/[0.08] rounded-xl focus:outline-none focus:border-[#111318]"
                />
              </div>
            </>
          ) : (
            <>
              <div className="space-y-4">
                <h3 className="text-sm font-medium text-[#111318]">
                  Hedef Kitle &amp; Marka Sesi
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#111318] mb-1.5">
                      Hedef Segment
                    </label>
                    <input
                      type="text"
                      value={segment}
                      onChange={(e) => setSegment(e.target.value)}
                      placeholder="Örn. Freelance tasarımcılar, KOBİ sahipleri"
                      className="w-full min-h-[42px] px-3.5 py-2 text-sm bg-[#F8F9FA] border border-slate-900/[0.08] rounded-xl focus:outline-none focus:border-[#111318]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#111318] mb-1.5">
                      Yaş Aralığı
                    </label>
                    <input
                      type="text"
                      value={ageRange}
                      onChange={(e) => setAgeRange(e.target.value)}
                      className="w-full min-h-[42px] px-3.5 py-2 text-sm bg-[#F8F9FA] border border-slate-900/[0.08] rounded-xl focus:outline-none focus:border-[#111318]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#111318] mb-1.5">
                      Temel Ağrı Noktaları
                    </label>
                    <input
                      type="text"
                      value={painPoints}
                      onChange={(e) => setPainPoints(e.target.value)}
                      placeholder="Kitleyi en çok yoran sorunlar..."
                      className="w-full min-h-[42px] px-3.5 py-2 text-sm bg-[#F8F9FA] border border-slate-900/[0.08] rounded-xl focus:outline-none focus:border-[#111318]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#111318] mb-1.5">
                      Marka Konuşma Tonu
                    </label>
                    <input
                      type="text"
                      value={toneOfVoice}
                      onChange={(e) => setToneOfVoice(e.target.value)}
                      className="w-full min-h-[42px] px-3.5 py-2 text-sm bg-[#F8F9FA] border border-slate-900/[0.08] rounded-xl focus:outline-none focus:border-[#111318]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#111318] mb-1.5">
                      İzleme ve Kaydırma Alışkanlığı
                    </label>
                    <input
                      type="text"
                      value={viewingHabits}
                      onChange={(e) => setViewingHabits(e.target.value)}
                      className="w-full min-h-[42px] px-3.5 py-2 text-sm bg-[#F8F9FA] border border-slate-900/[0.08] rounded-xl focus:outline-none focus:border-[#111318]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#111318] mb-1.5">
                      Yazılım / Ürün Detayı
                    </label>
                    <input
                      type="text"
                      value={softwareInfo}
                      onChange={(e) => setSoftwareInfo(e.target.value)}
                      placeholder="Platform, fiyat modeli veya öne çıkan özellik..."
                      className="w-full min-h-[42px] px-3.5 py-2 text-sm bg-[#F8F9FA] border border-slate-900/[0.08] rounded-xl focus:outline-none focus:border-[#111318]"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-900/[0.06] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-medium text-[#111318]">
                      Ürün / Yazılım Referans Görselleri
                    </h3>
                    <p className="text-xs text-[#64748B]">
                      Doğal taslak üretirken gerçek ürününüzü baz alması için görsel ekleyin.
                    </p>
                  </div>
                  <label className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#F8F9FA] border border-slate-900/[0.08] hover:bg-slate-100 text-[#111318] rounded-xl cursor-pointer transition-colors whitespace-nowrap shrink-0">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Görsel Yükle</span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                  </label>
                </div>

                {assets.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {assets.map((asset) => (
                      <div
                        key={asset.id}
                        className="relative rounded-xl overflow-hidden border border-slate-900/[0.08] bg-[#F8F9FA]"
                      >
                        <img
                          src={asset.imageUrl}
                          alt={asset.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-24 object-cover"
                        />
                        <div className="p-2 flex items-center justify-between gap-1">
                          <span className="text-xs truncate text-[#111318]">
                            {asset.name}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setAssets((prev) =>
                                prev.filter((item) => item.id !== asset.id)
                              )
                            }
                            className="text-[#64748B] hover:text-[#B91C1C]"
                            aria-label="Görseli kaldır"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}

          {error && (
            <p
              role="alert"
              className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-xl px-4 py-3"
            >
              {error}
            </p>
          )}

          <div className="pt-4 border-t border-slate-900/[0.06] flex flex-wrap items-center justify-between gap-3">
            {step === 2 ? (
              <button
                type="button"
                onClick={() => setStep(1)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium text-[#525866] hover:text-[#111318] transition-colors whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Önceki Adım</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 text-xs font-medium text-[#525866] hover:text-[#111318] transition-colors whitespace-nowrap shrink-0"
              >
                İptal
              </button>
            )}

            <div className="flex items-center gap-2.5">
              {step === 1 ? (
                <>
                  <button
                    type="button"
                    onClick={handleNextStep}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium bg-white border border-slate-900/[0.09] text-[#111318] rounded-xl hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>Hedef Kitle &amp; Görseller</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium bg-[#111318] text-white rounded-xl hover:bg-[#1E222B] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{saving ? "Oluşturuluyor..." : "Hızlı Oluştur"}</span>
                  </button>
                </>
              ) : (
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium bg-[#111318] text-white rounded-xl shadow-[0_6px_16px_-6px_rgba(15,23,42,0.3)] hover:bg-[#1E222B] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span>{saving ? "Oluşturuluyor..." : "Projeyi Oluştur"}</span>
                </button>
              )}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
