import type { SlideLayoutId } from "./gemini";

export interface DesignSlideData {
  slide_number: number;
  badge: string;
  emoji: string;
  headline_mm: string;
  body_mm: string;
  bullets_mm?: string[];
  visual_prompt?: string;
  layout_style?: SlideLayoutId;
}

export interface SubjectBrandMeta {
  name: string;
  logoImg: HTMLImageElement | null;
}

// Locked to Midnight Signal — crisp Obsidian + Electric Lime editorial palette
const PALETTE = {
  bg: "#090b0f",
  bgSecondary: "#10151b",
  cardBg: "#11161d",
  cardBorder: "rgba(190, 242, 100, 0.22)",
  imageBorder: "rgba(255, 255, 255, 0.14)",
  textPrimary: "#ffffff",
  textSecondary: "#d4d4d8",
  textMuted: "#a1a1aa",
  accent: "#bef264",
  accentText: "#090b0f",
  accentSoft: "rgba(190, 242, 100, 0.13)",
  gridColor: "rgba(190, 242, 100, 0.055)",
};

const FONT_FAMILY =
  '"Plus Jakarta Sans", "CustomMyanmar", system-ui, -apple-system, sans-serif';

// Exact 8-column Swiss grid aligned to CARD_X=64, CARD_W=952 (8 * 119 = 952)
const CANVAS_W = 1080;
const CANVAS_H = 1350;
const GRID_MARGIN = 64;
const GRID_COL = 119;
const CARD_X = GRID_MARGIN;
const CARD_W = CANVAS_W - GRID_MARGIN * 2; // 952
const SAFE_TOP = 152;
const SAFE_BOTTOM = 1192;
const BLOCK_GAP = 28;

export function resolveSlideLayout(slide: DesignSlideData): SlideLayoutId {
  if (slide.layout_style) return slide.layout_style;
  if (slide.slide_number === 1) return "top_image_card";
  if (slide.slide_number === 2) return "top_image_card";
  if (slide.slide_number === 3) return "bento_checklist";
  if (slide.slide_number === 4) return "top_text_card";
  return "clean_cta_outro";
}

export function getLayoutImageDims(layout: SlideLayoutId): { w: number; h: number } {
  switch (layout) {
    case "top_image_card":
    case "top_text_card":
    case "clean_cta_outro":
      return { w: 960, h: 640 };
    case "split_side_image":
      return { w: 512, h: 960 };
    case "bento_checklist":
      return { w: 512, h: 400 };
  }
}

function roundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawRoundedCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.save();
  roundedRectPath(ctx, x, y, w, h, r);
  ctx.clip();

  // Fill dark base inside image box first in case of transparent PNGs
  ctx.fillStyle = "#0d1117";
  ctx.fillRect(x, y, w, h);

  const scale = Math.max(w / img.width, h / img.height);
  const dw = img.width * scale;
  const dh = img.height * scale;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  ctx.restore();

  // Crisp subtle border aligned to exact integer pixels
  ctx.save();
  roundedRectPath(ctx, x, y, w, h, r);
  ctx.strokeStyle = PALETTE.imageBorder;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

