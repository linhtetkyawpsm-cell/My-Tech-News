"use client";

import {
  Check,
  ChevronDown,
  Copy,
  Download,
  ImageIcon,
  Images,
  LayoutGrid,
  Palette,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  getLayoutImageDims,
  renderDynamicSlide,
  resolveSlideLayout,
  THEME_LIST,
  THEME_PRESETS,
  type DesignSlideData,
} from "@/lib/design-renderer";
import { httpUrl } from "@/lib/format";
import type { DesignThemeId, SlideLayoutId } from "@/lib/gemini";
import type { NewsArticle } from "@/lib/types";
import { CreativeAiLoader } from "./LoadingVisuals";

interface DesignPack {
  design_theme?: DesignThemeId;
  caption_mm: string;
  hashtags: string[];
  slides: DesignSlideData[];
}

const DEFAULT_SEEDS: Record<number, number> = {
  1: 101,
  2: 202,
  3: 303,
  4: 404,
  5: 505,
};

const LAYOUT_CYCLE_BY_SLIDE: Record<number, SlideLayoutId[]> = {
  1: ["hero_poster", "split_editorial"],
  2: ["magazine_top_photo", "full_bleed_glass", "asymmetric_split", "spotlight_quote"],
  3: ["bento_checklist", "magazine_top_photo", "full_bleed_glass"],
  4: ["spotlight_quote", "asymmetric_split", "full_bleed_glass", "magazine_top_photo"],
  5: ["cta_outro", "full_bleed_glass"],
};

const LAYOUT_LABELS: Record<SlideLayoutId, string> = {
  hero_poster: "Hero Poster",
  split_editorial: "Split Cover",
  magazine_top_photo: "Magazine Photo",
  full_bleed_glass: "Glass Card",
  asymmetric_split: "Asymmetric",
  bento_checklist: "Bento Cards",
  spotlight_quote: "Spotlight",
  cta_outro: "CTA Outro",
};

function getFallbackCover(article: NewsArticle): string {
  if (article.source === "Hacker News") return "/covers/hacker-news.jpg";
  if (article.category === "ai" || article.category === "general") return "/covers/ai-tech.jpg";
  return "/covers/devices.jpg";
}

