import type {
  AvoidHashtag,
  HashtagGoal,
  HashtagOptimizationResult,
  HashtagTier,
  SuggestedHashtag,
} from "@/lib/hashtag-service";
import {
  clampStr,
  type CompetitorProfile,
  type ContentFormat,
  type Project,
} from "@/lib/types";

export type {
  AvoidHashtag,
  HashtagGoal,
  HashtagOptimizationResult,
  HashtagTier,
  SuggestedHashtag,
};

/**
 * Sanitizes a user-edited hashtag list strictly to firestore.rules limits
 * (max 25 items, each <= 60 chars, starting with #, no whitespace).
 */
export function sanitizeHashtagList(tags: string[]): string[] {
  const seen = new Set<string>();
  const clean: string[] = [];
  for (const raw of tags) {
    const stripped = raw
      .trim()
      .replace(/\s+/g, "")
      .replace(/^#+/, "")
      .replace(/[^a-zA-Z0-9ğüşıöçĞÜŞİÖÇ_]/g, "");
    if (!stripped) continue;
    const formatted = clampStr(`#${stripped.toLowerCase()}`, 58);
    if (!seen.has(formatted)) {
      seen.add(formatted);
      clean.push(formatted);
    }
    if (clean.length >= 25) break;
  }
  return clean;
}

export async function requestOptimizedHashtags(params: {
  project: Project;
  competitors: CompetitorProfile[];
  postTitle: string;
  postContent: string;
  format: ContentFormat;
  goal: HashtagGoal;
}): Promise<HashtagOptimizationResult> {
  const res = await fetch("/api/ai/generate-hashtags", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      project: {
        name: params.project.name,
        instagramHandle: params.project.instagramHandle,
        category: params.project.category,
        productSummary: params.project.productSummary,
        contentPillars: params.project.contentPillars || "",
        audienceProfile: params.project.audienceProfile,
        designDna: params.project.designDna,
        feedbackSummary: params.project.feedbackSummary,
      },
      competitors: params.competitors.slice(0, 6).map((c) => ({
        brandName: c.brandName,
        handle: c.handle,
        positioning: c.positioning,
        topHookPattern: c.topHookPattern,
        aiGapSummary: c.aiGapSummary || "",
      })),
      postTitle: params.postTitle.trim(),
      postContent: params.postContent.trim(),
      format: params.format,
      goal: params.goal,
    }),
  });

  let payload: Partial<HashtagOptimizationResult> & { error?: string } = {};
  try {
    payload = (await res.json()) as Partial<HashtagOptimizationResult> & {
      error?: string;
    };
  } catch {
    throw new Error("Sunucu yanıtı okunamadı. Lütfen tekrar deneyin.");
  }

  if (!res.ok || !Array.isArray(payload.hashtags)) {
    throw new Error(
      payload.error || "Etiket önerileri oluşturulamadı. Lütfen tekrar deneyin."
    );
  }

  return payload as HashtagOptimizationResult;
}