// Syllable-safe tokenizer for Myanmar Unicode + English words.
// NEVER splits a Myanmar consonant from its medials (ြ ွ ှ ျ), vowel signs (ာ ိ ီ ု ူ ေ),
// tone marks (့ း), stacked subjoined consonants (္+C), or killer consonants (C+်).
const MYANMAR_TOKEN_RE =
  /(?:[\u1000-\u102A\u103F\u104E](?:\u1039[\u1000-\u1021])?[\u102B-\u1038\u103A-\u103E]*(?:[\u1000-\u1021]\u103A[\u1037\u1038]?)*[\u104A\u104B.,!?:;'"”’)\]]*|[^\s\u1000-\u109F]+|[\u1000-\u109F]+| )/gu;

function tokenizeForWrap(paragraph: string): string[] {
  const normalized = paragraph.replace(/[ \t]+/g, " ").trim();
  if (!normalized) return [];
  return normalized.match(MYANMAR_TOKEN_RE) ?? [normalized];
}

function wrapAllLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const lines: string[] = [];
  const paragraphs = text.split(/\n+/);

  for (const para of paragraphs) {
    const tokens = tokenizeForWrap(para);
    let current = "";

    for (const token of tokens) {
      // Skip leading space at start of a new line
      if (token === " " && !current) continue;

      const candidate = current + token;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else if (current) {
        lines.push(current.trimEnd());
        current = token === " " ? "" : token;
      } else {
        // Single token wider than maxWidth (e.g., very long English URL/word)
        lines.push(token.trimEnd());
        current = "";
      }
    }

    if (current.trim()) {
      lines.push(current.trimEnd());
    }
  }

  return lines;
}

interface FittedTextBlock {
  lines: string[];
  fontSize: number;
  lineHeight: number;
  totalHeight: number;
}

function measureFittedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxHeight: number,
  weight: 400 | 700,
  preferredSize: number,
  minSize: number,
  lineHeightRatio: number,
  step: number
): FittedTextBlock {
  let fontSize = preferredSize;
  let lineHeight = Math.round(fontSize * lineHeightRatio);
  let lines: string[] = [];

  while (fontSize >= minSize) {
    ctx.font = `${weight} ${fontSize}px ${FONT_FAMILY}`;
    lineHeight = Math.round(fontSize * lineHeightRatio);
    lines = wrapAllLines(ctx, text, maxWidth);
    if (lines.length * lineHeight <= maxHeight) break;
    fontSize -= step;
  }

  return {
    lines,
    fontSize,
    lineHeight,
    totalHeight: Math.max(lineHeight, lines.length * lineHeight),
  };
}

// Use textBaseline = "alphabetic" with explicit ascent offset so iOS Safari, Android Chrome,
// and Desktop Chrome render Myanmar diacritics at the exact same vertical coordinates.
function drawFittedTwoToneLines(
  ctx: CanvasRenderingContext2D,
  block: FittedTextBlock,
  x: number,
  topY: number,
  centered = false
) {
  ctx.save();
  ctx.font = `700 ${block.fontSize}px ${FONT_FAMILY}`;
  ctx.textAlign = centered ? "center" : "left";
  ctx.textBaseline = "alphabetic";

  const baselineOffset = Math.round(block.fontSize * 0.9);
  let y = topY + baselineOffset;
  block.lines.forEach((line, idx) => {
    const isAccent = block.lines.length >= 2 && idx === block.lines.length - 1;
    ctx.fillStyle = isAccent ? PALETTE.accent : PALETTE.textPrimary;
    ctx.fillText(line, x, y);
    y += block.lineHeight;
  });
  ctx.restore();
}

function drawFittedBodyLines(
  ctx: CanvasRenderingContext2D,
  block: FittedTextBlock,
  x: number,
  topY: number,
  color: string,
  centered = false
) {
  ctx.save();
  ctx.font = `400 ${block.fontSize}px ${FONT_FAMILY}`;
  ctx.fillStyle = color;
  ctx.textAlign = centered ? "center" : "left";
  ctx.textBaseline = "alphabetic";

  const baselineOffset = Math.round(block.fontSize * 0.9);
  let y = topY + baselineOffset;
  for (const line of block.lines) {
    ctx.fillText(line, x, y);
    y += block.lineHeight;
  }
  ctx.restore();
}

function drawMidnightBackground(ctx: CanvasRenderingContext2D) {
  const grad = ctx.createLinearGradient(0, 0, CANVAS_W, CANVAS_H);
  grad.addColorStop(0, PALETTE.bg);
  grad.addColorStop(1, PALETTE.bgSecondary);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // Subtle Swiss editorial grid aligned precisely to CARD_X (64) and 8 columns (119px each)
  ctx.save();
  ctx.strokeStyle = PALETTE.gridColor;
  ctx.lineWidth = 1;
  for (let col = 0; col <= 8; col++) {
    const gx = Math.round(GRID_MARGIN + col * GRID_COL) + 0.5;
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, CANVAS_H);
    ctx.stroke();
  }
  for (let gy = SAFE_TOP; gy <= SAFE_BOTTOM; gy += 130) {
    const yLine = Math.round(gy) + 0.5;
    ctx.beginPath();
    ctx.moveTo(0, yLine);
    ctx.lineTo(CANVAS_W, yLine);
    ctx.stroke();
  }
  ctx.restore();

  // Soft top-right ambient lime glow
  ctx.save();
  const glow = ctx.createRadialGradient(
    CANVAS_W * 0.86,
    CANVAS_H * 0.12,
    20,
    CANVAS_W * 0.86,
    CANVAS_H * 0.12,
    500
  );
  glow.addColorStop(0, "rgba(190, 242, 100, 0.10)");
  glow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.restore();
}

