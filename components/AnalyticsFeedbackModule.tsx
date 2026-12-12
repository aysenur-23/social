"use client";

import React, { useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  CheckCircle2,
  Download,
  Plus,
  RefreshCw,
  Trash2,
} from "lucide-react";
import type { ContentFormat, PerformanceLog, Project } from "@/lib/types";
import { clampNum, clampStr } from "@/lib/types";
import { triggerFileDownload } from "@/lib/media-store";

interface AnalyticsFeedbackModuleProps {
  activeProject: Project;
  allProjects: Project[];
  projectLogs: PerformanceLog[];
  allLogs: PerformanceLog[];
  onAddPerformanceLog: (
    log: Omit<PerformanceLog, "id" | "ownerId" | "createdAt">
  ) => Promise<void>;
  onDeletePerformanceLog: (logId: string) => Promise<void>;
  onRunFeedbackLoop: () => Promise<void>;
  runningFeedback: boolean;
}

export default function AnalyticsFeedbackModule({
  activeProject,
  allProjects,
  projectLogs,
  allLogs,
  onAddPerformanceLog,
  onDeletePerformanceLog,
  onRunFeedbackLoop,
  runningFeedback,
}: AnalyticsFeedbackModuleProps) {
  const [scope, setScope] = useState<"project" | "all">("project");
  const [showLogForm, setShowLogForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  // New log form fields
  const winningHookDefault =
    activeProject.feedbackSummary.winningHookType || "Problem Tespiti";
  const [contentTitle, setContentTitle] = useState("");
  const [format, setFormat] = useState<ContentFormat>("reels");
  const [hookType, setHookType] = useState(winningHookDefault);
  const [publishedDate, setPublishedDate] = useState(new Date().toISOString().slice(0, 10));
  const [publishedHour, setPublishedHour] = useState("19:30");

  const hookSyncKey = `${activeProject.id}|${winningHookDefault}`;
  const [prevHookSyncKey, setPrevHookSyncKey] = useState(hookSyncKey);
  if (prevHookSyncKey !== hookSyncKey) {
    setPrevHookSyncKey(hookSyncKey);
    setHookType(winningHookDefault);
  }
  const [views, setViews] = useState("28500");
  const [reach, setReach] = useState("24100");
  const [nonFollowerReachPct, setNonFollowerReachPct] = useState("68");
  const [hookRetention3sPct, setHookRetention3sPct] = useState("74");
  const [avgWatchSec, setAvgWatchSec] = useState("18.5");
  const [likes, setLikes] = useState("1640");
  const [saves, setSaves] = useState("1120");
  const [shares, setShares] = useState("420");
  const [comments, setComments] = useState("64");

  const logs = (scope === "project" ? projectLogs : allLogs)
    .slice()
    .sort((a, b) => a.publishedDate.localeCompare(b.publishedDate));

  const totalViews = logs.reduce((s, l) => s + l.views, 0);
  const totalReach = logs.reduce((s, l) => s + l.reach, 0);
  const totalSaves = logs.reduce((s, l) => s + l.saves, 0);
  const totalShares = logs.reduce((s, l) => s + l.shares, 0);
  const avgHook3s =
    logs.length > 0
      ? (logs.reduce((s, l) => s + l.hookRetention3sPct, 0) / logs.length).toFixed(1)
      : "0.0";
  const avgNonFollower =
    logs.length > 0
      ? (logs.reduce((s, l) => s + l.nonFollowerReachPct, 0) / logs.length).toFixed(1)
      : "0.0";
  const saveRatePct = totalReach > 0 ? ((totalSaves / totalReach) * 100).toFixed(2) : "0.00";

  // Trend chart data
  const trendData = logs.map((l) => ({
    date: l.publishedDate.slice(5),
    izlenme: l.views,
    erisim: l.reach,
    kaydetme: l.saves,
  }));

  // Group by hookType for Feedback Chart
  const hookBuckets = new Map<
    string,
    { hookType: string; totalViews: number; totalRetention: number; count: number }
  >();
  for (const l of logs) {
    const key = l.hookType || "Diğer";
    const cur = hookBuckets.get(key) || {
      hookType: key,
      totalViews: 0,
      totalRetention: 0,
      count: 0,
    };
    cur.totalViews += l.views;
    cur.totalRetention += l.hookRetention3sPct;
    cur.count += 1;
    hookBuckets.set(key, cur);
  }
  const hookChartData = Array.from(hookBuckets.values()).map((b) => ({
    name: b.hookType.length > 18 ? `${b.hookType.slice(0, 18)}…` : b.hookType,
    ortIzlenme: Math.round(b.totalViews / b.count),
    tutma3sn: Math.round(b.totalRetention / b.count),
  }));

  const handleCreateLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contentTitle.trim()) return;
    setSaving(true);
    setNotice(null);
    try {
      await onAddPerformanceLog({
        projectId: activeProject.id,
        contentId: "",
        contentTitle: clampStr(contentTitle, 140),
        format,
        hookType: clampStr(hookType || "Doğal Gözlem", 80),
        publishedDate: clampStr(publishedDate, 30),
        publishedHour: clampStr(publishedHour, 10),
        views: clampNum(Number(views), 0, 100000000),
        reach: clampNum(Number(reach), 0, 100000000),
        nonFollowerReachPct: clampNum(Number(nonFollowerReachPct), 0, 100),
        hookRetention3sPct: clampNum(Number(hookRetention3sPct), 0, 100),
        avgWatchSec: clampNum(Number(avgWatchSec), 0, 600),
        likes: clampNum(Number(likes), 0, 100000000),
        saves: clampNum(Number(saves), 0, 100000000),
        shares: clampNum(Number(shares), 0, 100000000),
        comments: clampNum(Number(comments), 0, 100000000),
      });
      setContentTitle("");
      setShowLogForm(false);
      setNotice(
        "İstatistik kaydedildi. Şimdi 'Geri Besleme Motorunu Kalibre Et' butonuyla yeni haftanın stratejisini güncelleyebilirsiniz."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleExportCsv = () => {
    const header =
      "Tarih,Saat,Proje,İçerik,Format,Kanca Tipi,İzlenme,Erişim,Takipçi Dışı %,3sn Tutma %,Ort. Süre (sn),Beğeni,Kaydetme,Paylaşım,Yorum";
    const rows = logs.map((l) => {
      const proj = allProjects.find((p) => p.id === l.projectId)?.name || activeProject.name;
      return [
        l.publishedDate,
        l.publishedHour || "",
        `"${proj.replace(/"/g, '""')}"`,
        `"${l.contentTitle.replace(/"/g, '""')}"`,
        l.format,
        `"${l.hookType.replace(/"/g, '""')}"`,
        l.views,
        l.reach,
        l.nonFollowerReachPct,
        l.hookRetention3sPct,
        l.avgWatchSec,
        l.likes,
        l.saves,
        l.shares,
        l.comments,
      ].join(",");
    });
    triggerFileDownload(
      `kare_studyo_analiz_${activeProject.instagramHandle.replace("@", "")}.csv`,
      [header, ...rows].join("\n"),
      true
    );
  };

  return (
    <div className="space-y-10">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-slate-900/[0.07]">
        <div>
          <p className="text-[12px] font-medium text-[#64748B]">
            {activeProject.name} · Instagram Etkileşim Raporları ve Kapalı Döngü Öğrenme
          </p>
          <h1 className="font-display text-3xl sm:text-[40px] font-normal tracking-[-0.025em] leading-[1.08] text-[#111318] mt-1">
            Analiz ve Geri Besleme Ekranı
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-[#F3F1EC] rounded-lg">
            <button
              type="button"
              onClick={() => setScope("project")}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                scope === "project" ? "bg-white text-[#111318]" : "text-[#63615B]"
              }`}
            >
              Seçili Proje
            </button>
            <button
              type="button"
              onClick={() => setScope("all")}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                scope === "all" ? "bg-white text-[#111318]" : "text-[#63615B]"
              }`}
            >
              Tüm Projeler
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowLogForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white border border-slate-900/[0.07] text-[#111318] rounded-lg hover:bg-[#F8F9FA] whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Yeni İstatistik Gir
          </button>

          <button
            type="button"
            onClick={onRunFeedbackLoop}
            disabled={runningFeedback}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#111318] text-white rounded-xl shadow-[0_6px_16px_-6px_rgba(15,23,42,0.3)] hover:bg-[#2B2B28] disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${runningFeedback ? "animate-spin" : ""}`} />
            {runningFeedback ? "Öğrenme Güncelleniyor..." : "Geri Besleme Motorunu Kalibre Et"}
          </button>
        </div>
      </div>

      {notice && (
        <div className="px-4 py-3 text-sm text-[#16A34A] studio-glass rounded-3xl flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Optional Add Real Instagram Insights Form */}
      {showLogForm && (
        <section className="studio-glass rounded-3xl p-6">
          <h2 className="text-sm font-semibold text-[#111318] mb-4">
            Instagram Insights Verisi Kaydet ({activeProject.instagramHandle})
          </h2>
          <form onSubmit={handleCreateLog} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs text-[#63615B] mb-1">Gönderi / Reels Başlığı *</label>
                <input
                  type="text"
                  required
                  value={contentTitle}
                  onChange={(e) => setContentTitle(e.target.value)}
                  placeholder="Örn. 90 Dakika Odak Kuralı Reels"
                  className="w-full px-3 py-2 text-xs bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs text-[#63615B] mb-1">Format</label>
                <select
                  value={format}
                  onChange={(e) => setFormat(e.target.value as ContentFormat)}
                  className="w-full px-3 py-2 text-xs bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg"
                >
                  <option value="reels">Reels</option>
                  <option value="carousel">Karusel</option>
                  <option value="post">Gönderi</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#63615B] mb-1">Kanca Tipi</label>
                <input
                  type="text"
                  value={hookType}
                  onChange={(e) => setHookType(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <div>
                <label className="block text-xs text-[#63615B] mb-1">Tarih</label>
                <input
                  type="date"
                  value={publishedDate}
                  onChange={(e) => setPublishedDate(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs font-mono bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs text-[#63615B] mb-1">Saat</label>
                <input
                  type="time"
                  value={publishedHour}
                  onChange={(e) => setPublishedHour(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs font-mono bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs text-[#63615B] mb-1">İzlenme</label>
                <input
                  type="number"
                  value={views}
                  onChange={(e) => setViews(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs font-mono bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs text-[#63615B] mb-1">Erişim</label>
                <input
                  type="number"
                  value={reach}
                  onChange={(e) => setReach(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs font-mono bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs text-[#63615B] mb-1">3 sn Kanca Tutma (%)</label>
                <input
                  type="number"
                  value={hookRetention3sPct}
                  onChange={(e) => setHookRetention3sPct(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs font-mono bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs text-[#63615B] mb-1">Takipçi Dışı (%)</label>
                <input
                  type="number"
                  value={nonFollowerReachPct}
                  onChange={(e) => setNonFollowerReachPct(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs font-mono bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs text-[#63615B] mb-1">Ort. İzlenme (sn)</label>
                <input
                  type="number"
                  step="0.1"
                  value={avgWatchSec}
                  onChange={(e) => setAvgWatchSec(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs font-mono bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs text-[#63615B] mb-1">Kaydetme</label>
                <input
                  type="number"
                  value={saves}
                  onChange={(e) => setSaves(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs font-mono bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs text-[#63615B] mb-1">Paylaşım</label>
                <input
                  type="number"
                  value={shares}
                  onChange={(e) => setShares(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs font-mono bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs text-[#63615B] mb-1">Beğeni / Yorum</label>
                <div className="flex gap-1.5">
                  <input
                    type="number"
                    value={likes}
                    onChange={(e) => setLikes(e.target.value)}
                    className="w-1/2 px-2 py-1.5 text-xs font-mono bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg"
                    placeholder="Beğeni"
                  />
                  <input
                    type="number"
                    value={comments}
                    onChange={(e) => setComments(e.target.value)}
                    className="w-1/2 px-2 py-1.5 text-xs font-mono bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg"
                    placeholder="Yorum"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowLogForm(false)}
                className="px-3.5 py-2 text-xs text-[#63615B]"
              >
                İptal
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 text-xs font-medium bg-[#111318] text-white rounded-xl shadow-[0_6px_16px_-6px_rgba(15,23,42,0.3)] disabled:opacity-50"
              >
                {saving ? "Kaydediliyor..." : "İstatistiği Kaydet"}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* 5-Column Tabular KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 border border-slate-900/[0.07] rounded-2xl bg-white/80 divide-y lg:divide-y-0 lg:divide-x divide-slate-900/[0.06]">
        <div className="p-5">
          <p className="text-xs text-[#63615B]">Toplam İzlenme</p>
          <p className="font-mono text-xl font-semibold text-[#111318] mt-1 tabular-nums">
            {totalViews.toLocaleString("tr-TR")}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-[#63615B]">Toplam Erişim</p>
          <p className="font-mono text-xl font-semibold text-[#111318] mt-1 tabular-nums">
            {totalReach.toLocaleString("tr-TR")}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-[#63615B]">Ort. 3 sn Kanca Tutma</p>
          <p className="font-mono text-xl font-semibold text-[#16A34A] mt-1 tabular-nums">
            %{avgHook3s}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-[#63615B]">Kaydetme / Erişim Oranı</p>
          <p className="font-mono text-xl font-semibold text-[#2563EB] mt-1 tabular-nums">
            %{saveRatePct}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-[#63615B]">Takipçi Dışı Keşif</p>
          <p className="font-mono text-xl font-semibold text-[#111318] mt-1 tabular-nums">
            %{avgNonFollower}
          </p>
          <p className="text-[11px] font-mono text-[#63615B] mt-0.5 tabular-nums">
            {totalShares.toLocaleString("tr-TR")} paylaşım
          </p>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 studio-glass rounded-3xl p-6 space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-[#111318]">
              İzlenme ve Organik Erişim Trendi
            </h2>
            <p className="text-xs text-[#63615B] mt-0.5">
              Paylaşım bazlı izlenme ve tekil hesap erişimi gelişimi
            </p>
          </div>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trendData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E4E1DA" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: "#63615B" }} />
                <YAxis tick={{ fontSize: 11, fill: "#63615B" }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#FFFFFF",
                    borderColor: "#E4E1DA",
                    borderRadius: "8px",
                    fontSize: "12px",
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="izlenme"
                  name="İzlenme"
                  stroke="#111110"
                  fill="#111110"
                  fillOpacity={0.08}
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="erisim"
                  name="Erişim"
                  stroke="#2563EB"
                  fill="#2563EB"
                  fillOpacity={0.08}
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="lg:col-span-5 studio-glass rounded-3xl p-6 space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-[#111318]">
              Kanca Tipine Göre 3 sn Tutma (%)
            </h2>
            <p className="text-xs text-[#63615B] mt-0.5">
              Hangi kanca tarzının izleyiciyi videoda tuttuğunu gösterir
            </p>
          </div>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={hookChartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E4E1DA" />
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: "#63615B" }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: "#63615B" }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#FFFFFF",
                    borderColor: "#E4E1DA",
                    borderRadius: "8px",
                    fontSize: "12px",
                  }}
                />
                <Bar
                  dataKey="tutma3sn"
                  name="3 sn Tutma %"
                  fill="#111110"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Active Closed-Loop Learning Summary Banner */}
      <section className="studio-glass rounded-3xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-mono text-[#63615B]">
            Aktif Geri Besleme Kuralı · Son Kalibrasyon: {activeProject.feedbackSummary.lastCalibratedAt}
          </p>
          <p className="text-sm font-medium text-[#111318] leading-relaxed">
            {activeProject.feedbackSummary.nextCycleDirective}
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#F8F9FA] border border-slate-900/[0.07] text-[#111318] rounded-lg hover:bg-[#F3F1EC] whitespace-nowrap shrink-0 self-start md:self-center"
        >
          <Download className="w-3.5 h-3.5" />
          Raporu CSV İndir
        </button>
      </section>

      {/* High-Density Performance Ledger Table */}
      <section className="studio-glass rounded-3xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-900/[0.07]">
          <h2 className="text-sm font-semibold text-[#111318]">
            Paylaşım Performans Dökümü ({logs.length} kayıt)
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-900/[0.07] text-[#63615B] bg-[#F8F9FA]">
                <th className="py-3 px-5 font-medium">Tarih</th>
                <th className="py-3 px-4 font-medium">İçerik & Kanca</th>
                <th className="py-3 px-4 font-medium text-right">İzlenme</th>
                <th className="py-3 px-4 font-medium text-right">3sn Tutma</th>
                <th className="py-3 px-4 font-medium text-right">Takipçi Dışı</th>
                <th className="py-3 px-4 font-medium text-right">Kaydetme</th>
                <th className="py-3 px-4 font-medium text-right">Paylaşım</th>
                <th className="py-3 px-4 font-medium text-right">Sil</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-900/[0.06]">
              {logs
                .slice()
                .reverse()
                .map((log) => (
                  <tr key={log.id} className="hover:bg-[#F8F9FA]">
                    <td className="py-3 px-5 font-mono text-[#63615B] whitespace-nowrap tabular-nums">
                      {log.publishedDate} {log.publishedHour ? `· ${log.publishedHour}` : ""}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-[#111318]">{log.contentTitle}</p>
                      <p className="text-[11px] text-[#63615B]">
                        {log.format.toUpperCase()} · {log.hookType}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-medium text-[#111318] tabular-nums">
                      {log.views.toLocaleString("tr-TR")}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#16A34A]">
                      %{log.hookRetention3sPct}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#111318]">
                      %{log.nonFollowerReachPct}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#2563EB]">
                      {log.saves.toLocaleString("tr-TR")}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#111318]">
                      {log.shares.toLocaleString("tr-TR")}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => onDeletePerformanceLog(log.id)}
                        aria-label="Kaydı sil"
                        className="p-1 text-[#63615B] hover:text-[#DC2626]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
