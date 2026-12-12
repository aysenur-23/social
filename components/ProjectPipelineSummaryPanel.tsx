"use client";

import React, { useMemo } from "react";
import { motion } from "motion/react";
import {
  ArrowRight,
  CalendarCheck2,
  CheckCircle2,
  Circle,
  Clapperboard,
  Clock,
  Compass,
  FolderKanban,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import type {
  ActiveSection,
  ContentItem,
  PerformanceLog,
  Project,
} from "@/lib/types";
import {
  computeProjectPipelineSummary,
  type PipelineStatusTone,
  type ProjectPipelineStageKey,
} from "@/lib/project-pipeline";

interface ProjectPipelineSummaryPanelProps {
  activeProject: Project;
  allProjects: Project[];
  projectContents: ContentItem[];
  allContents: ContentItem[];
  projectLogs: PerformanceLog[];
  scope: "project" | "all";
  onScopeChange: (scope: "project" | "all") => void;
  onNavigate: (section: ActiveSection) => void;
  onSelectProject: (projectId: string) => void;
}

export const PIPELINE_STATUS_STYLES: Record<
  PipelineStatusTone,
  {
    pillClass: string;
    barClass: string;
    stepAccentClass: string;
    iconClass: string;
  }
> = {
  indigo: {
    pillClass:
      "bg-[#EEF2FF] text-[#3730A3] border-[#C7D2FE]",
    barClass: "bg-[#4F46E5]",
    stepAccentClass: "bg-[#4F46E5]",
    iconClass: "text-[#4F46E5]",
  },
  violet: {
    pillClass:
      "bg-[#F3E8FF] text-[#6B21A8] border-[#DDD6FE]",
    barClass: "bg-[#7C3AED]",
    stepAccentClass: "bg-[#7C3AED]",
    iconClass: "text-[#7C3AED]",
  },
  rose: {
    pillClass:
      "bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]",
    barClass: "bg-[#DC2626]",
    stepAccentClass: "bg-[#DC2626]",
    iconClass: "text-[#DC2626]",
  },
  amber: {
    pillClass:
      "bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]",
    barClass: "bg-[#D97706]",
    stepAccentClass: "bg-[#D97706]",
    iconClass: "text-[#D97706]",
  },
  blue: {
    pillClass:
      "bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]",
    barClass: "bg-[#2563EB]",
    stepAccentClass: "bg-[#2563EB]",
    iconClass: "text-[#2563EB]",
  },
  emerald: {
    pillClass:
      "bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]",
    barClass: "bg-[#059669]",
    stepAccentClass: "bg-[#059669]",
    iconClass: "text-[#059669]",
  },
};

export function PipelineStageIcon({
  stageKey,
  className = "w-3.5 h-3.5",
}: {
  stageKey: ProjectPipelineStageKey;
  className?: string;
}) {
  switch (stageKey) {
    case "analysis":
      return <Compass className={className} />;
    case "production":
      return <Clapperboard className={className} />;
    case "revision":
      return <RotateCcw className={className} />;
    case "approval":
      return <Clock className={className} />;
    case "scheduling":
      return <CalendarCheck2 className={className} />;
    case "published":
      return <Sparkles className={className} />;
  }
}

export function ProjectStatusPill({
  stageKey,
  label,
  tone,
  size = "md",
}: {
  stageKey: ProjectPipelineStageKey;
  label: string;
  tone: PipelineStatusTone;
  size?: "sm" | "md";
}) {
  const style = PIPELINE_STATUS_STYLES[tone];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-medium whitespace-nowrap shrink-0 ${
        size === "sm" ? "px-2.5 py-0.5 text-[11px]" : "px-3.5 py-1 text-xs"
      } ${style.pillClass}`}
    >
      <PipelineStageIcon
        stageKey={stageKey}
        className={size === "sm" ? "w-3 h-3 shrink-0" : "w-3.5 h-3.5 shrink-0"}
      />
      <span>{label}</span>
    </span>
  );
}

export default function ProjectPipelineSummaryPanel({
  activeProject,
  allProjects,
  projectContents,
  allContents,
  projectLogs,
  scope,
  onScopeChange,
  onNavigate,
  onSelectProject,
}: ProjectPipelineSummaryPanelProps) {
  const activeSummary = useMemo(
    () => computeProjectPipelineSummary(activeProject, projectContents, projectLogs),
    [activeProject, projectContents, projectLogs]
  );

  const allProjectSummaries = useMemo(() => {
    return allProjects.map((project) => {
      const contentsForProject = allContents.filter(
        (c) => c.projectId === project.id
      );
      const logsForProject =
        project.id === activeProject.id ? projectLogs : [];
      return {
        project,
        summary: computeProjectPipelineSummary(
          project,
          contentsForProject,
          logsForProject
        ),
      };
    });
  }, [allProjects, allContents, activeProject.id, projectLogs]);

  const stageDistribution = useMemo(() => {
    const counts = {
      analysis: 0,
      production: 0,
      approval: 0,
      scheduling: 0,
      published: 0,
    };
    for (const entry of allProjectSummaries) {
      if (entry.summary.stageKey === "revision") {
        counts.approval += 1;
      } else {
        counts[entry.summary.stageKey] += 1;
      }
    }
    return counts;
  }, [allProjectSummaries]);

  const activeStyle = PIPELINE_STATUS_STYLES[activeSummary.statusTone];

  return (
    <section
      aria-label="Proje süreç özeti ve içerik üretim aşamaları"
      className="studio-glass rounded-3xl overflow-hidden"
    >
      {/* Top Editorial Header Band */}
      <div className="px-7 sm:px-9 py-6 sm:py-7 border-b border-slate-900/[0.06] flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2.5 min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="font-display text-2xl sm:text-[28px] font-normal tracking-[-0.02em] leading-tight text-[#111318]">
              {scope === "all" && allProjects.length > 1
                ? "Portföy Süreç Özeti"
                : "Proje Süreç Özeti"}
            </h2>
            {scope === "project" || allProjects.length <= 1 ? (
              <ProjectStatusPill
                stageKey={activeSummary.stageKey}
                label={activeSummary.statusPillLabel}
                tone={activeSummary.statusTone}
              />
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-900/[0.08] bg-white/80 px-3 py-1 text-xs font-medium text-[#111318] whitespace-nowrap shrink-0">
                <FolderKanban className="w-3.5 h-3.5 text-[#525866]" />
                <span>{allProjects.length} aktif proje izleniyor</span>
              </span>
            )}
          </div>

          <p className="text-sm text-[#525866] leading-relaxed max-w-2xl">
            {scope === "all" && allProjects.length > 1
              ? "Tüm markalarınızın analizden yayına uzanan güncel içerik üretim aşamalarını tek bakışta izleyin."
              : activeSummary.stageHeadline}
          </p>
        </div>

        {/* Right Controls: Progress Readout + Scope Switcher + Next Action */}
        <div className="flex flex-wrap items-center gap-3.5 shrink-0">
          {allProjects.length > 1 && (
            <div className="flex items-center gap-1 p-1 bg-slate-900/[0.04] border border-slate-900/[0.06] rounded-xl">
              <button
                type="button"
                onClick={() => onScopeChange("project")}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all whitespace-nowrap shrink-0 ${
                  scope === "project"
                    ? "bg-white text-[#111318] shadow-[0_1px_4px_rgba(15,23,42,0.08)]"
                    : "text-[#64748B] hover:text-[#111318]"
                }`}
              >
                Aktif Akış
              </button>
              <button
                type="button"
                onClick={() => onScopeChange("all")}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all whitespace-nowrap shrink-0 ${
                  scope === "all"
                    ? "bg-white text-[#111318] shadow-[0_1px_4px_rgba(15,23,42,0.08)]"
                    : "text-[#64748B] hover:text-[#111318]"
                }`}
              >
                Tüm Projeler ({allProjects.length})
              </button>
            </div>
          )}

          {scope === "project" || allProjects.length <= 1 ? (
            <>
              <div className="hidden sm:flex flex-col items-end pr-1">
                <span className="text-[11px] font-mono text-[#64748B]">
                  Döngü İlerlemesi
                </span>
                <span className="font-display text-2xl leading-none text-[#111318] tabular-nums">
                  %{activeSummary.progressPct}
                </span>
              </div>

              <button
                type="button"
                onClick={() =>
                  onNavigate(activeSummary.recommendedAction.section)
                }
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium bg-[#111318] text-white rounded-xl hover:bg-[#1E222B] transition-colors shadow-[0_6px_16px_-6px_rgba(15,23,42,0.3)] whitespace-nowrap shrink-0"
              >
                <span>{activeSummary.recommendedAction.label}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate("portfolio")}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium bg-[#111318] text-white rounded-xl hover:bg-[#1E222B] transition-colors whitespace-nowrap shrink-0"
            >
              <span>Portföy Merkezini Aç</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {scope === "project" || allProjects.length <= 1 ? (
        <>
          {/* Smooth Continuous Progress Rail */}
          <div className="px-7 sm:px-9 pt-5 pb-1">
            <div className="flex items-center justify-between text-[11px] font-mono text-[#64748B] mb-2">
              <span className="truncate">
                {activeProject.name} · {activeProject.instagramHandle}
              </span>
              <span className="tabular-nums text-[#111318] font-medium shrink-0">
                %{activeSummary.progressPct} tamamlandı
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-slate-900/[0.06] overflow-hidden">
              <motion.div
                key={`${activeProject.id}-${activeSummary.progressPct}`}
                initial={{ width: 0 }}
                animate={{ width: `${activeSummary.progressPct}%` }}
                transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
                className={`h-full rounded-full ${activeStyle.barClass}`}
              />
            </div>
          </div>

          {/* 5-Stage Interactive Production Pipeline Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 divide-y sm:divide-y-0 lg:divide-x divide-slate-900/[0.06] mt-4 border-t border-slate-900/[0.06]">
            {activeSummary.steps.map((step) => {
              const isCompleted = step.state === "completed";
              const isActive = step.state === "active";

              return (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => onNavigate(step.targetSection)}
                  className={`group relative text-left p-6 transition-colors flex flex-col justify-between gap-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#111318] ${
                    isActive
                      ? "bg-white/80 hover:bg-white"
                      : "hover:bg-white/55"
                  }`}
                >
                  {/* Top hairline accent solely on active stage */}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className={`absolute inset-x-0 top-0 h-[2px] ${activeStyle.stepAccentClass}`}
                    />
                  )}

                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-mono text-[#64748B] tabular-nums">
                        {step.orderLabel}
                      </span>
                      {isCompleted ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#047857]">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          <span>Tamamlandı</span>
                        </span>
                      ) : isActive ? (
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] font-medium ${activeStyle.iconClass}`}
                        >
                          <PipelineStageIcon
                            stageKey={activeSummary.stageKey}
                            className="w-3.5 h-3.5 shrink-0"
                          />
                          <span>Aktif Aşama</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] text-[#94A3B8]">
                          <Circle className="w-3 h-3 shrink-0" />
                          <span>Sırada</span>
                        </span>
                      )}
                    </div>

                    <div className="space-y-1">
                      <h3
                        className={`text-[15px] font-medium leading-snug ${
                          isActive || isCompleted
                            ? "text-[#111318]"
                            : "text-[#64748B]"
                        }`}
                      >
                        {step.title}
                      </h3>
                      <p className="font-mono text-xs text-[#111318] tabular-nums">
                        {step.metricLabel}
                      </p>
                    </div>

                    <p className="text-xs text-[#64748B] leading-relaxed line-clamp-2">
                      {step.detail}
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-900/[0.05] text-xs font-medium text-[#525866] group-hover:text-[#111318] transition-colors">
                    <span className="truncate">{step.actionLabel}</span>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0 transition-transform group-hover:translate-x-0.5" />
                  </div>
                </button>
              );
            })}
          </div>

          {/* Unboxed Editorial Diagnostics Footer Strip */}
          <div className="px-7 sm:px-9 py-4 bg-slate-900/[0.02] border-t border-slate-900/[0.06] flex flex-wrap items-center justify-between gap-x-6 gap-y-2.5 text-xs text-[#525866]">
            <p className="truncate max-w-xl">
              <span className="font-medium text-[#111318]">Önerilen Adım:</span>{" "}
              {activeSummary.recommendedAction.description}
            </p>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 font-mono text-[11px] text-[#64748B] tabular-nums">
              <span>
                AI Kalite:{" "}
                <strong className="font-medium text-[#111318]">
                  {activeSummary.metrics.avgQualityScore !== null
                    ? `${activeSummary.metrics.avgQualityScore}/100`
                    : "Henüz yok"}
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => onNavigate("approval")}
                className="hover:text-[#111318] transition-colors"
              >
                Açık Revize:{" "}
                <strong
                  className={`font-medium ${
                    activeSummary.metrics.openRevisionNotesCount > 0
                      ? "text-[#B91C1C]"
                      : "text-[#111318]"
                  }`}
                >
                  {activeSummary.metrics.openRevisionNotesCount}
                </strong>
              </button>
              <span aria-hidden="true">·</span>
              <span>
                Marka DNA:{" "}
                <strong className="font-medium text-[#111318]">
                  %{activeSummary.metrics.dnaApprovalRatePct}
                </strong>
              </span>
              {activeSummary.metrics.nextScheduledLabel && (
                <>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={() => onNavigate("calendar")}
                    className="hover:text-[#111318] transition-colors"
                  >
                    Sıradaki:{" "}
                    <strong className="font-medium text-[#1D4ED8]">
                      {activeSummary.metrics.nextScheduledLabel}
                    </strong>
                  </button>
                </>
              )}
            </div>
          </div>
        </>
      ) : (
        /* Multi-Project Stage Matrix View */
        <div>
          {/* Stage Distribution Summary Strip */}
          <div className="px-7 sm:px-9 py-4 bg-slate-900/[0.02] border-b border-slate-900/[0.06] flex flex-wrap items-center gap-3 text-xs">
            <span className="font-mono text-[11px] text-[#64748B] mr-1">
              Aşama Dağılımı:
            </span>
            <ProjectStatusPill
              stageKey="analysis"
              label={`Analiz (${stageDistribution.analysis})`}
              tone="indigo"
              size="sm"
            />
            <ProjectStatusPill
              stageKey="production"
              label={`Üretim (${stageDistribution.production})`}
              tone="violet"
              size="sm"
            />
            <ProjectStatusPill
              stageKey="approval"
              label={`Onay / Revize (${stageDistribution.approval})`}
              tone="amber"
              size="sm"
            />
            <ProjectStatusPill
              stageKey="scheduling"
              label={`Planlama (${stageDistribution.scheduling})`}
              tone="blue"
              size="sm"
            />
            <ProjectStatusPill
              stageKey="published"
              label={`Yayında (${stageDistribution.published})`}
              tone="emerald"
              size="sm"
            />
          </div>

          {/* Hairline-Divided Project Pipeline Rows */}
          <div className="divide-y divide-slate-900/[0.06]">
            {allProjectSummaries.map(({ project, summary }) => {
              const isCurrent = project.id === activeProject.id;
              const style = PIPELINE_STATUS_STYLES[summary.statusTone];

              return (
                <div
                  key={project.id}
                  className={`px-7 sm:px-9 py-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 transition-colors ${
                    isCurrent ? "bg-white/75" : "hover:bg-white/50"
                  }`}
                >
                  <div className="min-w-0 lg:w-[30%] space-y-1">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-medium text-[#111318] truncate">
                        {project.name}
                      </h3>
                      {isCurrent && (
                        <span className="text-[11px] font-mono text-[#64748B] shrink-0">
                          · Seçili
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-mono text-[#64748B] truncate">
                      {project.instagramHandle} · {project.category}
                    </p>
                  </div>

                  {/* Mini 5-Step Segmented Pipeline Bar */}
                  <div className="flex-1 max-w-xs space-y-1.5">
                    <div className="grid grid-cols-5 gap-1.5">
                      {summary.steps.map((step) => (
                        <div
                          key={step.id}
                          title={`${step.title}: ${step.metricLabel}`}
                          className={`h-1.5 rounded-full transition-colors ${
                            step.state === "completed"
                              ? "bg-[#111318]"
                              : step.state === "active"
                                ? style.barClass
                                : "bg-slate-900/[0.08]"
                          }`}
                        />
                      ))}
                    </div>
                    <p className="text-[11px] font-mono text-[#64748B] tabular-nums">
                      {summary.metrics.totalActiveDrafts} taslak ·{" "}
                      {summary.metrics.scheduledCount} planlı · %
                      {summary.progressPct}
                    </p>
                  </div>

                  {/* Status-Pill + Switch Action */}
                  <div className="flex items-center justify-between lg:justify-end gap-3 shrink-0">
                    <ProjectStatusPill
                      stageKey={summary.stageKey}
                      label={summary.statusPillLabel}
                      tone={summary.statusTone}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        onSelectProject(project.id);
                        onScopeChange("project");
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#111318] bg-white border border-slate-900/[0.08] rounded-xl hover:border-[#111318] transition-colors whitespace-nowrap shrink-0"
                    >
                      <span>{isCurrent ? "Akışı İncele" : "Projeye Geç"}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
