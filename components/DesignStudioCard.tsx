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
import { useState } from "react";
import { CATEGORY_LABELS, httpUrl } from "@/lib/format";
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

const SLIDE_THEMES = [
  {
    bg: "from-zinc-950 via-zinc-900 to-lime-950/50",
    glow: "rgba(190, 242, 100, 0.22)",
    accent: "#bef264",
  },
  {
    bg: "from-zinc-950 via-[#101816] to-zinc-900",
    glow: "rgba(52, 211, 153, 0.2)",
    accent: "#6ee7b7",
  },
  {
    bg: "from-zinc-950 via-[#121620] to-zinc-900",
    glow: "rgba(56, 189, 248, 0.2)",
    accent: "#7dd3fc",
  },
  {
    bg: "from-zinc-950 via-[#1a1510] to-zinc-900",
    glow: "rgba(251, 191, 36, 0.2)",
    accent: "#fcd34d",
  },
  {
    bg: "from-zinc-950 via-[#161912] to-lime-950/40",
    glow: "rgba(190, 242, 100, 0.25)",
    accent: "#bef264",
  },
];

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

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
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
        // Long Burmese token without spaces — wrap by grapheme cluster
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

  if (lines.length <= maxLines) return lines;
  const trimmed = lines.slice(0, maxLines);
  trimmed[maxLines - 1] = `${trimmed[maxLines - 1].slice(0, -1)}…`;
  return trimmed;
}

