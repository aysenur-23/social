import type {
  ContentItem,
  Project,
  WebhookDeliveryLog,
  WebhookErrorCategory,
  WebhookTriggerType,
} from "./types";
import { clampNum, clampStr } from "./types";

export const WEBHOOK_ERROR_CATEGORY_LABELS: Record<
  WebhookErrorCategory,
  { label: string; hint: string }
> = {
  none: {
    label: "Başarılı",
    hint: "Hedef platform veriyi hatasız kabul etti.",
  },
  validation_error: {
    label: "URL / Biçim Hatası",
    hint: "Geçerli bir https:// Webhook adresi tanımlayın.",
  },
  ssrf_blocked: {
    label: "Güvenlik Engeli",
    hint: "Yerel ağ veya özel IP adreslerine dış Webhook gönderilemez.",
  },
  dns_error: {
    label: "Alan Adı (DNS) Hatası",
    hint: "Webhook alan adı çözümlenemedi; adresi ve bağlantıyı kontrol edin.",
  },
  timeout: {
    label: "Zaman Aşımı (10 sn)",
    hint: "Hedef sunucu 10 saniye içinde yanıt vermedi; yeniden denenebilir.",
  },
  redirect_blocked: {
    label: "Yönlendirme Engeli (3xx)",
    hint: "Yönlendirmesiz nihai HTTPS Webhook uç noktasını doğrudan girin.",
  },
  http_4xx: {
    label: "İstemci / Yetki Hatası (4xx)",
    hint: "Hedef platform isteği reddetti; Webhook yolunu veya yetkisini kontrol edin.",
  },
  http_5xx: {
    label: "Hedef Sunucu Hatası (5xx)",
    hint: "Dış platform geçici sunucu hatası verdi; otomatik/manuel yeniden denenebilir.",
  },
  network_error: {
    label: "Ağ Bağlantı Hatası",
    hint: "Sunucuya ulaşılamadı; uç nokta aktifliğini kontrol edip yeniden deneyin.",
  },
};

export const WEBHOOK_TRIGGER_TYPE_LABELS: Record<WebhookTriggerType, string> = {
  auto_scheduler: "Otomatik Takvim",
  manual: "Manuel Yayın",
  retry: "Yeniden Deneme",
  test: "Bağlantı Testi",
};

export function parseScheduledTimestampMs(scheduledAt?: string): number | null {
  if (!scheduledAt || typeof scheduledAt !== "string") return null;
  const trimmed = scheduledAt.trim();
  if (!trimmed) return null;
  const parsed = new Date(trimmed).getTime();
  return Number.isFinite(parsed) ? parsed : null;
}

export function isScheduledItemDue(item: ContentItem, nowMs = Date.now()): boolean {
  if (item.status !== "scheduled") return false;
  const ts = parseScheduledTimestampMs(item.scheduledAt);
  if (ts === null) return false;
  return ts <= nowMs;
}

export function getScheduledItemsSummary(
  contents: ContentItem[],
  projects: Project[],
  nowMs = Date.now()
) {
  const projectMap = new Map(projects.map((p) => [p.id, p]));
  const scheduled = contents.filter((c) => c.status === "scheduled" && Boolean(c.scheduledAt?.trim()));
  const due = scheduled.filter((c) => isScheduledItemDue(c, nowMs));
  const upcoming = scheduled
    .filter((c) => !isScheduledItemDue(c, nowMs))
    .sort((a, b) => {
      const ta = parseScheduledTimestampMs(a.scheduledAt) ?? Number.MAX_SAFE_INTEGER;
      const tb = parseScheduledTimestampMs(b.scheduledAt) ?? Number.MAX_SAFE_INTEGER;
      return ta - tb;
    });

  const dueReady = due.filter((c) => {
    const p = projectMap.get(c.projectId);
    return Boolean(p?.metaConfig.webhookUrl?.trim());
  });

  return {
    totalScheduled: scheduled.length,
    dueItems: due,
    dueReadyItems: dueReady,
    upcomingItems: upcoming,
  };
}

export function maskUrlClientSide(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl.trim());
    const safeSegments = parsed.pathname
      .split("/")
      .map((seg) => (seg.length > 16 ? `${seg.slice(0, 6)}***${seg.slice(-3)}` : seg))
      .join("/");
    const queryTag = parsed.search ? "?***" : "";
    return `${parsed.protocol}//${parsed.host}${safeSegments}${queryTag}`.slice(0, 220);
  } catch {
    return clampStr(rawUrl, 120) || "(tanımsız-url)";
  }
}

