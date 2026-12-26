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
import type { SubjectVisualAssets } from "@/lib/article-visuals";
import {
  getLayoutImageDims,
  renderDynamicSlide,
  resolveSlideLayout,
  type DesignSlideData,
  type SubjectBrandMeta,
} from "@/lib/design-renderer";
import { httpUrl } from "@/lib/format";
import type { SlideLayoutId } from "@/lib/gemini";
import type { NewsArticle } from "@/lib/types";
import { CreativeAiLoader } from "./LoadingVisuals";

interface DesignPack {
  subject_name?: string;
  subject_domain?: string;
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
  1: ["top_image_card", "top_text_card"],
  2: ["top_image_card", "top_text_card", "split_side_image"],
  3: ["bento_checklist", "top_image_card", "top_text_card"],
  4: ["top_text_card", "top_image_card", "split_side_image"],
  5: ["clean_cta_outro", "top_image_card"],
};

const LAYOUT_LABELS: Record<SlideLayoutId, string> = {
  top_image_card: "Image Top",
  top_text_card: "Text Top",
  bento_checklist: "Bento List",
  split_side_image: "Side Split",
  clean_cta_outro: "CTA Card",
};

const FALLBACK_COVERS = [
  "/covers/ai-tech.jpg",
  "/covers/devices.jpg",
  "/covers/hacker-news.jpg",
] as const;

function buildAiVisualUrl(
  slide: DesignSlideData,
  articleTitle: string,
  subjectName: string | null,
  layout: SlideLayoutId,
  seed: number
): string {
  const dims = getLayoutImageDims(layout);
  const prompt =
    slide.visual_prompt && slide.visual_prompt.trim().length >= 6
      ? slide.visual_prompt.trim()
      : `${subjectName ? `${subjectName} - ` : ""}${articleTitle}, ${slide.badge} concept, modern 3D editorial tech illustration`;
  const subjectParam = subjectName ? `&subject=${encodeURIComponent(subjectName)}` : "";
  return `/api/design-image?prompt=${encodeURIComponent(prompt)}${subjectParam}&w=${dims.w}&h=${dims.h}&seed=${seed}&t=${Date.now()}`;
}

