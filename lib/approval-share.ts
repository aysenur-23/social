import type {
  ApprovalShareItem,
  ApprovalShareSnapshot,
  ContentItem,
  Project,
} from "./types";
import { clampStr } from "./types";

export function generateUnguessableShareId(): string {
  const bytes = new Uint8Array(15);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  const alphabet = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  let token = "";
  for (const b of bytes) {
    token += alphabet[b % alphabet.length];
  }
  return `shr_${token}`;
}

export function buildApprovalSharePayload(params: {
  ownerId: string;
  project: Project;
  contents: ContentItem[];
  summaryNote?: string;
}): Omit<ApprovalShareSnapshot, "id" | "createdAt"> {
  const { ownerId, project, contents, summaryNote } = params;

  const items: ApprovalShareItem[] = contents.slice(0, 25).map((item) => ({
    id: clampStr(item.id, 64),
    title: clampStr(item.title, 140),
    type: item.type,
    status: item.status,
    hook: clampStr(item.hook, 260),
    caption: clampStr(item.caption, 900),
    hashtags: (item.hashtags || []).slice(0, 15).map((h) => clampStr(h, 40)),
    bestTimeSlot: clampStr(item.bestTimeSlot, 60),
    ...(item.scheduledAt ? { scheduledAt: clampStr(item.scheduledAt, 40) } : {}),
    ...(item.qualityAudit
      ? {
          overallScore: Math.round(item.qualityAudit.overallScore),
          visualScore: Math.round(item.qualityAudit.visualScore),
          textScore: Math.round(item.qualityAudit.textScore),
          readinessLevel: clampStr(item.qualityAudit.readinessLevel, 40),
        }
      : {}),
    openRevisionNotes: (item.revisionNotes || []).slice(0, 8).map((n) => ({
      category: clampStr(n.category, 24),
      priority: clampStr(n.priority, 16),
      note: clampStr(n.note, 260),
      resolved: Boolean(n.resolved),
    })),
  }));

  const rawBrandColor = project.brandColors?.[0] || "#111318";
  const brandColor = /^#[0-9a-fA-F]{3,8}$/.test(rawBrandColor)
    ? rawBrandColor
    : "#111318";

  return {
    ownerId: clampStr(ownerId, 128),
    projectId: clampStr(project.id, 128),
    projectName: clampStr(project.name, 80) || "Proje",
    instagramHandle: clampStr(project.instagramHandle, 60) || "@marka",
    category: clampStr(project.category, 60) || "Genel",
    brandColor,
    ...(summaryNote?.trim() ? { summaryNote: clampStr(summaryNote, 400) } : {}),
    items,
  };
}

export function encodeGuestApprovalSnapshot(
  snapshot: Omit<ApprovalShareSnapshot, "id">
): string {
  const compact = {
    p: snapshot.projectName,
    h: snapshot.instagramHandle,
    c: snapshot.category,
    b: snapshot.brandColor,
    n: snapshot.summaryNote || "",
    d: new Date().toISOString(),
    i: snapshot.items.slice(0, 12).map((item) => ({
      t: item.title,
      f: item.type,
      s: item.status,
      k: item.hook.slice(0, 180),
      cp: item.caption.slice(0, 320),
      ht: item.hashtags.slice(0, 8),
      sl: item.scheduledAt || item.bestTimeSlot,
      sc: item.overallScore,
      vs: item.visualScore,
      ts: item.textScore,
      rl: item.readinessLevel,
      rn: item.openRevisionNotes.slice(0, 4).map((r) => ({
        c: r.category,
        p: r.priority,
        n: r.note.slice(0, 160),
        ok: r.resolved,
      })),
    })),
  };

  const json = JSON.stringify(compact);
  const bytes = new TextEncoder().encode(json);
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function decodeGuestApprovalSnapshot(
  encoded: string
): ApprovalShareSnapshot | null {
  try {
    const normalized = encoded.replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json) as {
      p?: string;
      h?: string;
      c?: string;
      b?: string;
      n?: string;
      d?: string;
      i?: Array<{
        t?: string;
        f?: string;
        s?: string;
        k?: string;
        cp?: string;
        ht?: string[];
        sl?: string;
        sc?: number;
        vs?: number;
        ts?: number;
        rl?: string;
        rn?: Array<{ c?: string; p?: string; n?: string; ok?: boolean }>;
      }>;
    };

    if (!parsed || !Array.isArray(parsed.i)) return null;

    return {
      id: "guest_snapshot",
      ownerId: "preview-guest",
      projectId: "preview-project",
      projectName: String(parsed.p || "Proje"),
      instagramHandle: String(parsed.h || "@marka"),
      category: String(parsed.c || "Genel"),
      brandColor:
        typeof parsed.b === "string" && /^#[0-9a-fA-F]{3,8}$/.test(parsed.b)
          ? parsed.b
          : "#111318",
      summaryNote: parsed.n || undefined,
      createdAt: parsed.d || new Date().toISOString(),
      items: parsed.i.map((item, idx) => ({
        id: `g_${idx}`,
        title: String(item.t || "Taslak"),
        type:
          item.f === "post" || item.f === "carousel" ? item.f : "reels",
        status:
          item.s === "approved" ||
          item.s === "scheduled" ||
          item.s === "published" ||
          item.s === "revision_requested" ||
          item.s === "rejected"
            ? item.s
            : "pending_approval",
        hook: String(item.k || ""),
        caption: String(item.cp || ""),
        hashtags: Array.isArray(item.ht) ? item.ht.map(String) : [],
        bestTimeSlot: String(item.sl || ""),
        overallScore: typeof item.sc === "number" ? item.sc : undefined,
        visualScore: typeof item.vs === "number" ? item.vs : undefined,
        textScore: typeof item.ts === "number" ? item.ts : undefined,
        readinessLevel: item.rl ? String(item.rl) : undefined,
        openRevisionNotes: Array.isArray(item.rn)
          ? item.rn.map((r) => ({
              category: String(r.c || "general"),
              priority: String(r.p || "medium"),
              note: String(r.n || ""),
              resolved: Boolean(r.ok),
            }))
          : [],
      })),
    };
  } catch {
    return null;
  }
}
