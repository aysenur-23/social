import { NextRequest, NextResponse } from "next/server";
import crypto from "node:crypto";
import dns from "node:dns/promises";
import net from "node:net";
import type { WebhookErrorCategory, WebhookTriggerType } from "@/lib/types";

function isBlockedIpv4(ip: string): boolean {
  const parts = ip.split(".").map((n) => Number(n));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true; // link-local & cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  if (a >= 224) return true; // multicast & reserved
  return false;
}

function isBlockedIp(rawIp: string): boolean {
  const ip = rawIp.trim().toLowerCase().replace(/^\[|\]$/g, "");
  const version = net.isIP(ip);
  if (version === 4) {
    return isBlockedIpv4(ip);
  }
  if (version === 6) {
    if (ip === "::1" || ip === "::" || ip.startsWith("fc") || ip.startsWith("fd")) {
      return true;
    }
    if (
      ip.startsWith("fe8") ||
      ip.startsWith("fe9") ||
      ip.startsWith("fea") ||
      ip.startsWith("feb")
    ) {
      return true;
    }
    const mappedV4 = ip.match(/::ffff:(\d+\.\d+\.\d+\.\d+)$/i);
    if (mappedV4) {
      return isBlockedIpv4(mappedV4[1]);
    }
    return false;
  }
  return true;
}

export function maskWebhookUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl.trim());
    const safeSegments = parsed.pathname
      .split("/")
      .map((seg) => {
        if (seg.length > 16) {
          return `${seg.slice(0, 6)}***${seg.slice(-3)}`;
        }
        return seg;
      })
      .join("/");
    const queryTag = parsed.search ? "?***" : "";
    return `${parsed.protocol}//${parsed.host}${safeSegments}${queryTag}`.slice(0, 220);
  } catch {
    return String(rawUrl || "").trim().slice(0, 120) || "(geçersiz-url)";
  }
}

async function validateExternalWebhookUrl(rawUrl: string): Promise<
  | { ok: true; url: URL }
  | { ok: false; reason: string; category: WebhookErrorCategory; retryable: boolean }
