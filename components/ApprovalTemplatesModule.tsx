"use client";

import React, { useEffect, useState } from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Circle,
  Copy,
  ExternalLink,
  Film,
  Loader2,
  MessageSquarePlus,
  Plus,
  RotateCcw,
  Share2,
  Trash2,
  Wand2,
  X,
} from "lucide-react";
import type {
  BrandTemplate,
  ContentItem,
  ContentStatus,
  DesignDna,
  LogoPosition,
  Project,
  QualityAuditIssue,
  QualityAuditReport,
  RevisionNoteCategory,
  RevisionNoteEntry,
  RevisionNotePriority,
  TemplateFormat,
} from "@/lib/types";
import { clampStr } from "@/lib/types";
import { loadMediaAsset } from "@/lib/media-store";
import {
  buildSmartRevisionEntriesFromAudit,
  requestDraftQualityAudit,
  REVISION_CATEGORY_LABELS,
  REVISION_PRIORITY_LABELS,
} from "@/lib/services/quality-score-client";
import DraftQualityScorePanel from "./DraftQualityScorePanel";
import VoiceoverPreviewPlayer from "./VoiceoverPreviewPlayer";

interface ApprovalTemplatesModuleProps {
  activeProject: Project;
  projectContents: ContentItem[];
  projectTemplates: BrandTemplate[];
  onDecideApproval: (
    item: ContentItem,
    decision: "approved" | "revision_requested" | "rejected",
    feedbackNote: string,
    templateId?: string,
    noteMeta?: {
      category: RevisionNoteCategory;
      priority: RevisionNotePriority;
    }
  ) => Promise<void>;
  onSaveQualityAudit: (
    item: ContentItem,
    audit: QualityAuditReport
  ) => Promise<void>;
  onAddRevisionNote: (
    item: ContentItem,
    input: {
      category: RevisionNoteCategory;
      priority: RevisionNotePriority;
      note: string;
      markRevisionRequested: boolean;
    }
  ) => Promise<void>;
  onApplySmartRevisionNotes: (
    item: ContentItem,
    audit: QualityAuditReport,
    newEntries: RevisionNoteEntry[]
  ) => Promise<void>;
  onToggleRevisionNoteResolved: (
    item: ContentItem,
    noteId: string
  ) => Promise<void>;
  onUpdateDesignDna: (dna: DesignDna) => Promise<void>;
  onCreateTemplate: (
    tpl: Omit<BrandTemplate, "id" | "ownerId" | "createdAt" | "updatedAt">
  ) => Promise<void>;
  onDeleteTemplate: (templateId: string) => Promise<void>;
  onDeleteContent: (contentId: string) => Promise<void>;
  onCreateApprovalShare: (summaryNote?: string) => Promise<string | null>;
}

const STATUS_LABELS: Record<ContentStatus, { label: string; color: string }> = {
  pending_approval: { label: "Onay Bekliyor", color: "text-[#D97706]" },
  revision_requested: { label: "Revize İstendi", color: "text-[#D97706]" },
  approved: { label: "Onaylandı", color: "text-[#16A34A]" },
  scheduled: { label: "Takvimde Planlı", color: "text-[#2563EB]" },
  published: { label: "Yayınlandı", color: "text-[#16A34A]" },
  rejected: { label: "Reddedildi", color: "text-[#DC2626]" },
};

const QUICK_REVISION_PRESETS: Array<{
  category: RevisionNoteCategory;
  label: string;
  text: string;
}> = [
  {
    category: "hook",
    label: "Kancayı güçlendir",
    text: "İlk 3 saniyedeki kanca cümlesi daha kısa ve merak uyandırıcı olmalı.",
  },
  {
    category: "visual",
    label: "Doğal ışık ayarı",
    text: "Görselde daha doğal gün ışığı ve daha sade kadraj kullanılmalı.",
  },
  {
    category: "copy",
    label: "Altyazıyı kısalt",
    text: "Açıklama ve ekran metinleri daha öz ve okunaklı hale getirilmeli.",
  },
  {
    category: "brand_dna",
    label: "Marka tonu",
    text: "Metin tonu reklam dilinden uzaklaşıp daha samimi kurucu diline yaklaşmalı.",
  },
];