function buildAiVisualUrl(
  slide: DesignSlideData,
  articleTitle: string,
  themeId: DesignThemeId,
  layout: SlideLayoutId,
  seed: number
): string {
  const dims = getLayoutImageDims(layout);
  const prompt =
    slide.visual_prompt && slide.visual_prompt.trim().length >= 6
      ? slide.visual_prompt.trim()
      : `${articleTitle}, ${slide.badge} concept, modern editorial photography`;
  return `/api/design-image?prompt=${encodeURIComponent(prompt)}&theme=${encodeURIComponent(
    themeId
  )}&w=${dims.w}&h=${dims.h}&seed=${seed}`;
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export default function DesignStudioCard({
  article,
  onRequirePin,
}: {
  article: NewsArticle;
  onRequirePin?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [pack, setPack] = useState<DesignPack | null>(null);
  const [activeTheme, setActiveTheme] = useState<DesignThemeId>("midnight-signal");
  const [layoutOverrides, setLayoutOverrides] = useState<Record<number, SlideLayoutId>>({});
  const [slideUrls, setSlideUrls] = useState<Record<number, string>>({});
  const [slideSeeds, setSlideSeeds] = useState<Record<number, number>>(DEFAULT_SEEDS);
  const [refreshingSlides, setRefreshingSlides] = useState<Record<number, boolean>>({});
  const [useOriginalHeroOnSlide1, setUseOriginalHeroOnSlide1] = useState(false);
  const [renderingSlides, setRenderingSlides] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedCaption, setCopiedCaption] = useState(false);
  const [downloadingIndex, setDownloadingIndex] = useState<number | "all" | null>(null);

  const logoImgRef = useRef<HTMLImageElement | null>(null);
  const fallbackImgRef = useRef<HTMLImageElement | null>(null);
  const originalHeroImgRef = useRef<HTMLImageElement | null>(null);
  const slideVisualsRef = useRef<Record<number, HTMLImageElement | null>>({});
  const seedsRef = useRef<Record<number, number>>(DEFAULT_SEEDS);
  const hasOriginalPhoto = Boolean(httpUrl(article.image_url));

  const ensureBaseAssets = useCallback(async () => {
    if (typeof document !== "undefined" && "fonts" in document) {
      await Promise.allSettled([
        document.fonts.load('400 32px "CustomMyanmar"'),
        document.fonts.load('700 54px "CustomMyanmar"'),
        document.fonts.ready,
      ]);
    }

    if (!logoImgRef.current) {
      logoImgRef.current = await loadImage("/icon-192.png");
    }
    if (!fallbackImgRef.current) {
      fallbackImgRef.current = await loadImage(getFallbackCover(article));
    }
    const articleUrl = httpUrl(article.image_url);
    if (articleUrl && !originalHeroImgRef.current) {
      originalHeroImgRef.current = await loadImage(
        `/api/image-proxy?url=${encodeURIComponent(articleUrl)}`
      );
    }
  }, [article]);

  const getEffectiveSlide = useCallback(
    (slide: DesignSlideData): DesignSlideData => {
      const override = layoutOverrides[slide.slide_number];
      return override ? { ...slide, layout_style: override } : slide;
    },
    [layoutOverrides]
  );

  const renderSingleSlide = useCallback(
    async (
      slide: DesignSlideData,
      themeId: DesignThemeId,
      seed: number,
      options?: { forceOriginalHero?: boolean; reuseCachedVisual?: boolean }
    ): Promise<string> => {
      await ensureBaseAssets();
      const layout = resolveSlideLayout(slide);
      const fallback = originalHeroImgRef.current ?? fallbackImgRef.current;

      let slideVisual: HTMLImageElement | null = null;
      if (slide.slide_number === 1 && options?.forceOriginalHero && originalHeroImgRef.current) {
        slideVisual = originalHeroImgRef.current;
      } else if (options?.reuseCachedVisual && slideVisualsRef.current[slide.slide_number]) {
        slideVisual = slideVisualsRef.current[slide.slide_number];
      } else {
        const aiUrl = buildAiVisualUrl(slide, article.title, themeId, layout, seed);
        const fetched = await loadImage(aiUrl);
        if (fetched) {
          slideVisualsRef.current[slide.slide_number] = fetched;
        }
        slideVisual = fetched ?? fallback;
      }

      return renderDynamicSlide(slide, themeId, slideVisual, logoImgRef.current);
    },
    [article.title, ensureBaseAssets]
  );

  // Initial parallel render when a new pack arrives
  useEffect(() => {
    if (!pack) return;
    let active = true;
    const themeForPack: DesignThemeId =
      pack.design_theme && THEME_PRESETS[pack.design_theme]
        ? pack.design_theme
        : "midnight-signal";

    slideVisualsRef.current = {};

    async function renderAll() {
      setRenderingSlides(true);
      try {
        await ensureBaseAssets();
        await Promise.all(
          pack!.slides.map(async (slide) => {
            const seed = seedsRef.current[slide.slide_number] ?? slide.slide_number * 101;
            const dataUrl = await renderSingleSlide(slide, themeForPack, seed);
            if (active) {
              setSlideUrls((prev) => ({ ...prev, [slide.slide_number]: dataUrl }));
            }
          })
        );
      } finally {
        if (active) setRenderingSlides(false);
      }
    }

    void renderAll();
    return () => {
      active = false;
    };
  }, [ensureBaseAssets, pack, renderSingleSlide]);

  // Switch theme instantly across all 5 slides using cached visuals
  async function handleSelectTheme(nextTheme: DesignThemeId) {
    if (!pack || nextTheme === activeTheme || renderingSlides) return;
    setActiveTheme(nextTheme);
    setRenderingSlides(true);
    try {
      await ensureBaseAssets();
      const updated: Record<number, string> = {};
      await Promise.all(
        pack.slides.map(async (rawSlide) => {
          const slide = getEffectiveSlide(rawSlide);
          const seed = slideSeeds[slide.slide_number] ?? slide.slide_number * 101;
          updated[slide.slide_number] = await renderSingleSlide(slide, nextTheme, seed, {
            forceOriginalHero: slide.slide_number === 1 && useOriginalHeroOnSlide1,
            reuseCachedVisual: true,
          });
        })
      );
      setSlideUrls(updated);
    } finally {
      setRenderingSlides(false);
    }
  }

  // Cycle layout style for an individual slide (instant re-compose!)
  async function handleCycleLayout(rawSlide: DesignSlideData) {
    if (refreshingSlides[rawSlide.slide_number]) return;
    const currentSlide = getEffectiveSlide(rawSlide);
    const currentLayout = resolveSlideLayout(currentSlide);
    const pool = LAYOUT_CYCLE_BY_SLIDE[rawSlide.slide_number] ?? [
      "magazine_top_photo",
      "full_bleed_glass",
      "asymmetric_split",
      "spotlight_quote",
    ];
    const nextLayout = pool[(pool.indexOf(currentLayout) + 1) % pool.length];
    const updatedSlide: DesignSlideData = { ...rawSlide, layout_style: nextLayout };

    setLayoutOverrides((prev) => ({ ...prev, [rawSlide.slide_number]: nextLayout }));
    setRefreshingSlides((prev) => ({ ...prev, [rawSlide.slide_number]: true }));
    try {
      const seed = slideSeeds[rawSlide.slide_number] ?? rawSlide.slide_number * 101;
      const dataUrl = await renderSingleSlide(updatedSlide, activeTheme, seed, {
        forceOriginalHero: rawSlide.slide_number === 1 && useOriginalHeroOnSlide1,
        reuseCachedVisual: true,
      });
      setSlideUrls((prev) => ({ ...prev, [rawSlide.slide_number]: dataUrl }));
    } finally {
      setRefreshingSlides((prev) => ({ ...prev, [rawSlide.slide_number]: false }));
    }
  }

  // Regenerate ONLY the AI visual for a single slide
  async function handleRefreshSlideImage(rawSlide: DesignSlideData) {
    if (refreshingSlides[rawSlide.slide_number]) return;
    const slide = getEffectiveSlide(rawSlide);
    const nextSeed =
      (slideSeeds[slide.slide_number] ?? 100) + 17 + Math.floor(Math.random() * 89);
    const nextSeeds = { ...slideSeeds, [slide.slide_number]: nextSeed };
    setSlideSeeds(nextSeeds);
    seedsRef.current = nextSeeds;

    if (slide.slide_number === 1 && useOriginalHeroOnSlide1) {
      setUseOriginalHeroOnSlide1(false);
    }

    setRefreshingSlides((prev) => ({ ...prev, [slide.slide_number]: true }));
    try {
      const dataUrl = await renderSingleSlide(slide, activeTheme, nextSeed, {
        forceOriginalHero: false,
        reuseCachedVisual: false,
      });
      setSlideUrls((prev) => ({ ...prev, [slide.slide_number]: dataUrl }));
    } finally {
      setRefreshingSlides((prev) => ({ ...prev, [slide.slide_number]: false }));
    }
  }

  async function handleToggleSlide1Source() {
    if (!pack || !hasOriginalPhoto) return;
    const rawSlide1 = pack.slides.find((s) => s.slide_number === 1);
    if (!rawSlide1 || refreshingSlides[1]) return;

    const slide1 = getEffectiveSlide(rawSlide1);
    const nextUseOriginal = !useOriginalHeroOnSlide1;
    setUseOriginalHeroOnSlide1(nextUseOriginal);
    setRefreshingSlides((prev) => ({ ...prev, 1: true }));
    try {
      const dataUrl = await renderSingleSlide(
        slide1,
        activeTheme,
        slideSeeds[1] ?? DEFAULT_SEEDS[1],
        {
          forceOriginalHero: nextUseOriginal,
          reuseCachedVisual: !nextUseOriginal && Boolean(slideVisualsRef.current[1]),
        }
      );
      setSlideUrls((prev) => ({ ...prev, 1: dataUrl }));
    } finally {
      setRefreshingSlides((prev) => ({ ...prev, 1: false }));
    }
  }

  async function fetchDesignPack(regenerate = false) {
    setError(null);
    setLoading(true);
    setSlideUrls({});
    setUseOriginalHeroOnSlide1(false);
    if (regenerate) {
      const freshBase = Math.floor(Math.random() * 500) + 100;
      const freshSeeds = {
        1: freshBase + 11,
        2: freshBase + 22,
        3: freshBase + 33,
        4: freshBase + 44,
        5: freshBase + 55,
      };
      setSlideSeeds(freshSeeds);
      seedsRef.current = freshSeeds;
    }
    try {
      const response = await fetch("/api/design-pack", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ articleId: article.id, regenerate }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
        pack?: DesignPack;
      };

      if (response.status === 401) {
        onRequirePin?.();
        setError(payload.error || "PIN unlock required.");
        return;
      }

      if (!response.ok || !payload.pack) {
        throw new Error(payload.error || "Failed to generate design pack.");
      }

      const nextTheme: DesignThemeId =
        payload.pack.design_theme && THEME_PRESETS[payload.pack.design_theme]
          ? payload.pack.design_theme
          : "midnight-signal";
      setActiveTheme(nextTheme);
      setLayoutOverrides({});
      setPack(payload.pack);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate design pack.");
    } finally {
      setLoading(false);
    }
  }

  function handleToggle() {
    const nextOpen = !open;
    setOpen(nextOpen);
    if (nextOpen && !pack && !loading) {
      void fetchDesignPack(false);
    }
  }

  async function handleCopyCaption() {
    if (!pack) return;
    const fullPost = `${pack.caption_mm}\n\n${pack.hashtags.join(" ")}`;
    let ok = false;
    try {
      await navigator.clipboard.writeText(fullPost);
      ok = true;
    } catch {
      try {
        const ta = document.createElement("textarea");
        ta.value = fullPost;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        ok = document.execCommand("copy");
        document.body.removeChild(ta);
      } catch {
        ok = false;
      }
    }
    if (ok) {
      setCopiedCaption(true);
      setTimeout(() => setCopiedCaption(false), 2000);
    }
  }

  function triggerDownload(dataUrl: string, filename: string) {
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  function handleDownloadSlide(slideNumber: number) {
    const dataUrl = slideUrls[slideNumber];
    if (!dataUrl || downloadingIndex !== null) return;
    setDownloadingIndex(slideNumber);
    triggerDownload(
      dataUrl,
      `tech-news-${article.id.slice(0, 6)}-${activeTheme}-slide-0${slideNumber}.png`
    );
    setTimeout(() => setDownloadingIndex(null), 250);
  }

  async function handleDownloadAll() {
    if (!pack || downloadingIndex !== null) return;
    setDownloadingIndex("all");
    try {
      for (const slide of pack.slides) {
        const dataUrl = slideUrls[slide.slide_number];
        if (!dataUrl) continue;
        triggerDownload(
          dataUrl,
          `tech-news-${article.id.slice(0, 6)}-${activeTheme}-slide-0${slide.slide_number}.png`
        );
        await new Promise((r) => setTimeout(r, 220));
      }
    } finally {
      setDownloadingIndex(null);
    }
  }

  const allReady = pack ? pack.slides.every((s) => Boolean(slideUrls[s.slide_number])) : false;

  return (
    <section className="mt-5 rounded-2xl border border-lime-300/25 bg-gradient-to-br from-lime-300/[0.06] via-zinc-900/80 to-zinc-950">
      <button
        type="button"
        onClick={handleToggle}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left text-sm font-semibold text-zinc-100 transition-colors hover:text-lime-300"
      >
        <span className="inline-flex items-center gap-2.5">
          <span className="grid size-7 place-items-center rounded-lg border border-lime-300/30 bg-lime-300/15 text-lime-300">
            <Palette aria-hidden="true" size={15} />
          </span>
          <span>
            Design ထုတ်မယ် (5 Images + Emoji Content)
            <span className="ml-2 hidden rounded-full bg-lime-300/15 px-2 py-0.5 text-[10px] font-bold text-lime-300 sm:inline">
              Adaptive Editorial AI
            </span>
          </span>
        </span>
        <ChevronDown
          aria-hidden="true"
          size={18}
          className={`shrink-0 text-zinc-400 transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <div className="border-t border-zinc-800/90 px-4 py-5 sm:px-5">
          {loading ? (
            <CreativeAiLoader
              title="Content နဲ့ လိုက်ဖက်မယ့် Editorial Design Style ဖန်တီးနေပါသည်..."
              subtitle="Auto Theme Selection + Dynamic Magazine Layouts + AI Visuals (1080×1350 HD)"
            />
          ) : error ? (
            <div
              role="alert"
              className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200"
            >
              <p>{error}</p>
              <button
                type="button"
                onClick={() => void fetchDesignPack(false)}
                className="mt-2 font-semibold text-lime-300 underline underline-offset-4"
              >
                ပြန်စမ်းကြည့်မယ်
              </button>
            </div>
          ) : pack ? (
            <div className="space-y-5">
              {/* Top Action Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-lime-300">
                  <Images aria-hidden="true" size={15} />
                  <span>Dynamic Frameless Carousel (1080×1350 HD)</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {hasOriginalPhoto && (
                    <button
                      type="button"
                      onClick={() => void handleToggleSlide1Source()}
                      disabled={Boolean(refreshingSlides[1]) || renderingSlides}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 transition-colors hover:border-lime-300 hover:text-lime-300 disabled:opacity-50"
                    >
                      <ImageIcon aria-hidden="true" size={13} />
                      Slide 1: {useOriginalHeroOnSlide1 ? "Original Photo" : "AI Hook Visual"}
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={!allReady || downloadingIndex !== null}
                    onClick={() => void handleDownloadAll()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-lime-300 px-3.5 py-2 text-xs font-bold text-zinc-950 transition-colors hover:bg-lime-200 disabled:opacity-50"
                  >
                    <Download aria-hidden="true" size={14} />
                    {downloadingIndex === "all"
                      ? "Downloading 5 PNGs..."
                      : "Download All 5 Images"}
                  </button>
                  <button
                    type="button"
                    onClick={() => void fetchDesignPack(true)}
                    disabled={loading}
                    title="Regenerate all slides and text"
                    className="inline-flex items-center gap-1 rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 hover:border-lime-300 hover:text-lime-300"
                  >
                    <RefreshCw aria-hidden="true" size={13} />
                    Regenerate
                  </button>
                </div>
              </div>

              {/* Dynamic Content-Matched Theme Switcher */}
              <div className="rounded-xl border border-zinc-800/90 bg-zinc-950/60 p-3">
                <div className="mb-2 flex items-center justify-between gap-2 text-[11px] text-zinc-400">
                  <span className="font-semibold text-zinc-300">
                    Design Style (AI က Content အလိုက် အလိုအလျောက်ရွေးပေးထားသည် — ပြောင်းကြည့်နိုင်သည်)
                  </span>
                </div>
                <div className="no-scrollbar flex gap-2 overflow-x-auto pb-0.5">
                  {THEME_LIST.map((preset) => {
                    const selected = preset.id === activeTheme;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        disabled={renderingSlides}
                        onClick={() => void handleSelectTheme(preset.id)}
                        className={`inline-flex shrink-0 items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                          selected
                            ? "border-lime-300 bg-lime-300/15 text-lime-200"
                            : "border-zinc-800 bg-zinc-900/80 text-zinc-300 hover:border-zinc-600"
                        }`}
                      >
                        <span
                          className="size-3.5 rounded-full border border-white/25"
                          style={{
                            background: `linear-gradient(135deg, ${preset.bg} 50%, ${preset.accent} 50%)`,
                          }}
                        />
                        <span>{preset.label}</span>
                        {pack.design_theme === preset.id && (
                          <span className="rounded bg-white/10 px-1 py-0.5 text-[9px] font-bold uppercase text-lime-300">
                            AI Pick
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Horizontal Snap Carousel of all 5 Rendered 1080x1350 Dynamic Slides */}
              <div className="no-scrollbar -mx-1 flex snap-x snap-mandatory gap-4 overflow-x-auto px-1 pb-2">
                {pack.slides.map((rawSlide) => {
                  const slide = getEffectiveSlide(rawSlide);
                  const layout = resolveSlideLayout(slide);
                  const dataUrl = slideUrls[slide.slide_number];
                  const isRefreshing = Boolean(refreshingSlides[slide.slide_number]);

                  return (
                    <div
                      key={slide.slide_number}
                      className="flex w-[275px] shrink-0 snap-start flex-col sm:w-[300px]"
                    >
                      <div className="relative aspect-[4/5] w-full overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950 shadow-xl">
                        {dataUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={dataUrl}
                            alt={`Slide 0${slide.slide_number}: ${slide.headline_mm}`}
                            className={`size-full object-cover transition-opacity ${
                              isRefreshing ? "opacity-45" : "opacity-100"
                            }`}
                          />
                        ) : (
                          <div className="shimmer-surface flex size-full flex-col items-center justify-center gap-2 px-4 text-center text-xs text-zinc-300">
                            <Sparkles
                              aria-hidden="true"
                              size={18}
                              className="animate-pulse text-lime-300"
                            />
                            <span>
                              {renderingSlides
                                ? `Editorial Slide 0${slide.slide_number}/05 ဖန်တီးနေသည်...`
                                : "Preparing..."}
                            </span>
                          </div>
                        )}
                        {isRefreshing && (
                          <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-zinc-950/60 text-xs font-semibold text-lime-300 backdrop-blur-[2px]">
                            <RefreshCw aria-hidden="true" size={16} className="animate-spin" />
                            <span>Design ပြောင်းနေသည်...</span>
                          </div>
                        )}
                      </div>

                      {/* Per-slide Controls: Download + Layout Switch + New Image */}
                      <div className="mt-2 flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={!dataUrl || isRefreshing || downloadingIndex !== null}
                          onClick={() => handleDownloadSlide(slide.slide_number)}
                          className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl border border-zinc-800 bg-zinc-900 py-2 text-xs font-semibold text-zinc-200 transition-colors hover:border-lime-300 hover:text-lime-300 disabled:opacity-50"
                        >
                          <Download aria-hidden="true" size={13} />
                          0{slide.slide_number}
                        </button>
                        <button
                          type="button"
                          disabled={!dataUrl || isRefreshing || renderingSlides}
                          onClick={() => void handleCycleLayout(rawSlide)}
                          title={`Switch layout (current: ${LAYOUT_LABELS[layout]})`}
                          className="inline-flex items-center justify-center gap-1 rounded-xl border border-zinc-800 bg-zinc-900 px-2.5 py-2 text-[11px] font-medium text-zinc-300 transition-colors hover:border-lime-300 hover:text-lime-300 disabled:opacity-50"
                        >
                          <LayoutGrid aria-hidden="true" size={12} />
                          <span>{LAYOUT_LABELS[layout]}</span>
                        </button>
                        <button
                          type="button"
                          disabled={!dataUrl || isRefreshing || renderingSlides}
                          onClick={() => void handleRefreshSlideImage(rawSlide)}
                          title={`Generate new AI visual for Slide 0${slide.slide_number}`}
                          className="inline-flex items-center justify-center gap-1 rounded-xl border border-zinc-800 bg-zinc-900 px-2.5 py-2 text-[11px] font-medium text-zinc-300 transition-colors hover:border-lime-300 hover:text-lime-300 disabled:opacity-50"
                        >
                          <RefreshCw
                            aria-hidden="true"
                            size={12}
                            className={isRefreshing ? "animate-spin" : ""}
                          />
                          <span>New</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Social Media Post Content with Emojis */}
              <div className="rounded-2xl border border-zinc-800 bg-zinc-950/75 p-4 sm:p-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-lime-300">
                    <Sparkles aria-hidden="true" size={14} />
                    Post Content (အပြည့်အစုံ + Emoji ပါပြီးသား)
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleCopyCaption()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-lime-300 px-3 py-1.5 text-xs font-bold text-zinc-950 transition-colors hover:bg-lime-200"
                  >
                    {copiedCaption ? (
                      <Check aria-hidden="true" size={13} />
                    ) : (
                      <Copy aria-hidden="true" size={13} />
                    )}
                    {copiedCaption ? "Copied Content!" : "Copy Content"}
                  </button>
                </div>

                <div className="select-text space-y-3 whitespace-pre-line text-sm leading-[1.9] text-zinc-200">
                  {pack.caption_mm}
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5 border-t border-zinc-800/80 pt-3">
                  {pack.hashtags.map((tag, i) => (
                    <span
                      key={i}
                      className="rounded-full border border-lime-300/25 bg-lime-300/10 px-2.5 py-0.5 text-xs font-medium text-lime-200"
                    >
                      {tag.startsWith("#") ? tag : `#${tag}`}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          ) : null}
        </div>
      )}
    </section>
  );
}
