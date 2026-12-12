export type ContentFormat = "reels" | "post" | "carousel";

export type ContentStatus =
  | "pending_approval"
  | "revision_requested"
  | "approved"
  | "scheduled"
  | "published"
  | "rejected";

export type TemplateFormat =
  | "reels_cover"
  | "editorial_post"
  | "carousel_frame"
  | "story_frame";

export type LogoPosition =
  | "top-left"
  | "top-right"
  | "bottom-left"
  | "bottom-right"
  | "none";

export interface AudienceProfile {
  ageRange: string;
  segment: string;
  painPoints: string;
  viewingHabits: string;
  toneOfVoice: string;
}

export interface ProductAsset {
  id: string;
  name: string;
  category: "product_photo" | "software_ui" | "lifestyle";
  imageUrl: string;
  note: string;
}

export interface DesignDna {
  approvedTraits: string[];
  rejectedTraits: string[];
  styleSummary: string;
  approvalRatePct: number;
  approvedCount: number;
}

export interface FeedbackSummary {
  winningHookType: string;
  winningFormat: string;
  optimalDurationSec: string;
  bestDays: string[];
  bestHours: string[];
  nextCycleDirective: string;
  lastCalibratedAt: string;
}

export interface WeeklyRecommendation {
  id: string;
  title: string;
  format: ContentFormat;
  hookIdea: string;
  hookType: string;
  rationale: string;
  targetGoal: string;
  suggestedSlot: string;
}

export interface MetaConfig {
  instagramBusinessId: string;
  facebookPageId: string;
  publishMode: "ready_package" | "meta_graph_api" | "hybrid";
  webhookUrl: string;
  connectionStatus: "not_configured" | "verified_format" | "ready";
  lastCheckedAt: string;
  autoTriggerEnabled?: boolean;
  autoMarkPublished?: boolean;
  maxRetries?: number;
  platformPreset?: "custom" | "make" | "n8n" | "zapier";
}

