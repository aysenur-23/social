import type {
  BrandTemplate,
  ContentFormat,
  Project,
  QualityAuditIssue,
  QualityAuditReport,
  ReelScene,
  RevisionNoteCategory,
  RevisionNoteEntry,
  RevisionNotePriority,
} from "../types";
import { clampNum, clampStr, safeId } from "../types";

export interface QualityScoreRequestDraft {
  type: ContentFormat;
  title: string;
  hook: string;
  hookType?: string;
  caption: string;
  hashtags?: string[];
  voiceScript?: string;
  bestTimeSlot?: string;
  coverImageUrl?: string;
  scenes?: ReelScene[];
}

export async function requestDraftQualityAudit(
  project: Project,
  draft: QualityScoreRequestDraft,
  template?: BrandTemplate | null
): Promise<QualityAuditReport> {
  const res = await fetch("/api/ai/quality-score", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      project: {
        name: project.name,
        instagramHandle: project.instagramHandle,
        category: project.category,
        productSummary: project.productSummary,
        audienceSegment: project.audienceProfile?.segment || "",
        toneOfVoice: project.audienceProfile?.toneOfVoice || "",
        styleSummary: project.designDna?.styleSummary || "",
        approvedTraits: project.designDna?.approvedTraits || [],
        rejectedTraits: project.designDna?.rejectedTraits || [],
      },
      draft: {
        type: draft.type,
        title: draft.title,
        hook: draft.hook,
        hookType: draft.hookType || "",
        caption: draft.caption,
        hashtags: draft.hashtags || [],
        voiceScript: draft.voiceScript || "",
        bestTimeSlot: draft.bestTimeSlot || "",
        templateName: template?.name || "",
        templateRules: template?.naturalnessRules || "",
        coverImageUrl: draft.coverImageUrl || "",
        scenes: (draft.scenes || []).slice(0, 10).map((s) => ({
          sceneNumber: s.sceneNumber,
          durationSec: s.durationSec,
          shotType: s.shotType,
          visualDirection: s.visualDirection,
          onScreenText: s.onScreenText,
          voiceoverLine: s.voiceoverLine,
        })),
      },
    }),
  });

  const data = (await res.json().catch(() => null)) as {
    audit?: QualityAuditReport;
    error?: string;
  } | null;

  if (!res.ok || !data?.audit) {
    throw new Error(
      data?.error || "Yapay zeka kalite puanı şu anda hesaplanamadı."
    );
  }

  return sanitizeQualityAuditForFirestore(data.audit);
}

export function sanitizeQualityAuditForFirestore(
  audit: QualityAuditReport
): QualityAuditReport {
  const visualScore = Math.round(clampNum(audit.visualScore, 1, 100));
  const textScore = Math.round(clampNum(audit.textScore, 1, 100));
  const brandFitScore = Math.round(clampNum(audit.brandFitScore, 1, 100));
  const overallScore = Math.round(clampNum(audit.overallScore, 1, 100));

  const strengths = (audit.strengths || [])
    .map((s) => clampStr(s, 150))
    .filter(Boolean)
    .slice(0, 4);

  const improvements: QualityAuditIssue[] = (audit.improvements || [])
    .map((item) => ({
      area:
        item.area === "visual" ||
        item.area === "copy" ||
        item.area === "hook" ||
        item.area === "brand_dna"
          ? item.area
          : ("copy" as const),
      suggestion: clampStr(item.suggestion, 180),
    }))
    .filter((i) => i.suggestion.length > 0)
    .slice(0, 4);

  return {
    overallScore,
    visualScore,
    textScore,
    brandFitScore,
    readinessLevel:
      overallScore >= 82
        ? "Yayına Hazır"
        : overallScore >= 65
          ? "Küçük Rötuş Önerilir"
          : "Revize Gerekli",
    verdictSummary: clampStr(audit.verdictSummary, 260),
    visualFeedback: clampStr(audit.visualFeedback, 240),
    textFeedback: clampStr(audit.textFeedback, 240),
    strengths,
    improvements,
    inspectedCoverImage: Boolean(audit.inspectedCoverImage),
    evaluatedAt: clampStr(audit.evaluatedAt || new Date().toISOString(), 40),
  };
}