export interface DispatchWebhookParams {
  webhookUrl: string;
  mode: "test" | "publish" | "auto_scheduled";
  triggerType: WebhookTriggerType;
  project: Project;
  item?: ContentItem | null;
  attempt?: number;
  maxAttempts?: number;
  deliveryId?: string;
}

export interface DispatchWebhookOutcome {
  ok: boolean;
  message: string;
  detail?: string;
  retryable: boolean;
  logDraft: Omit<WebhookDeliveryLog, "id" | "ownerId" | "createdAt">;
}

export async function dispatchWebhookRequest(
  params: DispatchWebhookParams
): Promise<DispatchWebhookOutcome> {
  const {
    webhookUrl,
    mode,
    triggerType,
    project,
    item = null,
    attempt = 1,
    maxAttempts = 1,
    deliveryId,
  } = params;

  const cleanAttempt = clampNum(Math.round(attempt), 1, 10);
  const cleanMaxAttempts = clampNum(Math.round(Math.max(maxAttempts, cleanAttempt)), 1, 10);
  const startedAt = Date.now();
  const fallbackEvent =
    mode === "test"
      ? "kare_studyo.webhook_test"
      : mode === "auto_scheduled"
        ? "kare_studyo.scheduled_publish"
        : "kare_studyo.content_publish";
  const fallbackDeliveryId =
    deliveryId || `whd_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

  try {
    const res = await fetch("/api/publish/webhook", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        webhookUrl,
        mode,
        triggerType,
        attempt: cleanAttempt,
        deliveryId: fallbackDeliveryId,
        project: {
          id: project.id,
          name: project.name,
          instagramHandle: project.instagramHandle,
          category: project.category,
          instagramBusinessId: project.metaConfig.instagramBusinessId,
          facebookPageId: project.metaConfig.facebookPageId,
        },
        content: item
          ? {
              id: item.id,
              type: item.type,
              status: item.status,
              title: item.title,
              hook: item.hook,
              caption: item.caption,
              hashtags: item.hashtags,
              scheduledAt: item.scheduledAt,
              bestTimeSlot: item.bestTimeSlot,
              voiceScript: item.voiceScript,
              scenes: item.scenes,
            }
          : null,
      }),
    });

    const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    const delivered = Boolean(res.ok && json.delivered);
    const httpStatus = clampNum(
      Number.isFinite(Number(json.statusCode)) ? Number(json.statusCode) : res.status,
      0,
      599
    );
    const durationMs = clampNum(
      Number.isFinite(Number(json.durationMs))
        ? Number(json.durationMs)
        : Date.now() - startedAt,
      0,
      120000
    );
    const rawCat = String(json.errorCategory || (delivered ? "none" : "network_error"));
    const errorCategory: WebhookErrorCategory =
      rawCat in WEBHOOK_ERROR_CATEGORY_LABELS
        ? (rawCat as WebhookErrorCategory)
        : delivered
          ? "none"
          : "network_error";
    const retryable = Boolean(json.retryable);
    const responseSnippet = clampStr(
      typeof json.responseSnippet === "string" ? json.responseSnippet : "",
      400
    );
    const errorMessage = delivered
      ? ""
      : clampStr(
          typeof json.error === "string" && json.error.trim()
            ? json.error
            : `Webhook isteği başarısız oldu (HTTP ${httpStatus}).`,
          500
        );

    const logDraft: Omit<WebhookDeliveryLog, "id" | "ownerId" | "createdAt"> = {
      projectId: clampStr(project.id, 128),
      ...(item?.id ? { contentId: clampStr(item.id, 128) } : {}),
      contentTitle: clampStr(
        item?.title ||
          (mode === "test" ? `Webhook Testi — ${project.name}` : project.name),
        140
      ),
      ...(item?.scheduledAt ? { scheduledAt: clampStr(item.scheduledAt, 40) } : {}),
      triggerType,
      event: clampStr(
        typeof json.event === "string" && json.event ? json.event : fallbackEvent,
        80
      ),
      deliveryId: clampStr(
        typeof json.deliveryId === "string" && json.deliveryId.length >= 4
          ? json.deliveryId
          : fallbackDeliveryId,
        80
      ),
      targetUrlMasked: clampStr(
        typeof json.targetUrlMasked === "string" && json.targetUrlMasked
          ? json.targetUrlMasked
          : maskUrlClientSide(webhookUrl),
        240
      ),
      status: delivered ? "success" : "failed",
      httpStatus,
      durationMs,
      attempt: cleanAttempt,
      maxAttempts: cleanMaxAttempts,
      retryable,
      errorCategory,
      ...(errorMessage ? { errorMessage } : {}),
      ...(responseSnippet ? { responseSnippet } : {}),
      triggeredAt: clampStr(
        typeof json.dispatchedAt === "string" && json.dispatchedAt
          ? json.dispatchedAt
          : new Date().toISOString(),
        40
      ),
    };

    const message = delivered
      ? mode === "test"
        ? `Webhook bağlantı testi başarılı (HTTP ${httpStatus} · ${durationMs} ms).`
        : `“${item?.title || "İçerik"}” dış platforma iletildi (HTTP ${httpStatus} · ${durationMs} ms).`
      : errorMessage;

    return {
      ok: delivered,
      message,
      detail: responseSnippet || undefined,
      retryable,
      logDraft,
    };
  } catch (err) {
    const durationMs = clampNum(Date.now() - startedAt, 0, 120000);
    const errorMessage = clampStr(
      err instanceof Error
        ? `İstemci-sunucu iletişim hatası: ${err.message}`
        : "Webhook sunucusuna erişilemedi.",
      500
    );

    const logDraft: Omit<WebhookDeliveryLog, "id" | "ownerId" | "createdAt"> = {
      projectId: clampStr(project.id, 128),
      ...(item?.id ? { contentId: clampStr(item.id, 128) } : {}),
      contentTitle: clampStr(
        item?.title ||
          (mode === "test" ? `Webhook Testi — ${project.name}` : project.name),
        140
      ),
      ...(item?.scheduledAt ? { scheduledAt: clampStr(item.scheduledAt, 40) } : {}),
      triggerType,
      event: fallbackEvent,
      deliveryId: clampStr(fallbackDeliveryId, 80),
      targetUrlMasked: clampStr(maskUrlClientSide(webhookUrl), 240),
      status: "failed",
      httpStatus: 0,
      durationMs,
      attempt: cleanAttempt,
      maxAttempts: cleanMaxAttempts,
      retryable: true,
      errorCategory: "network_error",
      errorMessage,
      triggeredAt: new Date().toISOString(),
    };

    return {
      ok: false,
      message: errorMessage,
      retryable: true,
      logDraft,
    };
  }
}

export function exportWebhookLogsCsv(
  logs: WebhookDeliveryLog[],
  projectName: string
): void {
  const escapeCsv = (val: unknown) => {
    const str = String(val ?? "");
    if (/[",\n\r;]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const headers = [
    "Tetiklenme Zamanı",
    "Durum",
    "Tetikleyici",
    "İçerik Başlığı",
    "Planlı Tarih",
    "HTTP Kodu",
    "Süre (ms)",
    "Deneme",
    "Hata Kategorisi",
    "Hata Mesajı",
    "Hedef URL (Maskeli)",
    "Teslimat ID",
    "Sunucu Yanıt Özeti",
  ];

  const rows = logs.map((l) => [
    l.triggeredAt,
    l.status === "success" ? "Başarılı" : "Hata",
    WEBHOOK_TRIGGER_TYPE_LABELS[l.triggerType] || l.triggerType,
    l.contentTitle,
    l.scheduledAt || "-",
    l.httpStatus,
    l.durationMs,
    `${l.attempt}/${l.maxAttempts}`,
    WEBHOOK_ERROR_CATEGORY_LABELS[l.errorCategory]?.label || l.errorCategory,
    l.errorMessage || "",
    l.targetUrlMasked,
    l.deliveryId,
    l.responseSnippet || "",
  ]);

  const csv = [headers, ...rows].map((r) => r.map(escapeCsv).join(",")).join("\n");
  const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const slug = projectName
    .toLowerCase()
    .replace(/[^a-z0-9ğüşıöç]+/gi, "_")
    .slice(0, 28);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${slug || "kare_studyo"}_webhook_loglari.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1200);
}