export default function ApprovalTemplatesModule({
  activeProject,
  projectContents,
  projectTemplates,
  onDecideApproval,
  onSaveQualityAudit,
  onAddRevisionNote,
  onApplySmartRevisionNotes,
  onToggleRevisionNoteResolved,
  onUpdateDesignDna,
  onCreateTemplate,
  onDeleteTemplate,
  onDeleteContent,
  onCreateApprovalShare,
}: ApprovalTemplatesModuleProps) {
  const [activeTab, setActiveTab] = useState<"queue" | "templates">("queue");
  const [shareOpen, setShareOpen] = useState(false);
  const [shareNote, setShareNote] = useState("");
  const [creatingShare, setCreatingShare] = useState(false);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [shareCopied, setShareCopied] = useState(false);
  const [filterStatus, setFilterStatus] = useState<
    "pending" | "revision" | "approved" | "all"
  >("pending");
  const [selectedId, setSelectedId] = useState<string>("");
  const [feedbackNote, setFeedbackNote] = useState("");
  const [noteCategory, setNoteCategory] = useState<RevisionNoteCategory>("visual");
  const [notePriority, setNotePriority] = useState<RevisionNotePriority>("medium");
  const [noteValidationMsg, setNoteValidationMsg] = useState<string | null>(null);
  const [overrideTemplateId, setOverrideTemplateId] = useState(
    projectTemplates[0]?.id || ""
  );
  const [audioByContentId, setAudioByContentId] = useState<Record<string, string | null>>({});
  const [videoByContentId, setVideoByContentId] = useState<Record<string, string | null>>({});
  const [previewMediaMode, setPreviewMediaMode] = useState<"cover" | "video">("cover");
  const [ephemeralAudits, setEphemeralAudits] = useState<Record<string, QualityAuditReport>>({});
  const [runningSmartAssist, setRunningSmartAssist] = useState(false);
  const [smartAssistError, setSmartAssistError] = useState<string | null>(null);
  const [smartAssistBanner, setSmartAssistBanner] = useState<{
    contentId: string;
    addedCount: number;
    visualScore: number;
    textScore: number;
    inspectedCoverImage: boolean;
  } | null>(null);
  const [busy, setBusy] = useState(false);

  // Design DNA inline editors
  const projectStyleSummary = activeProject.designDna.styleSummary || "";
  const projectPrimaryColor = activeProject.brandColors?.[0] || "#141413";
  const firstTemplateId = projectTemplates[0]?.id || "";
  const [newLikedTrait, setNewLikedTrait] = useState("");
  const [newAvoidTrait, setNewAvoidTrait] = useState("");
  const [styleSummaryInput, setStyleSummaryInput] = useState(projectStyleSummary);

  // New brand template form
  const [tplName, setTplName] = useState("");
  const [tplFormat, setTplFormat] = useState<TemplateFormat>("reels_cover");
  const [tplPrimary, setTplPrimary] = useState(projectPrimaryColor);
  const [tplSurface, setTplSurface] = useState("#FAF9F7");
  const [tplText, setTplText] = useState("#FFFFFF");
  const [tplTypo, setTplTypo] = useState("Bricolage Grotesque · Orta");
  const [tplLogoPos, setTplLogoPos] = useState<LogoPosition>("top-left");
  const [tplLayout, setTplLayout] = useState("Geniş fotoğraf alanı + sade alt altyazı");
  const [tplRules, setTplRules] = useState(
    "Doğal pencere ışığı, film dokusu, yapay efekt ve parlak neon yok."
  );

  const approvalSyncKey = `${activeProject.id}|${projectStyleSummary}|${projectPrimaryColor}|${firstTemplateId}`;
  const [prevApprovalSyncKey, setPrevApprovalSyncKey] = useState(approvalSyncKey);
  if (prevApprovalSyncKey !== approvalSyncKey) {
    setPrevApprovalSyncKey(approvalSyncKey);
    setStyleSummaryInput(projectStyleSummary);
    setTplPrimary(projectPrimaryColor);
    if (firstTemplateId && !overrideTemplateId) {
      setOverrideTemplateId(firstTemplateId);
    }
  }

  const filteredItems = projectContents.filter((item) => {
    if (filterStatus === "pending") {
      return item.status === "pending_approval" || item.status === "revision_requested";
    }
    if (filterStatus === "revision") {
      return item.status === "revision_requested" || (item.revisionNotes?.some((n) => !n.resolved) ?? false);
    }
    if (filterStatus === "approved") {
      return item.status === "approved" || item.status === "scheduled" || item.status === "published";
    }
    return true;
  });

  const selectedItem =
    filteredItems.find((i) => i.id === selectedId) || filteredItems[0] || null;

  const selectedItemId = selectedItem?.id || "";
  const savedAudioUrl = selectedItemId ? audioByContentId[selectedItemId] || null : null;
  const savedVideoUrl = selectedItemId ? videoByContentId[selectedItemId] || null : null;
  const activeAudit = selectedItem
    ? selectedItem.qualityAudit || ephemeralAudits[selectedItem.id] || null
    : null;

  useEffect(() => {
    if (!selectedItemId) return;
    let active = true;
    loadMediaAsset(`audio_${selectedItemId}`).then((url) => {
      if (active) {
        setAudioByContentId((prev) => ({ ...prev, [selectedItemId]: url }));
      }
    });
    loadMediaAsset(`video_${selectedItemId}`).then((url) => {
      if (active) {
        setVideoByContentId((prev) => ({ ...prev, [selectedItemId]: url }));
      }
    });
    return () => {
      active = false;
    };
  }, [selectedItemId]);

  const handleSelectItem = (item: ContentItem) => {
    setSelectedId(item.id);
    setPreviewMediaMode("cover");
    setFeedbackNote("");
    setNoteValidationMsg(null);
    setSmartAssistError(null);
    setOverrideTemplateId(item.templateId || projectTemplates[0]?.id || "");
  };

  const activeTemplate =
    projectTemplates.find((t) => t.id === overrideTemplateId) || projectTemplates[0] || null;

  const handleDecision = async (
    decision: "approved" | "revision_requested" | "rejected"
  ) => {
    if (!selectedItem) return;
    if (decision === "revision_requested" && !feedbackNote.trim()) {
      setNoteValidationMsg(
        "Revize istemeden önce lütfen kısaca neyin düzeltileceğini yazın veya AI önerilerinden birini ekleyin."
      );
      return;
    }
    setNoteValidationMsg(null);
    setBusy(true);
    try {
      await onDecideApproval(
        selectedItem,
        decision,
        feedbackNote,
        overrideTemplateId,
        { category: noteCategory, priority: notePriority }
      );
      setFeedbackNote("");
    } finally {
      setBusy(false);
    }
  };

  const handleSaveNoteOnly = async () => {
    if (!selectedItem) return;
    if (!feedbackNote.trim()) {
      setNoteValidationMsg("Kaydetmek için önce bir revize notu yazın.");
      return;
    }
    setNoteValidationMsg(null);
    setBusy(true);
    try {
      await onAddRevisionNote(selectedItem, {
        category: noteCategory,
        priority: notePriority,
        note: feedbackNote,
        markRevisionRequested: false,
      });
      setFeedbackNote("");
    } finally {
      setBusy(false);
    }
  };

  const handleAddSuggestionToNote = (
    area: QualityAuditIssue["area"],
    suggestion: string
  ) => {
    setNoteCategory(area);
    setNoteValidationMsg(null);
    setFeedbackNote((prev) => {
      const cleanPrev = prev.trim();
      if (!cleanPrev) return suggestion;
      if (cleanPrev.includes(suggestion)) return cleanPrev;
      return `${cleanPrev}\n• ${suggestion}`.slice(0, 500);
    });
  };

  const handleRunSmartRevisionAssistant = async () => {
    if (!selectedItem || selectedItem.status === "published") return;
    setRunningSmartAssist(true);
    setSmartAssistError(null);
    setNoteValidationMsg(null);
    try {
      const audit = await requestDraftQualityAudit(
        activeProject,
        {
          type: selectedItem.type,
          title: selectedItem.title,
          hook: selectedItem.hook,
          hookType: selectedItem.hookType,
          caption: selectedItem.caption,
          hashtags: selectedItem.hashtags,
          voiceScript: selectedItem.voiceScript,
          bestTimeSlot: selectedItem.bestTimeSlot,
          coverImageUrl: selectedItem.coverImageUrl,
          scenes: selectedItem.scenes,
        },
        activeTemplate
      );

      setEphemeralAudits((prev) => ({
        ...prev,
        [selectedItem.id]: audit,
      }));

      const newEntries = buildSmartRevisionEntriesFromAudit(
        audit,
        selectedItem.revisionNotes || []
      );

      await onApplySmartRevisionNotes(selectedItem, audit, newEntries);

      setSmartAssistBanner({
        contentId: selectedItem.id,
        addedCount: newEntries.length,
        visualScore: audit.visualScore,
        textScore: audit.textScore,
        inspectedCoverImage: audit.inspectedCoverImage,
      });
    } catch (err) {
      setSmartAssistError(
        err instanceof Error
          ? err.message
          : "Akıllı Revize Asistanı şu anda çalıştırılamadı."
      );
    } finally {
      setRunningSmartAssist(false);
    }
  };

  const handleAddTrait = async (kind: "approved" | "rejected") => {
    const val = (kind === "approved" ? newLikedTrait : newAvoidTrait).trim();
    if (!val) return;
    const updated: DesignDna = {
      ...activeProject.designDna,
      approvedTraits:
        kind === "approved"
          ? [...activeProject.designDna.approvedTraits, val].slice(0, 12)
          : activeProject.designDna.approvedTraits,
      rejectedTraits:
        kind === "rejected"
          ? [...activeProject.designDna.rejectedTraits, val].slice(0, 12)
          : activeProject.designDna.rejectedTraits,
    };
    await onUpdateDesignDna(updated);
    if (kind === "approved") setNewLikedTrait("");
    else setNewAvoidTrait("");
  };

  const handleRemoveTrait = async (kind: "approved" | "rejected", idx: number) => {
    const updated: DesignDna = {
      ...activeProject.designDna,
      approvedTraits:
        kind === "approved"
          ? activeProject.designDna.approvedTraits.filter((_, i) => i !== idx)
          : activeProject.designDna.approvedTraits,
      rejectedTraits:
        kind === "rejected"
          ? activeProject.designDna.rejectedTraits.filter((_, i) => i !== idx)
          : activeProject.designDna.rejectedTraits,
    };
    await onUpdateDesignDna(updated);
  };

  const handleCreateTemplateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tplName.trim()) return;
    setBusy(true);
    try {
      await onCreateTemplate({
        projectId: activeProject.id,
        name: clampStr(tplName, 80),
        format: tplFormat,
        primaryColor: tplPrimary,
        surfaceColor: tplSurface,
        textColor: tplText,
        typographyStyle: clampStr(tplTypo, 60),
        logoPosition: tplLogoPos,
        layoutStyle: clampStr(tplLayout, 80),
        naturalnessRules: clampStr(tplRules, 600),
        approvalCount: 0,
      });
      setTplName("");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-900/[0.07]">
        <div>
          <p className="text-[12px] font-medium text-[#64748B]">
            {activeProject.name} · Manuel Görsel Onayı ve Stil Öğrenme
          </p>
          <h1 className="font-display text-3xl sm:text-[40px] font-normal tracking-[-0.025em] leading-[1.08] text-[#111318] mt-1">
            Onay Kuyruğu ve Marka Şablonları
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start">
          <button
            type="button"
            disabled={projectContents.length === 0}
            onClick={() => setShareOpen((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white border border-slate-900/[0.1] text-[#111318] rounded-xl hover:bg-[#F8F9FA] disabled:opacity-45 transition-colors whitespace-nowrap shrink-0"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>Ekip Onay Özeti Paylaş</span>
          </button>

          <div className="flex items-center gap-1 p-1 bg-[#F3F1EC] rounded-lg">
            <button
              type="button"
              onClick={() => setActiveTab("queue")}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                activeTab === "queue"
                  ? "bg-white text-[#111318]"
                  : "text-[#63615B] hover:text-[#111318]"
              }`}
            >
              Manuel Onay Kuyruğu ({projectContents.filter((c) => c.status === "pending_approval" || c.status === "revision_requested").length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("templates")}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                activeTab === "templates"
                  ? "bg-white text-[#111318]"
                  : "text-[#63615B] hover:text-[#111318]"
              }`}
            >
              Marka Şablonları & Tasarım DNA&apos;sı
            </button>
          </div>
        </div>
      </div>

      {shareOpen && (
        <section className="studio-glass rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-[#111318]">
                Salt Okunur Ekip Onay Özeti Bağlantısı
              </h2>
              <p className="text-xs text-[#64748B] mt-0.5">
                Hesap açmaya gerek olmadan ekip arkadaşlarınızın veya müşterinizin {projectContents.length} taslağı, AI kalite skorlarını ve revize notlarını inceleyebileceği benzersiz bir özet bağlantısı oluşturun.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShareOpen(false)}
              aria-label="Paylaşım panelini kapat"
              className="p-1.5 text-[#64748B] hover:text-[#111318] rounded-lg"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              maxLength={300}
              value={shareNote}
              onChange={(e) => setShareNote(e.target.value)}
              placeholder="İsteğe bağlı ekip notu (ör. Bu haftanın Reels onay listesi, Cuma 17:00'ye kadar geri bildirim bekleniyor)"
              className="flex-1 px-3.5 py-2 text-xs bg-white border border-slate-900/[0.08] rounded-xl focus:outline-none focus:border-[#111318]"
            />
            <button
              type="button"
              disabled={creatingShare || projectContents.length === 0}
              onClick={async () => {
                setCreatingShare(true);
                try {
                  const url = await onCreateApprovalShare(shareNote.trim() || undefined);
                  if (url) {
                    setShareUrl(url);
                    navigator.clipboard?.writeText(url);
                    setShareCopied(true);
                    setTimeout(() => setShareCopied(false), 3000);
                  }
                } finally {
                  setCreatingShare(false);
                }
              }}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#111318] text-white rounded-xl hover:bg-[#1E222B] disabled:opacity-55 whitespace-nowrap shrink-0"
            >
              {creatingShare ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Oluşturuluyor...</span>
                </>
              ) : (
                <>
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Bağlantı Oluştur</span>
                </>
              )}
            </button>
          </div>

          {shareUrl && (
            <div className="flex flex-col sm:flex-row sm:items-center gap-2 p-3 rounded-2xl bg-[#F4F8F4] border border-[#15803D]/20">
              <input
                type="text"
                readOnly
                value={shareUrl}
                aria-label="Oluşturulan onay özeti bağlantısı"
                className="flex-1 bg-transparent text-xs font-mono text-[#14532D] focus:outline-none truncate"
              />
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(shareUrl);
                    setShareCopied(true);
                    setTimeout(() => setShareCopied(false), 2600);
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-white border border-[#15803D]/25 text-[#14532D] rounded-lg hover:bg-[#F0FDF4]"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>{shareCopied ? "Kopyalandı" : "Kopyala"}</span>
                </button>
                <a
                  href={shareUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-[#15803D] text-white rounded-lg hover:bg-[#166534]"
                >
                  <span>Önizle</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          )}
        </section>
      )}

      {activeTab === "queue" ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left 4 cols: Queue List */}
          <section className="lg:col-span-4 studio-glass rounded-3xl overflow-hidden">
            <div className="p-2.5 border-b border-slate-900/[0.07] grid grid-cols-4 gap-1 bg-[#F8F9FA]">
              {(
                [
                  { id: "pending", label: "Bekleyen" },
                  { id: "revision", label: "Revize" },
                  { id: "approved", label: "Onaylı" },
                  { id: "all", label: "Tümü" },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFilterStatus(f.id)}
                  className={`px-2 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    filterStatus === f.id
                      ? "bg-white text-[#111318] border border-slate-900/[0.07]"
                      : "text-[#63615B] hover:text-[#111318]"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {filteredItems.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#63615B]">
                Bu filtrede bekleyen içerik bulunmuyor.
              </div>
            ) : (
              <div className="divide-y divide-slate-900/[0.06] max-h-[760px] overflow-y-auto">
                {filteredItems.map((item) => {
                  const statusMeta = STATUS_LABELS[item.status];
                  const active = selectedItem?.id === item.id;
                  const itemAudit = item.qualityAudit || ephemeralAudits[item.id];
                  const openRevisionCount = (item.revisionNotes || []).filter(
                    (n) => !n.resolved
                  ).length;

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectItem(item)}
                      className={`w-full p-4 text-left flex items-start gap-3 transition-colors ${
                        active ? "bg-[#F8F9FA]" : "hover:bg-[#F8F9FA]/60"
                      }`}
                    >
                      <div className="w-12 h-16 rounded-lg overflow-hidden bg-[#F3F1EC] border border-slate-900/[0.07] shrink-0">
                        {item.coverImageUrl ? (
                          <img
                            src={item.coverImageUrl}
                            alt={item.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-[#63615B]">
                            <Film className="w-4 h-4" />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1 space-y-1">
                        <p className="text-sm font-medium text-[#111318] line-clamp-2 leading-snug">
                          {item.title}
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono">
                          <span className={statusMeta.color}>{statusMeta.label}</span>
                          <span className="text-[#63615B]" aria-hidden="true">·</span>
                          <span className="text-[#63615B]">
                            {item.type === "reels" ? "Reels" : item.type === "carousel" ? "Karusel" : "Gönderi"}
                          </span>
                        </div>
                        {(itemAudit || openRevisionCount > 0) && (
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono tabular-nums pt-0.5">
                            {itemAudit && (
                              <span
                                className={
                                  itemAudit.overallScore >= 82
                                    ? "text-[#16A34A]"
                                    : itemAudit.overallScore >= 65
                                      ? "text-[#D97706]"
                                      : "text-[#DC2626]"
                                }
                              >
                                AI Skor: {itemAudit.overallScore}/100 (G {itemAudit.visualScore} · M {itemAudit.textScore})
                              </span>
                            )}
                            {itemAudit && openRevisionCount > 0 && (
                              <span className="text-[#94A3B8]" aria-hidden="true">·</span>
                            )}
                            {openRevisionCount > 0 && (
                              <span className="text-[#D97706]">
                                {openRevisionCount} açık revize
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Right 8 cols: Full Manual Visual Review & Style Learning Gate */}
          <section className="lg:col-span-8 studio-glass rounded-3xl p-6">
            {!selectedItem ? (
              <div className="py-16 text-center text-sm text-[#63615B]">
                İncelemek için soldan bir taslak seçin.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
                {/* Visual Inspection Frame with Live Brand Template Overlay & Optional Animated Video */}
                <div className="md:col-span-5 space-y-3">
                  {savedVideoUrl && (
                    <div className="flex items-center gap-1 p-1 bg-[#F1F3F5] border border-slate-900/[0.07] rounded-lg">
                      <button
                        type="button"
                        onClick={() => setPreviewMediaMode("cover")}
                        className={`flex-1 py-1 text-[11px] font-medium rounded-md transition-colors ${
                          previewMediaMode === "cover"
                            ? "bg-white text-[#111318]"
                            : "text-[#525866]"
                        }`}
                      >
                        Kapak Görseli
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewMediaMode("video")}
                        className={`flex-1 py-1 text-[11px] font-medium rounded-md transition-colors ${
                          previewMediaMode === "video"
                            ? "bg-white text-[#111318]"
                            : "text-[#525866]"
                        }`}
                      >
                        Canlandırılmış Video
                      </button>
                    </div>
                  )}

                  {savedVideoUrl && previewMediaMode === "video" ? (
                    <div className="relative aspect-[9/16] rounded-xl overflow-hidden bg-[#09090B] border border-slate-900/[0.07]">
                      <video
                        src={savedVideoUrl}
                        controls
                        playsInline
                        loop
                        className="w-full h-full object-contain"
                      />
                    </div>
                  ) : (
                    <div className="relative aspect-[3/4] rounded-xl overflow-hidden bg-[#09090B] border border-slate-900/[0.07]">
                      <img
                        src={selectedItem.coverImageUrl || "/images/reel_desk_morning.jpg"}
                        alt={selectedItem.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-black/20 pointer-events-none" />

                      {activeTemplate && activeTemplate.logoPosition !== "none" && (
                        <div
                          className={`absolute text-xs font-mono px-3 py-2 text-white/95 ${
                            activeTemplate.logoPosition === "top-left"
                              ? "top-2 left-2"
                              : activeTemplate.logoPosition === "top-right"
                                ? "top-2 right-2"
                                : activeTemplate.logoPosition === "bottom-left"
                                  ? "bottom-12 left-2"
                                  : "bottom-12 right-2"
                          }`}
                        >
                          {activeProject.instagramHandle}
                        </div>
                      )}

                      <div className="absolute inset-x-4 bottom-4 text-white space-y-1">
                        <p className="text-sm font-semibold leading-snug">
                          {selectedItem.scenes[0]?.onScreenText || selectedItem.hook}
                        </p>
                        <p className="text-[11px] font-mono opacity-80">
                          {activeTemplate?.name || "Doğal Editoryal"} · {selectedItem.bestTimeSlot}
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                {/* Details + Decision Controls */}
                <div className="md:col-span-7 flex flex-col justify-between space-y-5">
                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs font-mono text-[#63615B]">
                          {selectedItem.hookType} · {selectedItem.scenes.length} Sahne ·{" "}
                          <span className={STATUS_LABELS[selectedItem.status].color}>
                            {STATUS_LABELS[selectedItem.status].label}
                          </span>
                        </p>
                        <h2 className="text-lg font-semibold text-[#111318] mt-1">
                          {selectedItem.title}
                        </h2>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteContent(selectedItem.id)}
                        aria-label="Taslağı sil"
                        className="p-2 text-[#63615B] hover:text-[#DC2626] rounded-lg hover:bg-[#F8F9FA]"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="space-y-1">
                      <p className="text-xs font-medium text-[#111318]">0–3 sn Kanca</p>
                      <p className="text-sm text-[#111318] bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg px-3.5 py-2.5">
                        &ldquo;{selectedItem.hook}&rdquo;
                      </p>
                    </div>

                    <div className="space-y-1">
                      <p className="text-xs font-medium text-[#111318]">Açıklama ve Etiketler</p>
                      <p className="text-xs text-[#52504A] whitespace-pre-line leading-relaxed max-h-36 overflow-y-auto">
                        {selectedItem.caption}
                      </p>
                      <p className="text-xs font-mono text-[#63615B] pt-1">
                        {selectedItem.hashtags.join(" ")}
                      </p>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#111318] mb-1">
                        Uygulanan Marka Şablonu
                      </label>
                      <select
                        value={overrideTemplateId}
                        onChange={(e) => setOverrideTemplateId(e.target.value)}
                        disabled={selectedItem.status === "published"}
                        className="w-full px-3 py-2 text-xs bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg"
                      >
                        {projectTemplates.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                {/* Full-Width AI Turkish Voiceover 'Sesli Dinle' Preview Player */}
                <div className="md:col-span-12">
                  <VoiceoverPreviewPlayer
                    key={selectedItem.id}
                    activeProject={activeProject}
                    item={selectedItem}
                    initialSavedAudioUrl={savedAudioUrl}
                  />
                </div>

                {/* Full-Width AI Visual/Text Quality Score Module */}
                <div className="md:col-span-12">
                  <DraftQualityScorePanel
                    activeProject={activeProject}
                    draft={{
                      type: selectedItem.type,
                      title: selectedItem.title,
                      hook: selectedItem.hook,
                      hookType: selectedItem.hookType,
                      caption: selectedItem.caption,
                      hashtags: selectedItem.hashtags,
                      voiceScript: selectedItem.voiceScript,
                      bestTimeSlot: selectedItem.bestTimeSlot,
                      coverImageUrl: selectedItem.coverImageUrl,
                      scenes: selectedItem.scenes,
                    }}
                    template={activeTemplate}
                    audit={activeAudit}
                    onAuditComputed={async (audit) => {
                      setEphemeralAudits((prev) => ({
                        ...prev,
                        [selectedItem.id]: audit,
                      }));
                      if (selectedItem.status !== "published") {
                        await onSaveQualityAudit(selectedItem, audit);
                      }
                    }}
                    onAddSuggestionToNote={
                      selectedItem.status !== "published"
                        ? handleAddSuggestionToNote
                        : undefined
                    }
                    variant="full"
                  />
                </div>

                {/* Full-Width Manual Approval Revision Notes & Decision Panel */}
                <div className="md:col-span-12 space-y-5 pt-2 border-t border-slate-900/[0.07]">
                  <div className="space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <h3 className="text-sm font-semibold text-[#111318]">
                          Manuel Onay &amp; Revize Notu Merkezi
                        </h3>
                        <p className="text-xs text-[#64748B]">
                          Görsel, metin veya kanca için somut revize notu ekleyin ya da Akıllı Revize Asistanı ile otomatik iyileştirme önerileri oluşturun.
                        </p>
                      </div>

                      <div className="flex items-center gap-3 self-start sm:self-auto shrink-0">
                        {selectedItem.status !== "published" && (
                          <button
                            type="button"
                            onClick={handleRunSmartRevisionAssistant}
                            disabled={runningSmartAssist || busy}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#111318] text-white rounded-xl hover:bg-[#1E222B] disabled:opacity-55 transition-colors whitespace-nowrap shrink-0"
                          >
                            {runningSmartAssist ? (
                              <>
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                <span>Görsel &amp; Metin Analiz Ediliyor...</span>
                              </>
                            ) : (
                              <>
                                <Wand2 className="w-3.5 h-3.5" />
                                <span>Akıllı Revize Asistanı</span>
                              </>
                            )}
                          </button>
                        )}
                        <span className="text-[11px] font-mono text-[#64748B] tabular-nums">
                          {feedbackNote.length}/500
                        </span>
                      </div>
                    </div>

                    {smartAssistError && (
                      <div className="flex items-start gap-2 px-3.5 py-2.5 rounded-xl bg-[#FEF2F2] border border-[#DC2626]/20 text-xs text-[#B91C1C]">
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>{smartAssistError}</span>
                      </div>
                    )}

                    {smartAssistBanner &&
                      smartAssistBanner.contentId === selectedItem.id && (
                        <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[#F4F8F4] border border-[#15803D]/20 text-xs text-[#14532D]">
                          <span className="inline-flex items-center gap-1.5">
                            <CheckCircle2 className="w-4 h-4 text-[#15803D] shrink-0" />
                            <span>
                              {smartAssistBanner.addedCount > 0
                                ? `Akıllı Revize Asistanı ${smartAssistBanner.addedCount} yeni iyileştirme önerisini aşağıdaki revize notlarına otomatik ekledi.`
                                : "Görsel ve metin yeniden analiz edildi; önerilen iyileştirmeler zaten revize notlarında kayıtlı."}
                            </span>
                          </span>
                          <span className="text-[11px] font-mono tabular-nums text-[#166534]">
                            Görsel {smartAssistBanner.visualScore}/100 · Metin{" "}
                            {smartAssistBanner.textScore}/100
                            {smartAssistBanner.inspectedCoverImage
                              ? " · Kapak görseli incelendi"
                              : ""}
                          </span>
                        </div>
                      )}

                    {selectedItem.status !== "published" && (
                      <>
                        {/* Category & Priority Selectors */}
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F3F1EC] rounded-lg">
                            {(
                              [
                                "visual",
                                "copy",
                                "hook",
                                "brand_dna",
                                "general",
                              ] as const
                            ).map((cat) => (
                              <button
                                key={cat}
                                type="button"
                                onClick={() => setNoteCategory(cat)}
                                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                                  noteCategory === cat
                                    ? "bg-white text-[#111318] shadow-xs"
                                    : "text-[#63615B] hover:text-[#111318]"
                                }`}
                              >
                                {REVISION_CATEGORY_LABELS[cat]}
                              </button>
                            ))}
                          </div>

                          <div className="flex items-center gap-1 p-1 bg-[#F3F1EC] rounded-lg">
                            {(["high", "medium", "low"] as const).map((prio) => (
                              <button
                                key={prio}
                                type="button"
                                onClick={() => setNotePriority(prio)}
                                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                                  notePriority === prio
                                    ? "bg-white text-[#111318] shadow-xs"
                                    : "text-[#63615B] hover:text-[#111318]"
                                }`}
                              >
                                {prio === "high"
                                  ? "Yüksek"
                                  : prio === "medium"
                                    ? "Orta"
                                    : "Düşük"}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Quick Studio Revision Presets */}
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[11px] text-[#64748B] mr-1">
                            Hızlı not:
                          </span>
                          {QUICK_REVISION_PRESETS.map((preset) => (
                            <button
                              key={preset.label}
                              type="button"
                              onClick={() => {
                                setNoteCategory(preset.category);
                                setNoteValidationMsg(null);
                                setFeedbackNote((prev) =>
                                  prev.trim()
                                    ? `${prev.trim()}\n• ${preset.text}`.slice(0, 500)
                                    : preset.text
                                );
                              }}
                              className="px-2.5 py-1 text-[11px] font-medium text-[#334155] bg-[#F8F9FA] border border-slate-900/[0.08] rounded-md hover:bg-[#F1F3F5] transition-colors whitespace-nowrap shrink-0"
                            >
                              + {preset.label}
                            </button>
                          ))}
                        </div>

                        <textarea
                          rows={3}
                          maxLength={500}
                          value={feedbackNote}
                          onChange={(e) => {
                            setFeedbackNote(e.target.value);
                            if (noteValidationMsg) setNoteValidationMsg(null);
                          }}
                          placeholder="Örn. İlk sahnedeki başlık metni 2 satıra düşürülmeli; pencere ışığı daha yumuşak olmalı."
                          className="w-full px-3.5 py-2.5 text-xs bg-[#F8F9FA] border border-slate-900/[0.08] rounded-xl focus:outline-none focus:border-[#09090B]"
                        />

                        {noteValidationMsg && (
                          <p className="text-xs text-[#DC2626]">
                            {noteValidationMsg}
                          </p>
                        )}

                        <div className="flex flex-wrap items-center gap-2.5 pt-1">
                          <button
                            type="button"
                            onClick={() => handleDecision("approved")}
                            disabled={busy}
                            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#111318] text-white rounded-xl shadow-[0_6px_16px_-6px_rgba(15,23,42,0.3)] hover:bg-[#2B2B28] disabled:opacity-50 whitespace-nowrap shrink-0"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Onayla ve Stili Öğren</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDecision("revision_requested")}
                            disabled={busy}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#FEF3C7]/70 border border-[#D97706]/25 text-[#92400E] rounded-xl hover:bg-[#FEF3C7] disabled:opacity-50 whitespace-nowrap shrink-0"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Revize İste ve Notu Kaydet</span>
                          </button>
                          <button
                            type="button"
                            onClick={handleSaveNoteOnly}
                            disabled={busy || !feedbackNote.trim()}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white border border-slate-900/[0.08] text-[#111318] rounded-xl hover:bg-[#F8F9FA] disabled:opacity-50 whitespace-nowrap shrink-0"
                          >
                            <MessageSquarePlus className="w-3.5 h-3.5" />
                            <span>Sadece Not Ekle</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDecision("rejected")}
                            disabled={busy}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#DC2626] hover:bg-[#FEF2F2] rounded-xl disabled:opacity-50 whitespace-nowrap shrink-0"
                          >
                            <X className="w-3.5 h-3.5" />
                            <span>Reddet</span>
                          </button>
                        </div>
                      </>
                    )}

                    {selectedItem.status === "published" && (
                      <p className="text-xs text-[#16A34A] flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Bu içerik yayınlandı olarak kilitlenmiştir.</span>
                      </p>
                    )}
                  </div>

                  {/* Saved Revision Notes History */}
                  <div className="pt-4 border-t border-slate-900/[0.06] space-y-3">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-semibold text-[#111318]">
                        Kayıtlı Revize Notları (
                        {(selectedItem.revisionNotes || []).length ||
                          (selectedItem.feedbackNote ? 1 : 0)}
                        )
                      </p>
                      {(selectedItem.revisionNotes || []).length > 0 && (
                        <span className="text-[11px] font-mono text-[#64748B] tabular-nums">
                          {
                            (selectedItem.revisionNotes || []).filter(
                              (n) => !n.resolved
                            ).length
                          }{" "}
                          açık ·{" "}
                          {
                            (selectedItem.revisionNotes || []).filter(
                              (n) => n.resolved
                            ).length
                          }{" "}
                          çözüldü
                        </span>
                      )}
                    </div>

                    {(selectedItem.revisionNotes || []).length === 0 ? (
                      selectedItem.feedbackNote ? (
                        <div className="py-2.5 text-xs text-[#334155] border-t border-slate-900/[0.06]">
                          <p className="text-[11px] font-mono text-[#64748B] mb-1">
                            Genel · Önceki Onay Notu
                          </p>
                          <p className="leading-relaxed whitespace-pre-line">
                            {selectedItem.feedbackNote}
                          </p>
                        </div>
                      ) : (
                        <p className="text-xs text-[#64748B]">
                          Bu taslak için henüz kayıtlı revize notu bulunmuyor.
                        </p>
                      )
                    ) : (
                      <div className="divide-y divide-slate-900/[0.06] border-t border-slate-900/[0.06]">
                        {(selectedItem.revisionNotes || []).map((entry) => {
                          const prioMeta =
                            REVISION_PRIORITY_LABELS[entry.priority] ||
                            REVISION_PRIORITY_LABELS.medium;
                          return (
                            <div
                              key={entry.id}
                              className="py-3 flex items-start justify-between gap-3"
                            >
                              <div className="min-w-0 space-y-1">
                                <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono">
                                  <span className="text-[#111318] font-medium">
                                    {REVISION_CATEGORY_LABELS[entry.category]}
                                  </span>
                                  <span className="text-[#94A3B8]" aria-hidden="true">·</span>
                                  <span className={prioMeta.color}>
                                    {prioMeta.label}
                                  </span>
                                  <span className="text-[#94A3B8]" aria-hidden="true">·</span>
                                  <span className="text-[#64748B]">
                                    {entry.decision === "revision_requested"
                                      ? "Revize İstendi"
                                      : entry.decision === "approved"
                                        ? "Onay Notu"
                                        : entry.decision === "rejected"
                                          ? "Red Notu"
                                          : "İnceleme Notu"}
                                  </span>
                                  {entry.createdAt && (
                                    <>
                                      <span className="text-[#94A3B8]" aria-hidden="true">·</span>
                                      <span className="text-[#64748B] tabular-nums">
                                        {new Date(entry.createdAt).toLocaleString(
                                          "tr-TR",
                                          {
                                            day: "2-digit",
                                            month: "short",
                                            hour: "2-digit",
                                            minute: "2-digit",
                                          }
                                        )}
                                      </span>
                                    </>
                                  )}
                                </div>
                                <p
                                  className={`text-xs leading-relaxed whitespace-pre-line ${
                                    entry.resolved
                                      ? "text-[#94A3B8] line-through"
                                      : "text-[#111318]"
                                  }`}
                                >
                                  {entry.note}
                                </p>
                              </div>

                              {selectedItem.status !== "published" && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onToggleRevisionNoteResolved(
                                      selectedItem,
                                      entry.id
                                    )
                                  }
                                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-[#525866] hover:text-[#111318] bg-[#F8F9FA] border border-slate-900/[0.08] rounded-md transition-colors whitespace-nowrap shrink-0"
                                >
                                  {entry.resolved ? (
                                    <>
                                      <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A]" />
                                      <span>Çözüldü</span>
                                    </>
                                  ) : (
                                    <>
                                      <Circle className="w-3.5 h-3.5 text-[#64748B]" />
                                      <span>Çözüldü İşaretle</span>
                                    </>
                                  )}
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </section>
        </div>
      ) : (
        /* Tab 2: Brand Templates + Learned Design DNA */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left 7 cols: Customizable Brand Templates */}
          <div className="lg:col-span-7 space-y-6">
            <section className="studio-glass rounded-3xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-900/[0.07]">
                <h2 className="text-base font-semibold text-[#111318]">
                  Kayıtlı Marka Şablonları ({projectTemplates.length})
                </h2>
                <p className="text-xs text-[#63615B] mt-0.5">
                  Onayladığınız her görsel ilgili şablonun başarı sayacını artırır.
                </p>
              </div>
              <div className="divide-y divide-slate-900/[0.06]">
                {projectTemplates.map((tpl) => (
                  <div
                    key={tpl.id}
                    className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="flex items-start gap-4 min-w-0">
                      <div
                        className="w-12 h-14 rounded-lg border border-slate-900/[0.07] shrink-0 flex flex-col justify-between p-1.5"
                        style={{ backgroundColor: tpl.surfaceColor }}
                      >
                        <span
                          className="w-3 h-3 rounded-sm block"
                          style={{ backgroundColor: tpl.primaryColor }}
                        />
                        <span
                          className="h-1.5 w-full rounded-sm block opacity-75"
                          style={{ backgroundColor: tpl.primaryColor }}
                        />
                      </div>
                      <div className="min-w-0 space-y-1">
                        <p className="text-sm font-semibold text-[#111318]">{tpl.name}</p>
                        <p className="text-xs font-mono text-[#63615B]">
                          {tpl.typographyStyle} · Logo: {tpl.logoPosition} ·{" "}
                          <span className="text-[#16A34A] tabular-nums">
                            {tpl.approvalCount} onay
                          </span>
                        </p>
                        <p className="text-xs text-[#52504A]">{tpl.naturalnessRules}</p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onDeleteTemplate(tpl.id)}
                      aria-label="Şablonu sil"
                      className="p-2 text-[#63615B] hover:text-[#DC2626] self-start sm:self-center"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </section>

            {/* Create New Template Form */}
            <section className="studio-glass rounded-3xl p-6">
              <h2 className="text-base font-semibold text-[#111318] mb-4">
                Yeni Marka Şablonu Oluştur
              </h2>
              <form onSubmit={handleCreateTemplateSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#111318] mb-1">
                      Şablon Adı *
                    </label>
                    <input
                      type="text"
                      required
                      value={tplName}
                      onChange={(e) => setTplName(e.target.value)}
                      placeholder="Örn. Minimalist Reels Kapak v2"
                      className="w-full px-3 py-2 text-sm bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#111318] mb-1">Format</label>
                    <select
                      value={tplFormat}
                      onChange={(e) => setTplFormat(e.target.value as TemplateFormat)}
                      className="w-full px-3 py-2 text-sm bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg"
                    >
                      <option value="reels_cover">Reels Kapağı (9:16)</option>
                      <option value="editorial_post">Editoryal Gönderi (4:5)</option>
                      <option value="carousel_frame">Karusel Kartı</option>
                      <option value="story_frame">Hikaye Çerçevesi</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs text-[#63615B] mb-1">Ana Renk</label>
                    <input
                      type="color"
                      value={tplPrimary}
                      onChange={(e) => setTplPrimary(e.target.value)}
                      className="w-full h-9 rounded border border-slate-900/[0.07] cursor-pointer"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#63615B] mb-1">Zemin Rengi</label>
                    <input
                      type="color"
                      value={tplSurface}
                      onChange={(e) => setTplSurface(e.target.value)}
                      className="w-full h-9 rounded border border-slate-900/[0.07] cursor-pointer"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#63615B] mb-1">Logo Konumu</label>
                    <select
                      value={tplLogoPos}
                      onChange={(e) => setTplLogoPos(e.target.value as LogoPosition)}
                      className="w-full h-9 px-2 text-xs bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg"
                    >
                      <option value="top-left">Sol Üst</option>
                      <option value="top-right">Sağ Üst</option>
                      <option value="bottom-left">Sol Alt</option>
                      <option value="bottom-right">Sağ Alt</option>
                      <option value="none">Logo Yok</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs text-[#63615B] mb-1">Tipografi Dili</label>
                    <input
                      type="text"
                      value={tplTypo}
                      onChange={(e) => setTplTypo(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#63615B] mb-1">Yerleşim Yapısı</label>
                    <input
                      type="text"
                      value={tplLayout}
                      onChange={(e) => setTplLayout(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-[#63615B] mb-1">
                    Doğallık & Anti-AI Kuralı
                  </label>
                  <textarea
                    rows={2}
                    value={tplRules}
                    onChange={(e) => setTplRules(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg"
                  />
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#111318] text-white rounded-xl shadow-[0_6px_16px_-6px_rgba(15,23,42,0.3)] hover:bg-[#2B2B28] disabled:opacity-50"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Şablonu Kaydet
                </button>
              </form>
            </section>
          </div>

          {/* Right 5 cols: Learned Design DNA Memory */}
          <section className="lg:col-span-5 studio-glass rounded-3xl p-6 space-y-5">
            <div>
              <h2 className="text-base font-semibold text-[#111318]">
                Öğrenilmiş Tasarım DNA&apos;sı
              </h2>
              <p className="text-xs text-[#63615B] mt-0.5">
                Onayladığınız ve reddettiğiniz görsellerden oluşan stil hafızası. Her yeni AI
                üretiminde doğrudan prompt bağlamına eklenir.
              </p>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-medium text-[#111318]">
                Genel Görsel Tarz Özeti
              </label>
              <textarea
                rows={2}
                value={styleSummaryInput}
                onChange={(e) => setStyleSummaryInput(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg"
              />
              <button
                type="button"
                onClick={() =>
                  onUpdateDesignDna({
                    ...activeProject.designDna,
                    styleSummary: clampStr(styleSummaryInput, 300),
                  })
                }
                className="px-3 py-1.5 text-xs font-medium bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg hover:bg-[#F3F1EC]"
              >
                Özeti Güncelle
              </button>
            </div>

            <div className="pt-4 border-t border-slate-900/[0.07] space-y-3">
              <p className="text-xs font-semibold text-[#16A34A]">
                Onaylanan / İstenen Görsel Özellikler
              </p>
              <ul className="space-y-1.5 text-xs text-[#111318]">
                {(activeProject.designDna.approvedTraits || []).map((t, i) => (
                  <li key={i} className="flex items-center justify-between gap-2 py-1">
                    <span>{t}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveTrait("approved", i)}
                      className="text-[#63615B] hover:text-[#DC2626]"
                      aria-label="Özelliği sil"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newLikedTrait}
                  onChange={(e) => setNewLikedTrait(e.target.value)}
                  placeholder="Yeni beğenilen tarz kuralı ekle..."
                  className="flex-1 px-3 py-1.5 text-xs bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg"
                />
                <button
                  type="button"
                  onClick={() => handleAddTrait("approved")}
                  className="px-3 py-1.5 text-xs font-medium bg-[#111318] text-white rounded-xl shadow-[0_6px_16px_-6px_rgba(15,23,42,0.3)] whitespace-nowrap shrink-0"
                >
                  Ekle
                </button>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-900/[0.07] space-y-3">
              <p className="text-xs font-semibold text-[#DC2626]">
                Reddedilen / Yasaklanan Yapay Unsurlar
              </p>
              <ul className="space-y-1.5 text-xs text-[#52504A]">
                {(activeProject.designDna.rejectedTraits || []).map((t, i) => (
                  <li key={i} className="flex items-center justify-between gap-2 py-1">
                    <span>{t}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveTrait("rejected", i)}
                      className="text-[#63615B] hover:text-[#DC2626]"
                      aria-label="Kuralı sil"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newAvoidTrait}
                  onChange={(e) => setNewAvoidTrait(e.target.value)}
                  placeholder="Kaçınılacak yapay unsur ekle..."
                  className="flex-1 px-3 py-1.5 text-xs bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg"
                />
                <button
                  type="button"
                  onClick={() => handleAddTrait("rejected")}
                  className="px-3 py-1.5 text-xs font-medium bg-[#F8F9FA] border border-slate-900/[0.07] text-[#111318] rounded-lg whitespace-nowrap shrink-0"
                >
                  Ekle
                </button>
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