export function createRevisionNoteEntry(input: {
  category: RevisionNoteCategory;
  priority: RevisionNotePriority;
  note: string;
  decision: RevisionNoteEntry["decision"];
}): RevisionNoteEntry {
  return {
    id: safeId("rev"),
    category: input.category,
    priority: input.priority,
    note: clampStr(input.note, 500),
    decision: input.decision,
    createdAt: new Date().toISOString(),
    resolved: input.decision === "approved",
  };
}

export function sanitizeRevisionNotesForFirestore(
  notes: RevisionNoteEntry[]
): RevisionNoteEntry[] {
  return notes
    .filter((n) => n && typeof n.note === "string" && n.note.trim().length > 0)
    .slice(0, 20)
    .map((n) => ({
      id: clampStr(n.id || safeId("rev"), 64),
      category:
        n.category === "visual" ||
        n.category === "copy" ||
        n.category === "hook" ||
        n.category === "brand_dna" ||
        n.category === "general"
          ? n.category
          : "general",
      priority:
        n.priority === "high" || n.priority === "medium" || n.priority === "low"
          ? n.priority
          : "medium",
      note: clampStr(n.note, 500),
      decision:
        n.decision === "revision_requested" ||
        n.decision === "approved" ||
        n.decision === "rejected" ||
        n.decision === "note_only"
          ? n.decision
          : "note_only",
      createdAt: clampStr(n.createdAt || new Date().toISOString(), 40),
      resolved: Boolean(n.resolved),
    }));
}

export const REVISION_CATEGORY_LABELS: Record<RevisionNoteCategory, string> = {
  visual: "Görsel",
  copy: "Metin",
  hook: "Kanca",
  brand_dna: "Marka DNA",
  general: "Genel",
};

export const REVISION_PRIORITY_LABELS: Record<
  RevisionNotePriority,
  { label: string; color: string }
> = {
  high: { label: "Yüksek Öncelik", color: "text-[#DC2626]" },
  medium: { label: "Orta Öncelik", color: "text-[#D97706]" },
  low: { label: "Düşük Öncelik", color: "text-[#64748B]" },
};

function derivePriorityForArea(
  area: QualityAuditIssue["area"],
  audit: QualityAuditReport
): RevisionNotePriority {
  const relevantScore =
    area === "visual"
      ? audit.visualScore
      : area === "brand_dna"
        ? audit.brandFitScore
        : audit.textScore;
  if (relevantScore < 72) return "high";
  if (relevantScore < 86) return "medium";
  return "low";
}

export function buildSmartRevisionEntriesFromAudit(
  audit: QualityAuditReport,
  existingNotes: RevisionNoteEntry[] = []
): RevisionNoteEntry[] {
  const existingNormalized = new Set(
    existingNotes.map((n) => n.note.trim().toLocaleLowerCase("tr-TR"))
  );

  const candidates: Array<{
    category: RevisionNoteCategory;
    priority: RevisionNotePriority;
    note: string;
  }> = [];

  for (const imp of audit.improvements || []) {
    const text = clampStr(imp.suggestion, 500);
    if (!text) continue;
    candidates.push({
      category: imp.area,
      priority: derivePriorityForArea(imp.area, audit),
      note: text,
    });
  }

  // Ensure visual & copy guidance still yields actionable notes if improvements array is short
  if (
    !candidates.some((c) => c.category === "visual") &&
    audit.visualFeedback.trim()
  ) {
    candidates.push({
      category: "visual",
      priority: derivePriorityForArea("visual", audit),
      note: clampStr(audit.visualFeedback, 500),
    });
  }
  if (
    !candidates.some((c) => c.category === "copy" || c.category === "hook") &&
    audit.textFeedback.trim()
  ) {
    candidates.push({
      category: "copy",
      priority: derivePriorityForArea("copy", audit),
      note: clampStr(audit.textFeedback, 500),
    });
  }

  const deduped: RevisionNoteEntry[] = [];
  const seen = new Set(existingNormalized);

  for (const item of candidates) {
    const key = item.note.trim().toLocaleLowerCase("tr-TR");
    if (!key || seen.has(key)) continue;
    seen.add(key);
    deduped.push(
      createRevisionNoteEntry({
        category: item.category,
        priority: item.priority,
        note: item.note,
        decision: "note_only",
      })
    );
  }

  return deduped;
}

