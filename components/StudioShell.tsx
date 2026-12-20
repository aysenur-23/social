"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from "firebase/auth";
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";
import { motion, AnimatePresence } from "motion/react";
import {
  Archive,
  BarChart3,
  Calendar,
  CheckSquare,
  ChevronRight,
  Cloud,
  Compass,
  ExternalLink,
  Film,
  Fingerprint,
  FolderKanban,
  Globe,
  Hash,
  Layers,
  LayoutDashboard,
  LayoutGrid,
  Loader2,
  LogOut,
  Menu,
  Plus,
  Radar,
  RotateCcw,
  TrendingUp,
  X,
} from "lucide-react";
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  testFirestoreConnection,
} from "@/lib/firebase";
import { deleteMediaAsset } from "@/lib/media-store";
import {
  buildApprovalSharePayload,
  encodeGuestApprovalSnapshot,
  generateUnguessableShareId,
} from "@/lib/approval-share";
import {
  exportProjectContentsCsv,
  exportProjectPerformanceCsv,
  exportWorkspaceJsonBackup,
} from "@/lib/workspace-export";
import { buildStarterSeed } from "@/lib/market-benchmarks";
import type {
  ActiveSection,
  BrandTemplate,
  CompetitorProfile,
  ContentItem,
  DesignDna,
  DesignFingerprint,
  MetaConfig,
  PerformanceLog,
  Project,
  QualityAuditReport,
  RevisionNoteCategory,
  RevisionNoteEntry,
  RevisionNotePriority,
  TrendInjectionPayload,
  TrendRadarBrief,
  WebhookDeliveryLog,
  WebhookTriggerType,
  WeeklyRecommendation,
} from "@/lib/types";
import { clampStr, safeId } from "@/lib/types";
import {
  dispatchWebhookRequest,
  isScheduledItemDue,
} from "@/lib/webhook-dispatcher";
import {
  createRevisionNoteEntry,
  sanitizeQualityAuditForFirestore,
  sanitizeRevisionNotesForFirestore,
} from "@/lib/services/quality-score-client";
import dynamic from "next/dynamic";
import AuthGate from "./AuthGate";
import OverviewModule from "./OverviewModule";

const ModuleLoadingFallback = () => (
  <div className="bg-white border border-slate-900/[0.08] rounded-[24px] p-12 flex items-center justify-center gap-3 text-xs text-[#64748B]">
    <Loader2 className="w-4 h-4 animate-spin text-[#0F1115]" />
    <span>Modül hazırlanıyor...</span>
  </div>
);

const BrandDnaCard = dynamic(() => import("./BrandDnaCard"), {
  loading: ModuleLoadingFallback,
});
const PortfolioCommandCenter = dynamic(
  () => import("./PortfolioCommandCenter"),
  { loading: ModuleLoadingFallback }
);
const CampaignEngineModule = dynamic(() => import("./CampaignEngineModule"), {
  loading: ModuleLoadingFallback,
});
const ReelsStudioModule = dynamic(() => import("./ReelsStudioModule"), {
  loading: ModuleLoadingFallback,
});
const ApprovalTemplatesModule = dynamic(
  () => import("./ApprovalTemplatesModule"),
  { loading: ModuleLoadingFallback }
);
const HashtagOptimizerModule = dynamic(
  () => import("./HashtagOptimizerModule"),
  { loading: ModuleLoadingFallback }
);
const CalendarPublishModule = dynamic(() => import("./CalendarPublishModule"), {
  loading: ModuleLoadingFallback,
});
const AnalyticsFeedbackModule = dynamic(
  () => import("./AnalyticsFeedbackModule"),
  { loading: ModuleLoadingFallback }
);
const CompetitorRadarModule = dynamic(() => import("./CompetitorRadarModule"), {
  loading: ModuleLoadingFallback,
});
const CompetitorsProjectsModule = dynamic(
  () => import("./CompetitorsProjectsModule"),
  { loading: ModuleLoadingFallback }
);
const DesignUniquenessReportModule = dynamic(
  () => import("./DesignUniquenessReportModule"),
  { loading: ModuleLoadingFallback }
);
const TrendRadarModule = dynamic(() => import("./TrendRadarModule"), {
  loading: ModuleLoadingFallback,
});
const ProjectWizardModal = dynamic(() => import("./ProjectWizardModal"), {
  ssr: false,
});
import { sanitizeDesignFingerprintForFirestore } from "@/lib/design-fingerprint";
import {
  buildProjectUpdatesFromBrandDna,
  type BrandDnaServiceResult,
} from "@/lib/services/brand-dna-client";
import { sanitizeHashtagList } from "@/lib/services/hashtag-client";
import type { CompetitorRadarResult } from "@/lib/services/competitor-radar-client";
import {
  PREVIEW_STORAGE_KEY,
  acquireWebhookDispatchLock,
  broadcastWorkspaceSync,
  buildPublishedStarterPerformanceLog,
  computeNextAvailablePeakSlot,
  loadCompetitorRadarCache,
  loadTrendBriefCache,
  migrateGuestWorkspaceToCloud,
  releaseWebhookDispatchLock,
  saveCompetitorRadarCache,
  saveTrendBriefCache,
  subscribeWorkspaceSync,
} from "@/lib/workspace-sync";

