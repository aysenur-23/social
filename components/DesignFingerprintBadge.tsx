"use client";

import React from "react";
import { Fingerprint, RefreshCw, ShieldCheck } from "lucide-react";
import type { DesignFingerprint } from "@/lib/types";

interface DesignFingerprintBadgeProps {
  fingerprint: DesignFingerprint;
  totalProtectedCount: number;
  peerBrandCount: number;
  onRotate?: () => void;
  compact?: boolean;
}

export default function DesignFingerprintBadge({
  fingerprint,
  totalProtectedCount,
  peerBrandCount,
  onRotate,
  compact = false,
}: DesignFingerprintBadgeProps) {
  return (
    <div className="bg-[#F7F6F3] border border-slate-900/[0.08] rounded-2xl p-3.5 sm:p-4 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-2 min-w-0">
          <span className="w-7 h-7 rounded-xl bg-[#111318] text-white inline-flex items-center justify-center shrink-0">
            <Fingerprint className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#111318] leading-tight">
              Özgün Tasarım İmzası (Tekrar Korumalı)
            </p>
            <p className="text-[11px] text-[#525866] flex items-center gap-1 mt-0.5">
              <ShieldCheck className="w-3 h-3 text-[#15803D] shrink-0" />
              <span className="tabular-nums">
                {totalProtectedCount} kayıtlı tasarımdan ve{" "}
                {peerBrandCount > 0
                  ? `${peerBrandCount} benzer sektör markasından`
                  : "benzer firma şablonlarından"}{" "}
                ayrıştırıldı
              </span>
            </p>
          </div>
        </div>

        {onRotate && (
          <button
            type="button"
            onClick={onRotate}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-medium bg-white border border-slate-900/[0.09] text-[#111318] rounded-xl hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            <RefreshCw className="w-3 h-3" />
            <span>Farklı Özgün Tasarım Öner</span>
          </button>
        )}
      </div>

      {compact ? (
        <p className="text-xs text-[#111318] bg-white/85 border border-slate-900/[0.06] rounded-xl px-3 py-2 leading-relaxed">
          <span className="font-medium">{fingerprint.composition}</span> ·{" "}
          {fingerprint.lighting} · {fingerprint.surface} · {fingerprint.framing}
        </p>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px]">
          <div className="bg-white/90 border border-slate-900/[0.06] rounded-xl px-2.5 py-2">
            <span className="block text-[#64748B]">Kompozisyon</span>
            <span className="font-medium text-[#111318] line-clamp-1">
              {fingerprint.composition}
            </span>
          </div>
          <div className="bg-white/90 border border-slate-900/[0.06] rounded-xl px-2.5 py-2">
            <span className="block text-[#64748B]">Işık Dili</span>
            <span className="font-medium text-[#111318] line-clamp-1">
              {fingerprint.lighting}
            </span>
          </div>
          <div className="bg-white/90 border border-slate-900/[0.06] rounded-xl px-2.5 py-2">
            <span className="block text-[#64748B]">Yüzey Dokusu</span>
            <span className="font-medium text-[#111318] line-clamp-1">
              {fingerprint.surface}
            </span>
          </div>
          <div className="bg-white/90 border border-slate-900/[0.06] rounded-xl px-2.5 py-2">
            <span className="block text-[#64748B]">Kamera &amp; Kadraj</span>
            <span className="font-medium text-[#111318] line-clamp-1">
              {fingerprint.framing}
            </span>
          </div>
          <div className="bg-white/90 border border-slate-900/[0.06] rounded-xl px-2.5 py-2">
            <span className="block text-[#64748B]">Tipografik Düzen</span>
            <span className="font-medium text-[#111318] line-clamp-1">
              {fingerprint.typographyLayout}
            </span>
          </div>
          <div className="bg-white/90 border border-slate-900/[0.06] rounded-xl px-2.5 py-2">
            <span className="block text-[#64748B]">Ton &amp; Renk Ruhu</span>
            <span className="font-medium text-[#111318] line-clamp-1">
              {fingerprint.paletteMood}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
