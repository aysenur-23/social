import type {
  ActiveSection,
  ContentItem,
  PerformanceLog,
  Project,
} from "@/lib/types";

export type ProjectPipelineStageKey =
  | "analysis"
  | "production"
  | "revision"
  | "approval"
  | "scheduling"
  | "published";

export type PipelineStatusTone =
  | "indigo"
  | "violet"
  | "rose"
  | "amber"
  | "blue"
  | "emerald";

export type PipelineStepId =
  | "analysis"
  | "production"
  | "approval"
  | "scheduling"
  | "published";

export type PipelineStepState = "completed" | "active" | "upcoming";

export interface PipelineStepSummary {
  id: PipelineStepId;
  orderLabel: string;
  title: string;
  state: PipelineStepState;
  metricLabel: string;
  detail: string;
  targetSection: ActiveSection;
  actionLabel: string;
}

export interface ProjectPipelineSummary {
  stageKey: ProjectPipelineStageKey;
  statusPillLabel: string;
  statusTone: PipelineStatusTone;
  stageHeadline: string;
  progressPct: number;
  steps: PipelineStepSummary[];
  recommendedAction: {
    label: string;
    description: string;
    section: ActiveSection;
  };
  metrics: {
    totalActiveDrafts: number;
    reelsCount: number;
    pendingApprovalCount: number;
    revisionRequestedCount: number;
    approvedUnscheduledCount: number;
    scheduledCount: number;
    publishedCount: number;
    logsCount: number;
    openRevisionNotesCount: number;
    avgQualityScore: number | null;
    scoredDraftCount: number;
    nextScheduledLabel: string | null;
    dnaApprovalRatePct: number;
    dnaTraitCount: number;
  };
}

function formatShortSchedule(raw?: string): string | null {
  if (!raw) return null;
  const [datePart, timePart] = raw.split("T");
  if (!datePart) return null;
  try {
    const dt = new Date(`${datePart}T12:00:00`);
    const dateLabel = dt.toLocaleDateString("tr-TR", {
      day: "2-digit",
      month: "short",
    });
    const hhmm = timePart ? timePart.slice(0, 5) : "";
    return hhmm ? `${dateLabel} · ${hhmm}` : dateLabel;
  } catch {
    return datePart;
  }
}

