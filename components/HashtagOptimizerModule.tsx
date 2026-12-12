"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckSquare,
  Compass,
  Copy,
  Hash,
  Loader2,
  Plus,
  Save,
  Sparkles,
  Square,
  TrendingUp,
  X,
} from "lucide-react";
import {
  requestOptimizedHashtags,
  sanitizeHashtagList,
  type HashtagGoal,
  type HashtagOptimizationResult,
  type HashtagTier,
} from "@/lib/services/hashtag-client";
import type {
  CompetitorProfile,
  ContentFormat,
  ContentItem,
  Project,
} from "@/lib/types";

interface HashtagOptimizerModuleProps {
  activeProject: Project;
  projectContents: ContentItem[];
  projectCompetitors: CompetitorProfile[];
  onUpdateContentHashtags: (contentId: string, hashtags: string[]) => Promise<void>;
}

const GOAL_OPTIONS: { key: HashtagGoal; label: string }[] = [
  { key: "discovery", label: "Keşfet Erişimi ve Yeni Takipçi" },
  { key: "saves_niche", label: "Kaydetme ve Niş Arama Görünürlüğü" },
  { key: "conversion", label: "Dönüşüm, Demo ve Site Trafiği" },
  { key: "brand_authority", label: "Marka Otoritesi ve Bilinirlik" },
];

const TIER_META: Record<HashtagTier, { label: string; shortLabel: string }> = {
  brand_dna: { label: "Marka DNA & Kimlik", shortLabel: "Marka DNA" },
  trending: { label: "Güncel Trend & Keşfet", shortLabel: "Güncel Trend" },
  competitor_gap: { label: "Rakip Fırsat & Niş", shortLabel: "Rakip Fırsatı" },
  community_intent: { label: "Hedef Kitle & Niyet", shortLabel: "Hedef Kitle" },
};

const FORMAT_OPTIONS: { key: ContentFormat; label: string }[] = [
  { key: "reels", label: "Reels" },
  { key: "carousel", label: "Karusel" },
  { key: "post", label: "Gönderi" },
];