interface NavItemConfig {
  id: ActiveSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_GROUPS: { title: string; items: NavItemConfig[] }[] = [
  {
    title: "Genel Bakış",
    items: [
      { id: "portfolio", label: "Portföy Komuta", icon: LayoutGrid },
      { id: "overview", label: "İçerik Merkezi", icon: LayoutDashboard },
    ],
  },
  {
    title: "Üretim Stüdyosu",
    items: [
      { id: "campaign", label: "Kampanya Motoru", icon: Layers },
      { id: "trend_radar", label: "Trend Radar", icon: TrendingUp },
      { id: "studio", label: "Reels & Görsel", icon: Film },
      { id: "approval", label: "Onay & Şablonlar", icon: CheckSquare },
      { id: "design_uniqueness", label: "Özgünlük Raporu", icon: Fingerprint },
      { id: "hashtags", label: "Etiket Stratejisi", icon: Hash },
    ],
  },
  {
    title: "Yayın & Büyüme",
    items: [
      { id: "calendar", label: "Akıllı Takvim", icon: Calendar },
      { id: "analytics", label: "Analiz & Geri Besleme", icon: BarChart3 },
      { id: "competitor_radar", label: "Rakip IG Tarama", icon: Radar },
      { id: "competitors", label: "Rakipler & Ayarlar", icon: Compass },
    ],
  },
];

const ALL_NAV_ITEMS: NavItemConfig[] = NAV_GROUPS.flatMap((g) => g.items);

function displayDomain(url?: string): string {
  if (!url) return "";
  try {
    const normalized = /^https?:\/\//i.test(url) ? url : `https://${url}`;
    return new URL(normalized).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

const PREVIEW_OWNER_ID = "preview-guest";

interface PreviewWorkspaceSnapshot {
  projects: Project[];
  templates: BrandTemplate[];
  contents: ContentItem[];
  logs: PerformanceLog[];
  competitors: CompetitorProfile[];
  webhookLogs?: WebhookDeliveryLog[];
  activeProjectId: string;
  cleared?: boolean;
}

function loadPreviewWorkspace(): PreviewWorkspaceSnapshot {
  if (typeof window !== "undefined") {
    try {
      const raw = window.localStorage.getItem(PREVIEW_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PreviewWorkspaceSnapshot>;
        if (parsed.cleared && Array.isArray(parsed.projects)) {
          return {
            projects: parsed.projects,
            templates: Array.isArray(parsed.templates) ? parsed.templates : [],
            contents: Array.isArray(parsed.contents) ? parsed.contents : [],
            logs: Array.isArray(parsed.logs) ? parsed.logs : [],
            competitors: Array.isArray(parsed.competitors) ? parsed.competitors : [],
            webhookLogs: Array.isArray(parsed.webhookLogs) ? parsed.webhookLogs : [],
            activeProjectId: parsed.activeProjectId || "",
            cleared: true,
          };
        }
        if (Array.isArray(parsed.projects) && parsed.projects.length > 0) {
          const validActive =
            parsed.activeProjectId &&
            parsed.projects.some((p) => p.id === parsed.activeProjectId)
              ? parsed.activeProjectId
              : parsed.projects[0].id;
          return {
            projects: parsed.projects,
            templates: Array.isArray(parsed.templates) ? parsed.templates : [],
            contents: Array.isArray(parsed.contents) ? parsed.contents : [],
            logs: Array.isArray(parsed.logs) ? parsed.logs : [],
            competitors: Array.isArray(parsed.competitors) ? parsed.competitors : [],
            webhookLogs: Array.isArray(parsed.webhookLogs) ? parsed.webhookLogs : [],
            activeProjectId: validActive,
          };
        }
      }
    } catch {
      // Fallback to starter seed
    }
  }
  const seed = buildStarterSeed(PREVIEW_OWNER_ID);
  return {
    projects: seed.projects,
    templates: seed.templates,
    contents: seed.contents,
    logs: seed.logs,
    competitors: seed.competitors,
    webhookLogs: [],
    activeProjectId: seed.projects[0]?.id || "",
  };
}

export default function StudioShell() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [previewMode, setPreviewMode] = useState(true);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [projects, setProjects] = useState<Project[]>([]);
  const [templates, setTemplates] = useState<BrandTemplate[]>([]);
  const [contents, setContents] = useState<ContentItem[]>([]);
  const [logs, setLogs] = useState<PerformanceLog[]>([]);
  const [competitors, setCompetitors] = useState<CompetitorProfile[]>([]);
  const [webhookLogs, setWebhookLogs] = useState<WebhookDeliveryLog[]>([]);
  const [autoEngineRunning, setAutoEngineRunning] = useState(false);
  const [lastEngineCheckAt, setLastEngineCheckAt] = useState<string | null>(null);
  const [dataLoaded, setDataLoaded] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [workspaceCleared, setWorkspaceCleared] = useState(false);
  const [showArchivedInSidebar, setShowArchivedInSidebar] = useState(false);

  const [activeProjectId, setActiveProjectId] = useState<string>("");
  const [activeSection, setActiveSection] = useState<ActiveSection>("studio");
  const [wizardOpen, setWizardOpen] = useState(false);
  const [pendingOnboardingUrl, setPendingOnboardingUrl] = useState<string>("");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [pendingRec, setPendingRec] = useState<WeeklyRecommendation | null>(null);
  const [pendingSourceUrl, setPendingSourceUrl] = useState<string>("");
  const [pendingCampaignUrl, setPendingCampaignUrl] = useState<string>("");
  const [pendingTrend, setPendingTrend] = useState<TrendInjectionPayload | null>(null);
  const [trendBriefCache, setTrendBriefCache] = useState<
    Record<string, TrendRadarBrief>
  >(() => loadTrendBriefCache());
  const [competitorRadarCache, setCompetitorRadarCache] = useState<
    Record<string, CompetitorRadarResult>
  >(() => loadCompetitorRadarCache());
  const [migratingGuest, setMigratingGuest] = useState(false);
  const [runningFeedback, setRunningFeedback] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const seededRef = useRef(false);
  const migratingGuestRef = useRef(false);
  const workspaceClearedRef = useRef(false);
  const previewModeRef = useRef(true);
  const dataLoadedRef = useRef(false);
  const suppressNextPreviewBroadcastRef = useRef(false);
  const contentsRef = useRef<ContentItem[]>([]);
  const projectsRef = useRef<Project[]>([]);
  const templatesRef = useRef<BrandTemplate[]>([]);
  const logsRef = useRef<PerformanceLog[]>([]);
  const competitorsRef = useRef<CompetitorProfile[]>([]);
  const webhookLogsRef = useRef<WebhookDeliveryLog[]>([]);
  const webhookInFlightRef = useRef<Set<string>>(new Set());
  const webhookRetryStateRef = useRef<
    Map<string, { attempts: number; nextRetryAt: number; exhausted: boolean }>
  >(new Map());

  useEffect(() => {
    previewModeRef.current = previewMode;
  }, [previewMode]);

  useEffect(() => {
    workspaceClearedRef.current = workspaceCleared;
  }, [workspaceCleared]);

  useEffect(() => {
    dataLoadedRef.current = dataLoaded;
  }, [dataLoaded]);

  useEffect(() => {
    contentsRef.current = contents;
  }, [contents]);

  useEffect(() => {
    projectsRef.current = projects;
  }, [projects]);

  useEffect(() => {
    templatesRef.current = templates;
  }, [templates]);

  useEffect(() => {
    logsRef.current = logs;
  }, [logs]);

  useEffect(() => {
    competitorsRef.current = competitors;
  }, [competitors]);

  useEffect(() => {
    webhookLogsRef.current = webhookLogs;
  }, [webhookLogs]);

  // Listen for cross-tab sync (BroadcastChannel + storage events)
  useEffect(() => {
    const unsubscribe = subscribeWorkspaceSync((topic) => {
      if (topic === "trend_cache") {
        setTrendBriefCache(loadTrendBriefCache());
        return;
      }
      if (topic === "competitor_radar_cache") {
        setCompetitorRadarCache(loadCompetitorRadarCache());
        return;
      }
      if (topic === "preview_workspace" && previewModeRef.current && !auth.currentUser) {
        suppressNextPreviewBroadcastRef.current = true;
        const fresh = loadPreviewWorkspace();
        setProjects(fresh.projects);
        setTemplates(fresh.templates);
        setContents(fresh.contents);
        setLogs(fresh.logs);
        setCompetitors(fresh.competitors);
        setWebhookLogs(fresh.webhookLogs || []);
        setWorkspaceCleared(Boolean(fresh.cleared));
        workspaceClearedRef.current = Boolean(fresh.cleared);
        setActiveProjectId((prev) =>
          prev && fresh.projects.some((p) => p.id === prev)
            ? prev
            : fresh.activeProjectId
        );
      }
    });

    return () => unsubscribe();
  }, []);

  const handleCacheTrendBrief = useCallback(
    (entries: Record<string, TrendRadarBrief>) => {
      setTrendBriefCache((prev) => {
        const next = { ...prev, ...entries };
        saveTrendBriefCache(next);
        broadcastWorkspaceSync("trend_cache");
        return next;
      });
    },
    []
  );

  const handleCacheCompetitorRadar = useCallback(
    (projectId: string, result: CompetitorRadarResult) => {
      setCompetitorRadarCache((prev) => {
        const next = { ...prev, [projectId]: result };
        saveCompetitorRadarCache(next);
        broadcastWorkspaceSync("competitor_radar_cache");
        return next;
      });
    },
    []
  );

  useEffect(() => {
    if (!previewMode || user || !dataLoaded || typeof window === "undefined") return;
    try {
      const snapshot: PreviewWorkspaceSnapshot = {
        projects,
        templates,
        contents,
        logs,
        competitors,
        webhookLogs: webhookLogs.slice(0, 100),
        activeProjectId,
        cleared: workspaceCleared,
      };
      window.localStorage.setItem(PREVIEW_STORAGE_KEY, JSON.stringify(snapshot));
      if (suppressNextPreviewBroadcastRef.current) {
        suppressNextPreviewBroadcastRef.current = false;
      } else {
        broadcastWorkspaceSync("preview_workspace");
      }
    } catch {
      // Ignore storage quota errors in preview mode
    }
  }, [
    previewMode,
    user,
    dataLoaded,
    projects,
    templates,
    contents,
    logs,
    competitors,
    webhookLogs,
    activeProjectId,
    workspaceCleared,
  ]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileMenuOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileMenuOpen]);

  const effectiveWizardOpen =
    wizardOpen || Boolean(dataLoaded && !seeding && pendingOnboardingUrl);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((cur) => (cur === msg ? null : cur));
    }, 3600);
  }, []);

  useEffect(() => {
    testFirestoreConnection();
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (firebaseUser) {
        previewModeRef.current = false;
        setPreviewMode(false);
      } else if (previewModeRef.current) {
        if (!dataLoadedRef.current) {
          const snapshot = loadPreviewWorkspace();
          setWorkspaceCleared(Boolean(snapshot.cleared));
          workspaceClearedRef.current = Boolean(snapshot.cleared);
          setProjects(snapshot.projects);
          setTemplates(snapshot.templates);
          setContents(snapshot.contents);
          setLogs(snapshot.logs);
          setCompetitors(snapshot.competitors);
          setWebhookLogs(snapshot.webhookLogs || []);
          setActiveProjectId(snapshot.activeProjectId);
          dataLoadedRef.current = true;
          setDataLoaded(true);
        }
      } else {
        setProjects([]);
        setTemplates([]);
        setContents([]);
        setLogs([]);
        setCompetitors([]);
        dataLoadedRef.current = false;
        setDataLoaded(false);
        seededRef.current = false;
      }
    });
    return () => unsub();
  }, []);

  const seedStarterWorkspace = useCallback(async (uid: string) => {
    if (seededRef.current) return;
    seededRef.current = true;
    setSeeding(true);
    try {
      const seed = buildStarterSeed(uid);

      for (const proj of seed.projects) {
        const { id, ...rest } = proj;
        const projPath = `projects/${id}`;
        try {
          await setDoc(doc(db, "projects", id), {
            ...rest,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, projPath);
        }
      }

      await Promise.all([
        ...seed.templates.map(async (t) => {
          const { id, ...rest } = t;
          try {
            await setDoc(doc(db, "brandTemplates", id), {
              ...rest,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          } catch (err) {
            handleFirestoreError(err, OperationType.CREATE, `brandTemplates/${id}`);
          }
        }),
        ...seed.contents.map(async (c) => {
          const { id, ...rest } = c;
          try {
            await setDoc(doc(db, "contentItems", id), {
              ...rest,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          } catch (err) {
            handleFirestoreError(err, OperationType.CREATE, `contentItems/${id}`);
          }
        }),
        ...seed.logs.map(async (l) => {
          const { id, ...rest } = l;
          try {
            await setDoc(doc(db, "performanceLogs", id), {
              ...rest,
              createdAt: serverTimestamp(),
            });
          } catch (err) {
            handleFirestoreError(err, OperationType.CREATE, `performanceLogs/${id}`);
          }
        }),
        ...seed.competitors.map(async (cm) => {
          const { id, ...rest } = cm;
          try {
            await setDoc(doc(db, "competitorProfiles", id), {
              ...rest,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          } catch (err) {
            handleFirestoreError(err, OperationType.CREATE, `competitorProfiles/${id}`);
          }
        }),
      ]);
    } finally {
      setSeeding(false);
    }
  }, []);

  useEffect(() => {
    if (!authReady || !user) {
      return;
    }

    const uid = user.uid;

    const unsubProjects = onSnapshot(
      query(collection(db, "projects"), where("ownerId", "==", uid)),
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Project);
        setProjects(list);
        setDataLoaded(true);
        if (
          list.length === 0 &&
          !seededRef.current &&
          !workspaceClearedRef.current &&
          !migratingGuestRef.current
        ) {
          seedStarterWorkspace(uid);
        } else if (list.length > 0) {
          setWorkspaceCleared(false);
          const firstVisible = list.find((p) => !p.archived) || list[0];
          setActiveProjectId((prev) =>
            prev && list.some((p) => p.id === prev) ? prev : firstVisible.id
          );
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, "projects")
    );

    const unsubTemplates = onSnapshot(
      query(collection(db, "brandTemplates"), where("ownerId", "==", uid)),
      (snap) => {
        setTemplates(
          snap.docs.map((d) => ({ id: d.id, ...d.data() }) as BrandTemplate)
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, "brandTemplates")
    );

    const unsubContents = onSnapshot(
      query(collection(db, "contentItems"), where("ownerId", "==", uid)),
      (snap) => {
        setContents(
          snap.docs.map((d) => ({ id: d.id, ...d.data() }) as ContentItem)
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, "contentItems")
    );

    const unsubLogs = onSnapshot(
      query(collection(db, "performanceLogs"), where("ownerId", "==", uid)),
      (snap) => {
        setLogs(
          snap.docs.map((d) => ({ id: d.id, ...d.data() }) as PerformanceLog)
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, "performanceLogs")
    );

    const unsubComp = onSnapshot(
      query(collection(db, "competitorProfiles"), where("ownerId", "==", uid)),
      (snap) => {
        setCompetitors(
          snap.docs.map((d) => ({ id: d.id, ...d.data() }) as CompetitorProfile)
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, "competitorProfiles")
    );

    const unsubWebhookLogs = onSnapshot(
      query(collection(db, "webhookLogs"), where("ownerId", "==", uid), limit(100)),
      (snap) => {
        setWebhookLogs(
          snap.docs.map((d) => ({ id: d.id, ...d.data() }) as WebhookDeliveryLog)
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, "webhookLogs")
    );

    return () => {
      unsubProjects();
      unsubTemplates();
      unsubContents();
      unsubLogs();
      unsubComp();
      unsubWebhookLogs();
    };
  }, [authReady, user, seedStarterWorkspace]);

  const handleGoogleSignIn = async (initialUrl?: string) => {
    setAuthLoading(true);
    setAuthError(null);
    const trimmedUrl = initialUrl?.trim() || "";
    if (trimmedUrl) {
      setPendingOnboardingUrl(trimmedUrl);
    }

    const wasGuestPreview = previewModeRef.current;
    const guestBundle = wasGuestPreview
      ? {
          projects: projectsRef.current,
          templates: templatesRef.current,
          contents: contentsRef.current,
          logs: logsRef.current,
          competitors: competitorsRef.current,
          webhookLogs: webhookLogsRef.current,
        }
      : null;

    if (wasGuestPreview && guestBundle && guestBundle.projects.length > 0) {
      migratingGuestRef.current = true;
    }

    try {
      const cred = await signInWithPopup(auth, googleProvider);
      previewModeRef.current = false;
      setPreviewMode(false);
      setWorkspaceCleared(false);
      workspaceClearedRef.current = false;

      if (wasGuestPreview && guestBundle && guestBundle.projects.length > 0) {
        setMigratingGuest(true);
        seededRef.current = true;
        try {
          const migration = await migrateGuestWorkspaceToCloud({
            db,
            uid: cred.user.uid,
            guestData: guestBundle,
          });
          if (migration.firstProjectId) {
            setActiveProjectId(migration.firstProjectId);
          }
          if (migration.migratedProjects > 0) {
            showToast(
              `Google bulutuna bağlanıldı; misafir oturumundaki ${migration.migratedProjects} proje ve ${migration.migratedContents} içerik otomatik aktarıldı.`
            );
          } else {
            showToast("Google hesabınızla mevcut bulut çalışma alanınıza bağlanıldı.");
          }
        } catch {
          showToast(
            "Google hesabınızla bağlanıldı ancak misafir verilerinin bir kısmı aktarılamadı."
          );
        } finally {
          migratingGuestRef.current = false;
          setMigratingGuest(false);
        }
      } else {
        showToast("Google hesabınızla bulut çalışma alanına bağlanıldı.");
      }
    } catch (err) {
      migratingGuestRef.current = false;
      setMigratingGuest(false);
      const code =
        typeof err === "object" && err !== null && "code" in err
          ? String((err as { code?: unknown }).code)
          : "";
      if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") {
        setAuthError(
          "Google giriş penceresi kapatıldı. Tekrar deneyebilir veya Misafir Önizleme ile devam edebilirsiniz."
        );
      } else if (code === "auth/popup-blocked") {
        setAuthError(
          "Tarayıcı giriş penceresini engelledi. Açılır pencerelere izin verip tekrar deneyin veya Misafir Önizleme ile inceleyin."
        );
      } else if (code === "auth/unauthorized-domain") {
        setAuthError(
          `Bu adres (${window.location.hostname}) Firebase'de yetkili alan değil. Firebase Console > Authentication > Settings > Authorized domains bölümüne ekleyin veya Misafir Önizleme ile devam edin.`
        );
      } else {
        setAuthError(
          "Google ile giriş sırasında bir sorun oluştu. Tekrar deneyebilir veya Misafir Önizleme ile devam edebilirsiniz."
        );
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleGuestPreview = async (initialUrl?: string) => {
    setAuthLoading(true);
    setAuthError(null);
    const trimmedUrl = initialUrl?.trim() || "";
    if (trimmedUrl) {
      setPendingOnboardingUrl(trimmedUrl);
    }
    const snapshot = loadPreviewWorkspace();
    previewModeRef.current = true;
    setPreviewMode(true);
    setWorkspaceCleared(Boolean(snapshot.cleared));
    workspaceClearedRef.current = Boolean(snapshot.cleared);
    setProjects(snapshot.projects);
    setTemplates(snapshot.templates);
    setContents(snapshot.contents);
    setLogs(snapshot.logs);
    setCompetitors(snapshot.competitors);
    setWebhookLogs(snapshot.webhookLogs || []);
    setActiveProjectId(snapshot.activeProjectId);
    setDataLoaded(true);
    setAuthLoading(false);
  };

  const handleSignOut = async () => {
    if (user) {
      await signOut(auth);
    }
    previewModeRef.current = false;
    setPreviewMode(false);
    setPendingOnboardingUrl("");
    setWizardOpen(false);
  };

  const activeProject =
    projects.find((p) => p.id === activeProjectId) || projects[0] || null;

  const projectTemplates = activeProject
    ? templates.filter((t) => t.projectId === activeProject.id)
    : [];
  const projectContents = activeProject
    ? contents.filter((c) => c.projectId === activeProject.id)
    : [];
  const projectLogs = activeProject
    ? logs.filter((l) => l.projectId === activeProject.id)
    : [];
  const projectCompetitors = activeProject
    ? competitors.filter((c) => c.projectId === activeProject.id)
    : [];

  const handleCreateProject = async (
    data: Omit<Project, "id" | "ownerId" | "createdAt" | "updatedAt">
  ) => {
    const ownerId = user ? user.uid : PREVIEW_OWNER_ID;
    const id = safeId("proj");
    const tplId = safeId("tpl");
    const defaultTpl: BrandTemplate = {
      id: tplId,
      ownerId,
      projectId: id,
      name: `${clampStr(data.name, 40)} — Doğal Reels Kapağı`,
      format: "reels_cover",
      primaryColor: data.brandColors?.[0] || "#111110",
      surfaceColor: "#F7F5F0",
      textColor: "#FFFFFF",
      typographyStyle: "Fraunces · Orta",
      logoPosition: "top-left",
      layoutStyle: "Temiz gün ışığı fotoğraf + alt orta sade altyazı",
      naturalnessRules: "Doğal ışık, 35mm film dokusu, yapay efekt yok.",
      approvalCount: 0,
    };

    if (!user) {
      const createdProj: Project = { ...data, id, ownerId };
      setWorkspaceCleared(false);
      workspaceClearedRef.current = false;
      setProjects((prev) => [createdProj, ...prev]);
      setTemplates((prev) => [defaultTpl, ...prev]);
      setActiveProjectId(id);
      setActiveSection("overview");
      showToast(`${data.name} projesi oluşturuldu.`);
      return;
    }

    try {
      setWorkspaceCleared(false);
      workspaceClearedRef.current = false;
      await setDoc(doc(db, "projects", id), {
        ...data,
        ownerId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      const { id: _tplId, ...tplRest } = defaultTpl;
      void _tplId;
      await setDoc(doc(db, "brandTemplates", tplId), {
        ...tplRest,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setActiveProjectId(id);
      setActiveSection("overview");
      showToast(`${data.name} projesi oluşturuldu.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `projects/${id}`);
    }
  };

  const handleSaveContentToQueue = async (
    item: Omit<ContentItem, "id" | "ownerId" | "createdAt" | "updatedAt">
  ): Promise<string> => {
    const ownerId = user ? user.uid : PREVIEW_OWNER_ID;
    const id = safeId("cnt");
    if (!user) {
      setContents((prev) => [{ ...item, id, ownerId }, ...prev]);
      showToast("İçerik manuel onay kuyruğuna eklendi.");
      return id;
    }
    try {
      await setDoc(doc(db, "contentItems", id), {
        ...item,
        ownerId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      showToast("İçerik manuel onay kuyruğuna eklendi.");
      return id;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `contentItems/${id}`);
    }
  };

  const handleSaveCampaignBatchToQueue = async (
    items: Omit<ContentItem, "id" | "ownerId" | "createdAt" | "updatedAt">[]
  ): Promise<number> => {
    const ownerId = user ? user.uid : PREVIEW_OWNER_ID;
    if (!user) {
      const created: ContentItem[] = items.map((item) => ({
        ...item,
        id: safeId("cnt"),
        ownerId,
      }));
      setContents((prev) => [...created, ...prev]);
      showToast(`${created.length} kampanya taslağı manuel onay kuyruğuna eklendi.`);
      return created.length;
    }
    let saved = 0;
    for (const item of items) {
      const id = safeId("cnt");
      try {
        await setDoc(doc(db, "contentItems", id), {
          ...item,
          ownerId,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        saved += 1;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `contentItems/${id}`);
      }
    }
    showToast(`${saved} kampanya taslağı manuel onay kuyruğuna eklendi.`);
    return saved;
  };

  const handleDecideApproval = async (
    item: ContentItem,
    decision: "approved" | "revision_requested" | "rejected",
    feedbackNote: string,
    templateId?: string,
    noteMeta?: {
      category: RevisionNoteCategory;
      priority: RevisionNotePriority;
    }
  ) => {
    if (!activeProject || item.status === "published") return;
    const trimmedNote = feedbackNote.trim();
    const existingNotes = Array.isArray(item.revisionNotes)
      ? item.revisionNotes
      : [];
    const nextNotes = trimmedNote
      ? sanitizeRevisionNotesForFirestore([
          createRevisionNoteEntry({
            category: noteMeta?.category || "general",
            priority:
              noteMeta?.priority ||
              (decision === "revision_requested" ? "high" : "medium"),
            note: trimmedNote,
            decision,
          }),
          ...existingNotes,
        ])
      : sanitizeRevisionNotesForFirestore(existingNotes);

    const nextFeedbackNote = clampStr(trimmedNote || item.feedbackNote || "", 600);
    const nextTemplateId = clampStr(templateId || item.templateId || "", 128);

    const curDna = activeProject.designDna;
    let approvedTraits = [...(curDna.approvedTraits || [])];
    let rejectedTraits = [...(curDna.rejectedTraits || [])];
    let approvedCount = curDna.approvedCount || 0;
    const tplToBump =
      decision === "approved"
        ? templates.find((t) => t.id === (templateId || item.templateId))
        : undefined;

    if (decision === "approved") {
      approvedCount += 1;
      if (trimmedNote && !approvedTraits.includes(trimmedNote)) {
        approvedTraits = [clampStr(trimmedNote, 120), ...approvedTraits].slice(0, 10);
      }
    } else if (trimmedNote && !rejectedTraits.includes(trimmedNote)) {
      rejectedTraits = [clampStr(trimmedNote, 120), ...rejectedTraits].slice(0, 10);
    }

    // Full lifecycle sync: approving a draft automatically assigns the next collision-free peak slot on the Calendar
    const nextStatus: ContentItem["status"] =
      decision === "approved" ? "scheduled" : decision;
    const nextScheduledAt =
      decision === "approved"
        ? item.scheduledAt?.trim() ||
          computeNextAvailablePeakSlot(activeProject, projectContents, item.id)
        : item.scheduledAt || "";

    const decidedItems = projectContents.map((c) =>
      c.id === item.id ? nextStatus : c.status
    );
    const positiveCount = decidedItems.filter(
      (s) => s === "approved" || s === "scheduled" || s === "published"
    ).length;
    const negativeCount = decidedItems.filter(
      (s) => s === "rejected" || s === "revision_requested"
    ).length;
    const totalDecided = positiveCount + negativeCount;
    const computedApprovalRate =
      totalDecided > 0
        ? Math.min(99, Math.max(20, Math.round((positiveCount / totalDecided) * 100)))
        : Math.min(99, Math.max(50, curDna.approvalRatePct || 85));

    const nextDna: DesignDna = {
      ...curDna,
      approvedTraits,
      rejectedTraits,
      approvedCount,
      approvalRatePct: computedApprovalRate,
    };

    const formattedSlot = nextScheduledAt ? nextScheduledAt.replace("T", " ") : "";
    const toastMessage =
      decision === "approved"
        ? `İçerik onaylandı, Tasarım DNA'sına işlendi ve ${formattedSlot} için Akıllı Takvime otomatik yerleştirildi.`
        : decision === "revision_requested"
          ? "Revize notu kaydedildi ve taslak revize aşamasına alındı."
          : "Taslak reddedildi; bu görsel özelliklerinden kaçınılacak.";

    if (!user) {
      setContents((prev) =>
        prev.map((c) =>
          c.id === item.id
            ? {
                ...c,
                status: nextStatus,
                ...(decision === "approved" ? { scheduledAt: nextScheduledAt } : {}),
                feedbackNote: nextFeedbackNote,
                revisionNotes: nextNotes,
                templateId: nextTemplateId,
              }
            : c
        )
      );
      if (tplToBump) {
        setTemplates((prev) =>
          prev.map((t) =>
            t.id === tplToBump.id
              ? { ...t, approvalCount: (t.approvalCount || 0) + 1 }
              : t
          )
        );
      }
      setProjects((prev) =>
        prev.map((p) =>
          p.id === activeProject.id ? { ...p, designDna: nextDna } : p
        )
      );
      showToast(toastMessage);
      return;
    }

    try {
      await updateDoc(doc(db, "contentItems", item.id), {
        status: nextStatus,
        ...(decision === "approved" ? { scheduledAt: nextScheduledAt } : {}),
        feedbackNote: nextFeedbackNote,
        revisionNotes: nextNotes,
        templateId: nextTemplateId,
        updatedAt: serverTimestamp(),
      });

      if (tplToBump) {
        await updateDoc(doc(db, "brandTemplates", tplToBump.id), {
          approvalCount: (tplToBump.approvalCount || 0) + 1,
          updatedAt: serverTimestamp(),
        });
      }

      await updateDoc(doc(db, "projects", activeProject.id), {
        designDna: nextDna,
        updatedAt: serverTimestamp(),
      });

      showToast(toastMessage);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `contentItems/${item.id}`);
    }
  };

  const handleSaveQualityAudit = async (
    item: ContentItem,
    audit: QualityAuditReport
  ) => {
    if (item.status === "published") return;
    const cleanAudit = sanitizeQualityAuditForFirestore(audit);
    if (!user) {
      setContents((prev) =>
        prev.map((c) =>
          c.id === item.id ? { ...c, qualityAudit: cleanAudit } : c
        )
      );
      showToast(`AI Kalite Skoru kaydedildi (${cleanAudit.overallScore}/100).`);
      return;
    }
    try {
      await updateDoc(doc(db, "contentItems", item.id), {
        qualityAudit: cleanAudit,
        updatedAt: serverTimestamp(),
      });
      showToast(`AI Kalite Skoru kaydedildi (${cleanAudit.overallScore}/100).`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `contentItems/${item.id}`);
    }
  };

  const handleAddRevisionNote = async (
    item: ContentItem,
    input: {
      category: RevisionNoteCategory;
      priority: RevisionNotePriority;
      note: string;
      markRevisionRequested: boolean;
    }
  ) => {
    if (item.status === "published") return;
    const trimmed = input.note.trim();
    if (!trimmed) return;
    const existingNotes = Array.isArray(item.revisionNotes)
      ? item.revisionNotes
      : [];
    const nextNotes = sanitizeRevisionNotesForFirestore([
      createRevisionNoteEntry({
        category: input.category,
        priority: input.priority,
        note: trimmed,
        decision: input.markRevisionRequested ? "revision_requested" : "note_only",
      }),
      ...existingNotes,
    ]);
    const toastMessage = input.markRevisionRequested
      ? "Revize notu eklendi ve taslak revize durumuna alındı."
      : "Revize notu taslağa kaydedildi.";

    if (!user) {
      setContents((prev) =>
        prev.map((c) =>
          c.id === item.id
            ? {
                ...c,
                ...(input.markRevisionRequested
                  ? { status: "revision_requested" as const }
                  : {}),
                feedbackNote: clampStr(trimmed, 600),
                revisionNotes: nextNotes,
              }
            : c
        )
      );
      showToast(toastMessage);
      return;
    }
    try {
      await updateDoc(doc(db, "contentItems", item.id), {
        ...(input.markRevisionRequested ? { status: "revision_requested" } : {}),
        feedbackNote: clampStr(trimmed, 600),
        revisionNotes: nextNotes,
        updatedAt: serverTimestamp(),
      });
      showToast(toastMessage);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `contentItems/${item.id}`);
    }
  };

  const handleApplySmartRevisionNotes = async (
    item: ContentItem,
    audit: QualityAuditReport,
    newEntries: RevisionNoteEntry[]
  ) => {
    if (item.status === "published") return;
    const cleanAudit = sanitizeQualityAuditForFirestore(audit);
    const existingNotes = Array.isArray(item.revisionNotes)
      ? item.revisionNotes
      : [];
    const nextNotes = sanitizeRevisionNotesForFirestore([
      ...newEntries,
      ...existingNotes,
    ]);
    const summaryLine = newEntries[0]?.note || item.feedbackNote || "";
    const toastMessage =
      newEntries.length > 0
        ? `Akıllı Revize Asistanı ${newEntries.length} iyileştirme önerisini revize notlarına ekledi.`
        : "Görsel ve metin analizi güncellendi; mevcut öneriler zaten kayıtlı.";

    if (!user) {
      setContents((prev) =>
        prev.map((c) =>
          c.id === item.id
            ? {
                ...c,
                qualityAudit: cleanAudit,
                revisionNotes: nextNotes,
                feedbackNote: clampStr(summaryLine, 600),
              }
            : c
        )
      );
      showToast(toastMessage);
      return;
    }

    try {
      await updateDoc(doc(db, "contentItems", item.id), {
        qualityAudit: cleanAudit,
        revisionNotes: nextNotes,
        feedbackNote: clampStr(summaryLine, 600),
        updatedAt: serverTimestamp(),
      });
      showToast(toastMessage);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `contentItems/${item.id}`);
    }
  };

  const handleToggleRevisionNoteResolved = async (
    item: ContentItem,
    noteId: string
  ) => {
    if (item.status === "published") return;
    const existingNotes = Array.isArray(item.revisionNotes)
      ? item.revisionNotes
      : [];
    const nextNotes = sanitizeRevisionNotesForFirestore(
      existingNotes.map((n) =>
        n.id === noteId ? { ...n, resolved: !n.resolved } : n
      )
    );
    if (!user) {
      setContents((prev) =>
        prev.map((c) =>
          c.id === item.id ? { ...c, revisionNotes: nextNotes } : c
        )
      );
      showToast("Revize notu durumu güncellendi.");
      return;
    }
    try {
      await updateDoc(doc(db, "contentItems", item.id), {
        revisionNotes: nextNotes,
        updatedAt: serverTimestamp(),
      });
      showToast("Revize notu durumu güncellendi.");
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `contentItems/${item.id}`);
    }
  };

  const handleUpdateDesignDna = async (dna: DesignDna) => {
    if (!activeProject) return;
    if (!user) {
      setProjects((prev) =>
        prev.map((p) =>
          p.id === activeProject.id ? { ...p, designDna: dna } : p
        )
      );
      showToast("Tasarım DNA'sı güncellendi.");
      return;
    }
    try {
      await updateDoc(doc(db, "projects", activeProject.id), {
        designDna: dna,
        updatedAt: serverTimestamp(),
      });
      showToast("Tasarım DNA'sı güncellendi.");
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `projects/${activeProject.id}`);
    }
  };

  const handleCreateTemplate = async (
    tpl: Omit<BrandTemplate, "id" | "ownerId" | "createdAt" | "updatedAt">
  ) => {
    const ownerId = user ? user.uid : PREVIEW_OWNER_ID;
    const id = safeId("tpl");
    if (!user) {
      setTemplates((prev) => [{ ...tpl, id, ownerId }, ...prev]);
      showToast("Yeni marka şablonu kaydedildi.");
      return;
    }
    try {
      await setDoc(doc(db, "brandTemplates", id), {
        ...tpl,
        ownerId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      showToast("Yeni marka şablonu kaydedildi.");
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `brandTemplates/${id}`);
    }
  };

  const handleDeleteTemplate = async (templateId: string) => {
    if (!user) {
      setTemplates((prev) => prev.filter((t) => t.id !== templateId));
      showToast("Marka şablonu silindi.");
      return;
    }
    try {
      await deleteDoc(doc(db, "brandTemplates", templateId));
      showToast("Marka şablonu silindi.");
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `brandTemplates/${templateId}`);
    }
  };

  const handleDeleteContent = async (contentId: string) => {
    void deleteMediaAsset(`audio_${contentId}`);
    void deleteMediaAsset(`video_${contentId}`);
    if (!user) {
      setContents((prev) => prev.filter((c) => c.id !== contentId));
      showToast("İçerik taslağı silindi.");
      return;
    }
    try {
      await deleteDoc(doc(db, "contentItems", contentId));
      showToast("İçerik taslağı silindi.");
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `contentItems/${contentId}`);
    }
  };

  const handleUpdateContentHashtags = async (
    contentId: string,
    hashtags: string[]
  ) => {
    const cleanHashtags = sanitizeHashtagList(hashtags);
    if (!user) {
      setContents((prev) =>
        prev.map((c) =>
          c.id === contentId ? { ...c, hashtags: cleanHashtags } : c
        )
      );
      showToast("Paylaşım etiketleri güncellendi.");
      return;
    }
    try {
      await updateDoc(doc(db, "contentItems", contentId), {
        hashtags: cleanHashtags,
        updatedAt: serverTimestamp(),
      });
      showToast("Paylaşım etiketleri güncellendi.");
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `contentItems/${contentId}`);
    }
  };

  const handleUpdateContentDesignSignature = async (
    contentId: string,
    fingerprint: DesignFingerprint
  ) => {
    const sanitized = sanitizeDesignFingerprintForFirestore(fingerprint);
    if (!sanitized) return;
    if (!user) {
      setContents((prev) =>
        prev.map((c) =>
          c.id === contentId ? { ...c, designSignature: sanitized } : c
        )
      );
      showToast("İçeriğe yeni özgün tasarım parmak izi atandı.");
      return;
    }
    try {
      await updateDoc(doc(db, "contentItems", contentId), {
        designSignature: sanitized,
        updatedAt: serverTimestamp(),
      });
      showToast("İçeriğe yeni özgün tasarım parmak izi atandı.");
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `contentItems/${contentId}`);
    }
  };

  // Full lifecycle sync: whenever a content item transitions to 'published', ensure a linked PerformanceLog exists in Analytics
  const ensurePublishedPerformanceLog = useCallback(
    async (item: ContentItem, scheduledSlot?: string): Promise<boolean> => {
      if (logsRef.current.some((l) => l.contentId === item.id)) {
        return false;
      }
      const ownerId = user ? user.uid : PREVIEW_OWNER_ID;
      const id = safeId("log");
      const starterLog = buildPublishedStarterPerformanceLog(item, scheduledSlot);
      const localEntry: PerformanceLog = { ...starterLog, id, ownerId };

      if (!user) {
        logsRef.current = [localEntry, ...logsRef.current];
        setLogs((prev) =>
          prev.some((l) => l.contentId === item.id) ? prev : [localEntry, ...prev]
        );
        return true;
      }

      try {
        await setDoc(doc(db, "performanceLogs", id), {
          ...starterLog,
          ownerId,
          createdAt: serverTimestamp(),
        });
        logsRef.current = [localEntry, ...logsRef.current];
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `performanceLogs/${id}`);
      }
    },
    [user]
  );

  const handleScheduleContent = async (
    contentId: string,
    scheduledAt: string,
    status?: ContentItem["status"]
  ) => {
    const cleanSlot = clampStr(scheduledAt, 40);
    const currentItem = contentsRef.current.find((c) => c.id === contentId);
    const resolvedStatus: ContentItem["status"] =
      status ?? currentItem?.status ?? "scheduled";
    if (!user) {
      setContents((prev) =>
        prev.map((c) =>
          c.id === contentId
            ? { ...c, status: resolvedStatus, scheduledAt: cleanSlot }
            : c
        )
      );
      let createdLog = false;
      if (resolvedStatus === "published" && currentItem) {
        createdLog = await ensurePublishedPerformanceLog(currentItem, cleanSlot);
      }
      showToast(
        !cleanSlot
          ? "İçerik takvimden çıkarılıp havuza alındı."
          : resolvedStatus === "published"
            ? createdLog
              ? "İçerik yayınlandı olarak işaretlendi ve Analiz panelinde performans kaydı otomatik açıldı."
              : "İçerik yayınlandı olarak işaretlendi."
            : "Takvim güncellendi."
      );
      return;
    }
    try {
      await updateDoc(doc(db, "contentItems", contentId), {
        status: resolvedStatus,
        scheduledAt: cleanSlot,
        updatedAt: serverTimestamp(),
      });
      let createdLog = false;
      if (resolvedStatus === "published" && currentItem) {
        createdLog = await ensurePublishedPerformanceLog(currentItem, cleanSlot);
      }
      showToast(
        !cleanSlot
          ? "İçerik takvimden çıkarılıp havuza alındı."
          : resolvedStatus === "published"
            ? createdLog
              ? "İçerik yayınlandı olarak işaretlendi ve Analiz panelinde performans kaydı otomatik açıldı."
              : "İçerik yayınlandı olarak işaretlendi."
            : "Takvim güncellendi."
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `contentItems/${contentId}`);
    }
  };

  const handleAutoScheduleAllApproved = async (): Promise<number> => {
    if (!activeProject) return 0;
    const unscheduled = projectContents.filter((c) => c.status === "approved");
    if (unscheduled.length === 0) return 0;

    const bestHours = activeProject.feedbackSummary.bestHours?.length
      ? activeProject.feedbackSummary.bestHours
      : ["19:30", "09:00", "20:30"];

    const existingDates = new Set(
      projectContents
        .filter((c) => c.scheduledAt)
        .map((c) => (c.scheduledAt || "").slice(0, 10))
    );

    let dayCursor = 1;
    let count = 0;
    const updatesById = new Map<string, string>();
    for (const item of unscheduled) {
      let targetDate = "";
      while (dayCursor < 60) {
        const d = new Date();
        d.setDate(d.getDate() + dayCursor);
        const iso = d.toISOString().slice(0, 10);
        dayCursor += 2;
        if (!existingDates.has(iso)) {
          existingDates.add(iso);
          targetDate = iso;
          break;
        }
      }
      const hour = bestHours[count % bestHours.length] || "19:30";
      if (targetDate) {
        const slot = `${targetDate}T${hour}`;
        updatesById.set(item.id, slot);
        if (user) {
          await updateDoc(doc(db, "contentItems", item.id), {
            status: "scheduled",
            scheduledAt: slot,
            updatedAt: serverTimestamp(),
          });
        }
        count += 1;
      }
    }
    if (!user && updatesById.size > 0) {
      setContents((prev) =>
        prev.map((c) => {
          const slot = updatesById.get(c.id);
          return slot ? { ...c, status: "scheduled", scheduledAt: slot } : c;
        })
      );
    }
    showToast(`${count} onaylı içerik en iyi saatlere otomatik planlandı.`);
    return count;
  };

  const handleUpdateMetaConfig = async (metaConfig: MetaConfig) => {
    if (!activeProject) return;
    if (!user) {
      setProjects((prev) =>
        prev.map((p) =>
          p.id === activeProject.id ? { ...p, metaConfig } : p
        )
      );
      showToast("Meta API yapılandırması kaydedildi.");
      return;
    }
    try {
      await updateDoc(doc(db, "projects", activeProject.id), {
        metaConfig,
        updatedAt: serverTimestamp(),
      });
      showToast("Meta API ve Webhook yapılandırması kaydedildi.");
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `projects/${activeProject.id}`);
    }
  };

  const persistWebhookLog = useCallback(
    async (logDraft: Omit<WebhookDeliveryLog, "id" | "ownerId" | "createdAt">) => {
      const id = safeId("whl");
      if (!user) {
        const entry: WebhookDeliveryLog = {
          id,
          ownerId: PREVIEW_OWNER_ID,
          ...logDraft,
          createdAt: logDraft.triggeredAt,
        };
        setWebhookLogs((prev) => [entry, ...prev].slice(0, 120));
        return;
      }
      try {
        await setDoc(doc(db, "webhookLogs", id), {
          ownerId: user.uid,
          ...logDraft,
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `webhookLogs/${id}`);
      }
    },
    [user]
  );

  const handleDispatchProjectWebhook = useCallback(
    async (params: {
      mode: "test" | "publish" | "auto_scheduled";
      triggerType: WebhookTriggerType;
      project: Project;
      item?: ContentItem | null;
      webhookUrlOverride?: string;
      attempt?: number;
      maxAttempts?: number;
    }): Promise<{ ok: boolean; message: string; detail?: string; retryable: boolean }> => {
      const targetUrl = (
        params.webhookUrlOverride ??
        params.project.metaConfig.webhookUrl ??
        ""
      ).trim();

      const maxAttempts =
        params.maxAttempts ??
        Math.min(3, Math.max(1, Number(params.project.metaConfig.maxRetries) || 2));

      const outcome = await dispatchWebhookRequest({
        webhookUrl: targetUrl,
        mode: params.mode,
        triggerType: params.triggerType,
        project: params.project,
        item: params.item ?? null,
        attempt: params.attempt ?? 1,
        maxAttempts,
      });

      await persistWebhookLog(outcome.logDraft);

      if (
        outcome.ok &&
        params.mode !== "test" &&
        params.item &&
        params.item.status !== "published" &&
        params.project.metaConfig.autoMarkPublished !== false
      ) {
        const slot =
          params.item.scheduledAt ||
          new Date().toISOString().slice(0, 16);
        if (!user) {
          setContents((prev) =>
            prev.map((c) =>
              c.id === params.item?.id
                ? { ...c, status: "published", scheduledAt: slot }
                : c
            )
          );
        } else {
          try {
            await updateDoc(doc(db, "contentItems", params.item.id), {
              status: "published",
              scheduledAt: slot,
              updatedAt: serverTimestamp(),
            });
          } catch (err) {
            handleFirestoreError(
              err,
              OperationType.UPDATE,
              `contentItems/${params.item.id}`
            );
          }
        }
        await ensurePublishedPerformanceLog(params.item, slot);
      }

      if (outcome.ok) {
        showToast(outcome.message);
      }

      return {
        ok: outcome.ok,
        message: outcome.message,
        detail: outcome.detail,
        retryable: outcome.retryable,
      };
    },
    [ensurePublishedPerformanceLog, persistWebhookLog, showToast, user]
  );

  const handleDispatchWebhookRef = useRef(handleDispatchProjectWebhook);
  useEffect(() => {
    handleDispatchWebhookRef.current = handleDispatchProjectWebhook;
  }, [handleDispatchProjectWebhook]);

  const handleDeleteWebhookLog = async (logId: string) => {
    if (!user) {
      setWebhookLogs((prev) => prev.filter((l) => l.id !== logId));
      return;
    }
    try {
      await deleteDoc(doc(db, "webhookLogs", logId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `webhookLogs/${logId}`);
    }
  };

  const handleClearProjectWebhookLogs = async () => {
    if (!activeProject) return;
    const targetLogs = webhookLogs.filter((l) => l.projectId === activeProject.id);
    if (targetLogs.length === 0) return;

    if (!user) {
      setWebhookLogs((prev) => prev.filter((l) => l.projectId !== activeProject.id));
      showToast("Proje Webhook log kayıtları temizlendi.");
      return;
    }
    try {
      await Promise.all(
        targetLogs.map((l) => deleteDoc(doc(db, "webhookLogs", l.id)))
      );
      showToast("Proje Webhook log kayıtları temizlendi.");
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, "webhookLogs");
    }
  };

  const handleTriggerAllDueWebhooks = async (
    scope: "project" | "all"
  ): Promise<{ attempted: number; succeeded: number; failed: number }> => {
    const projectMap = new Map(projectsRef.current.map((p) => [p.id, p]));
    const nowMs = Date.now();
    const candidates = contentsRef.current.filter((item) => {
      if (scope === "project" && activeProject && item.projectId !== activeProject.id) {
        return false;
      }
      if (!isScheduledItemDue(item, nowMs)) return false;
      const proj = projectMap.get(item.projectId);
      return Boolean(proj?.metaConfig.webhookUrl?.trim());
    });

    if (candidates.length === 0) {
      return { attempted: 0, succeeded: 0, failed: 0 };
    }

    setAutoEngineRunning(true);
    let succeeded = 0;
    let failed = 0;
    try {
      for (const item of candidates) {
        const proj = projectMap.get(item.projectId);
        if (!proj || webhookInFlightRef.current.has(item.id)) continue;
        if (!acquireWebhookDispatchLock(item.id)) continue;
        webhookInFlightRef.current.add(item.id);
        try {
          const res = await handleDispatchWebhookRef.current({
            mode: "auto_scheduled",
            triggerType: "manual",
            project: proj,
            item,
            attempt: 1,
          });
          if (res.ok) {
            succeeded += 1;
            webhookRetryStateRef.current.delete(item.id);
          } else {
            failed += 1;
          }
        } finally {
          webhookInFlightRef.current.delete(item.id);
          releaseWebhookDispatchLock(item.id);
        }
      }
    } finally {
      setAutoEngineRunning(false);
      setLastEngineCheckAt(
        new Date().toLocaleTimeString("tr-TR", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        })
      );
    }

    return { attempted: succeeded + failed, succeeded, failed };
  };

  // Automatic background trigger engine for 'scheduled' items whose scheduledAt <= now
  useEffect(() => {
    if (!dataLoaded) return;
    let active = true;

    const runScheduledSweep = async () => {
      if (!active) return;
      const nowMs = Date.now();
      const projectMap = new Map(projectsRef.current.map((p) => [p.id, p]));

      const dueItems = contentsRef.current.filter((item) => {
        if (!isScheduledItemDue(item, nowMs)) return false;
        if (webhookInFlightRef.current.has(item.id)) return false;
        const proj = projectMap.get(item.projectId);
        if (!proj || proj.archived) return false;
        if (!proj.metaConfig.autoTriggerEnabled) return false;
        if (!proj.metaConfig.webhookUrl?.trim()) return false;

        const retryState = webhookRetryStateRef.current.get(item.id);
        if (retryState?.exhausted) return false;
        if (retryState && nowMs < retryState.nextRetryAt) return false;
        return true;
      });

      setLastEngineCheckAt(
        new Date().toLocaleTimeString("tr-TR", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        })
      );

      if (dueItems.length === 0) return;

      setAutoEngineRunning(true);
      try {
        for (const item of dueItems) {
          if (!active) break;
          const proj = projectMap.get(item.projectId);
          if (!proj || webhookInFlightRef.current.has(item.id)) continue;

          const maxAttempts = Math.min(
            3,
            Math.max(1, Number(proj.metaConfig.maxRetries) || 2)
          );
          const prevRetry = webhookRetryStateRef.current.get(item.id);
          const attempt = (prevRetry?.attempts ?? 0) + 1;

          if (!acquireWebhookDispatchLock(item.id)) continue;
          webhookInFlightRef.current.add(item.id);
          try {
            const res = await handleDispatchWebhookRef.current({
              mode: "auto_scheduled",
              triggerType: attempt > 1 ? "retry" : "auto_scheduler",
              project: proj,
              item,
              attempt,
              maxAttempts,
            });

            if (res.ok) {
              webhookRetryStateRef.current.delete(item.id);
            } else {
              const exhausted = !res.retryable || attempt >= maxAttempts;
              webhookRetryStateRef.current.set(item.id, {
                attempts: attempt,
                nextRetryAt: Date.now() + attempt * 30_000,
                exhausted,
              });
            }
          } finally {
            webhookInFlightRef.current.delete(item.id);
            releaseWebhookDispatchLock(item.id);
          }
        }
      } finally {
        if (active) setAutoEngineRunning(false);
      }
    };

    const initialTimer = window.setTimeout(() => {
      void runScheduledSweep();
    }, 3500);
    const intervalId = window.setInterval(() => {
      void runScheduledSweep();
    }, 15_000);

    return () => {
      active = false;
      window.clearTimeout(initialTimer);
      window.clearInterval(intervalId);
    };
  }, [dataLoaded]);

  const handleAddPerformanceLog = async (
    log: Omit<PerformanceLog, "id" | "ownerId" | "createdAt">
  ) => {
    const ownerId = user ? user.uid : PREVIEW_OWNER_ID;
    const id = safeId("log");
    if (!user) {
      setLogs((prev) => [{ ...log, id, ownerId }, ...prev]);
      showToast("Instagram performans verisi kaydedildi.");
      return;
    }
    try {
      await setDoc(doc(db, "performanceLogs", id), {
        ...log,
        ownerId,
        createdAt: serverTimestamp(),
      });
      showToast("Instagram performans verisi kaydedildi.");
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `performanceLogs/${id}`);
    }
  };

  const handleDeletePerformanceLog = async (logId: string) => {
    if (!user) {
      setLogs((prev) => prev.filter((l) => l.id !== logId));
      showToast("Performans kaydı silindi.");
      return;
    }
    try {
      await deleteDoc(doc(db, "performanceLogs", logId));
      showToast("Performans kaydı silindi.");
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `performanceLogs/${logId}`);
    }
  };

  const handleRunFeedbackLoop = async () => {
    if (!activeProject) return;
    setRunningFeedback(true);
    try {
      const res = await fetch("/api/ai/feedback-loop", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          project: activeProject,
          performanceLogs: projectLogs,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Geri besleme motoru çalıştırılamadı.");

      const nowStr = new Date().toLocaleString("tr-TR", {
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      });

      const nextSummary = {
        ...json.data.feedbackSummary,
        lastCalibratedAt: nowStr,
      };
      const nextRecs: WeeklyRecommendation[] = (
        Array.isArray(json.data.weeklyRecommendations)
          ? json.data.weeklyRecommendations
          : []
      )
        .slice(0, 6)
        .map((r: Omit<WeeklyRecommendation, "id">) => ({
          id: safeId("rec"),
          title: clampStr(r.title, 120),
          format:
            r.format === "post" || r.format === "carousel" ? r.format : "reels",
          hookIdea: clampStr(r.hookIdea, 240),
          hookType: clampStr(r.hookType, 80),
          rationale: clampStr(r.rationale, 300),
          targetGoal: clampStr(r.targetGoal, 140),
          suggestedSlot: clampStr(r.suggestedSlot, 60),
        }));

      if (!user) {
        setProjects((prev) =>
          prev.map((p) =>
            p.id === activeProject.id
              ? {
                  ...p,
                  feedbackSummary: nextSummary,
                  weeklyRecommendations: nextRecs,
                }
              : p
          )
        );
      } else {
        await updateDoc(doc(db, "projects", activeProject.id), {
          feedbackSummary: nextSummary,
          weeklyRecommendations: nextRecs,
          updatedAt: serverTimestamp(),
        });
      }
      showToast("Geri besleme motoru kalibre edildi ve yeni haftalık öneriler üretildi.");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Kalibrasyon başarısız oldu.");
    } finally {
      setRunningFeedback(false);
    }
  };

  const handleAddCompetitor = async (
    comp: Omit<CompetitorProfile, "id" | "ownerId" | "createdAt" | "updatedAt">
  ) => {
    const ownerId = user ? user.uid : PREVIEW_OWNER_ID;
    const id = safeId("cmp");
    if (!user) {
      setCompetitors((prev) => [{ ...comp, id, ownerId }, ...prev]);
      return;
    }
    try {
      await setDoc(doc(db, "competitorProfiles", id), {
        ...comp,
        ownerId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `competitorProfiles/${id}`);
    }
  };

  const handleUpdateCompetitorGap = async (
    competitorId: string,
    aiGapSummary: string
  ) => {
    if (!user) {
      setCompetitors((prev) =>
        prev.map((c) =>
          c.id === competitorId ? { ...c, aiGapSummary } : c
        )
      );
      return;
    }
    try {
      await updateDoc(doc(db, "competitorProfiles", competitorId), {
        aiGapSummary,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `competitorProfiles/${competitorId}`);
    }
  };

  const handleDeleteCompetitor = async (competitorId: string) => {
    if (!user) {
      setCompetitors((prev) => prev.filter((c) => c.id !== competitorId));
      showToast("Rakip profili kaldırıldı.");
      return;
    }
    try {
      await deleteDoc(doc(db, "competitorProfiles", competitorId));
      showToast("Rakip profili kaldırıldı.");
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `competitorProfiles/${competitorId}`);
    }
  };

  const handleUpdateProjectBrief = async (
    updates: Pick<
      Project,
      | "name"
      | "instagramHandle"
      | "websiteUrl"
      | "sectorId"
      | "category"
      | "productSummary"
      | "softwareInfo"
      | "contentPillars"
      | "audienceProfile"
      | "productAssets"
    >
  ) => {
    if (!activeProject) return;
    if (!user) {
      setProjects((prev) =>
        prev.map((p) =>
          p.id === activeProject.id ? { ...p, ...updates } : p
        )
      );
      showToast("Proje bilgileri ve sektör profili güncellendi.");
      return;
    }
    try {
      await updateDoc(doc(db, "projects", activeProject.id), {
        ...updates,
        updatedAt: serverTimestamp(),
      });
      showToast("Proje bilgileri ve sektör profili güncellendi.");
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `projects/${activeProject.id}`);
    }
  };

  const handleUpdateProjectSector = async (
    sectorId: string,
    category: string
  ) => {
    if (!activeProject) return;
    const cleanSectorId = clampStr(sectorId, 64);
    const cleanCategory = clampStr(category, 60);
    if (!user) {
      setProjects((prev) =>
        prev.map((p) =>
          p.id === activeProject.id
            ? { ...p, sectorId: cleanSectorId, category: cleanCategory }
            : p
        )
      );
      showToast(`Proje sektörü "${cleanCategory}" olarak güncellendi.`);
      return;
    }
    try {
      await updateDoc(doc(db, "projects", activeProject.id), {
        sectorId: cleanSectorId,
        category: cleanCategory,
        updatedAt: serverTimestamp(),
      });
      showToast(`Proje sektörü "${cleanCategory}" olarak güncellendi.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `projects/${activeProject.id}`);
    }
  };

  const handleApplyBrandDna = async (result: BrandDnaServiceResult) => {
    if (!activeProject) return;
    const { briefUpdate, designDnaUpdate, strategyUpdate } =
      buildProjectUpdatesFromBrandDna(activeProject, result);

    if (!user) {
      setProjects((prev) =>
        prev.map((p) =>
          p.id === activeProject.id
            ? {
                ...p,
                ...briefUpdate,
                ...designDnaUpdate,
                ...strategyUpdate,
              }
            : p
        )
      );
      showToast("Brand DNA ve içerik stratejisi projeye kaydedildi.");
      return;
    }

    const projectRef = doc(db, "projects", activeProject.id);
    try {
      // Action 1: Brand metadata, website URL, palette, pillars & audience
      await updateDoc(projectRef, {
        ...briefUpdate,
        updatedAt: serverTimestamp(),
      });
      // Action 2: Learned Design DNA traits & visual direction
      await updateDoc(projectRef, {
        ...designDnaUpdate,
        updatedAt: serverTimestamp(),
      });
      // Action 3: Content strategy directive & weekly recommendations
      await updateDoc(projectRef, {
        ...strategyUpdate,
        updatedAt: serverTimestamp(),
      });
      showToast("Brand DNA ve içerik stratejisi projeye kaydedildi.");
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `projects/${activeProject.id}`);
    }
  };

  const handleArchiveProject = async (projectId: string, archived: boolean) => {
    const target = projects.find((p) => p.id === projectId);
    if (!target) return;

    if (!user) {
      const updatedList = projects.map((p) =>
        p.id === projectId ? { ...p, archived } : p
      );
      setProjects(updatedList);
      if (archived && activeProjectId === projectId) {
        const nextActive = updatedList.find((p) => !p.archived);
        if (nextActive) setActiveProjectId(nextActive.id);
      }
      showToast(
        archived
          ? `“${target.name}” arşivlendi.`
          : `“${target.name}” arşivden çıkarıldı.`
      );
      return;
    }

    try {
      await updateDoc(doc(db, "projects", projectId), {
        archived,
        updatedAt: serverTimestamp(),
      });
      if (archived && activeProjectId === projectId) {
        const nextActive = projects.find((p) => p.id !== projectId && !p.archived);
        if (nextActive) setActiveProjectId(nextActive.id);
      }
      showToast(
        archived
          ? `“${target.name}” arşivlendi.`
          : `“${target.name}” arşivden çıkarıldı.`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `projects/${projectId}`);
    }
  };

  const handleDeleteProject = async (projectId: string) => {
    const target = projects.find((p) => p.id === projectId);
    if (!target) return;

    const relTemplates = templates.filter((t) => t.projectId === projectId);
    const relContents = contents.filter((c) => c.projectId === projectId);
    const relLogs = logs.filter((l) => l.projectId === projectId);
    const relComps = competitors.filter((c) => c.projectId === projectId);
    const relWebhookLogs = webhookLogs.filter((l) => l.projectId === projectId);

    for (const c of relContents) {
      void deleteMediaAsset(`audio_${c.id}`);
      void deleteMediaAsset(`video_${c.id}`);
    }

    const remainingProjects = projects.filter((p) => p.id !== projectId);
    if (remainingProjects.length === 0) {
      workspaceClearedRef.current = true;
      setWorkspaceCleared(true);
    }

    if (!user) {
      setProjects(remainingProjects);
      setTemplates((prev) => prev.filter((t) => t.projectId !== projectId));
      setContents((prev) => prev.filter((c) => c.projectId !== projectId));
      setLogs((prev) => prev.filter((l) => l.projectId !== projectId));
      setCompetitors((prev) => prev.filter((c) => c.projectId !== projectId));
      setWebhookLogs((prev) => prev.filter((l) => l.projectId !== projectId));
      setActiveProjectId(
        remainingProjects.find((p) => !p.archived)?.id || remainingProjects[0]?.id || ""
      );
      showToast(`“${target.name}” ve tüm ilişkili kayıtları silindi.`);
      return;
    }

    try {
      await Promise.all([
        ...relTemplates.map((t) => deleteDoc(doc(db, "brandTemplates", t.id))),
        ...relContents.map((c) => deleteDoc(doc(db, "contentItems", c.id))),
        ...relLogs.map((l) => deleteDoc(doc(db, "performanceLogs", l.id))),
        ...relComps.map((cm) => deleteDoc(doc(db, "competitorProfiles", cm.id))),
        ...relWebhookLogs.map((wl) => deleteDoc(doc(db, "webhookLogs", wl.id))),
      ]);
      await deleteDoc(doc(db, "projects", projectId));
      setActiveProjectId(
        remainingProjects.find((p) => !p.archived)?.id || remainingProjects[0]?.id || ""
      );
      showToast(`“${target.name}” ve tüm ilişkili kayıtları kalıcı olarak silindi.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `projects/${projectId}`);
    }
  };

  const handleResetWorkspaceClean = async () => {
    for (const c of contents) {
      void deleteMediaAsset(`audio_${c.id}`);
      void deleteMediaAsset(`video_${c.id}`);
    }
    workspaceClearedRef.current = true;
    setWorkspaceCleared(true);

    if (!user) {
      setProjects([]);
      setTemplates([]);
      setContents([]);
      setLogs([]);
      setCompetitors([]);
      setWebhookLogs([]);
      setActiveProjectId("");
      showToast("Örnek veriler temizlendi. İlk markanızı sıfırdan oluşturabilirsiniz.");
      return;
    }

    try {
      await Promise.all([
        ...templates.map((t) => deleteDoc(doc(db, "brandTemplates", t.id))),
        ...contents.map((c) => deleteDoc(doc(db, "contentItems", c.id))),
        ...logs.map((l) => deleteDoc(doc(db, "performanceLogs", l.id))),
        ...competitors.map((cm) => deleteDoc(doc(db, "competitorProfiles", cm.id))),
        ...webhookLogs.map((wl) => deleteDoc(doc(db, "webhookLogs", wl.id))),
      ]);
      await Promise.all(projects.map((p) => deleteDoc(doc(db, "projects", p.id))));
      setActiveProjectId("");
      showToast("Örnek veriler temizlendi. İlk markanızı sıfırdan oluşturabilirsiniz.");
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, "projects");
    }
  };

  const handleRestoreStarterSamples = async () => {
    workspaceClearedRef.current = false;
    setWorkspaceCleared(false);
    if (!user) {
      const seed = buildStarterSeed(PREVIEW_OWNER_ID);
      setProjects(seed.projects);
      setTemplates(seed.templates);
      setContents(seed.contents);
      setLogs(seed.logs);
      setCompetitors(seed.competitors);
      setActiveProjectId(seed.projects[0]?.id || "");
      showToast("Örnek projeler ve şablonlar yeniden yüklendi.");
      return;
    }
    seededRef.current = false;
    await seedStarterWorkspace(user.uid);
    showToast("Örnek projeler ve şablonlar bulut alanınıza yüklendi.");
  };

  const handleCreateApprovalShare = async (
    summaryNote?: string
  ): Promise<string | null> => {
    if (!activeProject || projectContents.length === 0) {
      showToast("Paylaşmak için projede en az bir içerik taslağı bulunmalıdır.");
      return null;
    }

    const origin =
      typeof window !== "undefined" ? window.location.origin : "";
    const ownerId = user ? user.uid : PREVIEW_OWNER_ID;
    const payload = buildApprovalSharePayload({
      ownerId,
      project: activeProject,
      contents: projectContents,
      summaryNote,
    });

    if (!user) {
      const encoded = encodeGuestApprovalSnapshot(payload);
      const url = `${origin}/share/approval#s=${encoded}`;
      showToast("Ekip onay özeti bağlantısı oluşturuldu ve kopyalandı.");
      return url;
    }

    const shareId = generateUnguessableShareId();
    try {
      await setDoc(doc(db, "approvalShares", shareId), {
        ...payload,
        createdAt: serverTimestamp(),
      });
      const url = `${origin}/share/approval?id=${shareId}`;
      showToast("Salt okunur ekip onay özeti bulutta oluşturuldu ve kopyalandı.");
      return url;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `approvalShares/${shareId}`);
    }
  };

  const handleExportWorkspaceJson = () => {
    exportWorkspaceJsonBackup({
      projects,
      templates,
      contents,
      logs,
      competitors,
    });
    showToast("Tam çalışma alanı yedeği (JSON) indirildi.");
  };

  const handleExportProjectContentsCsv = () => {
    if (!activeProject) return;
    exportProjectContentsCsv(activeProject, projectContents);
    showToast(`“${activeProject.name}” içerik listesi (CSV) indirildi.`);
  };

  const handleExportProjectPerformanceCsv = () => {
    if (!activeProject) return;
    exportProjectPerformanceCsv(activeProject, projectLogs);
    showToast(`“${activeProject.name}” performans raporu (CSV) indirildi.`);
  };

  if (!user && !previewMode) {
    return (
      <AuthGate
        onGoogleSignIn={handleGoogleSignIn}
        onGuestPreview={handleGuestPreview}
        loading={authLoading}
        error={authError}
      />
    );
  }

  if (dataLoaded && !seeding && projects.length === 0) {
    return (
      <div className="min-h-screen studio-canvas flex items-center justify-center p-6">
        <div className="studio-glass-strong rounded-3xl p-10 sm:p-12 max-w-lg w-full text-center space-y-5">
          <div className="w-11 h-11 rounded-2xl bg-[#111318] text-white flex items-center justify-center mx-auto">
            <FolderKanban className="w-5 h-5" />
          </div>
          <div className="space-y-2">
            <h1 className="font-display text-3xl font-normal tracking-[-0.02em] text-[#111318]">
              Temiz Çalışma Alanınız Hazır
            </h1>
            <p className="text-sm text-[#525866] leading-relaxed">
              Tüm örnek veriler kaldırıldı. Web sitenizi bağlayarak ilk gerçek markanızı
              iki dakikada kurabilir veya dilerseniz örnek projeleri geri yükleyebilirsiniz.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setWizardOpen(true)}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-medium bg-[#111318] text-white rounded-xl hover:bg-[#1E222B] transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>İlk Projemi Oluştur</span>
            </button>
            <button
              type="button"
              onClick={() => void handleRestoreStarterSamples()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium bg-white border border-slate-900/[0.1] text-[#111318] rounded-xl hover:bg-[#F8F9FA] transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Örnek Projeleri Yükle</span>
            </button>
          </div>
          <div className="pt-4 border-t border-slate-900/[0.06] flex items-center justify-between text-xs text-[#64748B]">
            <span>{user ? user.email : "Misafir Önizleme Oturumu"}</span>
            <button
              type="button"
              onClick={handleSignOut}
              className="text-[#111318] font-medium hover:underline"
            >
              {user ? "Çıkış Yap" : "Ana Sayfaya Dön"}
            </button>
          </div>
        </div>

        <ProjectWizardModal
          key={effectiveWizardOpen ? `wizard-empty-${pendingOnboardingUrl || "blank"}` : "wizard-empty-closed"}
          open={effectiveWizardOpen}
          initialUrl={pendingOnboardingUrl}
          onClose={() => {
            setWizardOpen(false);
            setPendingOnboardingUrl("");
          }}
          onCreateProject={handleCreateProject}
        />
      </div>
    );
  }

  if (!dataLoaded || seeding || migratingGuest || !activeProject) {
    return (
      <div className="min-h-screen studio-canvas flex items-center justify-center p-6">
        <div className="studio-glass-strong rounded-3xl p-12 max-w-md w-full text-center space-y-4">
          <Loader2 className="w-5 h-5 animate-spin text-[#111318] mx-auto" />
          <h2 className="font-display text-2xl font-normal tracking-[-0.02em] text-[#111318]">
            {migratingGuest
              ? "Misafir çalışma alanınız buluta aktarılıyor..."
              : seeding
                ? "Örnek projeler ve editoryal şablonlar hazırlanıyor..."
                : "Kare Stüdyo çalışma alanı hazırlanıyor..."}
          </h2>
          <p className="text-xs text-[#525866] leading-relaxed">
            Tüm Instagram hesaplarınız, web bağlantılarınız ve tasarım hafızanız güvenli
            çalışma alanınıza aktarılıyor.
          </p>
        </div>
      </div>
    );
  }

  const activeNavMeta =
    ALL_NAV_ITEMS.find((n) => n.id === activeSection) || ALL_NAV_ITEMS[0];
  const activeDomain = displayDomain(activeProject.websiteUrl);

  const SidebarContent = (
    <div className="flex flex-col h-full bg-white/72 backdrop-blur-2xl text-[#111318]">
      {/* Brand Wordmark */}
      <div className="h-[76px] px-6 border-b border-slate-900/[0.06] flex items-center justify-between">
        <span className="font-display text-[23px] font-normal tracking-[-0.025em] text-[#111318] whitespace-nowrap">
          Kare Stüdyo
        </span>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1.5 text-[#64748B] hover:text-[#111318]"
          aria-label="Menüyü kapat"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Editorial Project Navigation List */}
      <div className="px-4 py-5 border-b border-slate-900/[0.06] space-y-3">
        <div className="px-2 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#64748B]">
            <FolderKanban className="w-3.5 h-3.5 text-[#94A3B8]" />
            Projeler ({projects.length})
          </span>
          <button
            type="button"
            onClick={() => {
              setWizardOpen(true);
              setMobileMenuOpen(false);
            }}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#111318] hover:underline whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Yeni Proje
          </button>
        </div>

        <div className="space-y-1.5 max-h-[224px] overflow-y-auto pr-0.5">
          {(showArchivedInSidebar
            ? projects
            : projects.filter((p) => !p.archived || p.id === activeProject.id)
          ).map((proj) => {
            const isSelected = proj.id === activeProject.id;
            const pContents = contents.filter((c) => c.projectId === proj.id);
            const pDrafts = pContents.filter(
              (c) =>
                c.status === "pending_approval" ||
                c.status === "revision_requested" ||
                c.status === "approved"
            ).length;
            const pScheduled = pContents.filter((c) => c.status === "scheduled").length;
            const swatchColor = proj.brandColors?.[0] || "#111318";

            return (
              <button
                key={proj.id}
                type="button"
                onClick={() => {
                  setActiveProjectId(proj.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full text-left px-3.5 py-3 rounded-2xl transition-all duration-150 border ${
                  isSelected
                    ? "bg-white border-white shadow-[0_2px_12px_-3px_rgba(15,23,42,0.09),0_0_0_1px_rgba(15,23,42,0.05)] text-[#111318]"
                    : "bg-transparent border-transparent text-[#525866] hover:bg-white/65 hover:text-[#111318]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full border border-black/10 shrink-0"
                      style={{ backgroundColor: swatchColor }}
                    />
                    <span className="text-[13px] font-medium truncate">
                      {proj.name}
                    </span>
                    {proj.archived && (
                      <Archive className="w-3 h-3 text-[#94A3B8] shrink-0" />
                    )}
                  </span>
                  <span className="text-[11px] font-mono text-[#64748B] tabular-nums shrink-0">
                    {pDrafts}/{pScheduled}
                  </span>
                </div>
                <p className="text-[11px] font-mono text-[#94A3B8] truncate mt-0.5 pl-5">
                  {proj.instagramHandle}
                </p>
              </button>
            );
          })}
        </div>

        {projects.some((p) => p.archived) && (
          <button
            type="button"
            onClick={() => setShowArchivedInSidebar((prev) => !prev)}
            className="w-full px-2 py-1 text-left text-[11px] font-mono text-[#64748B] hover:text-[#111318] transition-colors"
          >
            {showArchivedInSidebar
              ? "Arşivlenenleri gizle"
              : `Arşivlenenleri göster (${projects.filter((p) => p.archived).length})`}
          </button>
        )}

        {activeDomain && activeProject.websiteUrl && (
          <div className="px-2 pt-1 flex items-center justify-between text-[11px] font-mono text-[#94A3B8]">
            <a
              href={
                /^https?:\/\//i.test(activeProject.websiteUrl)
                  ? activeProject.websiteUrl
                  : `https://${activeProject.websiteUrl}`
              }
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-[#525866] hover:text-[#111318] hover:underline truncate"
            >
              <Globe className="w-3 h-3 shrink-0" />
              <span className="truncate">{activeDomain}</span>
              <ExternalLink className="w-2.5 h-2.5 shrink-0" />
            </a>
            <span className="shrink-0">Taslak/Plan</span>
          </div>
        )}
      </div>

      {/* Grouped Workspace Section Navigation */}
      <nav aria-label="Stüdyo modülleri" className="flex-1 px-4 py-4 space-y-5 overflow-y-auto">
        {NAV_GROUPS.map((group) => (
          <div key={group.title} className="space-y-1">
            <p className="px-3 pb-1 text-[11px] font-medium text-[#94A3B8]">
              {group.title}
            </p>
            {group.items.map((item) => {
              const Icon = item.icon;
              const active = activeSection === item.id;
              const pendingBadge =
                item.id === "approval"
                  ? projectContents.filter(
                      (c) =>
                        c.status === "pending_approval" ||
                        c.status === "revision_requested"
                    ).length
                  : 0;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveSection(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full min-h-[40px] flex items-center justify-between gap-2.5 px-3.5 py-2 text-[13px] rounded-xl transition-all duration-150 whitespace-nowrap focus-visible:ring-2 focus-visible:ring-[#111318]/20 ${
                    active
                      ? "bg-[#111318] text-white font-medium shadow-[0_6px_16px_-6px_rgba(15,23,42,0.35)]"
                      : "text-[#525866] hover:bg-white/75 hover:text-[#111318]"
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {pendingBadge > 0 && (
                    <span
                      className={`text-[11px] font-mono tabular-nums ${
                        active ? "text-white/90" : "text-[#B45309]"
                      }`}
                    >
                      {pendingBadge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Account / Cloud Upgrade Footer */}
      <div className="p-4 border-t border-slate-900/[0.06] space-y-2.5">
        {!user && (
          <button
            type="button"
            disabled={authLoading}
            onClick={() => void handleGoogleSignIn()}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium bg-[#111318] text-white rounded-xl hover:bg-[#1E222B] disabled:opacity-60 transition-colors"
          >
            <Cloud className="w-3.5 h-3.5" />
            <span>{authLoading ? "Bağlanıyor..." : "Google ile Buluta Geç"}</span>
          </button>
        )}
        <div className="flex items-center justify-between gap-2 px-1">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#111318] truncate">
              {user ? user.displayName || "Stüdyo Sahibi" : "Misafir Önizleme"}
            </p>
            <p className="text-[11px] text-[#64748B] truncate">
              {user ? user.email : "Yerel tarayıcı oturumu"}
            </p>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            title={user ? "Çıkış Yap" : "Ana Sayfaya Dön"}
            aria-label={user ? "Çıkış Yap" : "Ana Sayfaya Dön"}
            className="p-2 text-[#64748B] hover:text-[#111318] rounded-xl hover:bg-white/80 shrink-0 transition-colors"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen studio-canvas text-[#111318] flex">
      {/* Desktop Fixed 284px Luminous Glass Sidebar */}
      <aside className="hidden lg:block w-[284px] shrink-0 border-r border-slate-900/[0.06] shadow-[4px_0_24px_-12px_rgba(15,23,42,0.05)] sticky top-0 h-screen z-20">
        {SidebarContent}
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-72 border-r border-slate-900/[0.08] h-full shadow-2xl">
            {SidebarContent}
          </div>
          <div
            className="flex-1 bg-slate-900/25 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
          />
        </div>
      )}

      {/* Main Luminous Editorial Studio Viewport */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Compact Frosted Glass Header (<= 64px on mobile for <=15% sticky budget) */}
        <header className="h-[64px] lg:h-[72px] bg-white/72 backdrop-blur-xl border-b border-slate-900/[0.06] px-4 sm:px-6 lg:px-10 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-2.5 min-w-0 text-[13px]">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Menüyü aç"
              className="lg:hidden min-w-[40px] min-h-[40px] inline-flex items-center justify-center text-[#111318] rounded-xl hover:bg-white/80 shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>

            {/* Quick Project Switcher on Mobile & Tablet */}
            {projects.length > 1 ? (
              <select
                aria-label="Aktif proje seçimi"
                value={activeProject.id}
                onChange={(e) => setActiveProjectId(e.target.value)}
                className="lg:hidden max-w-[145px] sm:max-w-[200px] bg-white/85 border border-slate-900/[0.08] rounded-xl px-2.5 py-1.5 text-xs font-medium text-[#111318] truncate focus:outline-none focus:border-[#111318]"
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            ) : (
              <span className="lg:hidden text-xs font-medium text-[#525866] truncate max-w-[130px]">
                {activeProject.name}
              </span>
            )}

            <span className="hidden lg:inline text-[#64748B] truncate max-w-[220px]">
              {activeProject.name}
            </span>
            <ChevronRight className="w-3.5 h-3.5 text-[#CBD5E1] shrink-0" />
            <span className="font-medium text-[#111318] truncate">
              {activeNavMeta.label}
            </span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setWizardOpen(true)}
              className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-white/85 border border-slate-900/[0.08] text-[#111318] rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:bg-white transition-all whitespace-nowrap shrink-0"
            >
              <Globe className="w-3.5 h-3.5 text-[#64748B]" />
              <span>Linkten Proje Ekle</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveSection("studio")}
              className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 text-xs font-medium bg-[#111318] text-white rounded-xl shadow-[0_6px_16px_-6px_rgba(15,23,42,0.35)] hover:bg-[#1E222B] transition-all whitespace-nowrap shrink-0"
            >
              <Film className="w-3.5 h-3.5" />
              <span>Yeni Reels Üret</span>
            </button>
          </div>
        </header>

        {/* Generous Editorial Workspace Canvas */}
        <main className="flex-1 max-w-[1380px] w-full mx-auto px-4 sm:px-6 lg:px-10 py-7 lg:py-9">
          <BrandDnaCard
            key={activeProject.id}
            project={activeProject}
            mode={activeSection === "overview" ? "full" : "compact"}
            onApplyBrandDna={handleApplyBrandDna}
            onLaunchReels={(url, rec) => {
              setPendingSourceUrl(url);
              setPendingRec(rec || null);
              setActiveSection("studio");
            }}
            onLaunchCampaignPack={(url) => {
              setPendingCampaignUrl(url);
              setActiveSection("campaign");
            }}
            onLaunchCompetitorRadar={() => setActiveSection("competitor_radar")}
          />

          <AnimatePresence mode="wait">
            <motion.div
              key={`${activeProject.id}_${activeSection}`}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            >
              {activeSection === "portfolio" && (
                <PortfolioCommandCenter
                  activeProjectId={activeProject.id}
                  allProjects={projects}
                  allContents={contents}
                  allLogs={logs}
                  onSelectProjectAndNavigate={(projectId, section) => {
                    setActiveProjectId(projectId);
                    setActiveSection(section);
                  }}
                  onLaunchCampaignForProject={(project) => {
                    setActiveProjectId(project.id);
                    setPendingCampaignUrl(project.websiteUrl || "");
                    setActiveSection("campaign");
                  }}
                  onOpenNewProject={() => setWizardOpen(true)}
                  onArchiveProject={handleArchiveProject}
                  onExportWorkspaceJson={handleExportWorkspaceJson}
                />
              )}

              {activeSection === "overview" && (
                <OverviewModule
                  key={activeProject.id}
                  activeProject={activeProject}
                  allProjects={projects}
                  projectContents={projectContents}
                  allContents={contents}
                  projectLogs={projectLogs}
                  onNavigate={setActiveSection}
                  onSelectProject={(projectId) => setActiveProjectId(projectId)}
                  onOpenNewProject={() => setWizardOpen(true)}
                  onStartFromRecommendation={(rec) => {
                    setPendingRec(rec);
                    setActiveSection("studio");
                  }}
                  onStartFromUrl={(url) => {
                    setPendingSourceUrl(url);
                    setPendingRec(null);
                    setActiveSection("studio");
                  }}
                  onRunFeedbackLoop={handleRunFeedbackLoop}
                  runningFeedback={runningFeedback}
                />
              )}

              {activeSection === "campaign" && (
                <CampaignEngineModule
                  key={`${activeProject.id}_${pendingCampaignUrl || "base"}`}
                  activeProject={activeProject}
                  allProjects={projects}
                  allContents={contents}
                  initialUrl={pendingCampaignUrl}
                  onClearInitialUrl={() => setPendingCampaignUrl("")}
                  onUpdateProjectSector={handleUpdateProjectSector}
                  onSaveBatchToQueue={handleSaveCampaignBatchToQueue}
                  onOpenInReelsStudio={(url, rec) => {
                    setPendingSourceUrl(url);
                    setPendingRec(rec);
                    setActiveSection("studio");
                  }}
                  onNavigateApproval={() => setActiveSection("approval")}
                />
              )}

              {activeSection === "trend_radar" && (
                <TrendRadarModule
                  key={`${activeProject.id}_${activeProject.sectorId || activeProject.category}`}
                  activeProject={activeProject}
                  cachedBrief={
                    trendBriefCache[
                      `${activeProject.id}__${activeProject.sectorId || activeProject.category}`
                    ] || null
                  }
                  onCacheBrief={(cacheKey, brief) =>
                    handleCacheTrendBrief({
                      [cacheKey]: brief,
                      [`${activeProject.id}__${activeProject.sectorId || activeProject.category}`]:
                        brief,
                    })
                  }
                  onUpdateProjectSector={handleUpdateProjectSector}
                  onApplyTrendToStudio={(payload) => {
                    setPendingTrend(payload);
                    setPendingRec(null);
                    setActiveSection("studio");
                    showToast(`"${payload.title}" stüdyoya aktarıldı.`);
                  }}
                />
              )}

              {activeSection === "studio" && (
                <ReelsStudioModule
                  key={`${activeProject.id}_${pendingRec?.id || "base"}_${pendingSourceUrl || "nourl"}_${pendingTrend?.id || "notrend"}`}
                  activeProject={activeProject}
                  allProjects={projects}
                  allContents={contents}
                  projectTemplates={projectTemplates}
                  initialRecommendation={pendingRec}
                  initialSourceUrl={pendingSourceUrl}
                  initialTrend={pendingTrend}
                  onClearRecommendation={() => setPendingRec(null)}
                  onClearSourceUrl={() => setPendingSourceUrl("")}
                  onClearTrend={() => setPendingTrend(null)}
                  onOpenTrendRadar={() => setActiveSection("trend_radar")}
                  onUpdateProjectSector={handleUpdateProjectSector}
                  onSaveContentToQueue={handleSaveContentToQueue}
                />
              )}

              {activeSection === "approval" && (
                <ApprovalTemplatesModule
                  key={activeProject.id}
                  activeProject={activeProject}
                  projectContents={projectContents}
                  projectTemplates={projectTemplates}
                  onDecideApproval={handleDecideApproval}
                  onSaveQualityAudit={handleSaveQualityAudit}
                  onAddRevisionNote={handleAddRevisionNote}
                  onApplySmartRevisionNotes={handleApplySmartRevisionNotes}
                  onToggleRevisionNoteResolved={handleToggleRevisionNoteResolved}
                  onUpdateDesignDna={handleUpdateDesignDna}
                  onCreateTemplate={handleCreateTemplate}
                  onDeleteTemplate={handleDeleteTemplate}
                  onDeleteContent={handleDeleteContent}
                  onCreateApprovalShare={handleCreateApprovalShare}
                />
              )}

              {activeSection === "design_uniqueness" && (
                <DesignUniquenessReportModule
                  key={activeProject.id}
                  activeProject={activeProject}
                  allProjects={projects}
                  allContents={contents}
                  allTemplates={templates}
                  onUpdateContentDesignSignature={
                    handleUpdateContentDesignSignature
                  }
                  onSelectProject={(projectId) => setActiveProjectId(projectId)}
                  onNavigateStudio={() => setActiveSection("studio")}
                />
              )}

              {activeSection === "hashtags" && (
                <HashtagOptimizerModule
                  key={activeProject.id}
                  activeProject={activeProject}
                  projectContents={projectContents}
                  projectCompetitors={projectCompetitors}
                  onUpdateContentHashtags={handleUpdateContentHashtags}
                />
              )}

              {activeSection === "calendar" && (
                <CalendarPublishModule
                  key={activeProject.id}
                  activeProject={activeProject}
                  allProjects={projects}
                  projectContents={projectContents}
                  allContents={contents}
                  allLogs={logs}
                  trendBrief={
                    trendBriefCache[
                      `${activeProject.id}__${activeProject.sectorId || activeProject.category}`
                    ] || null
                  }
                  onCacheTrendBrief={(brief) =>
                    handleCacheTrendBrief({
                      [`${activeProject.id}__${activeProject.sectorId || activeProject.category}`]:
                        brief,
                      [`${activeProject.id}__${brief.sectorId}`]: brief,
                    })
                  }
                  onAddPerformanceLog={handleAddPerformanceLog}
                  onScheduleContent={handleScheduleContent}
                  onAutoScheduleAllApproved={handleAutoScheduleAllApproved}
                  onUpdateMetaConfig={handleUpdateMetaConfig}
                  webhookLogs={webhookLogs}
                  autoEngineRunning={autoEngineRunning}
                  lastEngineCheckAt={lastEngineCheckAt}
                  onDispatchWebhook={handleDispatchProjectWebhook}
                  onTriggerAllDueWebhooks={handleTriggerAllDueWebhooks}
                  onDeleteWebhookLog={handleDeleteWebhookLog}
                  onClearProjectWebhookLogs={handleClearProjectWebhookLogs}
                  onNavigateApproval={() => setActiveSection("approval")}
                  onNavigateTrendRadar={() => setActiveSection("trend_radar")}
                />
              )}

              {activeSection === "analytics" && (
                <AnalyticsFeedbackModule
                  key={activeProject.id}
                  activeProject={activeProject}
                  allProjects={projects}
                  projectLogs={projectLogs}
                  allLogs={logs}
                  onAddPerformanceLog={handleAddPerformanceLog}
                  onDeletePerformanceLog={handleDeletePerformanceLog}
                  onRunFeedbackLoop={handleRunFeedbackLoop}
                  runningFeedback={runningFeedback}
                />
              )}

              {activeSection === "competitor_radar" && (
                <CompetitorRadarModule
                  key={activeProject.id}
                  activeProject={activeProject}
                  allProjects={projects}
                  allContents={contents}
                  allLogs={logs}
                  projectCompetitors={projectCompetitors}
                  cachedScanResult={competitorRadarCache[activeProject.id] || null}
                  onCacheScanResult={(res) =>
                    handleCacheCompetitorRadar(activeProject.id, res)
                  }
                  onAddCompetitor={handleAddCompetitor}
                  onSelectProject={(projectId) => setActiveProjectId(projectId)}
                  onLaunchCampaign={(url) => {
                    setPendingCampaignUrl(url);
                    setActiveSection("campaign");
                  }}
                  onNavigate={setActiveSection}
                />
              )}

              {activeSection === "competitors" && (
                <CompetitorsProjectsModule
                  key={activeProject.id}
                  activeProject={activeProject}
                  projectCompetitors={projectCompetitors}
                  onAddCompetitor={handleAddCompetitor}
                  onUpdateCompetitorGap={handleUpdateCompetitorGap}
                  onDeleteCompetitor={handleDeleteCompetitor}
                  onUpdateProjectBrief={handleUpdateProjectBrief}
                  onArchiveProject={handleArchiveProject}
                  onDeleteProject={handleDeleteProject}
                  onExportWorkspaceJson={handleExportWorkspaceJson}
                  onExportProjectContentsCsv={handleExportProjectContentsCsv}
                  onExportProjectPerformanceCsv={handleExportProjectPerformanceCsv}
                  onResetWorkspaceClean={handleResetWorkspaceClean}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* 2-Step New Project Modal with Live URL Inspection */}
      <ProjectWizardModal
        key={effectiveWizardOpen ? `wizard-${pendingOnboardingUrl || "blank"}` : "wizard-closed"}
        open={effectiveWizardOpen}
        initialUrl={pendingOnboardingUrl}
        onClose={() => {
          setWizardOpen(false);
          setPendingOnboardingUrl("");
        }}
        onCreateProject={handleCreateProject}
      />

      {/* Quiet Frosted Editorial Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.18 }}
            className="fixed bottom-6 right-6 z-50 bg-[#111318]/92 backdrop-blur-xl text-white text-xs px-5 py-3.5 rounded-2xl max-w-sm shadow-[0_14px_34px_-8px_rgba(15,23,42,0.35)] border border-white/10"
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