async function renderSlideToDataUrl(
  slide: DesignSlide,
  article: NewsArticle,
  logoImg: HTMLImageElement | null,
  heroImg: HTMLImageElement | null
): Promise<string> {
  const W = 1080;
  const H = 1350;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");

  const theme = SLIDE_THEMES[(slide.slide_number - 1) % SLIDE_THEMES.length];
  const fontFamily = '"Plus Jakarta Sans", "CustomMyanmar", system-ui, -apple-system, sans-serif';

  // 1. Background base
  ctx.fillStyle = "#09090b";
  ctx.fillRect(0, 0, W, H);

  // Ambient radial glow
  const rad = ctx.createRadialGradient(W * 0.2, H * 0.18, 40, W * 0.3, H * 0.25, W * 0.9);
  rad.addColorStop(0, theme.glow);
  rad.addColorStop(1, "rgba(9, 9, 11, 0)");
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, W, H);

  // Subtle architectural grid
  ctx.strokeStyle = "rgba(255,255,255,0.035)";
  ctx.lineWidth = 1;
  for (let x = 0; x < W; x += 54) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }
  for (let y = 0; y < H; y += 54) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }

  // Slide 1 hero photo banner at top-middle
  if (slide.slide_number === 1 && heroImg) {
    const imgX = 72;
    const imgY = 188;
    const imgW = W - 144;
    const imgH = 520;

    ctx.save();
    drawRoundedRect(ctx, imgX, imgY, imgW, imgH, 32);
    ctx.clip();

    const scale = Math.max(imgW / heroImg.width, imgH / heroImg.height);
    const dw = heroImg.width * scale;
    const dh = heroImg.height * scale;
    ctx.drawImage(heroImg, imgX + (imgW - dw) / 2, imgY + (imgH - dh) / 2, dw, dh);

    const vignette = ctx.createLinearGradient(0, imgY + imgH * 0.45, 0, imgY + imgH);
    vignette.addColorStop(0, "rgba(9,9,11,0)");
    vignette.addColorStop(1, "rgba(9,9,11,0.75)");
    ctx.fillStyle = vignette;
    ctx.fillRect(imgX, imgY, imgW, imgH);
    ctx.restore();

    ctx.strokeStyle = "rgba(255,255,255,0.12)";
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, imgX, imgY, imgW, imgH, 32);
    ctx.stroke();
  }

  // 2. Top Brand Header (User's Logo + Tech News + Slide Counter)
  const padX = 72;
  const headerY = 68;

  if (logoImg) {
    ctx.save();
    drawRoundedRect(ctx, padX, headerY, 68, 68, 16);
    ctx.clip();
    ctx.drawImage(logoImg, padX, headerY, 68, 68);
    ctx.restore();
    ctx.strokeStyle = "rgba(190,242,100,0.4)";
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, padX, headerY, 68, 68, 16);
    ctx.stroke();
  }

  ctx.fillStyle = "#fafafa";
  ctx.font = `700 30px ${fontFamily}`;
  ctx.fillText("Tech News", padX + 86, headerY + 34);

  ctx.fillStyle = "#bef264";
  ctx.font = `600 18px ${fontFamily}`;
  ctx.fillText("AI · TECH · DEVICES", padX + 86, headerY + 60);

  // Slide counter pill (e.g. 01 / 05)
  const counterText = `0${slide.slide_number} / 05`;
  ctx.font = `700 22px ${fontFamily}`;
  const pillW = 136;
  const pillH = 48;
  const pillX = W - padX - pillW;
  const pillY = headerY + 10;

  ctx.fillStyle = "rgba(24,24,27,0.9)";
  drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 24);
  ctx.fill();
  ctx.strokeStyle = "rgba(190,242,100,0.35)";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = "#bef264";
  ctx.textAlign = "center";
  ctx.fillText(counterText, pillX + pillW / 2, pillY + 32);
  ctx.textAlign = "left";

  // 3. Slide Content Area
  let cursorY = slide.slide_number === 1 ? 765 : 230;

  // Badge + Emoji pill
  const badgeLabel = `${slide.emoji}  ${slide.badge}`;
  ctx.font = `700 26px ${fontFamily}`;
  const badgeW = Math.min(ctx.measureText(badgeLabel).width + 52, W - padX * 2);
  ctx.fillStyle = "rgba(190,242,100,0.12)";
  drawRoundedRect(ctx, padX, cursorY, badgeW, 54, 27);
  ctx.fill();
  ctx.strokeStyle = "rgba(190,242,100,0.35)";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = theme.accent;
  ctx.fillText(badgeLabel, padX + 26, cursorY + 37);
  cursorY += 108;

  // Headline
  ctx.fillStyle = "#fafafa";
  ctx.font = `700 ${slide.slide_number === 1 ? 52 : 50}px ${fontFamily}`;
  const headlineLines = wrapLines(ctx, slide.headline_mm, W - padX * 2, 4);
  for (const line of headlineLines) {
    ctx.fillText(line, padX, cursorY);
    cursorY += 74;
  }

  cursorY += 18;

  // Body text
  ctx.fillStyle = "#d4d4d8";
  ctx.font = `400 32px ${fontFamily}`;
  const bodyLines = wrapLines(
    ctx,
    slide.body_mm,
    W - padX * 2,
    slide.bullets_mm && slide.bullets_mm.length > 0 ? 4 : 8
  );
  for (const line of bodyLines) {
    ctx.fillText(line, padX, cursorY);
    cursorY += 54;
  }

  // Optional bullet cards (Slide 3 etc.)
  if (Array.isArray(slide.bullets_mm) && slide.bullets_mm.length > 0) {
    cursorY += 16;
    for (const bullet of slide.bullets_mm.slice(0, 3)) {
      ctx.font = `500 29px ${fontFamily}`;
      const bLines = wrapLines(ctx, bullet, W - padX * 2 - 76, 2);
      const boxH = Math.max(82, bLines.length * 48 + 34);
      if (cursorY + boxH > H - 150) break;

      ctx.fillStyle = "rgba(24,24,27,0.85)";
      drawRoundedRect(ctx, padX, cursorY, W - padX * 2, boxH, 20);
      ctx.fill();
      ctx.strokeStyle = "rgba(190,242,100,0.22)";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = theme.accent;
      ctx.beginPath();
      ctx.arc(padX + 32, cursorY + 42, 7, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#f4f4f5";
      let by = cursorY + 52;
      for (const bl of bLines) {
        ctx.fillText(bl, padX + 58, by);
        by += 46;
      }
      cursorY += boxH + 18;
    }
  }

  // 4. Footer bar
  ctx.strokeStyle = "rgba(255,255,255,0.1)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(padX, H - 110);
  ctx.lineTo(W - padX, H - 110);
  ctx.stroke();

  ctx.fillStyle = "#a1a1aa";
  ctx.font = `500 22px ${fontFamily}`;
  ctx.fillText(
    `${CATEGORY_LABELS[article.category]} · Source: ${article.source}`,
    padX,
    H - 58
  );

  ctx.fillStyle = "#bef264";
  ctx.textAlign = "right";
  ctx.font = `700 22px ${fontFamily}`;
  ctx.fillText(
    slide.slide_number < 5 ? "Swipe →" : "Follow for Tech News ⚡",
    W - padX,
    H - 58
  );
  ctx.textAlign = "left";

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
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedCaption, setCopiedCaption] = useState(false);
  const [downloadingIndex, setDownloadingIndex] = useState<number | "all" | null>(null);

  const previewCoverSrc = httpUrl(article.image_url) || getFallbackCover(article);

  async function fetchDesignPack(regenerate = false) {
    setError(null);
    setLoading(true);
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

  async function loadCanvasAssets() {
    if (typeof document !== "undefined" && "fonts" in document) {
      await Promise.allSettled([
        document.fonts.load('400 32px "CustomMyanmar"'),
        document.fonts.load('500 32px "CustomMyanmar"'),
        document.fonts.load('700 50px "CustomMyanmar"'),
        document.fonts.ready,
      ]);
    }
    const logoImg = await loadImage("/icon-192.png");
    const articleUrl = httpUrl(article.image_url);
    let heroImg: HTMLImageElement | null = null;
    if (articleUrl) {
      heroImg = await loadImage(`/api/image-proxy?url=${encodeURIComponent(articleUrl)}`);
    }
    if (!heroImg) {
      heroImg = await loadImage(getFallbackCover(article));
    }
    return { logoImg, heroImg };
  }

  function triggerDownload(dataUrl: string, filename: string) {
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  async function handleDownloadSlide(slide: DesignSlide) {
    if (downloadingIndex !== null) return;
    setDownloadingIndex(slide.slide_number);
    try {
      const { logoImg, heroImg } = await loadCanvasAssets();
      const dataUrl = await renderSlideToDataUrl(slide, article, logoImg, heroImg);
      triggerDownload(
        dataUrl,
        `tech-news-${article.id.slice(0, 6)}-slide-${slide.slide_number}.png`
      );
    } finally {
      setDownloadingIndex(null);
    }
  }

  async function handleDownloadAll() {
    if (!pack || downloadingIndex !== null) return;
    setDownloadingIndex("all");
    try {
      const { logoImg, heroImg } = await loadCanvasAssets();
      for (const slide of pack.slides) {
        const dataUrl = await renderSlideToDataUrl(slide, article, logoImg, heroImg);
        triggerDownload(
          dataUrl,
          `tech-news-${article.id.slice(0, 6)}-slide-${slide.slide_number}.png`
        );
        await new Promise((r) => setTimeout(r, 220));
      }
    } finally {
      setDownloadingIndex(null);
    }
  }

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
              With Your Logo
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
              subtitle="သင့် Tech News Logo ပါဝင်တဲ့ 1080×1350 HD ပုံ ၅ ပုံ + Facebook/IG Post Content"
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
                  <span>5 Branded Carousel Images (1080×1350 HD)</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={downloadingIndex !== null}
                    onClick={() => void handleDownloadAll()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-lime-300 px-3.5 py-2 text-xs font-bold text-zinc-950 transition-colors hover:bg-lime-200 disabled:opacity-50"
                  >
                    <Download aria-hidden="true" size={14} />
                    {downloadingIndex === "all" ? "Exporting 5 PNGs..." : "Download All 5 Images"}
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

              {/* Horizontal Snap Carousel of all 5 Branded Slides */}
              <div className="no-scrollbar -mx-1 flex snap-x snap-mandatory gap-4 overflow-x-auto px-1 pb-2">
                {pack.slides.map((slide) => {
                  const theme = SLIDE_THEMES[(slide.slide_number - 1) % SLIDE_THEMES.length];
                  const isExporting =
                    downloadingIndex === slide.slide_number || downloadingIndex === "all";

                  return (
                    <div
                      key={slide.slide_number}
                      className="flex w-[270px] shrink-0 snap-start flex-col sm:w-[290px]"
                    >
                      {/* 4:5 Live Branded Slide Preview */}
                      <div
                        className={`relative flex aspect-[4/5] w-full flex-col overflow-hidden rounded-2xl border border-zinc-700/80 bg-gradient-to-br ${theme.bg} p-4 shadow-xl`}
                      >
                        {/* Top Header with User's Logo */}
                        <div className="mb-3 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src="/icon-192.png"
                              alt="Tech News Logo"
                              className="size-7 rounded-lg border border-lime-300/40 object-cover"
                            />
                            <div className="leading-none">
                              <p className="text-[11px] font-bold text-zinc-50">Tech News</p>
                              <p className="mt-0.5 text-[8px] font-semibold tracking-wider text-lime-300">
                                AI · TECH · DEVICES
                              </p>
                            </div>
                          </div>
                          <span className="rounded-full border border-lime-300/35 bg-zinc-950/80 px-2 py-0.5 text-[10px] font-bold text-lime-300">
                            0{slide.slide_number} / 05
                          </span>
                        </div>

                        {/* Slide 1 Hero Photo */}
                        {slide.slide_number === 1 && (
                          <div className="relative mb-3 aspect-[16/9] w-full overflow-hidden rounded-xl border border-white/10 bg-zinc-950">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={previewCoverSrc}
                              alt=""
                              referrerPolicy="no-referrer"
                              className="size-full object-cover"
                            />
                          </div>
                        )}

                        {/* Badge + Emoji */}
                        <div className="mb-2">
                          <span className="inline-flex items-center gap-1 rounded-full border border-lime-300/30 bg-lime-300/10 px-2.5 py-0.5 text-[10px] font-bold text-lime-200">
                            <span>{slide.emoji}</span>
                            <span>{slide.badge}</span>
                          </span>
                        </div>

                        {/* Headline */}
                        <h3 className="text-[14.5px] leading-[1.45] font-bold text-zinc-50">
                          {slide.headline_mm}
                        </h3>

                        {/* Body */}
                        <p className="mt-2 line-clamp-5 text-[11.5px] leading-[1.7] text-zinc-300">
                          {slide.body_mm}
                        </p>

                        {/* Optional Bullets */}
                        {Array.isArray(slide.bullets_mm) && slide.bullets_mm.length > 0 && (
                          <ul className="mt-2.5 space-y-1.5">
                            {slide.bullets_mm.slice(0, 3).map((b, i) => (
                              <li
                                key={i}
                                className="flex gap-1.5 rounded-lg border border-lime-300/15 bg-zinc-950/60 px-2 py-1 text-[10.5px] leading-[1.55] text-zinc-200"
                              >
                                <span className="mt-1.5 size-1 shrink-0 rounded-full bg-lime-300" />
                                <span className="line-clamp-2">{b}</span>
                              </li>
                            ))}
                          </ul>
                        )}

                        {/* Footer */}
                        <div className="mt-auto flex items-center justify-between border-t border-white/10 pt-2 text-[9.5px]">
                          <span className="truncate text-zinc-400">{article.source}</span>
                          <span className="shrink-0 font-bold text-lime-300">
                            {slide.slide_number < 5 ? "Swipe →" : "Follow ⚡"}
                          </span>
                        </div>
                      </div>

                      {/* Download Individual Slide PNG */}
                      <button
                        type="button"
                        disabled={downloadingIndex !== null}
                        onClick={() => void handleDownloadSlide(slide)}
                        className="mt-2 inline-flex items-center justify-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900 py-2 text-xs font-semibold text-zinc-200 transition-colors hover:border-lime-300 hover:text-lime-300 disabled:opacity-50"
                      >
                        <Download aria-hidden="true" size={13} />
                        {isExporting ? "Exporting..." : `Download Image ${slide.slide_number}`}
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
                    Post Content (Emoji ပါပြီးသား)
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