// Timeout-protected image loader so mobile Safari/Chrome NEVER hangs on slow network requests
function loadImageWithTimeout(src: string, timeoutMs = 8000): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    let settled = false;
    const img = new Image();
    img.crossOrigin = "anonymous";

    const finish = (result: HTMLImageElement | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(result);
    };

    const timer = setTimeout(() => {
      img.src = "";
      finish(null);
    }, timeoutMs);

    img.onload = () => finish(img);
    img.onerror = () => finish(null);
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
  const [visualAssets, setVisualAssets] = useState<SubjectVisualAssets | null>(null);
  const [layoutOverrides, setLayoutOverrides] = useState<Record<number, SlideLayoutId>>({});
  const [slideUrls, setSlideUrls] = useState<Record<number, string>>({});
  const [slideSeeds, setSlideSeeds] = useState<Record<number, number>>(DEFAULT_SEEDS);
  const [refreshingSlides, setRefreshingSlides] = useState<Record<number, boolean>>({});
  const [upgradingAi, setUpgradingAi] = useState(false);
  const [useOriginalHeroOnSlide1, setUseOriginalHeroOnSlide1] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedCaption, setCopiedCaption] = useState(false);
  const [downloadingIndex, setDownloadingIndex] = useState<number | "all" | null>(null);

  const logoImgRef = useRef<HTMLImageElement | null>(null);
  const fallbackImgsRef = useRef<(HTMLImageElement | null)[]>([]);
  const originalHeroImgRef = useRef<HTMLImageElement | null>(null);
  const galleryImgsRef = useRef<(HTMLImageElement | null)[]>([]);
  const subjectBrandRef = useRef<SubjectBrandMeta | null>(null);
  const slideVisualsRef = useRef<Record<number, HTMLImageElement | null>>({});
  const seedsRef = useRef<Record<number, number>>(DEFAULT_SEEDS);
  const renderRunIdRef = useRef(0);

  const hasOriginalPhoto = Boolean(
    httpUrl(article.image_url) || (visualAssets?.gallery_images?.length ?? 0) > 0
  );

  const ensureFontsAndBaseAssets = useCallback(async () => {
    // Explicitly load both 400 & 700 Myanmar weights with a Burmese sample string for iOS Safari / Android Chrome
    if (typeof document !== "undefined" && "fonts" in document) {
      await Promise.race([
        Promise.allSettled([
          document.fonts.load('400 30px "CustomMyanmar"', "မြန်မာ"),
          document.fonts.load('700 48px "CustomMyanmar"', "မြန်မာ"),
          document.fonts.load('700 30px "Plus Jakarta Sans"', "Tech"),
          document.fonts.ready,
        ]),
        new Promise((r) => setTimeout(r, 2500)),
      ]);
    }

    const tasks: Promise<unknown>[] = [];
    if (!logoImgRef.current) {
      tasks.push(
        loadImageWithTimeout("/icon-192.png", 4000).then((img) => {
          logoImgRef.current = img;
        })
      );
    }
    if (fallbackImgsRef.current.length !== FALLBACK_COVERS.length) {
      tasks.push(
        Promise.all(FALLBACK_COVERS.map((p) => loadImageWithTimeout(p, 4000))).then((imgs) => {
          fallbackImgsRef.current = imgs;
        })
      );
    }
    const articleUrl = httpUrl(article.image_url);
    if (articleUrl && !originalHeroImgRef.current) {
      tasks.push(
        loadImageWithTimeout(`/api/image-proxy?url=${encodeURIComponent(articleUrl)}`, 5000).then(
          (img) => {
            originalHeroImgRef.current = img;
          }
        )
      );
    }
    if (tasks.length > 0) {
      await Promise.all(tasks);
    }
  }, [article.image_url]);

  const getEffectiveSlide = useCallback(
    (slide: DesignSlideData): DesignSlideData => {
      const override = layoutOverrides[slide.slide_number];
      return override ? { ...slide, layout_style: override } : slide;
    },
    [layoutOverrides]
  );

  const getFallbackForSlide = (slideNumber: number): HTMLImageElement | null => {
    return (
      fallbackImgsRef.current[(slideNumber - 1) % FALLBACK_COVERS.length] ??
      fallbackImgsRef.current[0] ??
      null
    );
  };

  // Two-pass instant rendering when a new pack arrives:
  // Pass 1 (<400ms): Render all 5 slides IMMEDIATELY on Tap #1 using real photos + crisp covers
  // Pass 2 (background): Upgrade slides without a real photo using subject-specific AI visuals
  useEffect(() => {
    if (!pack) return;
    const runId = ++renderRunIdRef.current;
    slideVisualsRef.current = {};

    async function runTwoPassRender() {
      await ensureFontsAndBaseAssets();
      if (renderRunIdRef.current !== runId) return;

      const brandName = visualAssets?.subject_name || pack?.subject_name || null;

      // Load brand logo + real article images in parallel with strict 5s timeout
      const [brandLogo, galleryLoaded] = await Promise.all([
        visualAssets?.brand_logo_url
          ? loadImageWithTimeout(
              `/api/image-proxy?url=${encodeURIComponent(visualAssets.brand_logo_url)}`,
              4500
            )
          : Promise.resolve(null),
        Promise.all(
          (visualAssets?.gallery_images ?? []).map((u) =>
            loadImageWithTimeout(`/api/image-proxy?url=${encodeURIComponent(u)}`, 5000)
          )
        ),
      ]);

      if (renderRunIdRef.current !== runId) return;

      subjectBrandRef.current = brandName ? { name: brandName, logoImg: brandLogo } : null;
      galleryImgsRef.current = galleryLoaded.filter(
        (img): img is HTMLImageElement => Boolean(img && img.width >= 240 && img.height >= 150)
      );

      // PASS 1: Instant render of all 5 slides so mobile sees every image immediately on Tap #1
      const pass1Urls: Record<number, string> = {};
      const slidesNeedingAi: DesignSlideData[] = [];

      for (const slide of pack!.slides) {
        const realImg = galleryImgsRef.current[slide.slide_number - 1] ?? null;
        const initialVisual =
          realImg ??
          (slide.slide_number === 1
            ? (originalHeroImgRef.current ?? getFallbackForSlide(1))
            : getFallbackForSlide(slide.slide_number));

        slideVisualsRef.current[slide.slide_number] = initialVisual;
        pass1Urls[slide.slide_number] = await renderDynamicSlide(
          slide,
          initialVisual,
          logoImgRef.current,
          subjectBrandRef.current
        );

        // Queue subject-specific AI visual upgrade for slides that don't have their own real photo
        if (!realImg && !(slide.slide_number === 1 && originalHeroImgRef.current)) {
          slidesNeedingAi.push(slide);
        }
      }

      if (renderRunIdRef.current !== runId) return;
      setSlideUrls(pass1Urls);

      // PASS 2: Progressive background upgrade with subject-specific AI visuals (never blocks UI!)
      if (slidesNeedingAi.length > 0) {
        setUpgradingAi(true);
        try {
          for (let i = 0; i < slidesNeedingAi.length; i += 2) {
            if (renderRunIdRef.current !== runId) return;
            const batch = slidesNeedingAi.slice(i, i + 2);
            await Promise.all(
              batch.map(async (slide) => {
                const layout = resolveSlideLayout(slide);
                const seed = seedsRef.current[slide.slide_number] ?? slide.slide_number * 101;
                const aiUrl = buildAiVisualUrl(slide, article.title, brandName, layout, seed);
                const aiImg = await loadImageWithTimeout(aiUrl, 13_000);
                if (!aiImg || renderRunIdRef.current !== runId) return;

                slideVisualsRef.current[slide.slide_number] = aiImg;
                const upgraded = await renderDynamicSlide(
                  slide,
                  aiImg,
                  logoImgRef.current,
                  subjectBrandRef.current
                );
                if (renderRunIdRef.current === runId) {
                  setSlideUrls((prev) => ({ ...prev, [slide.slide_number]: upgraded }));
                }
              })
            );
          }
        } finally {
          if (renderRunIdRef.current === runId) {
            setUpgradingAi(false);
          }
        }
      }
    }

    void runTwoPassRender();
  }, [article.title, ensureFontsAndBaseAssets, pack, visualAssets]);

  // Cycle layout style for an individual slide (instant re-compose using current visual!)
  async function handleCycleLayout(rawSlide: DesignSlideData) {
    if (refreshingSlides[rawSlide.slide_number]) return;
    const currentSlide = getEffectiveSlide(rawSlide);
    const currentLayout = resolveSlideLayout(currentSlide);
    const pool = LAYOUT_CYCLE_BY_SLIDE[rawSlide.slide_number] ?? [
      "top_image_card",
      "top_text_card",
      "split_side_image",
    ];
    const nextLayout = pool[(pool.indexOf(currentLayout) + 1) % pool.length];
    const updatedSlide: DesignSlideData = { ...rawSlide, layout_style: nextLayout };

    setLayoutOverrides((prev) => ({ ...prev, [rawSlide.slide_number]: nextLayout }));
    setRefreshingSlides((prev) => ({ ...prev, [rawSlide.slide_number]: true }));
    try {
      await ensureFontsAndBaseAssets();
      const visual =
        slideVisualsRef.current[rawSlide.slide_number] ??
        getFallbackForSlide(rawSlide.slide_number);
      const dataUrl = await renderDynamicSlide(
        updatedSlide,
        visual,
        logoImgRef.current,
        subjectBrandRef.current
      );
      setSlideUrls((prev) => ({ ...prev, [rawSlide.slide_number]: dataUrl }));
    } finally {
      setRefreshingSlides((prev) => ({ ...prev, [rawSlide.slide_number]: false }));
    }
  }

  // Generate a fresh subject-specific AI visual for a single slide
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
      await ensureFontsAndBaseAssets();
      const brandName = visualAssets?.subject_name || pack?.subject_name || null;
      const layout = resolveSlideLayout(slide);
      const aiUrl = buildAiVisualUrl(slide, article.title, brandName, layout, nextSeed);
      const fetched = await loadImageWithTimeout(aiUrl, 14_000);
      const visual =
        fetched ??
        slideVisualsRef.current[slide.slide_number] ??
        getFallbackForSlide(slide.slide_number);

      if (fetched) {
        slideVisualsRef.current[slide.slide_number] = fetched;
      }

      const dataUrl = await renderDynamicSlide(
        slide,
        visual,
        logoImgRef.current,
        subjectBrandRef.current
      );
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
      await ensureFontsAndBaseAssets();
      let visual: HTMLImageElement | null = null;
      if (nextUseOriginal) {
        visual =
          galleryImgsRef.current[0] ?? originalHeroImgRef.current ?? getFallbackForSlide(1);
      } else {
        const brandName = visualAssets?.subject_name || pack?.subject_name || null;
        const layout = resolveSlideLayout(slide1);
        const aiUrl = buildAiVisualUrl(
          slide1,
          article.title,
          brandName,
          layout,
          slideSeeds[1] ?? DEFAULT_SEEDS[1]
        );
        visual =
          (await loadImageWithTimeout(aiUrl, 14_000)) ??
          galleryImgsRef.current[0] ??
          originalHeroImgRef.current ??
          getFallbackForSlide(1);
      }
      slideVisualsRef.current[1] = visual;
      const dataUrl = await renderDynamicSlide(
        slide1,
        visual,
        logoImgRef.current,
        subjectBrandRef.current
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
    setUpgradingAi(false);
    setUseOriginalHeroOnSlide1(true);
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
      const response = await fetch(`/api/design-pack?t=${Date.now()}`, {
        method: "POST",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ articleId: article.id, regenerate }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
        pack?: DesignPack;
        visual_assets?: SubjectVisualAssets;
      };

      if (response.status === 401) {
        onRequirePin?.();
        setError(payload.error || "PIN unlock required.");
        return;
      }

      if (!response.ok || !payload.pack) {
        throw new Error(payload.error || "Failed to generate design pack.");
      }

      setLayoutOverrides({});
      setVisualAssets(payload.visual_assets ?? null);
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
      `tech-news-${article.id.slice(0, 6)}-slide-0${slideNumber}.png`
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
          `tech-news-${article.id.slice(0, 6)}-slide-0${slide.slide_number}.png`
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
              Midnight Signal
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
              title="Midnight Signal Editorial Design ဖန်တီးနေပါသည်..."
              subtitle="Content-Fitted Cards + Real Photos + Z06-Walone (1080×1350 HD)"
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
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-lime-300">
                  <Images aria-hidden="true" size={15} />
                  <span>Midnight Signal Carousel (1080×1350 HD)</span>
                  {(visualAssets?.subject_name || pack.subject_name) && (
                    <span className="rounded-full border border-lime-300/25 bg-lime-300/10 px-2.5 py-0.5 text-[11px] font-semibold text-lime-200">
                      Topic: {visualAssets?.subject_name || pack.subject_name}
                      {visualAssets?.gallery_images?.length
                        ? ` · ${visualAssets.gallery_images.length} Real Photos`
                        : ""}
                    </span>
                  )}
                  {upgradingAi && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-zinc-800 px-2 py-0.5 text-[10px] font-medium text-zinc-300">
                      <RefreshCw aria-hidden="true" size={10} className="animate-spin text-lime-300" />
                      AI ပုံအသစ်ဖြည့်နေသည်...
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {hasOriginalPhoto && (
                    <button
                      type="button"
                      onClick={() => void handleToggleSlide1Source()}
                      disabled={Boolean(refreshingSlides[1])}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 transition-colors hover:border-lime-300 hover:text-lime-300 disabled:opacity-50"
                    >
                      <ImageIcon aria-hidden="true" size={13} />
                      Slide 1: {useOriginalHeroOnSlide1 ? "Real Photo" : "AI Hook Visual"}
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

              {/* Horizontal Snap Carousel of all 5 Rendered 1080x1350 Slides */}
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
                            <span>Slide 0{slide.slide_number}/05 ဖန်တီးနေသည်...</span>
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
                          disabled={!dataUrl || isRefreshing}
                          onClick={() => void handleCycleLayout(rawSlide)}
                          title={`Switch layout (current: ${LAYOUT_LABELS[layout]})`}
                          className="inline-flex items-center justify-center gap-1 rounded-xl border border-zinc-800 bg-zinc-900 px-2.5 py-2 text-[11px] font-medium text-zinc-300 transition-colors hover:border-lime-300 hover:text-lime-300 disabled:opacity-50"
                        >
                          <LayoutGrid aria-hidden="true" size={12} />
                          <span>{LAYOUT_LABELS[layout]}</span>
                        </button>
                        <button
                          type="button"
                          disabled={!dataUrl || isRefreshing}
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
