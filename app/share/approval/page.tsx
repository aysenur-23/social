"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { doc, getDoc } from "firebase/firestore";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Circle,
  Copy,
  Loader2,
  Printer,
} from "lucide-react";
import { db } from "@/lib/firebase";
import { decodeGuestApprovalSnapshot } from "@/lib/approval-share";
import type { ApprovalShareSnapshot, ContentStatus } from "@/lib/types";

const STATUS_BADGE: Record<ContentStatus, { label: string; tone: string }> = {
  pending_approval: { label: "Onay Bekliyor", tone: "text-[#B45309] bg-[#FFFBEB] border-[#FDE68A]" },
  revision_requested: { label: "Revize İstendi", tone: "text-[#B45309] bg-[#FEF3C7] border-[#FCD34D]" },
  approved: { label: "Onaylandı", tone: "text-[#15803D] bg-[#F0FDF4] border-[#BBF7D0]" },
  scheduled: { label: "Takvimde Planlı", tone: "text-[#1D4ED8] bg-[#EFF6FF] border-[#BFDBFE]" },
  published: { label: "Yayınlandı", tone: "text-[#15803D] bg-[#F0FDF4] border-[#BBF7D0]" },
  rejected: { label: "Reddedildi", tone: "text-[#B91C1C] bg-[#FEF2F2] border-[#FECACA]" },
};

