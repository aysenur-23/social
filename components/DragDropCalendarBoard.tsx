"use client";

import React, { useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertCircle,
  BellRing,
  Calendar as CalendarIcon,
  CalendarCheck2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  GripVertical,
  Inbox,
  Send,
  XCircle,
} from "lucide-react";
import type { ContentItem, ContentStatus, Project } from "@/lib/types";
import type { PeakTimeRecommendation } from "@/lib/peak-time-advisor";

export interface ApprovalStatusVisualMeta {
  label: string;
  shortLabel: string;
  cardBg: string;
  cardBorder: string;
  textColor: string;
  badgeBg: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const APPROVAL_STATUS_META: Record<ContentStatus, ApprovalStatusVisualMeta> = {
  pending_approval: {
    label: "Onay Bekliyor",
    shortLabel: "Onay Bekliyor",
    cardBg: "bg-[#FFFBEB]",
    cardBorder: "border-[#FDE68A]",
    textColor: "text-[#92400E]",
    badgeBg: "bg-[#FEF3C7]",
    icon: Clock,
  },
  revision_requested: {
    label: "Revize İstendi",
    shortLabel: "Revize",
    cardBg: "bg-[#FFF1F2]",
    cardBorder: "border-[#FECDD3]",
    textColor: "text-[#9F1239]",
    badgeBg: "bg-[#FFE4E6]",
    icon: AlertCircle,
  },
  approved: {
    label: "Onaylandı",
    shortLabel: "Onaylandı",
    cardBg: "bg-[#ECFDF5]",
    cardBorder: "border-[#A7F3D0]",
    textColor: "text-[#065F46]",
    badgeBg: "bg-[#D1FAE5]",
    icon: CheckCircle2,
  },
  scheduled: {
    label: "Planlandı",
    shortLabel: "Planlandı",
    cardBg: "bg-[#EFF6FF]",
    cardBorder: "border-[#BFDBFE]",
    textColor: "text-[#1E40AF]",
    badgeBg: "bg-[#DBEAFE]",
    icon: CalendarCheck2,
  },
  published: {
    label: "Yayınlandı",
    shortLabel: "Yayınlandı",
    cardBg: "bg-[#F0FDF4]",
    cardBorder: "border-[#BBF7D0]",
    textColor: "text-[#166534]",
    badgeBg: "bg-[#DCFCE7]",
    icon: Send,
  },
  rejected: {
    label: "Reddedildi",
    shortLabel: "Reddedildi",
    cardBg: "bg-[#F5F5F4]",
    cardBorder: "border-[#D6D3D1]",
    textColor: "text-[#57534E]",
    badgeBg: "bg-[#E7E5E4]",
    icon: XCircle,
  },
};

const STATUS_ORDER: ContentStatus[] = [
  "pending_approval",
  "revision_requested",
  "approved",
  "scheduled",
  "published",
  "rejected",
];

const WEEKDAYS_TR = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];