> {
  if (!rawUrl || typeof rawUrl !== "string" || rawUrl.trim().length > 400) {
    return {
      ok: false,
      reason: "Geçerli bir Webhook URL adresi girin.",
      category: "validation_error",
      retryable: false,
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return {
      ok: false,
      reason: "Webhook URL biçimi geçersiz.",
      category: "validation_error",
      retryable: false,
    };
  }

  if (parsed.protocol !== "https:") {
    return {
      ok: false,
      reason: "Güvenlik gereği yalnızca HTTPS (https://) Webhook adreslerine izin verilir.",
      category: "validation_error",
      retryable: false,
    };
  }

  if (parsed.username || parsed.password) {
    return {
      ok: false,
      reason: "Webhook URL içinde kullanıcı adı veya parola bulunamaz.",
      category: "validation_error",
      retryable: false,
    };
  }

  const host = parsed.hostname.toLowerCase();
  if (
    !host ||
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host.endsWith(".localdomain") ||
    host === "metadata.google.internal" ||
    host === "metadata"
  ) {
    return {
      ok: false,
      reason: "Yerel ağ veya iç sunucu adreslerine Webhook gönderilemez.",
      category: "ssrf_blocked",
      retryable: false,
    };
  }

  if (net.isIP(host.replace(/^\[|\]$/g, "")) !== 0) {
    if (isBlockedIp(host)) {
      return {
        ok: false,
        reason: "Özel veya yerel IP adreslerine Webhook gönderilemez.",
        category: "ssrf_blocked",
        retryable: false,
      };
    }
    return { ok: true, url: parsed };
  }

  try {
    const records = await dns.lookup(host, { all: true });
    if (!records || records.length === 0) {
      return {
        ok: false,
        reason: "Webhook alan adı çözümlenemedi.",
        category: "dns_error",
        retryable: true,
      };
    }
    for (const rec of records) {
      if (isBlockedIp(rec.address)) {
        return {
          ok: false,
          reason: "Webhook alan adı özel veya iç ağ adresine yönleniyor; istek engellendi.",
          category: "ssrf_blocked",
          retryable: false,
        };
      }
    }
  } catch {
    return {
      ok: false,
      reason: "Webhook alan adı DNS üzerinden doğrulanamadı. Adresi kontrol edin.",
      category: "dns_error",
      retryable: true,
    };
  }

  return { ok: true, url: parsed };
}

function generateDeliveryId(): string {
  return `whd_${crypto.randomBytes(9).toString("base64url")}`;
}

export async function POST(req: NextRequest) {
  const startedAt = Date.now();
  const dispatchedAt = new Date().toISOString();

  let body: Record<string, unknown> = {};
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      {
        delivered: false,
        statusCode: 400,
        durationMs: 0,
        deliveryId: generateDeliveryId(),
        event: "kare_studyo.invalid_request",
        targetUrlMasked: "(boş)",
        errorCategory: "validation_error" satisfies WebhookErrorCategory,
        error: "Geçersiz JSON istek gövdesi.",
        retryable: false,
        dispatchedAt,
      },
      { status: 400 }
    );
  }

  const webhookUrl = typeof body.webhookUrl === "string" ? body.webhookUrl : "";
  const mode =
    body.mode === "test"
      ? "test"
      : body.mode === "auto_scheduled"
        ? "auto_scheduled"
        : "publish";

  const rawTrigger = body.triggerType;
  const triggerType: WebhookTriggerType =
    rawTrigger === "auto_scheduler" ||
    rawTrigger === "manual" ||
    rawTrigger === "retry" ||
    rawTrigger === "test"
      ? rawTrigger
      : mode === "test"
        ? "test"
        : mode === "auto_scheduled"
          ? "auto_scheduler"
          : "manual";

  const attempt = Math.min(10, Math.max(1, Math.round(Number(body.attempt) || 1)));
  const deliveryId =
    typeof body.deliveryId === "string" && /^[a-zA-Z0-9_-]{6,64}$/.test(body.deliveryId)
      ? body.deliveryId
      : generateDeliveryId();

  const eventName =
    mode === "test"
      ? "kare_studyo.webhook_test"
      : mode === "auto_scheduled"
        ? "kare_studyo.scheduled_publish"
        : "kare_studyo.content_publish";

  const targetUrlMasked = maskWebhookUrl(webhookUrl);

  const validation = await validateExternalWebhookUrl(webhookUrl);
  if (!validation.ok) {
    return NextResponse.json(
      {
        delivered: false,
        statusCode: 0,
        durationMs: Date.now() - startedAt,
        deliveryId,
        event: eventName,
        targetUrlMasked,
        errorCategory: validation.category,
        error: validation.reason,
        retryable: validation.retryable,
        dispatchedAt,
      },
      { status: 400 }
    );
  }

  const project =
    body.project && typeof body.project === "object"
      ? (body.project as Record<string, unknown>)
      : {};
  const content =
    body.content && typeof body.content === "object"
      ? (body.content as Record<string, unknown>)
      : null;

  const payload =
    mode === "test"
      ? {
          event: eventName,
          deliveryId,
          triggerType,
          attempt,
          dispatchedAt,
          source: "Kare Stüdyo",
          project: {
            id: String(project.id || "").slice(0, 64),
            name: String(project.name || "").slice(0, 80),
            instagramHandle: String(project.instagramHandle || "").slice(0, 60),
            category: String(project.category || "").slice(0, 60),
            instagramBusinessId: String(project.instagramBusinessId || "").slice(0, 40),
            facebookPageId: String(project.facebookPageId || "").slice(0, 40),
          },
          message: "Kare Stüdyo Webhook bağlantı doğrulama testi.",
        }
      : {
          event: eventName,
          deliveryId,
          triggerType,
          attempt,
          dispatchedAt,
          source: "Kare Stüdyo",
          project: {
            id: String(project.id || "").slice(0, 64),
            name: String(project.name || "").slice(0, 80),
            instagramHandle: String(project.instagramHandle || "").slice(0, 60),
            category: String(project.category || "").slice(0, 60),
            instagramBusinessId: String(project.instagramBusinessId || "").slice(0, 40),
            facebookPageId: String(project.facebookPageId || "").slice(0, 40),
          },
          content: content
            ? {
                id: String(content.id || "").slice(0, 64),
                type: String(content.type || "reels").slice(0, 20),
                status: String(content.status || "scheduled").slice(0, 30),
                title: String(content.title || "").slice(0, 140),
                hook: String(content.hook || "").slice(0, 300),
                caption: String(content.caption || "").slice(0, 2400),
                hashtags: Array.isArray(content.hashtags)
                  ? content.hashtags
                      .filter((h: unknown): h is string => typeof h === "string")
                      .slice(0, 25)
                  : [],
                scheduledAt: String(content.scheduledAt || "").slice(0, 40),
                bestTimeSlot: String(content.bestTimeSlot || "").slice(0, 60),
                voiceScript: String(content.voiceScript || "").slice(0, 2400),
                scenes: Array.isArray(content.scenes)
                  ? content.scenes.slice(0, 10).map((s: Record<string, unknown>) => ({
                      sceneNumber: Number(s?.sceneNumber) || 1,
                      durationSec: Number(s?.durationSec) || 3,
                      shotType: String(s?.shotType || "").slice(0, 80),
                      onScreenText: String(s?.onScreenText || "").slice(0, 200),
                      voiceoverLine: String(s?.voiceoverLine || "").slice(0, 400),
                    }))
                  : [],
              }
            : null,
        };

  try {
    const response = await fetch(validation.url.toString(), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "User-Agent": "KareStudyo-Webhook/1.0",
        "X-KareStudyo-Event": eventName,
        "X-KareStudyo-Delivery-Id": deliveryId,
        "X-KareStudyo-Trigger": triggerType,
        "X-KareStudyo-Attempt": String(attempt),
      },
      body: JSON.stringify(payload),
      redirect: "manual",
      signal: AbortSignal.timeout(10000),
    });

    const durationMs = Date.now() - startedAt;
    const rawText = await response.text().catch(() => "");
    const responseSnippet = rawText.trim().slice(0, 320);

    if (response.status >= 300 && response.status < 400) {
      return NextResponse.json(
        {
          delivered: false,
          statusCode: response.status,
          durationMs,
          deliveryId,
          event: eventName,
          targetUrlMasked,
          errorCategory: "redirect_blocked" satisfies WebhookErrorCategory,
          error:
            "Webhook adresi yönlendirme (3xx) döndürdü. Güvenlik nedeniyle nihai hedef HTTPS adresini doğrudan girin.",
          responseSnippet,
          retryable: false,
          dispatchedAt,
        },
        { status: 502 }
      );
    }

    if (response.ok) {
      return NextResponse.json({
        delivered: true,
        statusCode: response.status,
        durationMs,
        deliveryId,
        event: eventName,
        targetUrlMasked,
        errorCategory: "none" satisfies WebhookErrorCategory,
        error: "",
        responseSnippet,
        retryable: false,
        dispatchedAt,
      });
    }

    const is5xx = response.status >= 500;
    const isRateLimit = response.status === 429;
    const errorCategory: WebhookErrorCategory = is5xx ? "http_5xx" : "http_4xx";
    const errorMessage = isRateLimit
      ? `Hedef sunucu hız sınırına ulaştı (HTTP 429). Otomatik yeniden deneme önerilir.`
      : is5xx
        ? `Hedef platform sunucu hatası döndürdü (HTTP ${response.status}).`
        : `Hedef platform isteği reddetti (HTTP ${response.status}). Webhook URL veya kimlik doğrulamasını kontrol edin.`;

    return NextResponse.json({
      delivered: false,
      statusCode: response.status,
      durationMs,
      deliveryId,
      event: eventName,
      targetUrlMasked,
      errorCategory,
      error: errorMessage,
      responseSnippet,
      retryable: is5xx || isRateLimit,
      dispatchedAt,
    });
  } catch (err) {
    const durationMs = Date.now() - startedAt;
    const isTimeout = err instanceof Error && err.name === "TimeoutError";
    const errorCategory: WebhookErrorCategory = isTimeout ? "timeout" : "network_error";
    const errorMessage = isTimeout
      ? "Webhook sunucusu 10 saniye içinde yanıt vermedi (zaman aşımı)."
      : err instanceof Error
        ? `Webhook bağlantısı kurulamadı: ${err.message}`
        : "Webhook isteği sırasında beklenmeyen bir ağ hatası oluştu.";

    return NextResponse.json(
      {
        delivered: false,
        statusCode: 0,
        durationMs,
        deliveryId,
        event: eventName,
        targetUrlMasked,
        errorCategory,
        error: errorMessage,
        responseSnippet: "",
        retryable: true,
        dispatchedAt,
      },
      { status: 502 }
    );
  }
}