function ApprovalShareViewerInner() {
  const searchParams = useSearchParams();
  const shareId = searchParams.get("id")?.trim() || "";

  const [snapshot, setSnapshot] = useState<ApprovalShareSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadShare() {
      setLoading(true);
      setError(null);

      // 1. Check URL hash for guest preview share snapshot (#s=...)
      if (typeof window !== "undefined" && window.location.hash.startsWith("#s=")) {
        const raw = window.location.hash.slice(3);
        const decoded = decodeGuestApprovalSnapshot(raw);
        if (decoded) {
          if (active) {
            setSnapshot(decoded);
            setLoading(false);
          }
          return;
        }
      }

      // 2. Load cloud read-only snapshot from Firestore approvalShares/{shareId}
      if (!shareId || !/^[a-zA-Z0-9_-]{6,128}$/.test(shareId)) {
        if (active) {
          setError("Geçerli bir ekip onay özeti bağlantısı bulunamadı.");
          setLoading(false);
        }
        return;
      }

      try {
        const snap = await getDoc(doc(db, "approvalShares", shareId));
        if (!snap.exists()) {
          if (active) {
            setError("Bu onay özeti bağlantısı bulunamadı veya sahibi tarafından kaldırılmış.");
          }
        } else if (active) {
          setSnapshot({
            id: snap.id,
            ...(snap.data() as Omit<ApprovalShareSnapshot, "id">),
          });
        }
      } catch {
        if (active) {
          setError("Onay özeti yüklenirken bağlantı hatası oluştu.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadShare();
    return () => {
      active = false;
    };
  }, [shareId]);

  const handleCopyTextSummary = () => {
    if (!snapshot) return;
    const text = [
      `KARE STÜDYO — EKİP ONAY ÖZETİ`,
      `Marka: ${snapshot.projectName} (${snapshot.instagramHandle}) · ${snapshot.category}`,
      snapshot.summaryNote ? `Not: ${snapshot.summaryNote}` : "",
      "",
      ...snapshot.items.map((item, idx) => {
        const st = STATUS_BADGE[item.status]?.label || item.status;
        const score = item.overallScore ? ` | AI Skor: ${item.overallScore}/100` : "";
        const revs = item.openRevisionNotes
          .filter((r) => !r.resolved)
          .map((r) => `  - [Açık Revize] ${r.note}`)
          .join("\n");
        return `${idx + 1}. ${item.title} (${item.type.toUpperCase()} · ${st}${score})\nKanca: ${item.hook}\nZaman: ${item.scheduledAt || item.bestTimeSlot}${revs ? `\n${revs}` : ""}`;
      }),
    ]
      .filter(Boolean)
      .join("\n\n");

    navigator.clipboard?.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2600);
  };

  return (
    <div className="min-h-screen bg-[#F7F6F3] text-[#111318]">
      <header className="bg-white/90 backdrop-blur-md border-b border-black/[0.06] sticky top-0 z-20 print:hidden">
        <div className="max-w-5xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#525866] hover:text-[#111318] transition-colors whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Kare Stüdyo</span>
            </Link>
            <span className="text-black/15" aria-hidden="true">/</span>
            <span className="text-xs font-mono text-[#64748B] truncate">
              Salt Okunur Ekip Onay Özeti
            </span>
          </div>

          {snapshot && (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopyTextSummary}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-slate-900/[0.1] text-[#111318] rounded-xl hover:bg-[#F8F9FA]"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>{copied ? "Kopyalandı" : "Özeti Kopyala"}</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium bg-[#111318] text-white rounded-xl hover:bg-[#1E222B]"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Yazdır / PDF</span>
              </button>
            </div>
          )}
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-5 sm:px-8 py-10 space-y-8">
        {loading ? (
          <div className="bg-white border border-black/[0.07] rounded-3xl p-12 text-center space-y-3">
            <Loader2 className="w-5 h-5 animate-spin text-[#111318] mx-auto" />
            <p className="text-sm text-[#525866]">Ekip onay özeti yükleniyor...</p>
          </div>
        ) : error || !snapshot ? (
          <div className="bg-white border border-black/[0.07] rounded-3xl p-10 text-center space-y-4 max-w-lg mx-auto">
            <AlertCircle className="w-6 h-6 text-[#DC2626] mx-auto" />
            <h1 className="font-display text-2xl text-[#111318]">
              Onay Özeti Görüntülenemedi
            </h1>
            <p className="text-sm text-[#525866]">
              {error || "Bağlantı geçersiz veya süresi dolmuş olabilir."}
            </p>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#111318] text-white rounded-xl hover:bg-[#1E222B]"
            >
              Stüdyo Ana Sayfasına Dön
            </Link>
          </div>
        ) : (
          <>
            {/* Brand Summary Header */}
            <section className="bg-white border border-black/[0.07] rounded-3xl p-6 sm:p-8 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="inline-flex items-center gap-2 text-xs font-mono text-[#64748B]">
                    <span
                      className="w-2.5 h-2.5 rounded-full border border-black/15"
                      style={{ backgroundColor: snapshot.brandColor }}
                    />
                    <span>{snapshot.instagramHandle}</span>
                    <span>·</span>
                    <span>{snapshot.category}</span>
                  </div>
                  <h1 className="font-display text-3xl sm:text-4xl font-normal tracking-[-0.02em] text-[#111318]">
                    {snapshot.projectName} — Ekip Onay Özeti
                  </h1>
                  {snapshot.summaryNote && (
                    <p className="text-sm text-[#525866] leading-relaxed max-w-2xl pt-1">
                      {snapshot.summaryNote}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-2.5 text-center shrink-0">
                  <div className="px-3.5 py-2.5 rounded-2xl bg-[#F8F9FA] border border-black/[0.06]">
                    <span className="block text-[10px] font-mono text-[#64748B]">
                      Toplam
                    </span>
                    <span className="font-mono text-lg font-semibold text-[#111318] tabular-nums">
                      {snapshot.items.length}
                    </span>
                  </div>
                  <div className="px-3.5 py-2.5 rounded-2xl bg-[#FFFBEB] border border-[#FDE68A]">
                    <span className="block text-[10px] font-mono text-[#92400E]">
                      Bekleyen
                    </span>
                    <span className="font-mono text-lg font-semibold text-[#B45309] tabular-nums">
                      {
                        snapshot.items.filter(
                          (i) =>
                            i.status === "pending_approval" ||
                            i.status === "revision_requested"
                        ).length
                      }
                    </span>
                  </div>
                  <div className="px-3.5 py-2.5 rounded-2xl bg-[#F0FDF4] border border-[#BBF7D0]">
                    <span className="block text-[10px] font-mono text-[#166534]">
                      Onaylı
                    </span>
                    <span className="font-mono text-lg font-semibold text-[#15803D] tabular-nums">
                      {
                        snapshot.items.filter(
                          (i) =>
                            i.status === "approved" ||
                            i.status === "scheduled" ||
                            i.status === "published"
                        ).length
                      }
                    </span>
                  </div>
                </div>
              </div>
            </section>

            {/* Drafts Breakdown */}
            <div className="space-y-4">
              {snapshot.items.map((item, idx) => {
                const badge = STATUS_BADGE[item.status] || STATUS_BADGE.pending_approval;
                return (
                  <article
                    key={item.id}
                    className="bg-white border border-black/[0.07] rounded-3xl p-6 space-y-4 break-inside-avoid"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                          <span className="text-[#64748B] tabular-nums">
                            #{idx + 1}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-lg border text-[11px] font-medium ${badge.tone}`}
                          >
                            {badge.label}
                          </span>
                          <span className="text-[#64748B]">
                            {item.type === "reels"
                              ? "Reels"
                              : item.type === "carousel"
                                ? "Karusel"
                                : "Gönderi"}
                          </span>
                          {(item.scheduledAt || item.bestTimeSlot) && (
                            <span className="text-[#64748B]">
                              · {item.scheduledAt || item.bestTimeSlot}
                            </span>
                          )}
                        </div>
                        <h2 className="text-lg font-semibold text-[#111318]">
                          {item.title}
                        </h2>
                      </div>

                      {typeof item.overallScore === "number" && (
                        <div className="px-3.5 py-2 rounded-2xl bg-[#F8F9FA] border border-black/[0.06] text-right shrink-0">
                          <span className="block text-[10px] font-mono text-[#64748B]">
                            AI Kalite Skoru
                          </span>
                          <span className="font-mono text-base font-semibold text-[#111318] tabular-nums">
                            {item.overallScore}/100
                          </span>
                          {typeof item.visualScore === "number" &&
                            typeof item.textScore === "number" && (
                              <span className="block text-[10px] font-mono text-[#64748B] tabular-nums">
                                Görsel {item.visualScore} · Metin {item.textScore}
                              </span>
                            )}
                        </div>
                      )}
                    </div>

                    <div className="bg-[#F8F9FA] border border-black/[0.05] rounded-2xl p-4 space-y-1">
                      <p className="text-[11px] font-mono text-[#64748B]">
                        0–3 sn Açılış Kancası
                      </p>
                      <p className="text-sm text-[#111318] font-medium">
                        &ldquo;{item.hook}&rdquo;
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      <p className="text-xs font-medium text-[#111318]">
                        Açıklama &amp; Etiketler
                      </p>
                      <p className="text-xs text-[#525866] whitespace-pre-line leading-relaxed">
                        {item.caption}
                      </p>
                      {item.hashtags.length > 0 && (
                        <p className="text-xs font-mono text-[#64748B] pt-1">
                          {item.hashtags.join(" ")}
                        </p>
                      )}
                    </div>

                    {item.openRevisionNotes.length > 0 && (
                      <div className="pt-3 border-t border-black/[0.06] space-y-2">
                        <p className="text-xs font-medium text-[#111318]">
                          Revize Notları ({item.openRevisionNotes.length})
                        </p>
                        <ul className="space-y-1.5">
                          {item.openRevisionNotes.map((rn, rIdx) => (
                            <li
                              key={rIdx}
                              className="flex items-start gap-2 text-xs text-[#334155]"
                            >
                              {rn.resolved ? (
                                <CheckCircle2 className="w-3.5 h-3.5 text-[#15803D] shrink-0 mt-0.5" />
                              ) : (
                                <Circle className="w-3.5 h-3.5 text-[#D97706] shrink-0 mt-0.5" />
                              )}
                              <span className={rn.resolved ? "line-through opacity-60" : ""}>
                                {rn.note}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </>
        )}
      </main>
    </div>
  );
}

export default function ApprovalSharePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F7F6F3] flex items-center justify-center">
          <Loader2 className="w-5 h-5 animate-spin text-[#111318]" />
        </div>
      }
    >
      <ApprovalShareViewerInner />
    </Suspense>
  );
}