export interface Project {
  id: string;
  ownerId: string;
  name: string;
  instagramHandle: string;
  websiteUrl?: string;
  category: string;
  sectorId?: string;
  productSummary: string;
  softwareInfo?: string;
  contentPillars?: string;
  audienceProfile: AudienceProfile;
  brandColors?: string[];
  productAssets?: ProductAsset[];
  designDna: DesignDna;
  feedbackSummary: FeedbackSummary;
  weeklyRecommendations?: WeeklyRecommendation[];
  metaConfig: MetaConfig;
  archived?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BrandTemplate {
  id: string;
  ownerId: string;
  projectId: string;
  name: string;
  format: TemplateFormat;
  primaryColor: string;
  surfaceColor: string;
  textColor: string;
  typographyStyle: string;
  logoPosition: LogoPosition;
  layoutStyle: string;
  naturalnessRules: string;
  approvalCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ReelScene {
  id: string;
  sceneNumber: number;
  durationSec: number;
  shotType: string;
  visualDirection: string;
  onScreenText: string;
  voiceoverLine: string;
  pacingNote: string;
  imageUrl?: string;
}

export type RevisionNoteCategory =
  | "visual"
  | "copy"
  | "hook"
  | "brand_dna"
  | "general";

export type RevisionNotePriority = "high" | "medium" | "low";

export interface RevisionNoteEntry {
  id: string;
  category: RevisionNoteCategory;
  priority: RevisionNotePriority;
  note: string;
  decision: "revision_requested" | "approved" | "rejected" | "note_only";
  createdAt: string;
  resolved: boolean;
}

export interface QualityAuditIssue {
  area: "visual" | "copy" | "hook" | "brand_dna";
  suggestion: string;
}

export type QualityReadinessLevel =
  | "Yayına Hazır"
  | "Küçük Rötuş Önerilir"
  | "Revize Gerekli";

export interface QualityAuditReport {
  overallScore: number;
  visualScore: number;
  textScore: number;
  brandFitScore: number;
  readinessLevel: QualityReadinessLevel;
  verdictSummary: string;
  visualFeedback: string;
  textFeedback: string;
  strengths: string[];
  improvements: QualityAuditIssue[];
  inspectedCoverImage: boolean;
  evaluatedAt: string;
}

export interface DesignFingerprint {
  signatureKey: string;
  labelTr: string;
  composition: string;
  lighting: string;
  surface: string;
  framing: string;
  typographyLayout: string;
  paletteMood: string;
  sectorKey: string;
  assignedAt: string;
}

export interface ContentItem {
  id: string;
  ownerId: string;
  projectId: string;
  templateId?: string;
  type: ContentFormat;
  status: ContentStatus;
  title: string;
  hook: string;
  hookType: string;
  caption: string;
  hashtags: string[];
  scenes: ReelScene[];
  voiceName?: string;
  voiceStyle?: string;
  voiceScript?: string;
  coverImageUrl?: string;
  bestTimeSlot: string;
  scheduledAt?: string;
  algorithmRationale?: string;
  feedbackNote?: string;
  qualityAudit?: QualityAuditReport;
  revisionNotes?: RevisionNoteEntry[];
  designSignature?: DesignFingerprint;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PerformanceLog {
  id: string;
  ownerId: string;
  projectId: string;
  contentId?: string;
  contentTitle: string;
  format: ContentFormat;
  hookType: string;
  publishedDate: string;
  publishedHour?: string;
  views: number;
  reach: number;
  nonFollowerReachPct: number;
  hookRetention3sPct: number;
  avgWatchSec: number;
  likes: number;
  saves: number;
  shares: number;
  comments: number;
  createdAt?: unknown;
}

export interface CompetitorProfile {
  id: string;
  ownerId: string;
  projectId: string;
  handle: string;
  brandName: string;
  positioning: string;
  postingFrequency: string;
  avgEngagementPct: number;
  topHookPattern: string;
  aiGapSummary?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MarketCompetitorBenchmark {
  name: string;
  isSelf?: boolean;
  category: string;
  startingPriceUsd: string;
  monthlyCostEstimate: number;
  reelsAiScore: number;
  naturalNonAiScore: number;
  multiProjectScore: number;
  analyticsFeedbackScore: number;
  manualApprovalLearningScore: number;
  strengths: string;
  gaps: string;
  bestFor: string;
}

export interface TrendAudioItem {
  id: string;
  title: string;
  artistOrOrigin: string;
  mood: string;
  bpmNote: string;
  fitFormat: ContentFormat;
  hookIdea: string;
  usageTip: string;
}

export interface TrendHashtagPack {
  id: string;
  packTitle: string;
  intent: string;
  hashtags: string[];
  reachMixNote: string;
  bestForFormat: ContentFormat;
}

export interface TrendVisualFormat {
  id: string;
  name: string;
  aspectRatioRecommendation: "9:16" | "16:9" | "3:4";
  pacingNote: string;
  visualDirection: string;
  shotIdea: string;
  lightingNote: string;
}

export interface TrendSourceCitation {
  title: string;
  url: string;
}

export interface TrendRadarBrief {
  sectorId: string;
  sectorLabel: string;
  weekLabel: string;
  summary: string;
  fetchedAt: string;
  audioTrends: TrendAudioItem[];
  hashtagPacks: TrendHashtagPack[];
  visualTrends: TrendVisualFormat[];
  sources: TrendSourceCitation[];
}

export interface TrendInjectionPayload {
  id: string;
  kind: "audio" | "hashtags" | "visual" | "full_pack";
  title: string;
  sectorLabel: string;
  recommendedFormat: ContentFormat;
  topicPrompt: string;
  goalPrompt?: string;
  hookType?: string;
  visualDirectionPrompt?: string;
  audioNote?: string;
  hashtags?: string[];
  aspectRatio?: "9:16" | "16:9" | "3:4" | "1:1";
}

export interface ApprovalShareItem {
  id: string;
  title: string;
  type: ContentFormat;
  status: ContentStatus;
  hook: string;
  caption: string;
  hashtags: string[];
  bestTimeSlot: string;
  scheduledAt?: string;
  overallScore?: number;
  visualScore?: number;
  textScore?: number;
  readinessLevel?: string;
  openRevisionNotes: Array<{
    category: string;
    priority: string;
    note: string;
    resolved: boolean;
  }>;
}

export interface ApprovalShareSnapshot {
  id: string;
  ownerId: string;
  projectId: string;
  projectName: string;
  instagramHandle: string;
  category: string;
  brandColor: string;
  summaryNote?: string;
  items: ApprovalShareItem[];
  createdAt?: unknown;
}

export type WebhookTriggerType =
  | "auto_scheduler"
  | "manual"
  | "retry"
  | "test";

export type WebhookDeliveryStatus = "success" | "failed";

export type WebhookErrorCategory =
  | "none"
  | "validation_error"
  | "ssrf_blocked"
  | "dns_error"
  | "timeout"
  | "redirect_blocked"
  | "http_4xx"
  | "http_5xx"
  | "network_error";

export interface WebhookDeliveryLog {
  id: string;
  ownerId: string;
  projectId: string;
  contentId?: string;
  contentTitle: string;
  scheduledAt?: string;
  triggerType: WebhookTriggerType;
  event: string;
  deliveryId: string;
  targetUrlMasked: string;
  status: WebhookDeliveryStatus;
  httpStatus: number;
  durationMs: number;
  attempt: number;
  maxAttempts: number;
  retryable: boolean;
  errorCategory: WebhookErrorCategory;
  errorMessage?: string;
  responseSnippet?: string;
  triggeredAt: string;
  createdAt?: unknown;
}

export type ActiveSection =
  | "portfolio"
  | "overview"
  | "campaign"
  | "trend_radar"
  | "studio"
  | "approval"
  | "design_uniqueness"
  | "hashtags"
  | "calendar"
  | "analytics"
  | "competitor_radar"
  | "competitors";

// Blueprint-synchronized payload truncation & sanitization helpers
export function clampStr(value: string | undefined | null, maxLen: number): string {
  if (!value) return "";
  return String(value).trim().slice(0, maxLen);
}

export function clampNum(value: number, min: number, max: number): number {
  const n = Number.isFinite(value) ? value : min;
  return Math.min(max, Math.max(min, n));
}

export function safeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  const ts = Date.now().toString(36);
  return `${prefix}_${ts}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64);
}
