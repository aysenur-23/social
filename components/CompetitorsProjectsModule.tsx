"use client";

import React, { useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Archive,
  ArchiveRestore,
  CheckCircle2,
  Download,
  Globe,
  Loader2,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { MARKET_COMPETITOR_BENCHMARKS } from "@/lib/market-benchmarks";
import type { CompetitorProfile, ProductAsset, Project } from "@/lib/types";
import { clampNum, clampStr, safeId } from "@/lib/types";
import { compressImageDataUrl } from "@/lib/media-store";
import { resolveSectorProfile } from "@/lib/sector-catalog";
import SectorSelector from "./SectorSelector";
import ConfirmDialogModal from "./ConfirmDialogModal";

interface CompetitorsProjectsModuleProps {
  activeProject: Project;
  projectCompetitors: CompetitorProfile[];
  onAddCompetitor: (
    comp: Omit<CompetitorProfile, "id" | "ownerId" | "createdAt" | "updatedAt">
  ) => Promise<void>;
  onUpdateCompetitorGap: (competitorId: string, aiGapSummary: string) => Promise<void>;
  onDeleteCompetitor: (competitorId: string) => Promise<void>;
  onUpdateProjectBrief: (
    updates: Pick<
      Project,
      | "name"
      | "instagramHandle"
      | "websiteUrl"
      | "sectorId"
      | "category"
      | "productSummary"
      | "softwareInfo"
      | "contentPillars"
      | "audienceProfile"
      | "productAssets"
    >
  ) => Promise<void>;
  onArchiveProject: (projectId: string, archived: boolean) => Promise<void>;
  onDeleteProject: (projectId: string) => Promise<void>;
  onExportWorkspaceJson: () => void;
  onExportProjectContentsCsv: () => void;
  onExportProjectPerformanceCsv: () => void;
  onResetWorkspaceClean: () => Promise<void>;
}

type MetricKey =
  | "naturalNonAiScore"
  | "reelsAiScore"
  | "manualApprovalLearningScore"
  | "analyticsFeedbackScore"
  | "multiProjectScore";

const METRIC_LABELS: Record<MetricKey, string> = {
  naturalNonAiScore: "Doğal (Non-AI) Görsel Kalitesi",
  reelsAiScore: "Reels AI & Seslendirme Derinliği",
  manualApprovalLearningScore: "Manuel Onay & Stil Öğrenme",
  analyticsFeedbackScore: "Analiz & Geri Besleme Döngüsü",
  multiProjectScore: "Çoklu Proje İzolasyonu",
};

export default function CompetitorsProjectsModule({
  activeProject,
  projectCompetitors,
  onAddCompetitor,
  onUpdateCompetitorGap,
  onDeleteCompetitor,
  onUpdateProjectBrief,
  onArchiveProject,
  onDeleteProject,
  onExportWorkspaceJson,
  onExportProjectContentsCsv,
  onExportProjectPerformanceCsv,
  onResetWorkspaceClean,
}: CompetitorsProjectsModuleProps) {
  const [tab, setTab] = useState<"market" | "niche" | "settings">("market");
  const [confirmAction, setConfirmAction] = useState<"delete_project" | "reset_workspace" | null>(null);
  const [lifecycleBusy, setLifecycleBusy] = useState(false);
  const [selectedMetric, setSelectedMetric] = useState<MetricKey>("naturalNonAiScore");
  const [analyzingId, setAnalyzingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Niche competitor form
  const [compHandle, setCompHandle] = useState("");
  const [compBrand, setCompBrand] = useState("");
  const [compPos, setCompPos] = useState("");
  const [compFreq, setCompFreq] = useState("Haftada 4 Reels");
  const [compEng, setCompEng] = useState("3.8");
  const [compHook, setCompHook] = useState("");

  // Active Project Settings Form
  const initialSector = resolveSectorProfile(
    activeProject.sectorId,
    activeProject.category
  );
  const [projName, setProjName] = useState(activeProject.name);
  const [projHandle, setProjHandle] = useState(activeProject.instagramHandle);
  const [projUrl, setProjUrl] = useState(activeProject.websiteUrl || "");
  const [projSectorId, setProjSectorId] = useState(initialSector.id);
  const [projCat, setProjCat] = useState(activeProject.category);
  const [projSummary, setProjSummary] = useState(activeProject.productSummary);
  const [projSoftware, setProjSoftware] = useState(activeProject.softwareInfo || "");
  const [projPillars, setProjPillars] = useState(activeProject.contentPillars || "");
  const [audAge, setAudAge] = useState(activeProject.audienceProfile.ageRange);
  const [audSeg, setAudSeg] = useState(activeProject.audienceProfile.segment);
  const [audPain, setAudPain] = useState(activeProject.audienceProfile.painPoints);
  const [audHabits, setAudHabits] = useState(activeProject.audienceProfile.viewingHabits);
  const [audTone, setAudTone] = useState(activeProject.audienceProfile.toneOfVoice);
  const [assets, setAssets] = useState<ProductAsset[]>(activeProject.productAssets || []);
  const [savingBrief, setSavingBrief] = useState(false);
  const [rescanningUrl, setRescanningUrl] = useState(false);

  const chartData = MARKET_COMPETITOR_BENCHMARKS.map((b) => ({
    name: b.name,
    score: b[selectedMetric],
    isSelf: Boolean(b.isSelf),
  }));

  const handleAddNicheCompetitor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!compHandle.trim() || !compBrand.trim()) return;
    setError(null);
    await onAddCompetitor({
      projectId: activeProject.id,
      handle: clampStr(
        compHandle.trim().startsWith("@") ? compHandle.trim() : `@${compHandle.trim()}`,
        60
      ),
      brandName: clampStr(compBrand, 80),
      positioning: clampStr(compPos || "Aynı hedef kitleye içerik üreten niş marka", 300),
      postingFrequency: clampStr(compFreq, 60),
      avgEngagementPct: clampNum(Number(compEng), 0, 100),
      topHookPattern: clampStr(compHook || "Kısa ürün kullanım kesitleri", 160),
      aiGapSummary: "",
    });
    setCompHandle("");
    setCompBrand("");
    setCompPos("");
    setCompHook("");
    setNotice("Niş rakip eklendi. AI Boşluk Analizi ile karşıt Reels fırsatlarını çıkarabilirsiniz.");
  };

  const handleAnalyzeCompetitor = async (comp: CompetitorProfile) => {
    setAnalyzingId(comp.id);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/ai/competitor-gap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ project: activeProject, competitor: comp }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Rakip analizi yapılamadı.");
      const summary = `${json.data.aiGapSummary}\nKarşıt Reels Fikri: ${json.data.counterReelIdea}`;
      await onUpdateCompetitorGap(comp.id, clampStr(summary, 980));
      setNotice(`${comp.brandName} için yapay zeka boşluk analizi güncellendi.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Analiz hatası.");
    } finally {
      setAnalyzingId(null);
    }
  };

  const handleRescanFromUrl = async () => {
    if (!projUrl.trim()) {
      setError("Lütfen önce projenizin web sitesi linkini girin.");
      return;
    }
    setRescanningUrl(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/ai/analyze-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: projUrl.trim() }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Link incelenemedi.");

      const d = json.data;
      setProjUrl(json.url || projUrl.trim());
      if (d.category) {
        const matched = resolveSectorProfile(undefined, d.category);
        setProjSectorId(matched.id);
        setProjCat(clampStr(matched.label, 60));
      }
      if (d.productSummary) setProjSummary(clampStr(d.productSummary, 2000));
      if (d.softwareInfo) setProjSoftware(clampStr(d.softwareInfo, 2000));
      if (d.contentPillars) setProjPillars(clampStr(d.contentPillars, 1000));
      if (d.audienceProfile) {
        if (d.audienceProfile.ageRange) setAudAge(clampStr(d.audienceProfile.ageRange, 40));
        if (d.audienceProfile.segment) setAudSeg(clampStr(d.audienceProfile.segment, 300));
        if (d.audienceProfile.painPoints)
          setAudPain(clampStr(d.audienceProfile.painPoints, 400));
        if (d.audienceProfile.viewingHabits)
          setAudHabits(clampStr(d.audienceProfile.viewingHabits, 240));
        if (d.audienceProfile.toneOfVoice)
          setAudTone(clampStr(d.audienceProfile.toneOfVoice, 240));
      }
      setNotice(
        `${d.analyzedSummary || "Site tarandı."} Değişiklikleri kalıcı yapmak için "Proje Bilgilerini Kaydet" butonuna basın.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Site taraması başarısız oldu.");
    } finally {
      setRescanningUrl(false);
    }
  };

  const handleAssetUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || assets.length >= 8) return;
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
          note: "Proje ürün referansı",
        },
      ]);
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleSaveProjectBrief = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingBrief(true);
    setNotice(null);
    setError(null);
    try {
      const normalizedUrl = projUrl.trim()
        ? /^https?:\/\//i.test(projUrl.trim())
          ? projUrl.trim()
          : `https://${projUrl.trim()}`
        : "";

      await onUpdateProjectBrief({
        name: clampStr(projName, 80),
        instagramHandle: clampStr(projHandle, 60),
        websiteUrl: clampStr(normalizedUrl, 300),
        sectorId: clampStr(projSectorId, 64),
        category: clampStr(projCat, 60),
        productSummary: clampStr(projSummary, 2000),
        softwareInfo: clampStr(projSoftware, 2000),
        contentPillars: clampStr(projPillars, 1000),
        audienceProfile: {
          ageRange: clampStr(audAge, 40),
          segment: clampStr(audSeg, 300),
          painPoints: clampStr(audPain, 400),
          viewingHabits: clampStr(audHabits, 240),
          toneOfVoice: clampStr(audTone, 240),
        },
        productAssets: assets.slice(0, 8),
      });
      setNotice("Proje bilgileri, web linki, hedef kitle verileri ve ürün görselleri güncellendi.");
    } finally {
      setSavingBrief(false);
    }
  };

  return (
    <div className="space-y-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-900/[0.07]">
        <div>
          <p className="text-[12px] font-medium text-[#64748B]">
            Piyasa Çözümleri Kıyaslama · Niş Rakip Radarı · Proje Bilgi Havuzu
          </p>
          <h1 className="font-display text-3xl sm:text-[40px] font-normal tracking-[-0.025em] leading-[1.08] text-[#111318] mt-1">
            Rakip Kıyaslama ve Proje Ayarları
          </h1>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#F1F3F5] border border-slate-900/[0.07] rounded-lg self-start">
          <button
            type="button"
            onClick={() => setTab("market")}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              tab === "market" ? "bg-white text-[#111318]" : "text-[#525866]"
            }`}
          >
            Piyasa Kıyaslaması (7 Platform)
          </button>
          <button
            type="button"
            onClick={() => setTab("niche")}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              tab === "niche" ? "bg-white text-[#111318]" : "text-[#525866]"
            }`}
          >
            Niş Rakip Radarı ({projectCompetitors.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("settings")}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              tab === "settings" ? "bg-white text-[#111318]" : "text-[#525866]"
            }`}
          >
            Proje &amp; Link Ayarı
          </button>
        </div>
      </div>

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

      {tab === "market" && (
        <div className="space-y-6">
          <section className="studio-glass rounded-3xl p-6 space-y-5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-xl font-medium text-[#111318]">
                  Piyasadaki Benzer Çözümlerle Karşılaştırmalı Performans Metrikleri
                </h2>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Predis.ai, Ocoya, Metricool, Later, Sprout Social ve Blaze.ai ile yetenek bazlı kıyaslama (0–100 ölçeği)
                </p>
              </div>

              <div className="flex flex-wrap gap-1 p-1 bg-[#F1F3F5] border border-slate-900/[0.07] rounded-lg self-start">
                {(Object.keys(METRIC_LABELS) as MetricKey[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSelectedMetric(key)}
                    className={`px-2.5 py-1.5 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      selectedMetric === key
                        ? "bg-white text-[#111318]"
                        : "text-[#525866] hover:text-[#111318]"
                    }`}
                  >
                    {METRIC_LABELS[key]}
                  </button>
                ))}
              </div>
            </div>

            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E4E1DA" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#111110" }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: "#76736A" }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#FFFFFF",
                      borderColor: "#E4E1DA",
                      borderRadius: "8px",
                      fontSize: "12px",
                    }}
                  />
                  <Bar dataKey="score" name={METRIC_LABELS[selectedMetric]} radius={[5, 5, 0, 0]}>
                    {chartData.map((entry, idx) => (
                      <Cell
                        key={idx}
                        fill={entry.isSelf ? "#1D4ED8" : "#111110"}
                        fillOpacity={entry.isSelf ? 1 : 0.72}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section className="studio-glass rounded-3xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-900/[0.07]">
              <h2 className="font-display text-lg font-medium text-[#111318]">
                Detaylı Rakip Özellik, Fiyat ve Pazar Boşluğu Matrisi
              </h2>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-900/[0.07] bg-[#F8F9FA] text-[#64748B]">
                    <th className="py-3 px-5 font-medium">Platform</th>
                    <th className="py-3 px-4 font-medium">Başlangıç Fiyatı</th>
                    <th className="py-3 px-4 font-medium text-right">Reels AI</th>
                    <th className="py-3 px-4 font-medium text-right">Doğal Stil</th>
                    <th className="py-3 px-4 font-medium text-right">Geri Besleme</th>
                    <th className="py-3 px-4 font-medium">Güçlü Yönler</th>
                    <th className="py-3 px-5 font-medium">Kritik Eksik / Boşluk</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-900/[0.06]">
                  {MARKET_COMPETITOR_BENCHMARKS.map((row) => (
                    <tr
                      key={row.name}
                      className={row.isSelf ? "bg-[#F8F9FA] font-medium" : "hover:bg-[#F8F9FA]/60"}
                    >
                      <td className="py-4 px-5 whitespace-nowrap">
                        <p className={row.isSelf ? "text-[#1D4ED8] font-semibold" : "text-[#111318] font-medium"}>
                          {row.name}
                        </p>
                        <p className="text-[11px] text-[#64748B]">{row.category}</p>
                      </td>
                      <td className="py-4 px-4 font-mono whitespace-nowrap text-[#111318]">
                        {row.startingPriceUsd}
                      </td>
                      <td className="py-4 px-4 text-right font-mono tabular-nums text-[#111318]">
                        {row.reelsAiScore}/100
                      </td>
                      <td className="py-4 px-4 text-right font-mono tabular-nums text-[#111318]">
                        {row.naturalNonAiScore}/100
                      </td>
                      <td className="py-4 px-4 text-right font-mono tabular-nums text-[#111318]">
                        {row.analyticsFeedbackScore}/100
                      </td>
                      <td className="py-4 px-4 text-[#525866] max-w-xs leading-relaxed">
                        {row.strengths}
                      </td>
                      <td className="py-4 px-5 text-[#64748B] max-w-xs leading-relaxed">
                        {row.gaps}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {tab === "niche" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-7 studio-glass rounded-3xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-900/[0.07]">
              <h2 className="font-display text-lg font-medium text-[#111318]">
                {activeProject.name} — Takip Edilen Instagram Rakipleri
              </h2>
            </div>

            {projectCompetitors.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#64748B]">
                Henüz bu proje için niş rakip eklenmedi. Sağdaki formdan ekleyebilirsiniz.
              </div>
            ) : (
              <div className="divide-y divide-slate-900/[0.06]">
                {projectCompetitors.map((comp) => (
                  <div key={comp.id} className="p-5 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-[#111318]">
                          {comp.brandName}{" "}
                          <span className="font-mono text-xs font-normal text-[#64748B]">
                            {comp.handle}
                          </span>
                        </p>
                        <p className="text-xs text-[#64748B] font-mono mt-0.5 tabular-nums">
                          {comp.postingFrequency} · Ort. Etkileşim: %{comp.avgEngagementPct}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleAnalyzeCompetitor(comp)}
                          disabled={analyzingId === comp.id}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#111318] text-white rounded-xl shadow-[0_6px_16px_-6px_rgba(15,23,42,0.3)] hover:bg-[#1E1E22] disabled:opacity-60 whitespace-nowrap shrink-0"
                        >
                          {analyzingId === comp.id ? (
                            <>
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              Analiz Ediliyor...
                            </>
                          ) : (
                            <>
                              <Search className="w-3.5 h-3.5" />
                              AI Boşluk Analizi
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteCompetitor(comp.id)}
                          aria-label="Rakibi sil"
                          className="p-1.5 text-[#64748B] hover:text-[#B91C1C]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <p className="text-xs text-[#525866]">{comp.positioning}</p>
                    <p className="text-xs text-[#64748B]">
                      <strong className="text-[#111318]">Kullandığı Kanca:</strong>{" "}
                      {comp.topHookPattern}
                    </p>

                    {comp.aiGapSummary && (
                      <div className="bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg p-3.5 text-xs text-[#111318] whitespace-pre-line leading-relaxed">
                        {comp.aiGapSummary}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="lg:col-span-5 studio-glass rounded-3xl p-6">
            <h2 className="font-display text-lg font-medium text-[#111318] mb-4">
              Yeni Niş Rakip Ekle
            </h2>
            <form onSubmit={handleAddNicheCompetitor} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#64748B] mb-1">Marka Adı *</label>
                  <input
                    type="text"
                    required
                    value={compBrand}
                    onChange={(e) => setCompBrand(e.target.value)}
                    placeholder="Örn. Linear"
                    className="w-full px-3 py-2 text-xs bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#64748B] mb-1">Instagram Hesabı *</label>
                  <input
                    type="text"
                    required
                    value={compHandle}
                    onChange={(e) => setCompHandle(e.target.value)}
                    placeholder="@hesap"
                    className="w-full px-3 py-2 text-xs font-mono bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs text-[#64748B] mb-1">Konumlanma</label>
                <input
                  type="text"
                  value={compPos}
                  onChange={(e) => setCompPos(e.target.value)}
                  placeholder="Nasıl bir marka dili ve ürün vaadi sunuyor?"
                  className="w-full px-3 py-2 text-xs bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#64748B] mb-1">Paylaşım Sıklığı</label>
                  <input
                    type="text"
                    value={compFreq}
                    onChange={(e) => setCompFreq(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#64748B] mb-1">Ort. Etkileşim (%)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={compEng}
                    onChange={(e) => setCompEng(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs text-[#64748B] mb-1">En Sık Kullandığı Kanca</label>
                <input
                  type="text"
                  value={compHook}
                  onChange={(e) => setCompHook(e.target.value)}
                  placeholder="Örn. Hızlı özellik demosu veya müşteri yorumu"
                  className="w-full px-3 py-2 text-xs bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg"
                />
              </div>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#111318] text-white rounded-xl shadow-[0_6px_16px_-6px_rgba(15,23,42,0.3)] hover:bg-[#1E1E22]"
              >
                <Plus className="w-3.5 h-3.5" />
                Rakibi Takibe Al
              </button>
            </form>
          </section>
        </div>
      )}

      {tab === "settings" && (
        <section className="studio-glass rounded-3xl p-6 max-w-4xl">
          <form onSubmit={handleSaveProjectBrief} className="space-y-6">
            {/* Project Website URL + Live Re-Scan Bar */}
            <div className="bg-[#F8F9FA] border border-slate-900/[0.07] rounded-xl p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#111318]">
                  <Globe className="w-3.5 h-3.5" />
                  Proje Web Sitesi / Ürün Linki
                </label>
                <span className="text-[11px] font-mono text-[#64748B]">
                  Canlı Güncelleme
                </span>
              </div>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="text"
                  value={projUrl}
                  onChange={(e) => setProjUrl(e.target.value)}
                  placeholder="https://projeniz.com"
                  className="flex-1 px-3 py-2 text-sm font-mono bg-white border border-slate-900/[0.07] rounded-lg text-[#111318] focus:outline-none focus:border-[#09090B]"
                />
                <button
                  type="button"
                  onClick={handleRescanFromUrl}
                  disabled={rescanningUrl}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#111318] text-white rounded-xl shadow-[0_6px_16px_-6px_rgba(15,23,42,0.3)] hover:bg-[#1E1E22] disabled:opacity-60 whitespace-nowrap shrink-0"
                >
                  {rescanningUrl ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Link Taranıyor...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      Linkten Yeniden Tara
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#111318] mb-1">Proje Adı</label>
                <input
                  type="text"
                  value={projName}
                  onChange={(e) => setProjName(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#111318] mb-1">Instagram Hesabı</label>
                <input
                  type="text"
                  value={projHandle}
                  onChange={(e) => setProjHandle(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg"
                />
              </div>
            </div>

            <SectorSelector
              sectorId={projSectorId}
              category={projCat}
              variant="compact"
              label="Proje Sektörü ve Öneri Profili"
              helperText="Sektör değiştirdiğinizde tüm stüdyo önerileri ve benzer firma tasarım koruma havuzu bu dikeye göre güncellenir."
              onChange={(sel) => {
                setProjSectorId(sel.sectorId);
                setProjCat(sel.category);
              }}
            />

            <div>
              <label className="block text-xs font-medium text-[#111318] mb-1">Ürün Özeti</label>
              <textarea
                rows={2}
                value={projSummary}
                onChange={(e) => setProjSummary(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#111318] mb-1">
                  Yazılım / Teknik Bilgiler
                </label>
                <textarea
                  rows={3}
                  value={projSoftware}
                  onChange={(e) => setProjSoftware(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#111318] mb-1">
                  İçerik Sütunları
                </label>
                <textarea
                  rows={3}
                  value={projPillars}
                  onChange={(e) => setProjPillars(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg"
                />
              </div>
            </div>

            <div className="pt-4 border-t border-slate-900/[0.07] grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#111318] mb-1">
                  Hedef Kitle Segmenti ({audAge})
                </label>
                <input
                  type="text"
                  value={audSeg}
                  onChange={(e) => setAudSeg(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#111318] mb-1">Yaş Aralığı</label>
                <input
                  type="text"
                  value={audAge}
                  onChange={(e) => setAudAge(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#111318] mb-1">Ağrı Noktaları</label>
                <input
                  type="text"
                  value={audPain}
                  onChange={(e) => setAudPain(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#111318] mb-1">Marka Konuşma Tonu</label>
                <input
                  type="text"
                  value={audTone}
                  onChange={(e) => setAudTone(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#111318] mb-1">
                  İzleme Alışkanlığı
                </label>
                <input
                  type="text"
                  value={audHabits}
                  onChange={(e) => setAudHabits(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg"
                />
              </div>
            </div>

            <div className="pt-4 border-t border-slate-900/[0.07] space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#111318]">
                  Kayıtlı Ürün / Yazılım Referans Görselleri ({assets.length}/8)
                </h3>
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg cursor-pointer hover:bg-[#F1F3F5]">
                  <Upload className="w-3.5 h-3.5" />
                  Görsel Ekle
                  <input type="file" accept="image/*" onChange={handleAssetUpload} className="hidden" />
                </label>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {assets.map((a) => (
                  <div
                    key={a.id}
                    className="rounded-lg overflow-hidden border border-slate-900/[0.07] bg-[#F8F9FA]"
                  >
                    <img
                      src={a.imageUrl}
                      alt={a.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-24 object-cover"
                    />
                    <div className="p-2 flex items-center justify-between gap-1">
                      <span className="text-xs truncate">{a.name}</span>
                      <button
                        type="button"
                        onClick={() => setAssets((prev) => prev.filter((x) => x.id !== a.id))}
                        className="text-[#64748B] hover:text-[#B91C1C]"
                        aria-label="Sil"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-3 flex justify-end">
              <button
                type="submit"
                disabled={savingBrief}
                className="px-5 py-2.5 text-sm font-medium bg-[#111318] text-white rounded-xl shadow-[0_6px_16px_-6px_rgba(15,23,42,0.3)] hover:bg-[#1E1E22] disabled:opacity-50"
              >
                {savingBrief ? "Kaydediliyor..." : "Proje Bilgilerini Kaydet"}
              </button>
            </div>
          </form>

          {/* Workspace Exports & Project Lifecycle Management */}
          <div className="mt-8 pt-8 border-t border-slate-900/[0.08] space-y-6">
            <div className="space-y-3">
              <div>
                <h3 className="text-sm font-semibold text-[#111318]">
                  Veri ve Rapor Dışa Aktarımı
                </h3>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Projenizin içerik takvimini, performans kayıtlarını veya tüm çalışma alanı yedeğini bilgisayarınıza indirin.
                </p>
              </div>
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={onExportProjectContentsCsv}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white border border-slate-900/[0.1] text-[#111318] rounded-xl hover:bg-[#F8F9FA]"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>İçerikleri İndir (CSV)</span>
                </button>
                <button
                  type="button"
                  onClick={onExportProjectPerformanceCsv}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white border border-slate-900/[0.1] text-[#111318] rounded-xl hover:bg-[#F8F9FA]"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Performans Raporu (CSV)</span>
                </button>
                <button
                  type="button"
                  onClick={onExportWorkspaceJson}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#111318] text-white rounded-xl hover:bg-[#1E222B]"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Tam Çalışma Alanı Yedeği (JSON)</span>
                </button>
              </div>
            </div>

            <div className="pt-5 border-t border-slate-900/[0.07] space-y-3">
              <div>
                <h3 className="text-sm font-semibold text-[#111318]">
                  Proje Yaşam Döngüsü ve Çalışma Alanı Sıfırlama
                </h3>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Aktif olmayan projeleri arşivleyin, silin veya örnek verileri temizleyerek çalışma alanını sıfırdan kurun.
                </p>
              </div>
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  disabled={lifecycleBusy}
                  onClick={async () => {
                    setLifecycleBusy(true);
                    try {
                      await onArchiveProject(activeProject.id, !activeProject.archived);
                    } finally {
                      setLifecycleBusy(false);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white border border-slate-900/[0.1] text-[#111318] rounded-xl hover:bg-[#F8F9FA] disabled:opacity-50"
                >
                  {activeProject.archived ? (
                    <>
                      <ArchiveRestore className="w-3.5 h-3.5" />
                      <span>Projeyi Arşivden Çıkar</span>
                    </>
                  ) : (
                    <>
                      <Archive className="w-3.5 h-3.5" />
                      <span>Projeyi Arşivle</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  disabled={lifecycleBusy}
                  onClick={() => setConfirmAction("delete_project")}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] rounded-xl hover:bg-[#FEE2E2] disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Bu Projeyi Kalıcı Sil</span>
                </button>

                <button
                  type="button"
                  disabled={lifecycleBusy}
                  onClick={() => setConfirmAction("reset_workspace")}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white border border-[#FECACA] text-[#B91C1C] rounded-xl hover:bg-[#FEF2F2] disabled:opacity-50"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Örnek Verileri Temizle ve Sıfırdan Başla</span>
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      <ConfirmDialogModal
        open={confirmAction === "delete_project"}
        title={`“${activeProject.name}” projesini silmek istiyor musunuz?`}
        description="Bu projeye bağlı tüm içerik taslakları, marka şablonları, performans kayıtları, rakipler ve yerel medya dosyaları kalıcı olarak silinecektir."
        confirmLabel="Projeyi Kalıcı Sil"
        busy={lifecycleBusy}
        onCancel={() => setConfirmAction(null)}
        onConfirm={async () => {
          setLifecycleBusy(true);
          try {
            await onDeleteProject(activeProject.id);
            setConfirmAction(null);
          } finally {
            setLifecycleBusy(false);
          }
        }}
      />

      <ConfirmDialogModal
        open={confirmAction === "reset_workspace"}
        title="Tüm örnek verileri temizleyip sıfırdan başlamak istiyor musunuz?"
        description="Mevcut tüm projeler ve örnek içerikler temizlenir; yalnızca kendi ekleyeceğiniz gerçek markalarla boş bir çalışma alanından başlarsınız."
        confirmLabel="Temizle ve Sıfırdan Başla"
        busy={lifecycleBusy}
        onCancel={() => setConfirmAction(null)}
        onConfirm={async () => {
          setLifecycleBusy(true);
          try {
            await onResetWorkspaceClean();
            setConfirmAction(null);
          } finally {
            setLifecycleBusy(false);
          }
        }}
      />
    </div>
  );
}