function drawCardSurface(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius = 28
) {
  ctx.save();
  roundedRectPath(ctx, x, y, w, h, radius);
  ctx.fillStyle = PALETTE.cardBg;
  ctx.fill();
  ctx.strokeStyle = PALETTE.cardBorder;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

function drawPillBadge(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  solid = false,
  centered = false
): { bottom: number; width: number } {
  ctx.save();
  ctx.font = `700 20px ${FONT_FAMILY}`;
  const label = text.toUpperCase();
  const tw = ctx.measureText(label).width;
  const padX = 20;
  const h = 42;
  const w = Math.round(tw + padX * 2);
  const drawX = centered ? Math.round(x - w / 2) : x;

  roundedRectPath(ctx, drawX, y, w, h, 999);
  ctx.fillStyle = solid ? PALETTE.accent : PALETTE.accentSoft;
  ctx.fill();
  if (!solid) {
    ctx.strokeStyle = "rgba(190, 242, 100, 0.28)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  ctx.fillStyle = solid ? PALETTE.accentText : PALETTE.accent;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(label, drawX + padX, y + h / 2 + 1);
  ctx.restore();
  return { bottom: y + h, width: w };
}

function drawBrandHeader(
  ctx: CanvasRenderingContext2D,
  logoImg: HTMLImageElement | null,
  slideNumber: number
) {
  const x = GRID_MARGIN;
  const y = 48;
  const logoSize = 64;

  ctx.save();
  if (logoImg) {
    drawRoundedCoverImage(ctx, logoImg, x, y, logoSize, logoSize, 16);
  } else {
    roundedRectPath(ctx, x, y, logoSize, logoSize, 16);
    ctx.fillStyle = "#121814";
    ctx.fill();
    ctx.strokeStyle = PALETTE.accent;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = PALETTE.accent;
    ctx.font = `700 32px ${FONT_FAMILY}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("⚡", x + logoSize / 2, y + logoSize / 2 + 2);
  }
  ctx.restore();

  ctx.save();
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = PALETTE.textPrimary;
  ctx.font = `700 30px ${FONT_FAMILY}`;
  ctx.fillText("Tech News", x + logoSize + 18, y + 30);

  ctx.fillStyle = PALETTE.accent;
  ctx.font = `700 14px ${FONT_FAMILY}`;
  ctx.fillText("AI  ·  TECH  ·  DEVICES", x + logoSize + 18, y + 54);

  const numText = `0${slideNumber}`;
  const totalText = " / 05";
  ctx.font = `700 28px ${FONT_FAMILY}`;
  const wNum = ctx.measureText(numText).width;
  ctx.font = `600 22px ${FONT_FAMILY}`;
  const wTotal = ctx.measureText(totalText).width;

  const rightX = CANVAS_W - GRID_MARGIN;
  ctx.fillStyle = "rgba(255,255,255,0.45)";
  ctx.fillText(totalText, rightX - wTotal, y + 39);

  ctx.fillStyle = PALETTE.accent;
  ctx.font = `700 28px ${FONT_FAMILY}`;
  ctx.fillText(numText, rightX - wTotal - wNum, y + 39);
  ctx.restore();
}

function drawProgressFooter(
  ctx: CanvasRenderingContext2D,
  slideNumber: number,
  badge: string
) {
  const barY = 1230;
  const startX = GRID_MARGIN;
  const totalW = CARD_W;
  const gap = 14;
  const segW = (totalW - gap * 4) / 5;

  for (let i = 0; i < 5; i++) {
    const sx = startX + i * (segW + gap);
    roundedRectPath(ctx, sx, barY, segW, 5, 3);
    ctx.fillStyle = i < slideNumber ? PALETTE.accent : "rgba(255,255,255,0.16)";
    ctx.fill();
  }

  ctx.save();
  ctx.fillStyle = "rgba(255,255,255,0.78)";
  ctx.font = `600 21px ${FONT_FAMILY}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillText(`✦  ${badge.toUpperCase()}`, GRID_MARGIN, 1288);

  if (slideNumber < 5) {
    ctx.fillStyle = PALETTE.accent;
    ctx.font = `700 23px ${FONT_FAMILY}`;
    ctx.textAlign = "right";
    ctx.fillText("Swipe  →", CANVAS_W - GRID_MARGIN, 1288);
  } else {
    const pillW = 192;
    const pillH = 52;
    const px = CANVAS_W - GRID_MARGIN - pillW;
    const py = 1254;
    roundedRectPath(ctx, px, py, pillW, pillH, 999);
    ctx.fillStyle = PALETTE.accent;
    ctx.fill();

    ctx.fillStyle = PALETTE.accentText;
    ctx.font = `700 23px ${FONT_FAMILY}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("Follow  +", px + pillW / 2, py + pillH / 2 + 1);
  }
  ctx.restore();
}

function computeTextCardMetrics(
  ctx: CanvasRenderingContext2D,
  slide: DesignSlideData,
  cardW: number,
  maxCardH: number,
  headlinePreferredSize: number
) {
  const padX = 44;
  const padTop = 38;
  const padBot = 42;
  const accentBarH = 6;
  const gapAfterAccent = 20;
  const pillH = 42;
  const gapAfterPill = 26;
  const gapAfterHeadline = 20;

  const innerW = cardW - padX * 2;
  const fixedChrome =
    padTop + accentBarH + gapAfterAccent + pillH + gapAfterPill + gapAfterHeadline + padBot;
  const availableTextH = Math.max(190, maxCardH - fixedChrome);

  const headline = measureFittedText(
    ctx,
    slide.headline_mm,
    innerW,
    Math.round(availableTextH * 0.56),
    700,
    headlinePreferredSize,
    34,
    1.42,
    3
  );

  const bodyMaxH = Math.max(90, availableTextH - headline.totalHeight);
  const body = measureFittedText(
    ctx,
    slide.body_mm,
    innerW,
    bodyMaxH,
    400,
    29,
    21,
    1.64,
    2
  );

  const cardH = Math.round(fixedChrome + headline.totalHeight + body.totalHeight);
  return {
    cardH,
    padX,
    padTop,
    accentBarH,
    gapAfterAccent,
    pillH,
    gapAfterPill,
    gapAfterHeadline,
    headline,
    body,
  };
}

function drawSubjectBrandPill(
  ctx: CanvasRenderingContext2D,
  brand: SubjectBrandMeta,
  rightX: number,
  y: number,
  maxAllowedWidth: number
) {
  ctx.save();
  ctx.font = `700 19px ${FONT_FAMILY}`;
  let label = brand.name.slice(0, 22);
  const iconSize = brand.logoImg ? 26 : 0;
  const iconGap = brand.logoImg ? 10 : 0;
  const padX = 16;
  const h = 42;

  while (label.length > 4 && padX * 2 + iconSize + iconGap + ctx.measureText(label).width > maxAllowedWidth) {
    label = label.slice(0, -1);
  }
  const textW = ctx.measureText(label).width;
  const w = Math.round(padX * 2 + iconSize + iconGap + textW);
  if (w > maxAllowedWidth) {
    ctx.restore();
    return;
  }

  const drawX = rightX - w;
  roundedRectPath(ctx, drawX, y, w, h, 999);
  ctx.fillStyle = "rgba(255, 255, 255, 0.06)";
  ctx.fill();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.16)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  if (brand.logoImg) {
    drawRoundedCoverImage(
      ctx,
      brand.logoImg,
      drawX + padX - 2,
      y + (h - iconSize) / 2,
      iconSize,
      iconSize,
      7
    );
  }

  ctx.fillStyle = "#f4f4f5";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(label, drawX + padX + iconSize + iconGap, y + h / 2 + 1);
  ctx.restore();
}

function drawContentHuggingTextCard(
  ctx: CanvasRenderingContext2D,
  slide: DesignSlideData,
  cardX: number,
  cardY: number,
  cardW: number,
  metrics: ReturnType<typeof computeTextCardMetrics>,
  solidPill = false,
  subjectBrand?: SubjectBrandMeta | null
) {
  drawCardSurface(ctx, cardX, cardY, cardW, metrics.cardH, 28);

  // Crisp top lime accent bar
  ctx.save();
  roundedRectPath(ctx, cardX + metrics.padX, cardY + metrics.padTop, 72, metrics.accentBarH, 3);
  ctx.fillStyle = PALETTE.accent;
  ctx.fill();
  ctx.restore();

  const pillY = cardY + metrics.padTop + metrics.accentBarH + metrics.gapAfterAccent;
  const leftPill = drawPillBadge(
    ctx,
    `${slide.emoji}  ${slide.badge}`,
    cardX + metrics.padX,
    pillY,
    solidPill
  );

  // Only draw official brand pill if there is generous non-overlapping room on the right
  if (subjectBrand && subjectBrand.name && cardW >= 700) {
    const innerW = cardW - metrics.padX * 2;
    const remainingW = innerW - leftPill.width - 24;
    if (remainingW >= 140) {
      drawSubjectBrandPill(ctx, subjectBrand, cardX + cardW - metrics.padX, pillY, remainingW);
    }
  }

  const headlineY = leftPill.bottom + metrics.gapAfterPill;
  drawFittedTwoToneLines(ctx, metrics.headline, cardX + metrics.padX, headlineY, false);

  const bodyY = headlineY + metrics.headline.totalHeight + metrics.gapAfterHeadline;
  drawFittedBodyLines(ctx, metrics.body, cardX + metrics.padX, bodyY, PALETTE.textSecondary, false);
}

export async function renderDynamicSlide(
  slide: DesignSlideData,
  slideVisual: HTMLImageElement | null,
  logoImg: HTMLImageElement | null,
  subjectBrand?: SubjectBrandMeta | null
): Promise<string> {
  const canvas = document.createElement("canvas");
  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");

  const layout = resolveSlideLayout(slide);

  drawMidnightBackground(ctx);
  drawBrandHeader(ctx, logoImg, slide.slide_number);

  // ---------------------------------------------------------------------------
  // 1. TOP IMAGE CARD — Clean Top Image Rectangle + Content-Hugging Text Card below
  // ---------------------------------------------------------------------------
  if (layout === "top_image_card") {
    const headlineSize = slide.slide_number === 1 ? 54 : 46;
    const metrics = computeTextCardMetrics(ctx, slide, CARD_W, 560, headlineSize);
    const cardY = SAFE_BOTTOM - metrics.cardH;
    const imgH = Math.max(380, cardY - BLOCK_GAP - SAFE_TOP);

    if (slideVisual) {
      drawRoundedCoverImage(ctx, slideVisual, CARD_X, SAFE_TOP, CARD_W, imgH, 28);
    } else {
      drawCardSurface(ctx, CARD_X, SAFE_TOP, CARD_W, imgH, 28);
    }

    drawContentHuggingTextCard(
      ctx,
      slide,
      CARD_X,
      cardY,
      CARD_W,
      metrics,
      slide.slide_number === 1,
      subjectBrand
    );

    drawProgressFooter(ctx, slide.slide_number, slide.badge);
    return canvas.toDataURL("image/png");
  }

  // ---------------------------------------------------------------------------
  // 2. TOP TEXT CARD — Content-Hugging Text Card on top + Clean Image Rectangle below
  // ---------------------------------------------------------------------------
  if (layout === "top_text_card") {
    const headlineSize = slide.slide_number === 1 ? 54 : 46;
    const metrics = computeTextCardMetrics(ctx, slide, CARD_W, 540, headlineSize);
    const cardY = SAFE_TOP;

    drawContentHuggingTextCard(
      ctx,
      slide,
      CARD_X,
      cardY,
      CARD_W,
      metrics,
      slide.slide_number === 1,
      subjectBrand
    );

    const imgY = cardY + metrics.cardH + BLOCK_GAP;
    const imgH = Math.max(360, SAFE_BOTTOM - imgY);

    if (slideVisual) {
      drawRoundedCoverImage(ctx, slideVisual, CARD_X, imgY, CARD_W, imgH, 28);
    } else {
      drawCardSurface(ctx, CARD_X, imgY, CARD_W, imgH, 28);
    }

    drawProgressFooter(ctx, slide.slide_number, slide.badge);
    return canvas.toDataURL("image/png");
  }

  // ---------------------------------------------------------------------------
  // 3. SPLIT SIDE IMAGE — Content-Hugging Left Text Card + Clean Right Vertical Image
  // ---------------------------------------------------------------------------
  if (layout === "split_side_image") {
    // 4 columns left (476px) + 28px gap + remaining right (448px)
    const leftW = 476;
    const rightX = CARD_X + leftW + BLOCK_GAP;
    const rightW = CANVAS_W - GRID_MARGIN - rightX;

    const metrics = computeTextCardMetrics(ctx, slide, leftW, SAFE_BOTTOM - SAFE_TOP, 44);
    const cardY = SAFE_TOP + Math.round((SAFE_BOTTOM - SAFE_TOP - metrics.cardH) / 2);

    drawContentHuggingTextCard(ctx, slide, CARD_X, cardY, leftW, metrics, false);

    if (slideVisual) {
      drawRoundedCoverImage(ctx, slideVisual, rightX, SAFE_TOP, rightW, SAFE_BOTTOM - SAFE_TOP, 28);
    } else {
      drawCardSurface(ctx, rightX, SAFE_TOP, rightW, SAFE_BOTTOM - SAFE_TOP, 28);
    }

    drawProgressFooter(ctx, slide.slide_number, slide.badge);
    return canvas.toDataURL("image/png");
  }

  // ---------------------------------------------------------------------------
  // 4. BENTO CHECKLIST — Clean Top Header + Side Square Visual + 3 Grid-Aligned Bento Cards
  // ---------------------------------------------------------------------------
  if (layout === "bento_checklist") {
    const topH = 280;
    const imgSize = 280;
    const imgX = CANVAS_W - GRID_MARGIN - imgSize;
    const leftW = imgX - CARD_X - 28;

    if (slideVisual) {
      drawRoundedCoverImage(ctx, slideVisual, imgX, SAFE_TOP, imgSize, topH, 26);
    } else {
      drawCardSurface(ctx, imgX, SAFE_TOP, imgSize, topH, 26);
    }

    const leftPill = drawPillBadge(ctx, `${slide.emoji}  ${slide.badge}`, CARD_X, SAFE_TOP + 10, false);
    const headline = measureFittedText(
      ctx,
      slide.headline_mm,
      leftW,
      topH - 76,
      700,
      46,
      32,
      1.42,
      3
    );
    drawFittedTwoToneLines(ctx, headline, CARD_X, leftPill.bottom + 24, false);

    const bullets =
      Array.isArray(slide.bullets_mm) && slide.bullets_mm.length > 0
        ? slide.bullets_mm.slice(0, 3)
        : [slide.body_mm];

    const listTop = SAFE_TOP + topH + 32;
    const cardGap = 22;
    const availableH = SAFE_BOTTOM - listTop;
    const cardH = Math.floor((availableH - cardGap * (bullets.length - 1)) / bullets.length);

    bullets.forEach((rawBullet, idx) => {
      const cy = listTop + idx * (cardH + cardGap);
      drawCardSurface(ctx, CARD_X, cy, CARD_W, cardH, 24);

      const badgeSize = 72;
      const badgeX = CARD_X + 30;
      const badgeY = cy + Math.round((cardH - badgeSize) / 2);

      ctx.save();
      roundedRectPath(ctx, badgeX, badgeY, badgeSize, badgeSize, 18);
      ctx.fillStyle = PALETTE.accentSoft;
      ctx.fill();
      ctx.strokeStyle = PALETTE.accent;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = PALETTE.accent;
      ctx.font = `700 30px ${FONT_FAMILY}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(`0${idx + 1}`, badgeX + badgeSize / 2, badgeY + badgeSize / 2 + 1);
      ctx.restore();

      const colonIdx = rawBullet.indexOf(":");
      const itemTitle =
        colonIdx > 0 && colonIdx < 48 ? rawBullet.slice(0, colonIdx).trim() : rawBullet;
      const itemDesc =
        colonIdx > 0 && colonIdx < 48 ? rawBullet.slice(colonIdx + 1).trim() : "";

      const textX = badgeX + badgeSize + 28;
      const textMaxW = CARD_X + CARD_W - 34 - textX;

      if (itemDesc) {
        let titleSize = 29;
        ctx.font = `700 ${titleSize}px ${FONT_FAMILY}`;
        while (titleSize > 22 && ctx.measureText(itemTitle).width > textMaxW) {
          titleSize -= 2;
          ctx.font = `700 ${titleSize}px ${FONT_FAMILY}`;
        }

        const titleH = Math.round(titleSize * 1.38);
        const descBlock = measureFittedText(
          ctx,
          itemDesc,
          textMaxW,
          Math.max(54, cardH - titleH - 52),
          400,
          24,
          18,
          1.56,
          2
        );

        const contentH = titleH + 10 + descBlock.totalHeight;
        const startY = cy + Math.max(22, Math.round((cardH - contentH) / 2));

        ctx.save();
        ctx.font = `700 ${titleSize}px ${FONT_FAMILY}`;
        ctx.fillStyle = PALETTE.textPrimary;
        ctx.textAlign = "left";
        ctx.textBaseline = "alphabetic";
        ctx.fillText(itemTitle, textX, startY + Math.round(titleSize * 0.9));
        ctx.restore();

        drawFittedBodyLines(
          ctx,
          descBlock,
          textX,
          startY + titleH + 10,
          PALETTE.textSecondary,
          false
        );
      } else {
        const singleBlock = measureFittedText(
          ctx,
          itemTitle,
          textMaxW,
          cardH - 44,
          400,
          27,
          20,
          1.56,
          2
        );
        const startY = cy + Math.max(22, Math.round((cardH - singleBlock.totalHeight) / 2));
        drawFittedBodyLines(ctx, singleBlock, textX, startY, PALETTE.textPrimary, false);
      }
    });

    drawProgressFooter(ctx, slide.slide_number, slide.badge);
    return canvas.toDataURL("image/png");
  }

  // ---------------------------------------------------------------------------
  // 5. CLEAN CTA OUTRO — Unobstructed Top Image + Content-Hugging Centered CTA Card
  // ---------------------------------------------------------------------------
  const ctaInnerW = CARD_W - 96;
  const ctaHeadline = measureFittedText(ctx, slide.headline_mm, ctaInnerW, 180, 700, 46, 32, 1.42, 3);
  const ctaBody = measureFittedText(ctx, slide.body_mm, ctaInnerW - 24, 130, 400, 28, 20, 1.62, 2);

  const ctaPadTop = 40;
  const ctaPillH = 42;
  const ctaGap1 = 26;
  const ctaGap2 = 18;
  const ctaGap3 = 30;
  const ctaActionRowH = 50;
  const ctaPadBot = 40;

  const ctaCardH = Math.round(
    ctaPadTop +
      ctaPillH +
      ctaGap1 +
      ctaHeadline.totalHeight +
      ctaGap2 +
      ctaBody.totalHeight +
      ctaGap3 +
      ctaActionRowH +
      ctaPadBot
  );

  const ctaCardY = SAFE_BOTTOM - ctaCardH;
  const ctaImgH = Math.max(360, ctaCardY - BLOCK_GAP - SAFE_TOP);

  if (slideVisual) {
    drawRoundedCoverImage(ctx, slideVisual, CARD_X, SAFE_TOP, CARD_W, ctaImgH, 28);
  } else {
    drawCardSurface(ctx, CARD_X, SAFE_TOP, CARD_W, ctaImgH, 28);
  }

  drawCardSurface(ctx, CARD_X, ctaCardY, CARD_W, ctaCardH, 28);

  const pill = drawPillBadge(
    ctx,
    `${slide.emoji}  ${slide.badge}`,
    CANVAS_W / 2,
    ctaCardY + ctaPadTop,
    true,
    true
  );

  const hlY = pill.bottom + ctaGap1;
  drawFittedTwoToneLines(ctx, ctaHeadline, CANVAS_W / 2, hlY, true);

  const bodyY = hlY + ctaHeadline.totalHeight + ctaGap2;
  drawFittedBodyLines(ctx, ctaBody, CANVAS_W / 2, bodyY, PALETTE.textSecondary, true);

  const actions = ["🔖 Save ထားမယ်", "💬 Comment ရေးမယ်", "↗ Share လုပ်မယ်"];
  ctx.save();
  ctx.font = `600 20px ${FONT_FAMILY}`;
  const pillWidths = actions.map((a) => Math.round(ctx.measureText(a).width + 38));
  const gap = 16;
  const totalPillW = pillWidths.reduce((s, w) => s + w, 0) + gap * (actions.length - 1);
  let curX = Math.round((CANVAS_W - totalPillW) / 2);
  const stripY = bodyY + ctaBody.totalHeight + ctaGap3;

  actions.forEach((label, i) => {
    const pw = pillWidths[i];
    roundedRectPath(ctx, curX, stripY, pw, ctaActionRowH, 999);
    ctx.fillStyle = "rgba(255, 255, 255, 0.06)";
    ctx.fill();
    ctx.strokeStyle = "rgba(190, 242, 100, 0.28)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = "#f4f4f5";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, curX + pw / 2, stripY + ctaActionRowH / 2 + 1);
    curX += pw + gap;
  });
  ctx.restore();

  drawProgressFooter(ctx, slide.slide_number, slide.badge);
  return canvas.toDataURL("image/png");
}
