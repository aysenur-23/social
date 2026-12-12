"use client";

import type {
  BrandTemplate,
  CompetitorProfile,
  ContentItem,
  PerformanceLog,
  Project,
} from "./types";
import { triggerFileDownload } from "./media-store";
import { computeEngagementRatePct } from "./calendar-performance";

function csvEscape(val: unknown): string {
  const str = String(val ?? "");
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function slugifyName(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9ğüşıöç]+/gi, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 32) || "kare_studyo"
  );
}

export function exportWorkspaceJsonBackup(params: {
  projects: Project[];
  templates: BrandTemplate[];
  contents: ContentItem[];
  logs: PerformanceLog[];
  competitors: CompetitorProfile[];
  scopeLabel?: string;
}): void {
  const payload = {
    exportedAt: new Date().toISOString(),
    app: "Kare Stüdyo",
    version: "1.0",
    scope: params.scopeLabel || "Tum_Calisma_Alani",
    counts: {
      projects: params.projects.length,
      templates: params.templates.length,
      contents: params.contents.length,
      performanceLogs: params.logs.length,
      competitors: params.competitors.length,
    },
    projects: params.projects,
    brandTemplates: params.templates,
    contentItems: params.contents,
    performanceLogs: params.logs,
    competitorProfiles: params.competitors,
  };

  const jsonText = JSON.stringify(payload, null, 2);
  const dateStamp = new Date().toISOString().slice(0, 10);
  const slug = slugifyName(params.scopeLabel || "calisma_alani");
  triggerFileDownload(`kare_studyo_${slug}_${dateStamp}.json`, jsonText, true);
}

export function exportProjectContentsCsv(
  project: Project,
  contents: ContentItem[]
): void {
  const headers = [
    "Proje",
    "Instagram",
    "Başlık",
    "Format",
    "Durum",
    "Planlı Tarih",
    "Önerilen Saat",
    "0-3 sn Kanca",
    "Kanca Tipi",
    "AI Kalite Skoru",
    "Etiketler",
    "Açık Revize Sayısı",
  ];

  const rows = contents.map((c) => {
    const openRev = (c.revisionNotes || []).filter((n) => !n.resolved).length;
    return [
      project.name,
      project.instagramHandle,
      c.title,
      c.type,
      c.status,
      c.scheduledAt || "",
      c.bestTimeSlot || "",
      c.hook,
      c.hookType,
      c.qualityAudit ? `${c.qualityAudit.overallScore}/100` : "",
      (c.hashtags || []).join(" "),
      openRev,
    ]
      .map(csvEscape)
      .join(",");
  });

  // UTF-8 BOM for clean Turkish character display in Excel & Google Sheets
  const csv = "\uFEFF" + [headers.map(csvEscape).join(","), ...rows].join("\r\n");
  const dateStamp = new Date().toISOString().slice(0, 10);
  triggerFileDownload(
    `${slugifyName(project.name)}_icerikler_${dateStamp}.csv`,
    csv,
    true
  );
}

export function exportProjectPerformanceCsv(
  project: Project,
  logs: PerformanceLog[]
): void {
  const headers = [
    "Proje",
    "İçerik Başlığı",
    "Format",
    "Kanca Tipi",
    "Yayın Tarihi",
    "Saat",
    "İzlenme",
    "Erişim",
    "Etkileşim Oranı (%)",
    "3sn Kanca Tutma (%)",
    "Takipçi Dışı Keşfet (%)",
    "Ort. İzlenme (sn)",
    "Beğeni",
    "Kaydetme",
    "Paylaşım",
    "Yorum",
  ];

  const rows = logs.map((l) =>
    [
      project.name,
      l.contentTitle,
      l.format,
      l.hookType,
      l.publishedDate,
      l.publishedHour || "",
      l.views,
      l.reach,
      computeEngagementRatePct(l).toFixed(2),
      l.hookRetention3sPct,
      l.nonFollowerReachPct,
      l.avgWatchSec,
      l.likes,
      l.saves,
      l.shares,
      l.comments,
    ]
      .map(csvEscape)
      .join(",")
  );

  const csv = "\uFEFF" + [headers.map(csvEscape).join(","), ...rows].join("\r\n");
  const dateStamp = new Date().toISOString().slice(0, 10);
  triggerFileDownload(
    `${slugifyName(project.name)}_performans_${dateStamp}.csv`,
    csv,
    true
  );
}
