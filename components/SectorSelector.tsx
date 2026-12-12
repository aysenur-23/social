"use client";

import React, { useMemo, useState } from "react";
import {
  Building2,
  Check,
  ChevronDown,
  ChevronUp,
  Cpu,
  HeartPulse,
  PenLine,
  Search,
  ShoppingBag,
  Sparkles,
} from "lucide-react";
import {
  SECTOR_CATALOG,
  SECTOR_GROUPS,
  resolveSectorProfile,
  type SectorGroupId,
  type SectorProfile,
} from "@/lib/sector-catalog";
import { clampStr } from "@/lib/types";

interface SectorSelectorProps {
  sectorId?: string;
  category: string;
  onChange: (selection: {
    sectorId: string;
    category: string;
    profile: SectorProfile;
  }) => void;
  variant?: "full" | "compact";
  label?: string;
  helperText?: string;
}

const GROUP_ICONS: Record<
  Exclude<SectorGroupId, "custom">,
  React.ComponentType<{ className?: string }>
> = {
  lifestyle: ShoppingBag,
  tech_commerce: Cpu,
  health_edu: HeartPulse,
  real_estate_local: Building2,
};

export default function SectorSelector({
  sectorId,
  category,
  onChange,
  variant = "full",
  label = "Sektör Seçimi",
  helperText,
}: SectorSelectorProps) {
  const activeProfile = useMemo(
    () => resolveSectorProfile(sectorId, category),
    [sectorId, category]
  );

  const [expanded, setExpanded] = useState(variant === "full");
  const [activeGroup, setActiveGroup] = useState<
    Exclude<SectorGroupId, "custom"> | "all"
  >(activeProfile.groupId === "custom" ? "all" : activeProfile.groupId);
  const [searchQuery, setSearchQuery] = useState("");
  const [customMode, setCustomMode] = useState(Boolean(activeProfile.isCustom));
  const [customDraft, setCustomDraft] = useState(
    activeProfile.isCustom ? activeProfile.label : ""
  );

  const filteredSectors = useMemo(() => {
    const q = searchQuery.trim().toLocaleLowerCase("tr-TR");
    return SECTOR_CATALOG.filter((s) => {
      const matchesGroup = activeGroup === "all" || s.groupId === activeGroup;
      if (!matchesGroup) return false;
      if (!q) return true;
      return (
        s.label.toLocaleLowerCase("tr-TR").includes(q) ||
        s.shortDescription.toLocaleLowerCase("tr-TR").includes(q) ||
        s.keywords.some((kw) => kw.toLocaleLowerCase("tr-TR").includes(q))
      );
    });
  }, [activeGroup, searchQuery]);

  const handlePickPreset = (sector: SectorProfile) => {
    setCustomMode(false);
    onChange({
      sectorId: sector.id,
      category: sector.label,
      profile: sector,
    });
    if (variant === "compact") {
      setExpanded(false);
    }
  };

  const handleApplyCustom = () => {
    const clean = clampStr(customDraft, 60);
    if (!clean) return;
    const customProfile = resolveSectorProfile("custom", clean);
    onChange({
      sectorId: customProfile.id,
      category: clean,
      profile: customProfile,
    });
    if (variant === "compact") {
      setExpanded(false);
    }
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <label className="block text-xs font-medium text-[#111318]">
            {label}
          </label>
          {helperText && (
            <p className="text-[11px] text-[#64748B] mt-0.5">{helperText}</p>
          )}
        </div>

        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-slate-900/[0.09] text-[#111318] rounded-xl hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
        >
          <span className="truncate max-w-[190px]">{activeProfile.label}</span>
          {expanded ? (
            <ChevronUp className="w-3.5 h-3.5 text-[#64748B] shrink-0" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 text-[#64748B] shrink-0" />
          )}
        </button>
      </div>

      {/* Selected Sector Playbook Strip */}
      <div className="px-3.5 py-2.5 bg-[#F8F9FA] border border-slate-900/[0.07] rounded-xl flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex items-center gap-2 min-w-0">
          <Sparkles className="w-3.5 h-3.5 text-[#C85A32] shrink-0" />
          <span className="text-[#111318] font-medium truncate">
            {activeProfile.label}
          </span>
          <span className="text-[#CBD5E1]" aria-hidden="true">
            ·
          </span>
          <span className="text-[#525866] truncate">
            {activeProfile.groupLabel}
          </span>
        </div>
        <span className="font-mono text-[#64748B] tabular-nums shrink-0">
          Zirve: {activeProfile.peakDays.slice(0, 2).join(", ")} ·{" "}
          {activeProfile.peakHours[0]}
        </span>
      </div>

      {expanded && (
        <div className="bg-white border border-slate-900/[0.09] rounded-2xl p-3.5 sm:p-4 space-y-3.5 shadow-[0_10px_28px_-14px_rgba(15,23,42,0.14)]">
          {/* Search + Custom Mode Toggle */}
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Sektör ara (ör. kozmetik, fintech, klinik, mimarlık)..."
                className="w-full min-h-[38px] pl-8 pr-3 py-1.5 text-xs bg-[#F8F9FA] border border-slate-900/[0.08] rounded-xl text-[#111318] focus:outline-none focus:border-[#111318]"
              />
            </div>

            <button
              type="button"
              onClick={() => {
                setCustomMode((prev) => !prev);
                if (!customDraft && activeProfile.isCustom) {
                  setCustomDraft(activeProfile.label);
                }
              }}
              className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-xl border transition-colors whitespace-nowrap shrink-0 ${
                customMode
                  ? "bg-[#111318] text-white border-[#111318]"
                  : "bg-[#F8F9FA] text-[#111318] border-slate-900/[0.08] hover:bg-slate-100"
              }`}
            >
              <PenLine className="w-3.5 h-3.5" />
              <span>Özel Sektör Ekle</span>
            </button>
          </div>

          {/* Custom Sector Input Box */}
          {customMode && (
            <div className="p-3 bg-[#F7F6F3] border border-slate-900/[0.08] rounded-xl space-y-2">
              <p className="text-[11px] font-medium text-[#111318]">
                Listede olmayan niş sektörünüzü yazın
              </p>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={customDraft}
                  onChange={(e) => setCustomDraft(e.target.value)}
                  maxLength={60}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleApplyCustom();
                    }
                  }}
                  placeholder="Örn. El Yapımı Seramik Atölyesi, Veteriner Kliniği, Hukuk Bürosu..."
                  className="flex-1 min-h-[38px] px-3 py-1.5 text-xs bg-white border border-slate-900/[0.08] rounded-xl text-[#111318] focus:outline-none focus:border-[#111318]"
                />
                <button
                  type="button"
                  onClick={handleApplyCustom}
                  disabled={!customDraft.trim()}
                  className="px-4 py-1.5 text-xs font-medium bg-[#111318] text-white rounded-xl hover:bg-[#1E222B] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                >
                  Özel Sektörü Uygula
                </button>
              </div>
            </div>
          )}

          {/* 4 Vertical Group Tabs */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setActiveGroup("all")}
              className={`px-2.5 py-1.5 text-[11px] font-medium rounded-lg transition-colors whitespace-nowrap ${
                activeGroup === "all"
                  ? "bg-[#111318] text-white"
                  : "bg-[#F8F9FA] text-[#525866] hover:text-[#111318]"
              }`}
            >
              Tümü ({SECTOR_CATALOG.length})
            </button>
            {SECTOR_GROUPS.map((grp) => {
              const Icon = GROUP_ICONS[grp.id];
              const isAct = activeGroup === grp.id;
              return (
                <button
                  key={grp.id}
                  type="button"
                  onClick={() => setActiveGroup(grp.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium rounded-lg transition-colors whitespace-nowrap ${
                    isAct
                      ? "bg-[#111318] text-white"
                      : "bg-[#F8F9FA] text-[#525866] hover:text-[#111318]"
                  }`}
                >
                  <Icon className="w-3 h-3 shrink-0" />
                  <span>{grp.shortLabel}</span>
                </button>
              );
            })}
          </div>

          {/* Sector Cards Grid */}
          {filteredSectors.length === 0 ? (
            <div className="p-4 text-center text-xs text-[#64748B] bg-[#F8F9FA] rounded-xl space-y-2">
              <p>Aramanızla eşleşen hazır sektör bulunamadı.</p>
              <button
                type="button"
                onClick={() => {
                  setCustomMode(true);
                  setCustomDraft(searchQuery.trim());
                }}
                className="text-xs font-medium text-[#111318] underline"
              >
                &ldquo;{searchQuery.trim()}&rdquo; adını özel sektör olarak ekle
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[250px] overflow-y-auto pr-0.5">
              {filteredSectors.map((sector) => {
                const selected = activeProfile.id === sector.id;
                return (
                  <button
                    key={sector.id}
                    type="button"
                    onClick={() => handlePickPreset(sector)}
                    className={`text-left p-3 rounded-xl border transition-all ${
                      selected
                        ? "bg-[#111318] text-white border-[#111318]"
                        : "bg-[#F8F9FA] text-[#111318] border-slate-900/[0.07] hover:bg-white hover:border-slate-900/20"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium leading-snug">
                        {sector.label}
                      </span>
                      {selected && <Check className="w-3.5 h-3.5 shrink-0" />}
                    </div>
                    <p
                      className={`text-[11px] mt-1 line-clamp-1 ${
                        selected ? "text-white/75" : "text-[#64748B]"
                      }`}
                    >
                      {sector.shortDescription}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