export default function HashtagOptimizerModule({
  activeProject,
  projectContents,
  projectCompetitors,
  onUpdateContentHashtags,
}: HashtagOptimizerModuleProps) {
  const firstDraft = projectContents[0] || null;

  const [selectedDraftId, setSelectedDraftId] = useState<string>(
    firstDraft?.id || "__custom__"
  );
  const [postTitle, setPostTitle] = useState<string>(firstDraft?.title || "");
  const [postContent, setPostContent] = useState<string>(
    firstDraft
      ? [firstDraft.hook, firstDraft.caption].filter(Boolean).join("\n")
      : ""
  );
  const [format, setFormat] = useState<ContentFormat>(
    firstDraft?.type || "reels"
  );
  const [goal, setGoal] = useState<HashtagGoal>("discovery");

  const [tierFilter, setTierFilter] = useState<"all" | HashtagTier>("all");
  const [customTagInput, setCustomTagInput] = useState("");
  const [selectedTags, setSelectedTags] = useState<string[]>(
    firstDraft?.hashtags?.length ? firstDraft.hashtags : []
  );

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [result, setResult] = useState<HashtagOptimizationResult | null>(null);

  const selectedDraft = useMemo(
    () =>
      selectedDraftId === "__custom__"
        ? null
        : projectContents.find((c) => c.id === selectedDraftId) || null,
    [projectContents, selectedDraftId]
  );

  const handleSelectDraft = (draftId: string) => {
    setSelectedDraftId(draftId);
    setError(null);
    setNotice(null);
    if (draftId === "__custom__") {
      setPostTitle("");
      setPostContent("");
      setFormat("reels");
      setSelectedTags([]);
      return;
    }
    const found = projectContents.find((c) => c.id === draftId);
    if (found) {
      setPostTitle(found.title);
      setPostContent([found.hook, found.caption].filter(Boolean).join("\n"));
      setFormat(found.type);
      setSelectedTags(found.hashtags || []);
    }
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!postTitle.trim() && !postContent.trim()) {
      setError("Lütfen bir paylaşım seçin veya başlık/konu özeti girin.");
      return;
    }

    setLoading(true);
    setError(null);
    setNotice(null);

    try {
      const data = await requestOptimizedHashtags({
        project: activeProject,
        competitors: projectCompetitors,
        postTitle,
        postContent,
        format,
        goal,
      });

      setResult(data);
      setTierFilter("all");
      const recommendedTags = data.hashtags
        .filter((h) => h.recommended)
        .map((h) => h.tag);
      setSelectedTags(
        sanitizeHashtagList(
          recommendedTags.length > 0
            ? recommendedTags
            : data.hashtags.slice(0, data.recommendedCount).map((h) => h.tag)
        )
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Etiket önerileri alınırken bir hata oluştu."
      );
    } finally {
      setLoading(false);
    }
  };

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) => {
      if (prev.includes(tag)) {
        return prev.filter((t) => t !== tag);
      }
      if (prev.length >= 25) return prev;
      return sanitizeHashtagList([...prev, tag]);
    });
  };

  const handleAddCustomTag = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = sanitizeHashtagList([customTagInput]);
    if (cleaned.length === 0) return;
    setSelectedTags((prev) => sanitizeHashtagList([...prev, ...cleaned]));
    setCustomTagInput("");
  };

  const handleApplyRecommendedPreset = () => {
    if (!result) return;
    const rec = result.hashtags
      .filter((h) => h.recommended)
      .map((h) => h.tag);
    setSelectedTags(
      sanitizeHashtagList(
        rec.length > 0 ? rec : result.hashtags.slice(0, result.recommendedCount).map((h) => h.tag)
      )
    );
  };

  const handleSelectAllSuggested = () => {
    if (!result) return;
    setSelectedTags(sanitizeHashtagList(result.hashtags.map((h) => h.tag)));
  };

  const handleCopyTags = () => {
    if (selectedTags.length === 0) return;
    navigator.clipboard?.writeText(selectedTags.join(" "));
    setNotice(`${selectedTags.length} etiket panoya kopyalandı.`);
  };

  const handleSaveToDraft = async () => {
    if (!selectedDraft) return;
    if (selectedDraft.status === "published") {
      setError("Yayındaki paylaşımların etiketleri değiştirilemez; yeni bir taslak seçin.");
      return;
    }
    const clean = sanitizeHashtagList(selectedTags);
    if (clean.length === 0) {
      setError("Taslağa kaydetmek için en az bir etiket seçin.");
      return;
    }
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await onUpdateContentHashtags(selectedDraft.id, clean);
      setNotice(
        `"${selectedDraft.title}" taslağının etiket seti (${clean.length} etiket) güncellendi.`
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Etiketler taslağa kaydedilemedi."
      );
    } finally {
      setSaving(false);
    }
  };

  const visibleHashtags = useMemo(() => {
    if (!result) return [];
    if (tierFilter === "all") return result.hashtags;
    return result.hashtags.filter((h) => h.tier === tierFilter);
  }, [result, tierFilter]);

  const tierCounts = useMemo(() => {
    const counts: Record<HashtagTier, number> = {
      brand_dna: 0,
      trending: 0,
      competitor_gap: 0,
      community_intent: 0,
    };
    if (!result) return counts;
    for (const h of result.hashtags) {
      counts[h.tier] += 1;
    }
    return counts;
  }, [result]);

  return (
    <div className="space-y-10">
      {/* Editorial Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-900/[0.07]">
        <div className="space-y-1">
          <p className="text-[11px] font-mono text-[#64748B]">
            {activeProject.name} · {activeProject.category} ·{" "}
            {projectCompetitors.length} Rakip Profili · Güncel Trend Analizi
          </p>
          <h1 className="font-display text-3xl sm:text-[40px] font-normal tracking-[-0.025em] leading-[1.08] text-[#111318]">
            Özel Etiket (Hashtag) Stratejisi
          </h1>
          <p className="text-sm text-[#525866] max-w-2xl">
            Projenizin Marka DNA&apos;sını, güncel Instagram arama trendlerini ve takip
            ettiğiniz rakiplerin boş bıraktığı niş alanları birleştirerek her paylaşım için
            yüksek etkileşimli etiket setleri oluşturun.
          </p>
        </div>
      </div>

      {/* Input & Post Selection Panel */}
      <section
        aria-label="Etiket analizi paylaşım bilgileri"
        className="studio-glass rounded-3xl overflow-hidden"
      >
        <form onSubmit={handleGenerate} className="p-5 sm:p-6 space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
            {/* Existing Draft Selector */}
            <div className="lg:col-span-5 space-y-1.5">
              <label
                htmlFor="hashtag-draft-select"
                className="block text-xs font-medium text-[#111318]"
              >
                Proje Taslağı Seç veya Özel Metin Gir
              </label>
              <select
                id="hashtag-draft-select"
                value={selectedDraftId}
                onChange={(e) => handleSelectDraft(e.target.value)}
                className="w-full bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg px-3 py-2.5 text-xs text-[#111318] focus:outline-none focus:border-[#09090B]"
              >
                <option value="__custom__">
                  + Yeni / Özel Paylaşım Konusu Gir
                </option>
                {projectContents.map((item) => (
                  <option key={item.id} value={item.id}>
                    [{item.type.toUpperCase()}] {item.title} (
                    {item.hashtags?.length || 0} etiket)
                  </option>
                ))}
              </select>
            </div>

            {/* Format Segmented Control */}
            <div className="lg:col-span-3 space-y-1.5">
              <span className="block text-xs font-medium text-[#111318]">
                Paylaşım Formatı
              </span>
              <div
                role="group"
                aria-label="Paylaşım formatı"
                className="grid grid-cols-3 gap-1 p-1 bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg"
              >
                {FORMAT_OPTIONS.map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setFormat(opt.key)}
                    className={`py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      format === opt.key
                        ? "bg-[#09090B] text-white"
                        : "text-[#525866] hover:text-[#111318]"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Goal Selector */}
            <div className="lg:col-span-4 space-y-1.5">
              <label
                htmlFor="hashtag-goal-select"
                className="block text-xs font-medium text-[#111318]"
              >
                Etkileşim Hedefi
              </label>
              <select
                id="hashtag-goal-select"
                value={goal}
                onChange={(e) => setGoal(e.target.value as HashtagGoal)}
                className="w-full bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg px-3 py-2.5 text-xs text-[#111318] focus:outline-none focus:border-[#09090B]"
              >
                {GOAL_OPTIONS.map((g) => (
                  <option key={g.key} value={g.key}>
                    {g.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-4 border-t border-slate-900/[0.07]">
            <div className="lg:col-span-5 space-y-1.5">
              <label
                htmlFor="hashtag-post-title"
                className="block text-xs font-medium text-[#111318]"
              >
                Paylaşım Başlığı / Ana Konusu
              </label>
              <input
                id="hashtag-post-title"
                type="text"
                value={postTitle}
                onChange={(e) => setPostTitle(e.target.value)}
                maxLength={160}
                placeholder="Örn. 10 saniyede ürün fotoğrafından doğal Reels oluşturma"
                className="w-full bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg px-3 py-2 text-xs text-[#111318] placeholder:text-[#64748B] focus:outline-none focus:border-[#09090B]"
              />
            </div>

            <div className="lg:col-span-5 space-y-1.5">
              <label
                htmlFor="hashtag-post-content"
                className="block text-xs font-medium text-[#111318]"
              >
                Kanca ve Açıklama Özeti
              </label>
              <input
                id="hashtag-post-content"
                type="text"
                value={postContent}
                onChange={(e) => setPostContent(e.target.value)}
                maxLength={1200}
                placeholder="Paylaşımın ana mesajı, hedef kitle ağrı noktası veya teklifi..."
                className="w-full bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg px-3 py-2 text-xs text-[#111318] placeholder:text-[#64748B] focus:outline-none focus:border-[#09090B]"
              />
            </div>

            <div className="lg:col-span-2 flex items-end">
              <button
                type="submit"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#111318] text-white rounded-xl shadow-[0_6px_16px_-6px_rgba(15,23,42,0.3)] hover:bg-[#1E1E22] disabled:opacity-60 transition-colors whitespace-nowrap"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Taranıyor...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Etiket Üret</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </form>

        {/* Context Injection Bar */}
        <div className="px-5 sm:px-6 py-3 bg-[#F8F9FA] border-t border-slate-900/[0.07] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#525866]">
          <span>
            Marka DNA:{" "}
            <strong className="font-medium text-[#111318]">
              {activeProject.audienceProfile.segment}
            </strong>{" "}
            · Kazanan kanca:{" "}
            <span className="font-mono text-[#111318]">
              {activeProject.feedbackSummary.winningHookType}
            </span>
          </span>
          <span className="font-mono text-[#64748B]">
            Canlı Google Arama Trendleri ·{" "}
            {projectCompetitors.length > 0
              ? `${projectCompetitors.length} kayıtlı rakip baz alınıyor`
              : "Sektör rakipleri taranıyor"}
          </span>
        </div>
      </section>

      {error && (
        <div className="px-5 py-3.5 bg-[#FEF2F2] border border-[#FECACA] rounded-xl text-xs text-[#991B1B]">
          {error}
        </div>
      )}

      {notice && (
        <div className="px-5 py-3.5 studio-glass rounded-3xl flex items-center gap-2 text-xs text-[#15803D]">
          <Check className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Loading Skeleton */}
      {loading && (
        <section
          aria-busy="true"
          className="studio-glass rounded-3xl p-6 space-y-4"
        >
          <div className="flex items-center gap-3">
            <Loader2 className="w-4 h-4 animate-spin text-[#111318]" />
            <div>
              <p className="text-sm font-medium text-[#111318]">
                Marka DNA, güncel trendler ve rakip etiket boşlukları analiz ediliyor...
              </p>
              <p className="text-xs text-[#64748B]">
                4 katmanlı etkileşim karması ve kaçınılması gereken spam etiketler hazırlanıyor.
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-slate-900/[0.07]">
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-14 bg-[#F8F9FA] rounded-lg animate-pulse"
              />
            ))}
          </div>
        </section>
      )}

      {/* Main Split Workspace: Left 7 cols Suggested Matrix, Right 5 cols Live Composer & Brief */}
      {!loading && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Left 7 cols: 4-Tier Hashtag Matrix OR Empty Guidance */}
          <section
            aria-label="Önerilen etiket katmanları"
            className="xl:col-span-7 studio-glass rounded-3xl overflow-hidden"
          >
            {!result ? (
              <div className="p-8 space-y-5">
                <div className="space-y-2">
                  <p className="text-[11px] font-mono text-[#64748B]">
                    4 Katmanlı Etiket Mimarisi
                  </p>
                  <h2 className="font-display text-2xl font-normal text-[#111318]">
                    Spam yerine arama niyeti ve rakip boşluğu odaklı etiketler
                  </h2>
                  <p className="text-xs text-[#525866] leading-relaxed">
                    Yukarıdan bir proje taslağı seçip <strong>Etiket Üret</strong>{" "}
                    butonuna bastığınızda sistem güncel trendleri tarar ve aşağıdaki 4
                    katmanda 16–20 özel etiket sunar.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:gap-4 pt-3 border-t border-slate-900/[0.07] text-xs">
                  <div className="py-2 sm:py-0 space-y-1">
                    <p className="font-mono text-[11px] text-[#64748B]">
                      01 · Marka DNA
                    </p>
                    <p className="text-[#111318] font-medium">
                      Kategori & Konumlandırma Etiketleri
                    </p>
                    <p className="text-[#525866]">
                      Hesabınızı doğru niş kümeye bağlar ve marka aramalarını güçlendirir.
                    </p>
                  </div>
                  <div className="py-2 sm:py-0 space-y-1">
                    <p className="font-mono text-[11px] text-[#64748B]">
                      02 · Güncel Trend
                    </p>
                    <p className="text-[#111318] font-medium">
                      Yükselen Keşfet Anahtar Kelimeleri
                    </p>
                    <p className="text-[#525866]">
                      Canlı web ve sosyal medya arama eğilimlerine göre taze etiketler seçer.
                    </p>
                  </div>
                  <div className="py-2 sm:py-0 space-y-1">
                    <p className="font-mono text-[11px] text-[#64748B]">
                      03 · Rakip Fırsatı
                    </p>
                    <p className="text-[#111318] font-medium">
                      Düşük/Orta Rekabetli Boşluklar
                    </p>
                    <p className="text-[#525866]">
                      Rakiplerin aşırı doyurduğu etiketler yerine hızlı üst sıralama alanları bulur.
                    </p>
                  </div>
                  <div className="py-2 sm:py-0 space-y-1">
                    <p className="font-mono text-[11px] text-[#64748B]">
                      04 · Hedef Kitle
                    </p>
                    <p className="text-[#111318] font-medium">
                      Problem & Dönüşüm Niyeti
                    </p>
                    <p className="text-[#525866]">
                      Ürününüzün çözdüğü soruna aktif çözüm arayan kullanıcıları yakalar.
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <>
                {/* Strategy Summary + Tier Filter Bar */}
                <div className="p-5 border-b border-slate-900/[0.07] space-y-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[#64748B]">
                      <span>
                        {result.hashtags.length} Aday Etiket · İdeal Karma:{" "}
                        <strong className="text-[#111318] tabular-nums">
                          {result.recommendedCount} etiket
                        </strong>
                      </span>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={handleApplyRecommendedPreset}
                          className="text-[#111318] hover:underline font-sans font-medium whitespace-nowrap"
                        >
                          Önerilen Karma
                        </button>
                        <button
                          type="button"
                          onClick={handleSelectAllSuggested}
                          className="text-[#525866] hover:text-[#111318] font-sans whitespace-nowrap"
                        >
                          Tümünü Seç
                        </button>
                      </div>
                    </div>
                    <p className="text-xs text-[#111318] leading-relaxed">
                      {result.strategySummary}
                    </p>
                  </div>

                  {/* Interactive Tier Filter Segmented Control */}
                  <div
                    role="group"
                    aria-label="Etiket katmanı filtresi"
                    className="flex flex-wrap items-center gap-1 p-1 bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg"
                  >
                    <button
                      type="button"
                      onClick={() => setTierFilter("all")}
                      className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        tierFilter === "all"
                          ? "bg-[#09090B] text-white"
                          : "text-[#525866] hover:text-[#111318]"
                      }`}
                    >
                      Tümü ({result.hashtags.length})
                    </button>
                    {(Object.keys(TIER_META) as HashtagTier[]).map((tier) => (
                      <button
                        key={tier}
                        type="button"
                        onClick={() => setTierFilter(tier)}
                        className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                          tierFilter === tier
                            ? "bg-[#09090B] text-white"
                            : "text-[#525866] hover:text-[#111318]"
                        }`}
                      >
                        {TIER_META[tier].shortLabel} ({tierCounts[tier]})
                      </button>
                    ))}
                  </div>
                </div>

                {/* Selectable Hashtag Rows */}
                <div className="divide-y divide-slate-900/[0.06]">
                  {visibleHashtags.map((item) => {
                    const isChecked = selectedTags.includes(item.tag);
                    const compColor =
                      item.competition === "Düşük"
                        ? "text-[#15803D]"
                        : item.competition === "Orta"
                          ? "text-[#B45309]"
                          : "text-[#525866]";

                    return (
                      <button
                        key={item.tag}
                        type="button"
                        onClick={() => toggleTag(item.tag)}
                        className={`w-full text-left px-5 py-3.5 flex items-start gap-3 transition-colors ${
                          isChecked
                            ? "bg-[#F8F9FA]"
                            : "bg-white hover:bg-[#F8F9FA]/60"
                        }`}
                      >
                        <span className="mt-0.5 shrink-0 text-[#525866]">
                          {isChecked ? (
                            <CheckSquare className="w-4 h-4 text-[#111318]" />
                          ) : (
                            <Square className="w-4 h-4" />
                          )}
                        </span>

                        <div className="flex-1 min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-mono text-xs font-medium text-[#111318]">
                              {item.tag}
                            </span>
                            <span className="text-[11px] font-mono text-[#64748B]">
                              <span>{TIER_META[item.tier].shortLabel}</span>
                              <span className="mx-1.5 text-[#D4D4D8]">·</span>
                              <span className={compColor}>
                                Rekabet: {item.competition}
                              </span>
                              <span className="mx-1.5 text-[#D4D4D8]">·</span>
                              <span>{item.reachPotential}</span>
                            </span>
                          </div>
                          <p className="text-xs text-[#525866] leading-snug">
                            {item.rationale}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </section>

          {/* Right 5 cols: Live Hashtag Set Composer + Trend/Competitor Intelligence */}
          <div className="xl:col-span-5 space-y-5">
            {/* Active Selected Set Composer */}
            <section
              aria-label="Aktif etiket seti"
              className="studio-glass rounded-3xl p-5 space-y-4"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Hash className="w-4 h-4 text-[#111318]" />
                  <h2 className="text-sm font-semibold text-[#111318]">
                    Aktif Etiket Seti
                  </h2>
                </div>
                <div className="flex items-center gap-3 text-[11px] font-mono tabular-nums">
                  <span className="text-[#525866]">
                    {selectedTags.length} / 25
                  </span>
                  {selectedTags.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedTags([])}
                      className="font-sans text-[#64748B] hover:text-[#111318]"
                    >
                      Temizle
                    </button>
                  )}
                </div>
              </div>

              {/* Selected Tags Interactive List */}
              {selectedTags.length === 0 ? (
                <p className="text-xs text-[#64748B] py-4 text-center bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg">
                  Henüz seçili etiket yok. Soldan etiket seçin veya aşağıdan özel etiket
                  ekleyin.
                </p>
              ) : (
                <div className="space-y-3">
                  <div className="flex flex-wrap gap-1.5">
                    {selectedTags.map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => toggleTag(tag)}
                        title="Kaldırmak için tıklayın"
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-mono bg-[#F8F9FA] border border-slate-900/[0.07] text-[#111318] rounded-md hover:border-[#09090B] transition-colors"
                      >
                        <span>{tag}</span>
                        <X className="w-3 h-3 text-[#64748B]" />
                      </button>
                    ))}
                  </div>

                  <div className="p-3 bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg">
                    <p className="text-[11px] font-mono text-[#525866] break-words leading-relaxed">
                      {selectedTags.join(" ")}
                    </p>
                  </div>
                </div>
              )}

              {/* Add Custom Brand Tag */}
              <form onSubmit={handleAddCustomTag} className="flex gap-2">
                <input
                  type="text"
                  value={customTagInput}
                  onChange={(e) => setCustomTagInput(e.target.value)}
                  maxLength={50}
                  placeholder="#özeletiket ekle..."
                  aria-label="Özel etiket ekle"
                  className="flex-1 bg-[#F8F9FA] border border-slate-900/[0.07] rounded-lg px-3 py-1.5 text-xs font-mono text-[#111318] placeholder:text-[#64748B] focus:outline-none focus:border-[#09090B]"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-[#F8F9FA] border border-slate-900/[0.07] text-[#111318] rounded-lg hover:bg-[#F1F3F5] transition-colors whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Ekle</span>
                </button>
              </form>

              {/* Primary Copy & Save to Draft Actions */}
              <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-slate-900/[0.07]">
                <button
                  type="button"
                  onClick={handleCopyTags}
                  disabled={selectedTags.length === 0}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#F8F9FA] border border-slate-900/[0.07] text-[#111318] rounded-lg hover:bg-[#F1F3F5] disabled:opacity-50 transition-colors whitespace-nowrap"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Seti Kopyala</span>
                </button>

                {selectedDraft && (
                  <button
                    type="button"
                    onClick={handleSaveToDraft}
                    disabled={
                      saving ||
                      selectedTags.length === 0 ||
                      selectedDraft.status === "published"
                    }
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#111318] text-white rounded-xl shadow-[0_6px_16px_-6px_rgba(15,23,42,0.3)] hover:bg-[#1E1E22] disabled:opacity-50 transition-colors whitespace-nowrap"
                  >
                    {saving ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Save className="w-3.5 h-3.5" />
                    )}
                    <span>Taslağa Kaydet</span>
                  </button>
                )}
              </div>
            </section>

            {/* Trend & Competitor Gap Intelligence + Avoid List */}
            {result && (
              <section
                aria-label="Trend ve rakip analizi notları"
                className="studio-glass rounded-3xl p-5 space-y-4"
              >
                {result.trendInsights.length > 0 && (
                  <div className="space-y-2">
                    <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#111318]">
                      <TrendingUp className="w-3.5 h-3.5 text-[#15803D]" />
                      <span>Güncel Trend Gözlemleri</span>
                    </p>
                    <ul className="space-y-1.5 text-xs text-[#525866] leading-relaxed">
                      {result.trendInsights.map((insight, idx) => (
                        <li key={idx} className="flex items-baseline gap-2">
                          <span className="font-mono text-[10px] text-[#64748B] tabular-nums">
                            0{idx + 1}
                          </span>
                          <span>{insight}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="space-y-1 pt-3 border-t border-slate-900/[0.07]">
                  <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#111318]">
                    <Compass className="w-3.5 h-3.5 text-[#2563EB]" />
                    <span>Rakip Etiket Fırsatı</span>
                  </p>
                  <p className="text-xs text-[#525866] leading-relaxed">
                    {result.competitorGapNote}
                  </p>
                </div>

                {result.avoidTags.length > 0 && (
                  <div className="space-y-2 pt-3 border-t border-slate-900/[0.07]">
                    <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#111318]">
                      <AlertTriangle className="w-3.5 h-3.5 text-[#B45309]" />
                      <span>Kaçınılması Gereken Etiketler</span>
                    </p>
                    <ul className="space-y-1.5 text-xs">
                      {result.avoidTags.map((a) => (
                        <li key={a.tag} className="text-[#525866] leading-snug">
                          <span className="font-mono text-[#B91C1C]">
                            {a.tag}
                          </span>{" "}
                          · {a.reason}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </section>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
