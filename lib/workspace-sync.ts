import {
  collection,
  doc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  where,
  type Firestore,
} from "firebase/firestore";
import { buildStarterSeed } from "@/lib/market-benchmarks";
import { sanitizeDesignFingerprintForFirestore } from "@/lib/design-fingerprint";
import {
  sanitizeQualityAuditForFirestore,
  sanitizeRevisionNotesForFirestore,
} from "@/lib/services/quality-score-client";
import type { CompetitorRadarResult } from "@/lib/services/competitor-radar-client";
import type {
  BrandTemplate,
  CompetitorProfile,
  ContentFormat,
  ContentItem,
  ContentStatus,
  LogoPosition,
  MetaConfig,
  PerformanceLog,
  Project,
  TemplateFormat,
  TrendRadarBrief,
  WebhookDeliveryLog,
  WebhookErrorCategory,
  WebhookTriggerType,
} from "@/lib/types";
import { clampNum, clampStr, safeId } from "@/lib/types";

export const PREVIEW_STORAGE_KEY = "kare_studyo_preview_v1";
export const TREND_CACHE_STORAGE_KEY = "kare_studyo_trend_cache_v1";
export const COMPETITOR_RADAR_CACHE_STORAGE_KEY = "kare_studyo_competitor_radar_v1";
const SYNC_CHANNEL_NAME = "kare_studyo_sync_v1";
const WEBHOOK_LOCK_PREFIX = "kare_studyo_wh_lock_";

const TAB_ID =
  typeof window !== "undefined"
    ? `tab_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`
    : "server";

export type WorkspaceSyncTopic =
  | "preview_workspace"
  | "trend_cache"
  | "competitor_radar_cache";

interface WorkspaceSyncEvent {
  topic: WorkspaceSyncTopic;
  senderTabId: string;
  ts: number;
}

export function loadTrendBriefCache(): Record<string, TrendRadarBrief> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(TREND_CACHE_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    return parsed as Record<string, TrendRadarBrief>;
  } catch {
    return {};
  }
}