export function computeProjectPipelineSummary(
  project: Project,
  projectContents: ContentItem[],
  projectLogs: PerformanceLog[] = []
): ProjectPipelineSummary {
  const nonRejected = projectContents.filter((c) => c.status !== "rejected");
  const totalActiveDrafts = nonRejected.length;
  const reelsCount = nonRejected.filter((c) => c.type === "reels").length;

  const pendingApprovalCount = nonRejected.filter(
    (c) => c.status === "pending_approval"
  ).length;
  const revisionRequestedCount = nonRejected.filter(
    (c) => c.status === "revision_requested"
  ).length;
  const approvedUnscheduledCount = nonRejected.filter(
    (c) => c.status === "approved"
  ).length;
  const scheduledItems = nonRejected
    .filter((c) => c.status === "scheduled")
    .slice()
    .sort((a, b) => (a.scheduledAt || "9999").localeCompare(b.scheduledAt || "9999"));
  const scheduledCount = scheduledItems.length;
  const publishedCount = nonRejected.filter((c) => c.status === "published").length;
  const logsCount = projectLogs.length;

  const dnaTraitCount = project.designDna?.approvedTraits?.length || 0;
  const dnaApprovalRatePct = project.designDna?.approvalRatePct ?? 0;
  const weeklyRecsCount = project.weeklyRecommendations?.length || 0;
  const hasWebsiteOrSummary = Boolean(
    project.websiteUrl?.trim() || (project.productSummary?.trim().length || 0) >= 24
  );

  // Open revision notes across active drafts
  const itemizedOpenNotes = nonRejected.reduce((sum, item) => {
    const notes = item.revisionNotes || [];
    return sum + notes.filter((n) => !n.resolved).length;
  }, 0);
  const openRevisionNotesCount = Math.max(
    itemizedOpenNotes,
    revisionRequestedCount
  );

  // Average AI quality score across scored active drafts
  const scoredDrafts = nonRejected.filter(
    (item) => typeof item.qualityAudit?.overallScore === "number"
  );
  const scoredDraftCount = scoredDrafts.length;
  const avgQualityScore =
    scoredDraftCount > 0
      ? Math.round(
          scoredDrafts.reduce(
            (sum, item) => sum + (item.qualityAudit?.overallScore || 0),
            0
          ) / scoredDraftCount
        )
      : null;

  const nextScheduledLabel = formatShortSchedule(scheduledItems[0]?.scheduledAt);

  // Determine step completion milestones from real Firestore signals
  const analysisComplete =
    hasWebsiteOrSummary &&
    (dnaTraitCount > 0 || weeklyRecsCount > 0 || totalActiveDrafts > 0);
  const productionComplete = totalActiveDrafts > 0;
  const hasApprovalQueue =
    pendingApprovalCount > 0 || revisionRequestedCount > 0;
  const approvalComplete =
    !hasApprovalQueue &&
    approvedUnscheduledCount + scheduledCount + publishedCount > 0;
  const hasCalendarOutput = scheduledCount > 0 || publishedCount > 0;
  const hasPublishedOrAnalytics = publishedCount > 0 || logsCount > 0;

  // Determine primary live project stage & status-pill
  let stageKey: ProjectPipelineStageKey;
  let statusPillLabel: string;
  let statusTone: PipelineStatusTone;
  let stageHeadline: string;
  let recommendedAction: ProjectPipelineSummary["recommendedAction"];

  if (!analysisComplete) {
    stageKey = "analysis";
    statusPillLabel = "Analiz";
    statusTone = "indigo";
    stageHeadline = "Marka kimliği, hedef kitle ve kampanya temelleri hazırlanıyor.";
    recommendedAction = {
      label: "Kampanya Analizi Başlat",
      description:
        "Web sitesi ve marka DNA sinyalleriyle ilk haftalık içerik yönünü belirleyin.",
      section: "campaign",
    };
  } else if (!productionComplete) {
    stageKey = "production";
    statusPillLabel = "Üretim";
    statusTone = "violet";
    stageHeadline = "Marka DNA hazır; ilk Reels ve görsel taslaklar üretilmeyi bekliyor.";
    recommendedAction = {
      label: "İlk Taslağı Üret",
      description:
        "Reels Stüdyosu veya Kampanya Motoru üzerinden doğal ışıkta ilk içerik setini oluşturun.",
      section: "studio",
    };
  } else if (revisionRequestedCount > 0) {
    stageKey = "revision";
    statusPillLabel = "Revize Bekliyor";
    statusTone = "rose";
    stageHeadline = `${revisionRequestedCount} taslak revize notlarıyla düzenlenmeyi bekliyor.`;
    recommendedAction = {
      label: "Revize Notlarını Gör",
      description:
        "Açık revize notlarını inceleyip taslakları onay aşamasına taşıyın.",
      section: "approval",
    };
  } else if (pendingApprovalCount > 0) {
    stageKey = "approval";
    statusPillLabel = "Onay Bekliyor";
    statusTone = "amber";
    stageHeadline = `${pendingApprovalCount} içerik taslağı görsel/metin kalite kontrolü ve onay için sırada.`;
    recommendedAction = {
      label: "Onay Kuyruğunu Aç",
      description:
        "Yapay zeka kalite skorunu kontrol edip taslakları takvime onaylayın.",
      section: "approval",
    };
  } else if (approvedUnscheduledCount > 0) {
    stageKey = "scheduling";
    statusPillLabel = "Planlama";
    statusTone = "blue";
    stageHeadline = `${approvedUnscheduledCount} onaylı taslak en yüksek etkileşim saatine yerleştirilmeyi bekliyor.`;
    recommendedAction = {
      label: "Takvime Yerleştir",
      description:
        "Onaylı içerikleri günün en yüksek etkileşim saatlerine göre planlayın.",
      section: "calendar",
    };
  } else if (scheduledCount > 0 && !hasPublishedOrAnalytics) {
    stageKey = "scheduling";
    statusPillLabel = "Planlandı";
    statusTone = "blue";
    stageHeadline = `${scheduledCount} paylaşım akıllı takvimde yayın sırasını bekliyor.`;
    recommendedAction = {
      label: "Yayın Takvimini Aç",
      description:
        "Planlı paylaşımların saatlerini ve etkileşim penceresi önerilerini kontrol edin.",
      section: "calendar",
    };
  } else {
    stageKey = "published";
    statusPillLabel = "Yayında";
    statusTone = "emerald";
    stageHeadline =
      scheduledCount > 0
        ? `${publishedCount} yayın tamamlandı, ${scheduledCount} yeni içerik takvimde sırada.`
        : `${Math.max(publishedCount, logsCount)} yayın performans verisiyle öğrenme döngüsünü besliyor.`;
    recommendedAction = {
      label: "Performans Analizini Aç",
      description:
        "3 saniye kanca tutma ve kaydetme oranlarıyla yeni haftanın üretim rotasını güncelleyin.",
      section: "analytics",
    };
  }

  // Build the 5 explicit visual pipeline steps
  const stepAnalysisState: PipelineStepState = analysisComplete
    ? "completed"
    : "active";

  const stepProductionState: PipelineStepState = productionComplete
    ? "completed"
    : analysisComplete
      ? "active"
      : "upcoming";

  const stepApprovalState: PipelineStepState =
    stageKey === "revision" || stageKey === "approval"
      ? "active"
      : approvalComplete
        ? "completed"
        : "upcoming";

  const stepSchedulingState: PipelineStepState =
    stageKey === "scheduling"
      ? "active"
      : hasCalendarOutput && approvalComplete
        ? "completed"
        : "upcoming";

  const stepPublishedState: PipelineStepState =
    stageKey === "published"
      ? "active"
      : hasPublishedOrAnalytics
        ? "completed"
        : "upcoming";

  const steps: PipelineStepSummary[] = [
    {
      id: "analysis",
      orderLabel: "01",
      title: "Analiz",
      state: stepAnalysisState,
      metricLabel:
        dnaTraitCount > 0
          ? `${dnaTraitCount} DNA sinyali`
          : weeklyRecsCount > 0
            ? `${weeklyRecsCount} öneri hazır`
            : "Brief bekleniyor",
      detail: project.websiteUrl
        ? "Marka özeti & hedef kitle bağlı"
        : "Web sitesi ve rakip sinyali eklenebilir",
      targetSection: "campaign",
      actionLabel: "Kampanya Motoru",
    },
    {
      id: "production",
      orderLabel: "02",
      title: "Üretim",
      state: stepProductionState,
      metricLabel:
        totalActiveDrafts > 0
          ? `${totalActiveDrafts} aktif taslak`
          : "Taslak yok",
      detail:
        totalActiveDrafts > 0
          ? `${reelsCount} Reels · ${totalActiveDrafts - reelsCount} görsel/karusel`
          : "Reels ve karusel üretimine hazır",
      targetSection: "studio",
      actionLabel: "Reels Stüdyosu",
    },
    {
      id: "approval",
      orderLabel: "03",
      title: "Onay & Revize",
      state: stepApprovalState,
      metricLabel:
        revisionRequestedCount > 0
          ? `${revisionRequestedCount} revize`
          : pendingApprovalCount > 0
            ? `${pendingApprovalCount} bekliyor`
            : approvalComplete
              ? "Kuyruk temiz"
              : "Sırada",
      detail:
        avgQualityScore !== null
          ? `Ort. AI kalite skoru ${avgQualityScore}/100`
          : "Görsel & metin kalite kontrolü",
      targetSection: "approval",
      actionLabel: "Onay Kuyruğu",
    },
    {
      id: "scheduling",
      orderLabel: "04",
      title: "Planlama",
      state: stepSchedulingState,
      metricLabel:
        scheduledCount > 0
          ? `${scheduledCount} planlı`
          : approvedUnscheduledCount > 0
            ? `${approvedUnscheduledCount} onaylı`
            : "Takvim boş",
      detail: nextScheduledLabel
        ? `Sıradaki: ${nextScheduledLabel}`
        : "En yüksek etkileşim saatine yerleştir",
      targetSection: "calendar",
      actionLabel: "Akıllı Takvim",
    },
    {
      id: "published",
      orderLabel: "05",
      title: "Yayın & Öğrenme",
      state: stepPublishedState,
      metricLabel:
        publishedCount > 0 || logsCount > 0
          ? `${Math.max(publishedCount, logsCount)} kayıt`
          : "Yayın yok",
      detail:
        logsCount > 0
          ? `${logsCount} performans ölçümü aktif`
          : "Yayın sonrası geri bildirim döngüsü",
      targetSection: "analytics",
      actionLabel: "Analiz & Öğrenme",
    },
  ];

  // Weighted cycle progress (0-100%)
  const completedCount = steps.filter((s) => s.state === "completed").length;
  const activeCount = steps.filter((s) => s.state === "active").length;
  const rawProgress =
    stageKey === "published" && hasPublishedOrAnalytics
      ? scheduledCount > 0
        ? 92
        : 100
      : Math.min(95, Math.round(completedCount * 20 + activeCount * 10));

  return {
    stageKey,
    statusPillLabel,
    statusTone,
    stageHeadline,
    progressPct: rawProgress,
    steps,
    recommendedAction,
    metrics: {
      totalActiveDrafts,
      reelsCount,
      pendingApprovalCount,
      revisionRequestedCount,
      approvedUnscheduledCount,
      scheduledCount,
      publishedCount,
      logsCount,
      openRevisionNotesCount,
      avgQualityScore,
      scoredDraftCount,
      nextScheduledLabel,
      dnaApprovalRatePct,
      dnaTraitCount,
    },
  };
}