function toIsoDate(d: Date): string {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function getMondayOfWeek(d: Date): Date {
  const copy = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const offset = (copy.getDay() + 6) % 7;
  copy.setDate(copy.getDate() - offset);
  return copy;
}

interface CalendarDayCell {
  isoDate: string;
  date: Date;
  dayNum: number;
  weekdayShort: string;
  monthShort: string;
  isCurrentMonth: boolean;
  isToday: boolean;
  items: ContentItem[];
}

interface DragDropCalendarBoardProps {
  activeProject: Project;
  allProjects: Project[];
  pool: ContentItem[];
  scope: "project" | "all";
  onScopeChange: (scope: "project" | "all") => void;
  selectedItemId: string;
  onSelectItem: (id: string) => void;
  peakRecById: Map<string, PeakTimeRecommendation>;
  busy: boolean;
  onDropItemOnDate: (item: ContentItem, targetIsoDate: string) => Promise<void>;
  onUnscheduleItem: (item: ContentItem) => Promise<void>;
}

export default function DragDropCalendarBoard({
  activeProject,
  allProjects,
  pool,
  scope,
  onScopeChange,
  selectedItemId,
  onSelectItem,
  peakRecById,
  busy,
  onDropItemOnDate,
  onUnscheduleItem,
}: DragDropCalendarBoardProps) {
  const [viewMode, setViewMode] = useState<"month" | "week">("month");
  const [anchorDate, setAnchorDate] = useState<Date>(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  });
  const [statusFilter, setStatusFilter] = useState<ContentStatus | "all">("all");
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverTarget, setDragOverTarget] = useState<string | null>(null);

  const todayIso = toIsoDate(new Date());

  const projectById = useMemo(() => {
    const map = new Map<string, Project>();
    for (const p of allProjects) map.set(p.id, p);
    return map;
  }, [allProjects]);

  const statusCounts = useMemo(() => {
    const counts: Record<ContentStatus, number> = {
      pending_approval: 0,
      revision_requested: 0,
      approved: 0,
      scheduled: 0,
      published: 0,
      rejected: 0,
    };
    for (const item of pool) {
      if (item.status in counts) {
        counts[item.status] += 1;
      }
    }
    return counts;
  }, [pool]);

  const filteredPool = useMemo(() => {
    if (statusFilter === "all") return pool;
    return pool.filter((item) => item.status === statusFilter);
  }, [pool, statusFilter]);

  const scheduledFiltered = useMemo(
    () => filteredPool.filter((item) => Boolean(item.scheduledAt?.trim())),
    [filteredPool]
  );

  const unscheduledFiltered = useMemo(
    () =>
      filteredPool.filter(
        (item) => !item.scheduledAt?.trim() && item.status !== "published"
      ),
    [filteredPool]
  );

  const calendarCells = useMemo<CalendarDayCell[]>(() => {
    const itemsByDate = new Map<string, ContentItem[]>();
    for (const item of scheduledFiltered) {
      const dateKey = (item.scheduledAt || "").slice(0, 10);
      if (!dateKey) continue;
      const list = itemsByDate.get(dateKey) || [];
      list.push(item);
      itemsByDate.set(dateKey, list);
    }
    // Sort items within each day by time
    for (const list of itemsByDate.values()) {
      list.sort((a, b) => (a.scheduledAt || "").localeCompare(b.scheduledAt || ""));
    }

    if (viewMode === "week") {
      const monday = getMondayOfWeek(anchorDate);
      return Array.from({ length: 7 }, (_, idx) => {
        const d = new Date(monday);
        d.setDate(monday.getDate() + idx);
        const isoDate = toIsoDate(d);
        return {
          isoDate,
          date: d,
          dayNum: d.getDate(),
          weekdayShort: WEEKDAYS_TR[idx],
          monthShort: d.toLocaleDateString("tr-TR", { month: "short" }),
          isCurrentMonth: d.getMonth() === anchorDate.getMonth(),
          isToday: isoDate === todayIso,
          items: itemsByDate.get(isoDate) || [],
        };
      });
    }

    // Monthly view: Monday of the week containing the 1st of anchor month -> 35 or 42 days
    const firstOfMonth = new Date(
      anchorDate.getFullYear(),
      anchorDate.getMonth(),
      1
    );
    const lastOfMonth = new Date(
      anchorDate.getFullYear(),
      anchorDate.getMonth() + 1,
      0
    );
    const gridStart = getMondayOfWeek(firstOfMonth);
    const startOffset = Math.round(
      (firstOfMonth.getTime() - gridStart.getTime()) / 86400000
    );
    const totalNeeded = startOffset + lastOfMonth.getDate();
    const cellCount = totalNeeded > 35 ? 42 : 35;

    return Array.from({ length: cellCount }, (_, idx) => {
      const d = new Date(gridStart);
      d.setDate(gridStart.getDate() + idx);
      const isoDate = toIsoDate(d);
      return {
        isoDate,
        date: d,
        dayNum: d.getDate(),
        weekdayShort: WEEKDAYS_TR[(d.getDay() + 6) % 7],
        monthShort: d.toLocaleDateString("tr-TR", { month: "short" }),
        isCurrentMonth: d.getMonth() === anchorDate.getMonth(),
        isToday: isoDate === todayIso,
        items: itemsByDate.get(isoDate) || [],
      };
    });
  }, [anchorDate, viewMode, scheduledFiltered, todayIso]);

  const periodHeading = useMemo(() => {
    if (viewMode === "month") {
      const raw = anchorDate.toLocaleDateString("tr-TR", {
        month: "long",
        year: "numeric",
      });
      return raw.charAt(0).toLocaleUpperCase("tr-TR") + raw.slice(1);
    }
    const monday = getMondayOfWeek(anchorDate);
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    const startStr = monday.toLocaleDateString("tr-TR", {
      day: "numeric",
      month: "short",
    });
    const endStr = sunday.toLocaleDateString("tr-TR", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
    return `${startStr} – ${endStr}`;
  }, [anchorDate, viewMode]);

  const handleNavigate = (direction: -1 | 0 | 1) => {
    if (direction === 0) {
      const now = new Date();
      setAnchorDate(new Date(now.getFullYear(), now.getMonth(), now.getDate()));
      return;
    }
    setAnchorDate((prev) => {
      if (viewMode === "week") {
        const next = new Date(prev);
        next.setDate(prev.getDate() + direction * 7);
        return next;
      }
      return new Date(prev.getFullYear(), prev.getMonth() + direction, 1);
    });
  };

  const handleDragStart = (e: React.DragEvent, item: ContentItem) => {
    if (item.status === "published" || busy) {
      e.preventDefault();
      return;
    }
    e.dataTransfer.setData("text/plain", item.id);
    e.dataTransfer.effectAllowed = "move";
    setDraggingId(item.id);
  };

  const handleDragEnd = () => {
    setDraggingId(null);
    setDragOverTarget(null);
  };

  const handleDropOnCell = async (e: React.DragEvent, isoDate: string) => {
    e.preventDefault();
    const droppedId = e.dataTransfer.getData("text/plain") || draggingId;
    setDraggingId(null);
    setDragOverTarget(null);
    if (!droppedId || busy) return;
    const item = pool.find((c) => c.id === droppedId);
    if (!item || item.status === "published") return;
    if ((item.scheduledAt || "").startsWith(isoDate)) return;
    await onDropItemOnDate(item, isoDate);
  };

  const handleDropToPool = async (e: React.DragEvent) => {
    e.preventDefault();
    const droppedId = e.dataTransfer.getData("text/plain") || draggingId;
    setDraggingId(null);
    setDragOverTarget(null);
    if (!droppedId || busy) return;
    const item = pool.find((c) => c.id === droppedId);
    if (!item || item.status === "published" || !item.scheduledAt) return;
    await onUnscheduleItem(item);
  };

  const mobileDays = calendarCells.filter(
    (cell) => cell.items.length > 0 || cell.isToday || viewMode === "week"
  );

  return (
    <div className="space-y-5">
      {/* Unscheduled Draggable Pool */}
      <section
        onDragOver={(e) => {
          e.preventDefault();
          e.dataTransfer.dropEffect = "move";
          if (dragOverTarget !== "unscheduled_pool") {
            setDragOverTarget("unscheduled_pool");
          }
        }}
        onDragLeave={() => {
          if (dragOverTarget === "unscheduled_pool") setDragOverTarget(null);
        }}
        onDrop={handleDropToPool}
        className={`studio-glass rounded-3xl p-4 sm:p-5 transition-all border ${
          dragOverTarget === "unscheduled_pool"
            ? "border-[#C85A32] bg-[#C85A32]/[0.05] ring-2 ring-[#C85A32]/30"
            : "border-white/80"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <Inbox className="w-4 h-4 text-[#111318]" />
            <h2 className="text-xs sm:text-sm font-medium text-[#111318]">
              Planlanmamış İçerik Havuzu ({unscheduledFiltered.length})
            </h2>
          </div>
          <p className="text-[11px] text-[#64748B]">
            {dragOverTarget === "unscheduled_pool"
              ? "Takvimden çıkarmak için buraya bırakın"
              : "Kartları aşağıdaki takvim günlerine sürükleyip bırakın — onay durumu korunur"}
          </p>
        </div>

        {unscheduledFiltered.length === 0 ? (
          <p className="text-xs text-[#64748B] bg-white/70 border border-dashed border-slate-900/[0.1] rounded-2xl px-4 py-3 text-center">
            Bu filtrede planlanmamış taslak bulunmuyor. Takvimdeki bir kartı buraya sürükleyerek tarihini kaldırabilirsiniz.
          </p>
        ) : (
          <div className="flex gap-2.5 overflow-x-auto pb-1.5">
            {unscheduledFiltered.map((item) => {
              const meta = APPROVAL_STATUS_META[item.status];
              const StatusIcon = meta.icon;
              const selected = selectedItemId === item.id;
              const isDragging = draggingId === item.id;
              const projName =
                scope === "all" ? projectById.get(item.projectId)?.name : undefined;

              return (
                <div
                  key={item.id}
                  draggable={!busy && item.status !== "published"}
                  onDragStart={(e) => handleDragStart(e, item)}
                  onDragEnd={handleDragEnd}
                  onClick={() => onSelectItem(item.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onSelectItem(item.id);
                    }
                  }}
                  className={`w-[228px] shrink-0 text-left p-3 rounded-2xl border transition-all cursor-grab active:cursor-grabbing select-none ${
                    isDragging ? "opacity-45 scale-[0.98]" : ""
                  } ${
                    selected
                      ? "bg-[#111318] text-white border-[#111318] shadow-[0_10px_24px_-10px_rgba(15,23,42,0.45)]"
                      : `${meta.cardBg} ${meta.cardBorder} text-[#111318] hover:shadow-sm`
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-medium ${
                        selected
                          ? "bg-white/15 text-white"
                          : `${meta.badgeBg} ${meta.textColor}`
                      }`}
                    >
                      <StatusIcon className="w-3 h-3 shrink-0" />
                      <span>{meta.shortLabel}</span>
                    </span>
                    <GripVertical
                      className={`w-3.5 h-3.5 shrink-0 ${
                        selected ? "text-white/60" : "text-[#64748B]"
                      }`}
                    />
                  </div>
                  <p className="text-xs font-medium line-clamp-1 mt-2">
                    {item.title}
                  </p>
                  <p
                    className={`text-[10px] font-mono mt-1 truncate tabular-nums ${
                      selected ? "text-white/70" : "text-[#64748B]"
                    }`}
                  >
                    {projName ? `${projName} · ` : ""}
                    {item.type === "reels"
                      ? "Reels"
                      : item.type === "carousel"
                        ? "Karusel"
                        : "Gönderi"}{" "}
                    · {item.bestTimeSlot}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Main Monthly / Weekly Drag-and-Drop Calendar Surface */}
      <section className="studio-glass rounded-3xl overflow-hidden">
        {/* Top Toolbar: Navigation + View Mode + Scope */}
        <div className="px-5 sm:px-6 py-4 border-b border-slate-900/[0.06] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex items-center gap-1 p-1 bg-slate-900/[0.04] rounded-xl">
              <button
                type="button"
                onClick={() => handleNavigate(-1)}
                aria-label={viewMode === "month" ? "Önceki ay" : "Önceki hafta"}
                className="p-1.5 text-[#525866] hover:text-[#111318] hover:bg-white rounded-lg transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => handleNavigate(0)}
                className="px-2.5 py-1 text-xs font-medium text-[#111318] hover:bg-white rounded-lg transition-colors"
              >
                Bugün
              </button>
              <button
                type="button"
                onClick={() => handleNavigate(1)}
                aria-label={viewMode === "month" ? "Sonraki ay" : "Sonraki hafta"}
                className="p-1.5 text-[#525866] hover:text-[#111318] hover:bg-white rounded-lg transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              <CalendarIcon className="w-4 h-4 text-[#111318] shrink-0" />
              <h2 className="font-display text-lg sm:text-xl font-normal text-[#111318] tabular-nums">
                {periodHeading}
              </h2>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Monthly / Weekly Toggle */}
            <div
              role="group"
              aria-label="Takvim görünümü"
              className="flex items-center gap-1 p-1 bg-slate-900/[0.04] rounded-xl"
            >
              <button
                type="button"
                onClick={() => setViewMode("month")}
                className={`px-3 py-1 text-xs font-medium rounded-lg transition-all whitespace-nowrap ${
                  viewMode === "month"
                    ? "bg-[#111318] text-white shadow-sm"
                    : "text-[#525866] hover:text-[#111318]"
                }`}
              >
                Aylık
              </button>
              <button
                type="button"
                onClick={() => setViewMode("week")}
                className={`px-3 py-1 text-xs font-medium rounded-lg transition-all whitespace-nowrap ${
                  viewMode === "week"
                    ? "bg-[#111318] text-white shadow-sm"
                    : "text-[#525866] hover:text-[#111318]"
                }`}
              >
                Haftalık
              </button>
            </div>

            {/* Project / All Scope Toggle */}
            <div className="flex items-center gap-1 p-1 bg-slate-900/[0.04] rounded-xl">
              <button
                type="button"
                onClick={() => onScopeChange("project")}
                className={`px-3 py-1 text-xs font-medium rounded-lg transition-all whitespace-nowrap ${
                  scope === "project"
                    ? "bg-white text-[#111318] shadow-sm"
                    : "text-[#525866]"
                }`}
              >
                Bu Proje
              </button>
              <button
                type="button"
                onClick={() => onScopeChange("all")}
                className={`px-3 py-1 text-xs font-medium rounded-lg transition-all whitespace-nowrap ${
                  scope === "all"
                    ? "bg-white text-[#111318] shadow-sm"
                    : "text-[#525866]"
                }`}
              >
                Tüm Projeler
              </button>
            </div>
          </div>
        </div>

        {/* Interactive Approval-Status Color Filter Legend */}
        <div className="px-5 sm:px-6 py-3 bg-white/60 border-b border-slate-900/[0.06] flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setStatusFilter("all")}
              className={`px-2.5 py-1 text-[11px] font-medium rounded-lg border transition-colors whitespace-nowrap tabular-nums ${
                statusFilter === "all"
                  ? "bg-[#111318] text-white border-[#111318]"
                  : "bg-white text-[#525866] border-slate-900/[0.08] hover:text-[#111318]"
              }`}
            >
              Tümü ({pool.length})
            </button>
            {STATUS_ORDER.map((statusKey) => {
              const meta = APPROVAL_STATUS_META[statusKey];
              const Icon = meta.icon;
              const active = statusFilter === statusKey;
              return (
                <button
                  key={statusKey}
                  type="button"
                  onClick={() => setStatusFilter(active ? "all" : statusKey)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium rounded-lg border transition-all whitespace-nowrap tabular-nums ${
                    active
                      ? `${meta.cardBg} ${meta.cardBorder} ${meta.textColor} ring-1 ring-current`
                      : `${meta.cardBg} ${meta.cardBorder} ${meta.textColor} opacity-85 hover:opacity-100`
                  }`}
                >
                  <Icon className="w-3 h-3 shrink-0" />
                  <span>{meta.label}</span>
                  <span className="font-mono text-[10px] opacity-80">
                    {statusCounts[statusKey]}
                  </span>
                </button>
              );
            })}
          </div>

          <span className="text-[11px] font-mono text-[#64748B] tabular-nums">
            Zirve:{" "}
            {(activeProject.feedbackSummary.bestHours || ["19:30"]).join(" / ")}
          </span>
        </div>

        {/* Desktop / Tablet Grid with Animated Monthly / Weekly View Switch */}
        <AnimatePresence mode="wait">
          <motion.div
            key={`${viewMode}_${periodHeading}`}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16 }}
            className="hidden md:block"
          >
            <div className="grid grid-cols-7 border-b border-slate-900/[0.06] bg-white/50">
              {WEEKDAYS_TR.map((day, idx) => {
                const weekCell = viewMode === "week" ? calendarCells[idx] : null;
                return (
                  <div
                    key={day}
                    className={`py-2.5 px-2 text-center text-[11px] font-mono ${
                      weekCell?.isToday
                        ? "text-[#1E40AF] font-semibold bg-[#EFF6FF]/60"
                        : "text-[#64748B]"
                    }`}
                  >
                    {day}
                    {weekCell && (
                      <span className="ml-1.5 tabular-nums">
                        {weekCell.dayNum} {weekCell.monthShort}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="grid grid-cols-7 divide-x divide-y divide-slate-900/[0.06]">
              {calendarCells.map((cell) => {
                const isDropOver = dragOverTarget === cell.isoDate;
                return (
                  <div
                    key={cell.isoDate}
                    onDragOver={(e) => {
                      e.preventDefault();
                      e.dataTransfer.dropEffect = "move";
                      if (dragOverTarget !== cell.isoDate) {
                        setDragOverTarget(cell.isoDate);
                      }
                    }}
                    onDragLeave={() => {
                      if (dragOverTarget === cell.isoDate) {
                        setDragOverTarget(null);
                      }
                    }}
                    onDrop={(e) => handleDropOnCell(e, cell.isoDate)}
                    className={`${
                      viewMode === "week" ? "min-h-[300px]" : "min-h-[122px]"
                    } p-2 space-y-1.5 transition-colors relative ${
                      isDropOver
                        ? "bg-[#C85A32]/[0.08] ring-2 ring-inset ring-[#C85A32]"
                        : cell.isToday
                          ? "bg-[#EFF6FF]/40"
                          : cell.isCurrentMonth || viewMode === "week"
                            ? "bg-white/45"
                            : "bg-slate-900/[0.02]"
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                      <span
                        className={
                          cell.isToday
                            ? "font-semibold text-[#1E40AF]"
                            : cell.isCurrentMonth || viewMode === "week"
                              ? "text-[#525866]"
                              : "text-[#94A3B8]"
                        }
                      >
                        {cell.dayNum}{" "}
                        {cell.dayNum === 1 || viewMode === "week"
                          ? cell.monthShort
                          : ""}
                      </span>
                      {isDropOver ? (
                        <span className="text-[10px] font-sans font-medium text-[#C85A32]">
                          Bırak
                        </span>
                      ) : (
                        cell.items.length > 0 && (
                          <span className="text-[10px] text-[#94A3B8]">
                            {cell.items.length}
                          </span>
                        )
                      )}
                    </div>

                    <div className="space-y-1.5">
                      {cell.items.map((item) => {
                        const meta = APPROVAL_STATUS_META[item.status];
                        const StatusIcon = meta.icon;
                        const timePart =
                          (item.scheduledAt || "").split("T")[1]?.slice(0, 5) ||
                          "";
                        const active = selectedItemId === item.id;
                        const isDragging = draggingId === item.id;
                        const itemRec = peakRecById.get(item.id);
                        const needsPeakShift = Boolean(
                          itemRec &&
                            !itemRec.isAlreadyOptimal &&
                            item.status === "scheduled"
                        );
                        const canDrag = item.status !== "published" && !busy;

                        return (
                          <div
                            key={item.id}
                            draggable={canDrag}
                            onDragStart={(e) => handleDragStart(e, item)}
                            onDragEnd={handleDragEnd}
                            onClick={() => onSelectItem(item.id)}
                            role="button"
                            tabIndex={0}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                onSelectItem(item.id);
                              }
                            }}
                            className={`w-full text-left px-2 py-1.5 rounded-xl text-[11px] leading-tight transition-all border select-none ${
                              canDrag
                                ? "cursor-grab active:cursor-grabbing"
                                : "cursor-pointer"
                            } ${isDragging ? "opacity-40 scale-[0.97]" : ""} ${
                              active
                                ? "bg-[#111318] text-white border-[#111318] shadow-sm"
                                : `${meta.cardBg} ${meta.cardBorder} text-[#111318] hover:border-[#111318]/40`
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1 font-mono text-[10px] tabular-nums">
                              <span className="inline-flex items-center gap-1 min-w-0 truncate">
                                <StatusIcon
                                  className={`w-3 h-3 shrink-0 ${
                                    active ? "text-white" : meta.textColor
                                  }`}
                                />
                                <span
                                  className={
                                    active ? "text-white/85" : meta.textColor
                                  }
                                >
                                  {timePart || "Saat yok"}
                                </span>
                              </span>
                              <span className="inline-flex items-center gap-1 shrink-0">
                                {needsPeakShift && (
                                  <BellRing
                                    className={`w-2.5 h-2.5 ${
                                      active ? "text-amber-300" : "text-[#B45309]"
                                    }`}
                                  />
                                )}
                                {canDrag && (
                                  <GripVertical
                                    className={`w-3 h-3 ${
                                      active ? "text-white/50" : "text-[#94A3B8]"
                                    }`}
                                  />
                                )}
                              </span>
                            </div>

                            <span className="line-clamp-1 font-medium mt-1 block">
                              {item.title}
                            </span>

                            {viewMode === "week" && (
                              <div className="mt-1.5 space-y-1">
                                <span
                                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-medium ${
                                    active
                                      ? "bg-white/15 text-white"
                                      : `${meta.badgeBg} ${meta.textColor}`
                                  }`}
                                >
                                  {meta.label}
                                </span>
                                {item.hook && (
                                  <p
                                    className={`text-[10px] line-clamp-2 leading-snug ${
                                      active ? "text-white/75" : "text-[#525866]"
                                    }`}
                                  >
                                    {item.hook}
                                  </p>
                                )}
                                <p
                                  className={`text-[10px] font-mono ${
                                    active ? "text-white/65" : "text-[#64748B]"
                                  }`}
                                >
                                  {item.type === "reels"
                                    ? "Reels"
                                    : item.type === "carousel"
                                      ? "Karusel"
                                      : "Gönderi"}
                                  {scope === "all" &&
                                  projectById.get(item.projectId)?.name
                                    ? ` · ${projectById.get(item.projectId)?.name}`
                                    : ""}
                                </p>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </motion.div>
        </AnimatePresence>

        {/* Mobile Day-List Fallback */}
        <div className="md:hidden divide-y divide-slate-900/[0.06]">
          {mobileDays.length === 0 ? (
            <p className="p-6 text-xs text-center text-[#64748B]">
              Bu tarih aralığında ve filtrede planlı içerik bulunmuyor.
            </p>
          ) : (
            mobileDays.map((cell) => (
              <div key={cell.isoDate} className="p-4 space-y-2.5">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span
                    className={
                      cell.isToday
                        ? "font-semibold text-[#1E40AF]"
                        : "text-[#111318]"
                    }
                  >
                    {cell.dayNum} {cell.monthShort} · {cell.weekdayShort}
                    {cell.isToday ? " (Bugün)" : ""}
                  </span>
                  <span className="text-[#64748B] tabular-nums">
                    {cell.items.length} paylaşım
                  </span>
                </div>

                {cell.items.length === 0 ? (
                  <p className="text-xs text-[#64748B]">
                    Bu gün için planlı paylaşım yok.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {cell.items.map((item) => {
                      const meta = APPROVAL_STATUS_META[item.status];
                      const StatusIcon = meta.icon;
                      const timePart =
                        (item.scheduledAt || "").split("T")[1]?.slice(0, 5) ||
                        "";
                      const active = selectedItemId === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => onSelectItem(item.id)}
                          className={`w-full text-left p-3 rounded-2xl border transition-colors ${
                            active
                              ? "bg-[#111318] text-white border-[#111318]"
                              : `${meta.cardBg} ${meta.cardBorder} text-[#111318]`
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
                            <span
                              className={`inline-flex items-center gap-1 font-sans font-medium ${
                                active ? "text-white" : meta.textColor
                              }`}
                            >
                              <StatusIcon className="w-3.5 h-3.5 shrink-0" />
                              <span>{meta.label}</span>
                            </span>
                            <span className={active ? "text-white/80" : "text-[#525866]"}>
                              {timePart} ·{" "}
                              {item.type === "reels"
                                ? "Reels"
                                : item.type === "carousel"
                                  ? "Karusel"
                                  : "Gönderi"}
                            </span>
                          </div>
                          <p className="text-xs font-medium mt-1.5">
                            {item.title}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