export function saveTrendBriefCache(cache: Record<string, TrendRadarBrief>): void {
  if (typeof window === "undefined") return;
  try {
    const entries = Object.entries(cache).slice(-20);
    window.localStorage.setItem(
      TREND_CACHE_STORAGE_KEY,
      JSON.stringify(Object.fromEntries(entries))
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function loadCompetitorRadarCache(): Record<string, CompetitorRadarResult> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(COMPETITOR_RADAR_CACHE_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    return parsed as Record<string, CompetitorRadarResult>;
  } catch {
    return {};
  }
}

export function saveCompetitorRadarCache(
  cache: Record<string, CompetitorRadarResult>
): void {
  if (typeof window === "undefined") return;
  try {
    const entries = Object.entries(cache).slice(-15);
    window.localStorage.setItem(
      COMPETITOR_RADAR_CACHE_STORAGE_KEY,
      JSON.stringify(Object.fromEntries(entries))
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function broadcastWorkspaceSync(topic: WorkspaceSyncTopic): void {
  if (typeof window === "undefined") return;
  if (typeof BroadcastChannel === "undefined") return;
  try {
    const channel = new BroadcastChannel(SYNC_CHANNEL_NAME);
    const payload: WorkspaceSyncEvent = {
      topic,
      senderTabId: TAB_ID,
      ts: Date.now(),
    };
    channel.postMessage(payload);
    channel.close();
  } catch {
    // Ignore BroadcastChannel errors in restricted iframes
  }
}

export function subscribeWorkspaceSync(
  onTopic: (topic: WorkspaceSyncTopic) => void
): () => void {
  if (typeof window === "undefined") return () => {};

  let channel: BroadcastChannel | null = null;
  if (typeof BroadcastChannel !== "undefined") {
    try {
      channel = new BroadcastChannel(SYNC_CHANNEL_NAME);
      channel.onmessage = (event: MessageEvent<WorkspaceSyncEvent>) => {
        const data = event.data;
        if (!data || data.senderTabId === TAB_ID) return;
        if (
          data.topic === "preview_workspace" ||
          data.topic === "trend_cache" ||
          data.topic === "competitor_radar_cache"
        ) {
          onTopic(data.topic);
        }
      };
    } catch {
      channel = null;
    }
  }

  const onStorage = (event: StorageEvent) => {
    if (event.key === PREVIEW_STORAGE_KEY) {
      onTopic("preview_workspace");
    } else if (event.key === TREND_CACHE_STORAGE_KEY) {
      onTopic("trend_cache");
    } else if (event.key === COMPETITOR_RADAR_CACHE_STORAGE_KEY) {
      onTopic("competitor_radar_cache");
    }
  };

  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener("storage", onStorage);
    if (channel) {
      try {
        channel.close();
      } catch {
        // Ignore close error
      }
    }
  };
}

/**
 * Acquires a short-lived multi-tab localStorage lease so multiple open browser tabs
 * never fire duplicate automatic scheduled Webhook requests for the same content item.
 */
export function acquireWebhookDispatchLock(
  contentId: string,
  leaseMs = 25_000
): boolean {
  if (typeof window === "undefined") return true;
  const key = `${WEBHOOK_LOCK_PREFIX}${contentId}`;
  const now = Date.now();
  try {
    const raw = window.localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw) as { tabId?: string; expiresAt?: number };
      if (
        parsed.tabId &&
        parsed.tabId !== TAB_ID &&
        typeof parsed.expiresAt === "number" &&
        parsed.expiresAt > now
      ) {
        return false;
      }
    }
    const lockRecord = { tabId: TAB_ID, expiresAt: now + leaseMs };
    window.localStorage.setItem(key, JSON.stringify(lockRecord));
    const verify = window.localStorage.getItem(key);
    if (!verify) return true;
    const parsedVerify = JSON.parse(verify) as { tabId?: string };
    return parsedVerify.tabId === TAB_ID;
  } catch {
    return true;
  }
}

export function releaseWebhookDispatchLock(contentId: string): void {
  if (typeof window === "undefined") return;
  const key = `${WEBHOOK_LOCK_PREFIX}${contentId}`;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return;
    const parsed = JSON.parse(raw) as { tabId?: string };
    if (parsed.tabId === TAB_ID) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage error
  }
}

function normalizeHourString(raw?: string): string {
  const cleaned = (raw || "").trim();
  if (/^([01]\d|2[0-3]):[0-5]\d$/.test(cleaned)) return cleaned;
  const match = cleaned.match(/(\d{1,2}):(\d{2})/);
  if (match) {
    const hh = String(Math.min(23, Math.max(0, Number(match[1])))).padStart(2, "0");
    const mm = String(Math.min(59, Math.max(0, Number(match[2])))).padStart(2, "0");
    return `${hh}:${mm}`;
  }
  return "19:30";
}

function formatLocalIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Computes the next collision-free ISO date + peak engagement hour (`YYYY-MM-DDTHH:mm`)
 * for a project's calendar when a draft is approved.
 */
export function computeNextAvailablePeakSlot(
  project: Project,
  projectContents: ContentItem[],
  excludeContentId?: string
): string {
  const rawHours =
    project.feedbackSummary?.bestHours && project.feedbackSummary.bestHours.length > 0
      ? project.feedbackSummary.bestHours
      : ["19:30", "12:30", "20:30"];
  const peakHours = rawHours.map(normalizeHourString);

  const occupiedDates = new Set<string>();
  const occupiedSlots = new Set<string>();
  for (const c of projectContents) {
    if (excludeContentId && c.id === excludeContentId) continue;
    if (!c.scheduledAt?.trim()) continue;
    occupiedSlots.add(c.scheduledAt.trim().slice(0, 16));
    occupiedDates.add(c.scheduledAt.trim().slice(0, 10));
  }

  // Prefer the first day (starting tomorrow) that does not yet have any scheduled post
  for (let offset = 1; offset <= 45; offset += 1) {
    const candidate = new Date();
    candidate.setDate(candidate.getDate() + offset);
    const isoDate = formatLocalIsoDate(candidate);
    if (!occupiedDates.has(isoDate)) {
      const hour = peakHours[(offset - 1) % peakHours.length] || "19:30";
      return `${isoDate}T${hour}`;
    }
  }

  // Fallback: find the next free date+hour slot
  for (let offset = 1; offset <= 60; offset += 1) {
    const candidate = new Date();
    candidate.setDate(candidate.getDate() + offset);
    const isoDate = formatLocalIsoDate(candidate);
    for (const hour of peakHours) {
      const slot = `${isoDate}T${hour}`;
      if (!occupiedSlots.has(slot)) return slot;
    }
  }

  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  return `${formatLocalIsoDate(tomorrow)}T${peakHours[0] || "19:30"}`;
}

/**
 * Builds a blueprint-compliant starter PerformanceLog linked to a newly published ContentItem
 * so the Analytics & Calendar Performance modules reflect published posts immediately.
 */
export function buildPublishedStarterPerformanceLog(
  item: ContentItem,
  scheduledSlot?: string
): Omit<PerformanceLog, "id" | "ownerId" | "createdAt"> {
  const effectiveSlot = (scheduledSlot || item.scheduledAt || "").trim();
  const todayIso = formatLocalIsoDate(new Date());
  const publishedDate = /^\d{4}-\d{2}-\d{2}/.test(effectiveSlot)
    ? effectiveSlot.slice(0, 10)
    : todayIso;

  const rawHour =
    effectiveSlot.length >= 16 && effectiveSlot.includes("T")
      ? effectiveSlot.slice(11, 16)
      : item.bestTimeSlot || "19:30";
  const publishedHour = normalizeHourString(rawHour);

  const safeFormat: ContentFormat =
    item.type === "post" || item.type === "carousel" ? item.type : "reels";

  return {
    projectId: clampStr(item.projectId, 128),
    contentId: clampStr(item.id, 128),
    contentTitle: clampStr(item.title || "Yayınlanan İçerik", 140),
    format: safeFormat,
    hookType: clampStr(item.hookType || "Genel Kanca", 80),
    publishedDate: clampStr(publishedDate, 30),
    publishedHour: clampStr(publishedHour, 10),
    views: 0,
    reach: 0,
    nonFollowerReachPct: 0,
    hookRetention3sPct: 0,
    avgWatchSec: 0,
    likes: 0,
    saves: 0,
    shares: 0,
    comments: 0,
  };
}

export interface GuestMigrationBundle {
  projects: Project[];
  templates: BrandTemplate[];
  contents: ContentItem[];
  logs: PerformanceLog[];
  competitors: CompetitorProfile[];
  webhookLogs: WebhookDeliveryLog[];
}

export interface GuestMigrationResult {
  migratedProjects: number;
  migratedTemplates: number;
  migratedContents: number;
  migratedLogs: number;
  migratedCompetitors: number;
  migratedWebhookLogs: number;
  firstProjectId: string | null;
}

const VALID_TEMPLATE_FORMATS: TemplateFormat[] = [
  "reels_cover",
  "editorial_post",
  "carousel_frame",
  "story_frame",
];
const VALID_LOGO_POSITIONS: LogoPosition[] = [
  "top-left",
  "top-right",
  "bottom-left",
  "bottom-right",
  "none",
];
const VALID_CONTENT_FORMATS: ContentFormat[] = ["reels", "post", "carousel"];
const VALID_CONTENT_STATUSES: ContentStatus[] = [
  "pending_approval",
  "revision_requested",
  "approved",
  "scheduled",
  "published",
  "rejected",
];
const VALID_WEBHOOK_TRIGGERS: WebhookTriggerType[] = [
  "auto_scheduler",
  "manual",
  "retry",
  "test",
];
const VALID_WEBHOOK_ERRORS: WebhookErrorCategory[] = [
  "none",
  "validation_error",
  "ssrf_blocked",
  "dns_error",
  "timeout",
  "redirect_blocked",
  "http_4xx",
  "http_5xx",
  "network_error",
];

function sanitizeHexColor(raw: string | undefined, fallback: string): string {
  const cleaned = clampStr(raw, 20);
  return cleaned.length >= 4 ? cleaned : fallback;
}

function sanitizeProjectForCloud(
  proj: Project,
  uid: string,
  nameOverride?: string
): Record<string, unknown> {
  const meta: MetaConfig = {
    instagramBusinessId: clampStr(proj.metaConfig?.instagramBusinessId, 80),
    facebookPageId: clampStr(proj.metaConfig?.facebookPageId, 80),
    publishMode:
      proj.metaConfig?.publishMode === "meta_graph_api" ||
      proj.metaConfig?.publishMode === "hybrid"
        ? proj.metaConfig.publishMode
        : "ready_package",
    webhookUrl: clampStr(proj.metaConfig?.webhookUrl, 400),
    connectionStatus:
      proj.metaConfig?.connectionStatus === "verified_format" ||
      proj.metaConfig?.connectionStatus === "ready"
        ? proj.metaConfig.connectionStatus
        : "not_configured",
    lastCheckedAt: clampStr(proj.metaConfig?.lastCheckedAt, 60),
    autoTriggerEnabled: Boolean(proj.metaConfig?.autoTriggerEnabled),
    autoMarkPublished: proj.metaConfig?.autoMarkPublished !== false,
    maxRetries: clampNum(Number(proj.metaConfig?.maxRetries) || 2, 1, 3),
    platformPreset:
      proj.metaConfig?.platformPreset === "zapier" ||
      proj.metaConfig?.platformPreset === "make" ||
      proj.metaConfig?.platformPreset === "n8n"
        ? proj.metaConfig.platformPreset
        : "custom",
  };

  const payload: Record<string, unknown> = {
    ownerId: uid,
    name: clampStr(nameOverride || proj.name || "Yeni Marka", 80),
    instagramHandle: clampStr(proj.instagramHandle || "@marka", 60),
    category: clampStr(proj.category || "Genel", 60),
    productSummary: clampStr(proj.productSummary || "Marka ürün özeti", 2000),
    audienceProfile: {
      ageRange: clampStr(proj.audienceProfile?.ageRange, 80),
      segment: clampStr(proj.audienceProfile?.segment, 160),
      painPoints: clampStr(proj.audienceProfile?.painPoints, 400),
      viewingHabits: clampStr(proj.audienceProfile?.viewingHabits, 300),
      toneOfVoice: clampStr(proj.audienceProfile?.toneOfVoice, 300),
    },
    designDna: {
      approvedTraits: (proj.designDna?.approvedTraits || [])
        .map((t) => clampStr(t, 120))
        .filter(Boolean)
        .slice(0, 10),
      rejectedTraits: (proj.designDna?.rejectedTraits || [])
        .map((t) => clampStr(t, 120))
        .filter(Boolean)
        .slice(0, 10),
      styleSummary: clampStr(proj.designDna?.styleSummary, 500),
      approvalRatePct: clampNum(Number(proj.designDna?.approvalRatePct) || 85, 0, 100),
      approvedCount: clampNum(Number(proj.designDna?.approvedCount) || 0, 0, 100000),
    },
    feedbackSummary: {
      winningHookType: clampStr(proj.feedbackSummary?.winningHookType || "Problem Tespiti", 80),
      winningFormat: clampStr(proj.feedbackSummary?.winningFormat || "reels", 40),
      optimalDurationSec: clampStr(proj.feedbackSummary?.optimalDurationSec || "18-28 sn", 40),
      bestDays: (proj.feedbackSummary?.bestDays || ["Salı", "Perşembe", "Pazar"])
        .map((d) => clampStr(d, 24))
        .filter(Boolean)
        .slice(0, 7),
      bestHours: (proj.feedbackSummary?.bestHours || ["19:30", "12:30", "20:30"])
        .map(normalizeHourString)
        .slice(0, 6),
      nextCycleDirective: clampStr(proj.feedbackSummary?.nextCycleDirective, 500),
      lastCalibratedAt: clampStr(proj.feedbackSummary?.lastCalibratedAt, 60),
    },
    metaConfig: meta,
    archived: Boolean(proj.archived),
  };

  if (proj.websiteUrl) payload.websiteUrl = clampStr(proj.websiteUrl, 300);
  if (proj.sectorId) payload.sectorId = clampStr(proj.sectorId, 64);
  if (proj.softwareInfo) payload.softwareInfo = clampStr(proj.softwareInfo, 2000);
  if (proj.contentPillars) payload.contentPillars = clampStr(proj.contentPillars, 1000);
  if (Array.isArray(proj.brandColors) && proj.brandColors.length > 0) {
    payload.brandColors = proj.brandColors
      .map((c) => clampStr(c, 20))
      .filter(Boolean)
      .slice(0, 6);
  }
  if (Array.isArray(proj.productAssets) && proj.productAssets.length > 0) {
    payload.productAssets = proj.productAssets.slice(0, 10);
  }
  if (Array.isArray(proj.weeklyRecommendations) && proj.weeklyRecommendations.length > 0) {
    payload.weeklyRecommendations = proj.weeklyRecommendations.slice(0, 10);
  }

  return payload;
}

function isUntouchedStarterProject(
  guestProj: Project,
  guestBundle: GuestMigrationBundle,
  starterSeed: ReturnType<typeof buildStarterSeed>
): boolean {
  const starterMatch = starterSeed.projects.find(
    (s) =>
      s.name.trim().toLowerCase() === guestProj.name.trim().toLowerCase() &&
      s.instagramHandle.trim().toLowerCase() ===
        guestProj.instagramHandle.trim().toLowerCase()
  );
  if (!starterMatch) return false;

  const sameBasics =
    (guestProj.websiteUrl || "") === (starterMatch.websiteUrl || "") &&
    (guestProj.productSummary || "") === (starterMatch.productSummary || "") &&
    (guestProj.metaConfig?.webhookUrl || "") ===
      (starterMatch.metaConfig?.webhookUrl || "") &&
    Boolean(guestProj.archived) === Boolean(starterMatch.archived);

  if (!sameBasics) return false;

  const guestContentsCount = guestBundle.contents.filter(
    (c) => c.projectId === guestProj.id
  ).length;
  const starterContentsCount = starterSeed.contents.filter(
    (c) => c.projectId === starterMatch.id
  ).length;
  const guestLogsCount = guestBundle.logs.filter(
    (l) => l.projectId === guestProj.id
  ).length;
  const starterLogsCount = starterSeed.logs.filter(
    (l) => l.projectId === starterMatch.id
  ).length;
  const guestWebhookCount = guestBundle.webhookLogs.filter(
    (w) => w.projectId === guestProj.id
  ).length;

  return (
    guestContentsCount === starterContentsCount &&
    guestLogsCount === starterLogsCount &&
    guestWebhookCount === 0
  );
}

/**
 * Automatically migrates guest preview workspace records into the authenticated
 * Google user's Firestore account without overwriting existing cloud data.
 */
export async function migrateGuestWorkspaceToCloud(params: {
  db: Firestore;
  uid: string;
  guestData: GuestMigrationBundle;
}): Promise<GuestMigrationResult> {
  const { db, uid, guestData } = params;
  const result: GuestMigrationResult = {
    migratedProjects: 0,
    migratedTemplates: 0,
    migratedContents: 0,
    migratedLogs: 0,
    migratedCompetitors: 0,
    migratedWebhookLogs: 0,
    firstProjectId: null,
  };

  if (!guestData.projects || guestData.projects.length === 0) {
    if (typeof window !== "undefined") {
      try {
        window.localStorage.removeItem(PREVIEW_STORAGE_KEY);
      } catch {
        // Ignore storage error
      }
    }
    return result;
  }

  const existingSnap = await getDocs(
    query(collection(db, "projects"), where("ownerId", "==", uid))
  );
  const existingProjects = existingSnap.docs.map(
    (d) => ({ id: d.id, ...d.data() }) as Project
  );
  const cloudHasProjects = existingProjects.length > 0;
  const existingNamesLower = new Set(
    existingProjects.map((p) => (p.name || "").trim().toLowerCase())
  );

  const starterSeed = buildStarterSeed("preview-guest");
  const projectsToMigrate = cloudHasProjects
    ? guestData.projects.filter(
        (p) => !isUntouchedStarterProject(p, guestData, starterSeed)
      )
    : guestData.projects;

  if (projectsToMigrate.length === 0) {
    if (typeof window !== "undefined") {
      try {
        window.localStorage.removeItem(PREVIEW_STORAGE_KEY);
      } catch {
        // Ignore storage error
      }
    }
    return result;
  }

  const projectIdMap = new Map<string, string>();
  const templateIdMap = new Map<string, string>();
  const contentIdMap = new Map<string, string>();

  // 1. Write parent projects first (child rules verify isOwnedProject(projectId))
  for (const proj of projectsToMigrate) {
    const newProjectId = safeId("proj");
    projectIdMap.set(proj.id, newProjectId);

    let targetName = clampStr(proj.name || "Yeni Marka", 80);
    if (cloudHasProjects && existingNamesLower.has(targetName.toLowerCase())) {
      targetName = clampStr(`${targetName} (Misafir)`, 80);
    }

    const sanitizedProject = sanitizeProjectForCloud(proj, uid, targetName);
    await setDoc(doc(db, "projects", newProjectId), {
      ...sanitizedProject,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    result.migratedProjects += 1;
    if (!result.firstProjectId) {
      result.firstProjectId = newProjectId;
    }
  }

  // 2. Write child BrandTemplates
  const migratedTemplates = guestData.templates.filter((t) =>
    projectIdMap.has(t.projectId)
  );
  for (const tpl of migratedTemplates) {
    const newTplId = safeId("tpl");
    templateIdMap.set(tpl.id, newTplId);
    const mappedProjectId = projectIdMap.get(tpl.projectId)!;
    const format: TemplateFormat = VALID_TEMPLATE_FORMATS.includes(tpl.format)
      ? tpl.format
      : "reels_cover";
    const logoPosition: LogoPosition = VALID_LOGO_POSITIONS.includes(tpl.logoPosition)
      ? tpl.logoPosition
      : "top-left";

    await setDoc(doc(db, "brandTemplates", newTplId), {
      ownerId: uid,
      projectId: mappedProjectId,
      name: clampStr(tpl.name || "Marka Şablonu", 80),
      format,
      primaryColor: sanitizeHexColor(tpl.primaryColor, "#111110"),
      surfaceColor: sanitizeHexColor(tpl.surfaceColor, "#F7F5F0"),
      textColor: sanitizeHexColor(tpl.textColor, "#FFFFFF"),
      typographyStyle: clampStr(tpl.typographyStyle || "Fraunces · Orta", 60),
      logoPosition,
      layoutStyle: clampStr(tpl.layoutStyle || "Temiz editoryal düzen", 80),
      naturalnessRules: clampStr(tpl.naturalnessRules || "", 600),
      approvalCount: clampNum(Number(tpl.approvalCount) || 0, 0, 100000),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    result.migratedTemplates += 1;
  }

  // 3. Write child ContentItems
  const migratedContents = guestData.contents.filter((c) =>
    projectIdMap.has(c.projectId)
  );
  for (const item of migratedContents) {
    const newContentId = safeId("cnt");
    contentIdMap.set(item.id, newContentId);
    const mappedProjectId = projectIdMap.get(item.projectId)!;
    const mappedTemplateId = item.templateId
      ? templateIdMap.get(item.templateId) || ""
      : "";

    const type: ContentFormat = VALID_CONTENT_FORMATS.includes(item.type)
      ? item.type
      : "reels";
    const status: ContentStatus = VALID_CONTENT_STATUSES.includes(item.status)
      ? item.status
      : "pending_approval";

    const payload: Record<string, unknown> = {
      ownerId: uid,
      projectId: mappedProjectId,
      type,
      status,
      title: clampStr(item.title || "Taslak İçerik", 140),
      hook: clampStr(item.hook || "", 300),
      hookType: clampStr(item.hookType || "Genel Kanca", 80),
      caption: clampStr(item.caption || "", 2400),
      hashtags: (Array.isArray(item.hashtags) ? item.hashtags : [])
        .map((h) => clampStr(h, 60))
        .filter(Boolean)
        .slice(0, 25),
      scenes: (Array.isArray(item.scenes) ? item.scenes : []).slice(0, 10),
      bestTimeSlot: clampStr(item.bestTimeSlot || "19:30", 60),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    if (mappedTemplateId) payload.templateId = clampStr(mappedTemplateId, 128);
    if (item.voiceName) payload.voiceName = clampStr(item.voiceName, 40);
    if (item.voiceStyle) payload.voiceStyle = clampStr(item.voiceStyle, 160);
    if (item.voiceScript) payload.voiceScript = clampStr(item.voiceScript, 2400);
    if (item.coverImageUrl && item.coverImageUrl.length <= 260000) {
      payload.coverImageUrl = item.coverImageUrl;
    }
    if (item.scheduledAt) payload.scheduledAt = clampStr(item.scheduledAt, 40);
    if (item.algorithmRationale) {
      payload.algorithmRationale = clampStr(item.algorithmRationale, 800);
    }
    if (item.feedbackNote) payload.feedbackNote = clampStr(item.feedbackNote, 600);
    if (item.qualityAudit) {
      payload.qualityAudit = sanitizeQualityAuditForFirestore(item.qualityAudit);
    }
    if (Array.isArray(item.revisionNotes) && item.revisionNotes.length > 0) {
      payload.revisionNotes = sanitizeRevisionNotesForFirestore(item.revisionNotes);
    }
    if (item.designSignature) {
      const cleanSig = sanitizeDesignFingerprintForFirestore(item.designSignature);
      if (cleanSig) payload.designSignature = cleanSig;
    }

    await setDoc(doc(db, "contentItems", newContentId), payload);
    result.migratedContents += 1;
  }

  // 4. Write child PerformanceLogs
  const migratedLogs = guestData.logs.filter((l) => projectIdMap.has(l.projectId));
  for (const log of migratedLogs) {
    const newLogId = safeId("log");
    const mappedProjectId = projectIdMap.get(log.projectId)!;
    const mappedContentId = log.contentId
      ? contentIdMap.get(log.contentId) || clampStr(log.contentId, 128)
      : "";
    const format: ContentFormat = VALID_CONTENT_FORMATS.includes(log.format)
      ? log.format
      : "reels";

    const payload: Record<string, unknown> = {
      ownerId: uid,
      projectId: mappedProjectId,
      contentTitle: clampStr(log.contentTitle || "Yayınlanan İçerik", 140),
      format,
      hookType: clampStr(log.hookType || "Genel Kanca", 80),
      publishedDate: clampStr(log.publishedDate || formatLocalIsoDate(new Date()), 30),
      views: clampNum(Number(log.views) || 0, 0, 100000000),
      reach: clampNum(Number(log.reach) || 0, 0, 100000000),
      nonFollowerReachPct: clampNum(Number(log.nonFollowerReachPct) || 0, 0, 100),
      hookRetention3sPct: clampNum(Number(log.hookRetention3sPct) || 0, 0, 100),
      avgWatchSec: clampNum(Number(log.avgWatchSec) || 0, 0, 600),
      likes: clampNum(Number(log.likes) || 0, 0, 100000000),
      saves: clampNum(Number(log.saves) || 0, 0, 100000000),
      shares: clampNum(Number(log.shares) || 0, 0, 100000000),
      comments: clampNum(Number(log.comments) || 0, 0, 100000000),
      createdAt: serverTimestamp(),
    };
    if (mappedContentId) payload.contentId = clampStr(mappedContentId, 128);
    if (log.publishedHour) payload.publishedHour = clampStr(log.publishedHour, 10);

    await setDoc(doc(db, "performanceLogs", newLogId), payload);
    result.migratedLogs += 1;
  }

  // 5. Write child CompetitorProfiles
  const migratedComps = guestData.competitors.filter((c) =>
    projectIdMap.has(c.projectId)
  );
  for (const comp of migratedComps) {
    const newCompId = safeId("cmp");
    const mappedProjectId = projectIdMap.get(comp.projectId)!;
    const payload: Record<string, unknown> = {
      ownerId: uid,
      projectId: mappedProjectId,
      handle: clampStr(comp.handle || "@rakip", 60),
      brandName: clampStr(comp.brandName || "Rakip Marka", 80),
      positioning: clampStr(comp.positioning || "", 300),
      postingFrequency: clampStr(comp.postingFrequency || "Haftada 3", 60),
      avgEngagementPct: clampNum(Number(comp.avgEngagementPct) || 0, 0, 100),
      topHookPattern: clampStr(comp.topHookPattern || "", 160),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (comp.aiGapSummary) payload.aiGapSummary = clampStr(comp.aiGapSummary, 1000);

    await setDoc(doc(db, "competitorProfiles", newCompId), payload);
    result.migratedCompetitors += 1;
  }

  // 6. Write child WebhookDeliveryLogs (most recent 40)
  const migratedWebhookLogs = guestData.webhookLogs
    .filter((w) => projectIdMap.has(w.projectId))
    .slice(0, 40);
  for (const wlog of migratedWebhookLogs) {
    const newWlogId = safeId("whl");
    const mappedProjectId = projectIdMap.get(wlog.projectId)!;
    const mappedContentId = wlog.contentId
      ? contentIdMap.get(wlog.contentId) || clampStr(wlog.contentId, 128)
      : "";
    const triggerType: WebhookTriggerType = VALID_WEBHOOK_TRIGGERS.includes(
      wlog.triggerType
    )
      ? wlog.triggerType
      : "manual";
    const errorCategory: WebhookErrorCategory = VALID_WEBHOOK_ERRORS.includes(
      wlog.errorCategory
    )
      ? wlog.errorCategory
      : "none";

    const payload: Record<string, unknown> = {
      ownerId: uid,
      projectId: mappedProjectId,
      contentTitle: clampStr(wlog.contentTitle || "Webhook Tetikleme", 140),
      triggerType,
      event: clampStr(wlog.event || "content.publish", 80),
      deliveryId: clampStr(wlog.deliveryId || safeId("dlv"), 80),
      targetUrlMasked: clampStr(wlog.targetUrlMasked || "https://***", 240),
      status: wlog.status === "success" ? "success" : "failed",
      httpStatus: clampNum(Number(wlog.httpStatus) || 0, 0, 599),
      durationMs: clampNum(Number(wlog.durationMs) || 0, 0, 120000),
      attempt: clampNum(Number(wlog.attempt) || 1, 1, 10),
      maxAttempts: clampNum(Number(wlog.maxAttempts) || 2, 1, 10),
      retryable: Boolean(wlog.retryable),
      errorCategory,
      triggeredAt: clampStr(wlog.triggeredAt || new Date().toISOString(), 40),
      createdAt: serverTimestamp(),
    };
    if (mappedContentId) payload.contentId = clampStr(mappedContentId, 128);
    if (wlog.scheduledAt) payload.scheduledAt = clampStr(wlog.scheduledAt, 40);
    if (wlog.errorMessage) payload.errorMessage = clampStr(wlog.errorMessage, 500);
    if (wlog.responseSnippet) {
      payload.responseSnippet = clampStr(wlog.responseSnippet, 400);
    }

    await setDoc(doc(db, "webhookLogs", newWlogId), payload);
    result.migratedWebhookLogs += 1;
  }

  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(PREVIEW_STORAGE_KEY);
    } catch {
      // Ignore storage error
    }
  }

  return result;
}
