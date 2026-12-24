"use client";

import {
  Check,
  ChevronDown,
  Copy,
  Download,
  Images,
  Palette,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import { useEffect, useState } from "react";
import { httpUrl } from "@/lib/format";
import type { NewsArticle } from "@/lib/types";
import { CreativeAiLoader } from "./LoadingVisuals";

interface DesignSlide {
  slide_number: number;
  badge: string;
  emoji: string;
  headline_mm: string;
  body_mm: string;
  bullets_mm?: string[];
}

interface DesignPack {
  caption_mm: string;
  hashtags: string[];
  slides: DesignSlide[];
}

const FRAME_PATHS = [
  "/design/frame-01.png",
  "/design/frame-02.png",
  "/design/frame-03.png",
  "/design/frame-04.png",
  "/design/frame-05.png",
] as const;

const ELEMENTS_SHEET_PATH = "/design/elements-sheet.jpg";

// Exact quadrant source coordinates inside the 1536x1024 3D elements sprite sheet
const ELEMENT_RECTS = {
  chip: { sx: 24, sy: 16, sw: 720, sh: 480 },
  shield: { sx: 792, sy: 16, sw: 720, sh: 480 },
  search: { sx: 24, sy: 528, sw: 720, sh: 480 },
  chat: { sx: 792, sy: 528, sw: 720, sh: 480 },
} as const;

function getFallbackCover(article: NewsArticle): string {
  if (article.source === "Hacker News") return "/covers/hacker-news.jpg";
  if (article.category === "ai" || article.category === "general") return "/covers/ai-tech.jpg";
  return "/covers/devices.jpg";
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

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const scale = Math.max(w / img.width, h / img.height);
  const dw = img.width * scale;
  const dh = img.height * scale;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

function drawSpriteElementCentered(
  ctx: CanvasRenderingContext2D,
  sheet: HTMLImageElement,
  rect: { sx: number; sy: number; sw: number; sh: number },
  destX: number,
  destY: number,
  destW: number,
  destH: number,
  pad = 24
) {
  const innerW = destW - pad * 2;
  const innerH = destH - pad * 2;
  const scale = Math.min(innerW / rect.sw, innerH / rect.sh);
  const dw = rect.sw * scale;
  const dh = rect.sh * scale;
  const dx = destX + (destW - dw) / 2;
  const dy = destY + (destH - dh) / 2;

  ctx.save();
  ctx.beginPath();
  ctx.rect(destX, destY, destW, destH);
  ctx.clip();
  ctx.globalCompositeOperation = "screen";
  ctx.drawImage(sheet, rect.sx, rect.sy, rect.sw, rect.sh, dx, dy, dw, dh);
  ctx.restore();
}

function wrapAllLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const lines: string[] = [];
  const paragraphs = text.split(/\n+/);

  for (const para of paragraphs) {
    const words = para.split(" ");
    let current = "";

    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else if (ctx.measureText(word).width > maxWidth) {
        if (current) {
          lines.push(current);
          current = "";
        }
        const chars = Array.from(word);
        for (const ch of chars) {
          const next = current + ch;
          if (ctx.measureText(next).width > maxWidth && current) {
            lines.push(current);
            current = ch;
          } else {
            current = next;
          }
        }
      } else {
        if (current) lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);
  }

  return lines;
}

function drawKicker(
  ctx: CanvasRenderingContext2D,
  badge: string,
  x: number,
  y: number,
  fontFamily: string,
  centered = false
) {
  const label = `///  ${badge.toUpperCase()}`;
  ctx.fillStyle = "#bef264";
  ctx.font = `700 22px ${fontFamily}`;
  ctx.textAlign = centered ? "center" : "left";
  ctx.fillText(label, x, y);
  ctx.textAlign = "left";
}

// Auto-fit headline: shrinks font size smoothly until ALL lines fit completely (ZERO "..." truncation)
function drawAutoFitTwoToneHeadline(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  startY: number,
  maxWidth: number,
  maxHeight: number,
  preferredSize: number,
  minSize: number,
  fontFamily: string,
  centered = false
): number {
  let fontSize = preferredSize;
  let lineHeight = Math.round(fontSize * 1.32);
  let lines: string[] = [];

  while (fontSize >= minSize) {
    ctx.font = `700 ${fontSize}px ${fontFamily}`;
    lineHeight = Math.round(fontSize * 1.32);
    lines = wrapAllLines(ctx, text, maxWidth);
    if (lines.length * lineHeight <= maxHeight) break;
    fontSize -= 3;
  }

  ctx.font = `700 ${fontSize}px ${fontFamily}`;
  ctx.textAlign = centered ? "center" : "left";

  let y = startY;
  lines.forEach((line, idx) => {
    const isAccent = lines.length >= 2 && idx === lines.length - 1;
    ctx.fillStyle = isAccent ? "#bef264" : "#ffffff";
    ctx.fillText(line, x, y);
    y += lineHeight;
  });

  ctx.textAlign = "left";
  return y;
}

// Auto-fit body text: shrinks font size smoothly so the ENTIRE text fits completely (ZERO "..." truncation)
function drawAutoFitBody(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  startY: number,
  maxWidth: number,
  maxHeight: number,
  preferredSize: number,
  minSize: number,
  fontFamily: string,
  centered = false,
  color = "#e4e4e7"
): number {
  let fontSize = preferredSize;
  let lineHeight = Math.round(fontSize * 1.58);
  let lines: string[] = [];

  while (fontSize >= minSize) {
    ctx.font = `400 ${fontSize}px ${fontFamily}`;
    lineHeight = Math.round(fontSize * 1.58);
    lines = wrapAllLines(ctx, text, maxWidth);
    if (lines.length * lineHeight <= maxHeight) break;
    fontSize -= 2;
  }

  ctx.fillStyle = color;
  ctx.font = `400 ${fontSize}px ${fontFamily}`;
  ctx.textAlign = centered ? "center" : "left";

  let y = startY;
  for (const line of lines) {
    ctx.fillText(line, x, y);
    y += lineHeight;
  }

  ctx.textAlign = "left";
  return y;
}

function drawSubtleGridAndGlow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number
) {
  ctx.save();
  ctx.fillStyle = "#080a08";
  ctx.fillRect(x, y, w, h);

  const glow = ctx.createRadialGradient(
    x + w / 2,
    y + h / 2,
    18,
    x + w / 2,
    y + h / 2,
    Math.max(w, h) * 0.52
  );
  glow.addColorStop(0, "rgba(163, 230, 53, 0.24)");
  glow.addColorStop(1, "rgba(8, 10, 8, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(x, y, w, h);

  ctx.strokeStyle = "rgba(190, 242, 100, 0.08)";
  ctx.lineWidth = 1;
  for (let gx = x; gx < x + w; gx += 42) {
    ctx.beginPath();
    ctx.moveTo(gx, y);
    ctx.lineTo(gx, y + h);
    ctx.stroke();
  }
  for (let gy = y; gy < y + h; gy += 42) {
    ctx.beginPath();
    ctx.moveTo(x, gy);
    ctx.lineTo(x + w, gy);
    ctx.stroke();
  }
  ctx.restore();
}

async function renderBrandedSlide(
  slide: DesignSlide,
  frameImg: HTMLImageElement | null,
  heroImg: HTMLImageElement | null,
  elementsSheet: HTMLImageElement | null
): Promise<string> {
  const W = 1080;
  const H = 1350;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");

  const fontFamily = '"Plus Jakarta Sans", "CustomMyanmar", system-ui, -apple-system, sans-serif';

  // Solid dark base behind frame transparent cutout windows
  ctx.fillStyle = "#090a09";
  ctx.fillRect(0, 0, W, H);

  // STEP 1: Draw imagery BEHIND each slide's transparent cutout window
  if (slide.slide_number === 1) {
    if (heroImg) {
      drawCoverImage(ctx, heroImg, 0, 140, W, 660);
    }
  } else if (slide.slide_number === 2) {
    // Center rounded cutout window (x: 68..1012, y: 522..888)
    drawSubtleGridAndGlow(ctx, 56, 512, W - 112, 390);
    // Subtle glowing circuit lines flanking the CPU chip
    ctx.save();
    ctx.strokeStyle = "rgba(190, 242, 100, 0.28)";
    ctx.lineWidth = 2;
    for (const ly of [655, 705, 755]) {
      ctx.beginPath();
      ctx.moveTo(75, ly);
      ctx.lineTo(W - 75, ly);
      ctx.stroke();
    }
    ctx.restore();

    if (elementsSheet) {
      drawSpriteElementCentered(
        ctx,
        elementsSheet,
        ELEMENT_RECTS.chip,
        68,
        522,
        W - 136,
        366,
        18
      );
    }
  } else if (slide.slide_number === 3) {
    // Top-right rounded square cutout (x: 665..1012, y: 205..552)
    drawSubtleGridAndGlow(ctx, 650, 195, 375, 370);
    if (elementsSheet) {
      drawSpriteElementCentered(
        ctx,
        elementsSheet,
        ELEMENT_RECTS.shield,
        665,
        205,
        347,
        347,
        18
      );
    }
  } else if (slide.slide_number === 4) {
    // Top wide rounded cutout (x: 68..1012, y: 192..624)
    drawSubtleGridAndGlow(ctx, 56, 185, W - 112, 450);
    // Subtle neon trend chart line behind magnifying glass
    ctx.save();
    ctx.strokeStyle = "rgba(190, 242, 100, 0.55)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(90, 505);
    ctx.lineTo(290, 445);
    ctx.lineTo(480, 480);
    ctx.lineTo(710, 340);
    ctx.lineTo(960, 415);
    ctx.stroke();
    ctx.restore();

    if (elementsSheet) {
      drawSpriteElementCentered(
        ctx,
        elementsSheet,
        ELEMENT_RECTS.search,
        68,
        192,
        W - 136,
        432,
        20
      );
    }
  } else if (slide.slide_number === 5) {
    // Center orbital rounded cutout (x: 256..824, y: 202..626)
    drawSubtleGridAndGlow(ctx, 240, 195, 600, 445);
    if (elementsSheet) {
      drawSpriteElementCentered(
        ctx,
        elementsSheet,
        ELEMENT_RECTS.chat,
        256,
        202,
        568,
        424,
        22
      );
    }
  }

  // STEP 2: Overlay the user's exact transparent PNG frame on top
  if (frameImg) {
    ctx.drawImage(frameImg, 0, 0, W, H);
  }

  // STEP 3: Draw Z08-Strong Burmese + Plus Jakarta Sans English with auto-fit (ZERO "..." cutoffs)
  if (slide.slide_number === 1) {
    drawKicker(ctx, slide.badge, 72, 805, fontFamily);
    const nextY = drawAutoFitTwoToneHeadline(
      ctx,
      slide.headline_mm,
      72,
      882,
      W - 144,
      195,
      62,
      40,
      fontFamily
    );
    drawAutoFitBody(
      ctx,
      slide.body_mm,
      72,
      nextY + 22,
      W - 144,
      1170 - (nextY + 22),
      33,
      23,
      fontFamily,
      false,
      "#e4e4e7"
    );
  } else if (slide.slide_number === 2) {
    drawKicker(ctx, slide.badge, 72, 228, fontFamily);
    drawAutoFitTwoToneHeadline(
      ctx,
      slide.headline_mm,
      72,
      302,
      W - 144,
      195,
      54,
      36,
      fontFamily
    );
    drawAutoFitBody(
      ctx,
      slide.body_mm,
      72,
      952,
      W - 144,
      220,
      31,
      21,
      fontFamily,
      false,
      "#e4e4e7"
    );
  } else if (slide.slide_number === 3) {
    drawKicker(ctx, slide.badge, 72, 235, fontFamily);
    drawAutoFitTwoToneHeadline(
      ctx,
      slide.headline_mm,
      72,
      308,
      560,
      230,
      50,
      34,
      fontFamily
    );

    const bullets =
      Array.isArray(slide.bullets_mm) && slide.bullets_mm.length > 0
        ? slide.bullets_mm.slice(0, 3)
        : [slide.body_mm];

    const rowYs = [650, 850, 1050];
    bullets.forEach((rawBullet, idx) => {
      const baseY = rowYs[idx];
      const colonIdx = rawBullet.indexOf(":");
      const itemTitle =
        colonIdx > 0 && colonIdx < 48 ? rawBullet.slice(0, colonIdx).trim() : rawBullet;
      const itemDesc =
        colonIdx > 0 && colonIdx < 48 ? rawBullet.slice(colonIdx + 1).trim() : "";

      if (itemDesc) {
        // Bold title + auto-fit full description below
        let titleSize = 31;
        ctx.font = `700 ${titleSize}px ${fontFamily}`;
        while (titleSize > 23 && ctx.measureText(itemTitle).width > W - 275) {
          titleSize -= 2;
          ctx.font = `700 ${titleSize}px ${fontFamily}`;
        }
        ctx.fillStyle = "#ffffff";
        ctx.fillText(itemTitle, 210, baseY);

        drawAutoFitBody(
          ctx,
          itemDesc,
          210,
          baseY + 42,
          W - 275,
          108,
          25,
          19,
          fontFamily,
          false,
          "#a1a1aa"
        );
      } else {
        drawAutoFitBody(
          ctx,
          itemTitle,
          210,
          baseY,
          W - 275,
          145,
          28,
          20,
          fontFamily,
          false,
          "#f4f4f5"
        );
      }
    });
  } else if (slide.slide_number === 4) {
    drawKicker(ctx, slide.badge, 72, 686, fontFamily);
    drawAutoFitTwoToneHeadline(
      ctx,
      slide.headline_mm,
      72,
      756,
      W - 144,
      175,
      50,
      34,
      fontFamily
    );
    // Align body text cleanly beside the frame's vertical lime bar (x: 112)
    drawAutoFitBody(
      ctx,
      slide.body_mm,
      112,
      978,
      W - 180,
      195,
      30,
      20,
      fontFamily,
      false,
      "#e4e4e7"
    );
  } else if (slide.slide_number === 5) {
    drawKicker(ctx, slide.badge, W / 2, 720, fontFamily, true);
    const nextY = drawAutoFitTwoToneHeadline(
      ctx,
      slide.headline_mm,
      W / 2,
      794,
      W - 160,
      175,
      54,
      36,
      fontFamily,
      true
    );
    drawAutoFitBody(
      ctx,
      slide.body_mm,
      W / 2,
      nextY + 22,
      W - 180,
      1175 - (nextY + 22),
      31,
      21,
      fontFamily,
      true,
      "#d4d4d8"
    );
  }

  return canvas.toDataURL("image/png");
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
  const [slideUrls, setSlideUrls] = useState<Record<number, string>>({});
  const [renderingSlides, setRenderingSlides] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedCaption, setCopiedCaption] = useState(false);
  const [downloadingIndex, setDownloadingIndex] = useState<number | "all" | null>(null);

  // Render all 5 exact 1080x1350 branded PNGs whenever pack updates
  useEffect(() => {
    if (!pack) return;
    let active = true;

    async function renderAll() {
      setRenderingSlides(true);
      try {
        if (typeof document !== "undefined" && "fonts" in document) {
          await Promise.allSettled([
            document.fonts.load('400 32px "CustomMyanmar"'),
            document.fonts.load('700 54px "CustomMyanmar"'),
            document.fonts.ready,
          ]);
        }

        const articleUrl = httpUrl(article.image_url);
        const [frames, elementsSheet, rawHero] = await Promise.all([
          Promise.all(FRAME_PATHS.map((p) => loadImage(p))),
          loadImage(ELEMENTS_SHEET_PATH),
          articleUrl
            ? loadImage(`/api/image-proxy?url=${encodeURIComponent(articleUrl)}`)
            : Promise.resolve(null),
        ]);

        const heroImg = rawHero ?? (await loadImage(getFallbackCover(article)));

        const urls: Record<number, string> = {};
        for (const slide of pack!.slides) {
          const frameImg = frames[slide.slide_number - 1] ?? null;
          urls[slide.slide_number] = await renderBrandedSlide(
            slide,
            frameImg,
            heroImg,
            elementsSheet
          );
        }

        if (active) {
          setSlideUrls(urls);
        }
      } finally {
        if (active) setRenderingSlides(false);
      }
    }

    void renderAll();
    return () => {
      active = false;
    };
  }, [article, pack]);

  async function fetchDesignPack(regenerate = false) {
    setError(null);
    setLoading(true);
    setSlideUrls({});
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
              Custom Frames + 3D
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
              title="5-Slide Carousel Design နဲ့ Emoji Content ဖန်တီးနေပါသည်..."
              subtitle="Custom Frames + 3D Glass Elements + Z06-Walone Font (1080×1350 HD)"
            />
          ) : error ? (
            <div role="alert" className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200">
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
            <div className="space-y-6">
              {/* Action bar */}
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-lime-300">
                  <Images aria-hidden="true" size={15} />
                  <span>5 Custom Frame Carousel Images (1080×1350 HD)</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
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
                    title="Regenerate design"
                    className="inline-flex items-center gap-1 rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 hover:border-lime-300 hover:text-lime-300"
                  >
                    <RefreshCw aria-hidden="true" size={13} />
                    Regenerate
                  </button>
                </div>
              </div>

              {/* Horizontal Snap Carousel of all 5 Rendered 1080x1350 Branded Slides */}
              <div className="no-scrollbar -mx-1 flex snap-x snap-mandatory gap-4 overflow-x-auto px-1 pb-2">
                {pack.slides.map((slide) => {
                  const dataUrl = slideUrls[slide.slide_number];

                  return (
                    <div
                      key={slide.slide_number}
                      className="flex w-[270px] shrink-0 snap-start flex-col sm:w-[295px]"
                    >
                      <div className="relative aspect-[4/5] w-full overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950 shadow-xl">
                        {dataUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={dataUrl}
                            alt={`Slide 0${slide.slide_number}: ${slide.headline_mm}`}
                            className="size-full object-cover"
                          />
                        ) : (
                          <div className="shimmer-surface grid size-full place-items-center text-xs text-zinc-400">
                            {renderingSlides
                              ? `Rendering Slide 0${slide.slide_number}...`
                              : "Preparing..."}
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        disabled={!dataUrl || downloadingIndex !== null}
                        onClick={() => handleDownloadSlide(slide.slide_number)}
                        className="mt-2 inline-flex items-center justify-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900 py-2 text-xs font-semibold text-zinc-200 transition-colors hover:border-lime-300 hover:text-lime-300 disabled:opacity-50"
                      >
                        <Download aria-hidden="true" size={13} />
                        Download Image 0{slide.slide_number}
                      </button>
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
