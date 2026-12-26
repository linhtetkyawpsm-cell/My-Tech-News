import type { DesignThemeId, SlideLayoutId } from "./gemini";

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

export interface ThemePreset {
  id: DesignThemeId;
  label: string;
  labelMm: string;
  isLight: boolean;
  bg: string;
  bgSecondary: string;
  surface: string;
  surfaceBorder: string;
  textPrimary: string;
  textSecondary: string;
  accent: string;
  accentText: string;
  accentSoft: string;
  gridColor: string;
  scrimRgb: string;
}

export const THEME_PRESETS: Record<DesignThemeId, ThemePreset> = {
  "editorial-cream": {
    id: "editorial-cream",
    label: "Magazine Ivory",
    labelMm: "မဂ္ဂဇင်း စတိုင်",
    isLight: true,
    bg: "#f5f1e8",
    bgSecondary: "#ebe4d6",
    surface: "rgba(255, 253, 248, 0.92)",
    surfaceBorder: "rgba(17, 17, 17, 0.14)",
    textPrimary: "#121212",
    textSecondary: "#3f3d38",
    accent: "#ea580c",
    accentText: "#ffffff",
    accentSoft: "rgba(234, 88, 12, 0.13)",
    gridColor: "rgba(17, 17, 17, 0.06)",
    scrimRgb: "18, 16, 14",
  },
  "midnight-signal": {
    id: "midnight-signal",
    label: "Midnight Signal",
    labelMm: "Neon Tech",
    isLight: false,
    bg: "#090b0f",
    bgSecondary: "#12161d",
    surface: "rgba(16, 20, 26, 0.84)",
    surfaceBorder: "rgba(190, 242, 100, 0.24)",
    textPrimary: "#ffffff",
    textSecondary: "#d4d4d8",
    accent: "#bef264",
    accentText: "#090b0f",
    accentSoft: "rgba(190, 242, 100, 0.14)",
    gridColor: "rgba(190, 242, 100, 0.06)",
    scrimRgb: "9, 11, 15",
  },
  "breaking-crimson": {
    id: "breaking-crimson",
    label: "Breaking Alert",
    labelMm: "အရေးကြီး သတင်း",
    isLight: false,
    bg: "#0c0809",
    bgSecondary: "#180f12",
    surface: "rgba(22, 14, 16, 0.86)",
    surfaceBorder: "rgba(255, 77, 61, 0.30)",
    textPrimary: "#ffffff",
    textSecondary: "#e4d8d8",
    accent: "#ff4d3d",
    accentText: "#ffffff",
    accentSoft: "rgba(255, 77, 61, 0.16)",
    gridColor: "rgba(255, 77, 61, 0.06)",
    scrimRgb: "12, 8, 9",
  },
  "cobalt-glass": {
    id: "cobalt-glass",
    label: "Cobalt Studio",
    labelMm: "Gadget Glass",
    isLight: false,
    bg: "#070d1a",
    bgSecondary: "#0f1a30",
    surface: "rgba(14, 24, 44, 0.82)",
    surfaceBorder: "rgba(56, 189, 248, 0.28)",
    textPrimary: "#f8fafc",
    textSecondary: "#cbd5e1",
    accent: "#38bdf8",
    accentText: "#06111e",
    accentSoft: "rgba(56, 189, 248, 0.15)",
    gridColor: "rgba(56, 189, 248, 0.06)",
    scrimRgb: "7, 13, 26",
  },
  "violet-future": {
    id: "violet-future",
    label: "Future AI",
    labelMm: "AI အနာဂတ်",
    isLight: false,
    bg: "#0b0714",
    bgSecondary: "#170f29",
    surface: "rgba(21, 14, 38, 0.84)",
    surfaceBorder: "rgba(192, 132, 252, 0.28)",
    textPrimary: "#faf5ff",
    textSecondary: "#ddd6fe",
    accent: "#c084fc",
    accentText: "#0b0714",
    accentSoft: "rgba(192, 132, 252, 0.16)",
    gridColor: "rgba(192, 132, 252, 0.06)",
    scrimRgb: "11, 7, 20",
  },
  "emerald-growth": {
    id: "emerald-growth",
    label: "Growth & Money",
    labelMm: "လုပ်ငန်း / တိုးတက်ရေး",
    isLight: false,
    bg: "#07110d",
    bgSecondary: "#0e2019",
    surface: "rgba(12, 28, 22, 0.85)",
    surfaceBorder: "rgba(52, 211, 153, 0.28)",
    textPrimary: "#f0fdf4",
    textSecondary: "#cbd5d1",
    accent: "#34d399",
    accentText: "#051a12",
    accentSoft: "rgba(52, 211, 153, 0.15)",
    gridColor: "rgba(52, 211, 153, 0.06)",
    scrimRgb: "7, 17, 13",
  },
};

export const THEME_LIST: ThemePreset[] = Object.values(THEME_PRESETS);

const FONT_FAMILY =
  '"Plus Jakarta Sans", "CustomMyanmar", system-ui, -apple-system, sans-serif';

export function resolveSlideLayout(slide: DesignSlideData): SlideLayoutId {
  if (slide.layout_style) return slide.layout_style;
  if (slide.slide_number === 1) return "hero_poster";
  if (slide.slide_number === 2) return "magazine_top_photo";
  if (slide.slide_number === 3) return "bento_checklist";
  if (slide.slide_number === 4) return "full_bleed_glass";
  return "cta_outro";
}

export function getLayoutImageDims(layout: SlideLayoutId): { w: number; h: number } {
  switch (layout) {
    case "hero_poster":
    case "full_bleed_glass":
    case "spotlight_quote":
    case "cta_outro":
      return { w: 768, h: 960 };
    case "split_editorial":
    case "magazine_top_photo":
      return { w: 960, h: 640 };
    case "asymmetric_split":
      return { w: 576, h: 960 };
    case "bento_checklist":
      return { w: 960, h: 384 };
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

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number
) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  const scale = Math.max(w / img.width, h / img.height);
  const dw = img.width * scale;
  const dh = img.height * scale;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  ctx.restore();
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
  const scale = Math.max(w / img.width, h / img.height);
  const dw = img.width * scale;
  const dh = img.height * scale;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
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

function drawAutoFitTwoToneHeadline(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  startY: number,
  maxWidth: number,
  maxHeight: number,
  preferredSize: number,
  minSize: number,
  primaryColor: string,
  accentColor: string,
  centered = false
): number {
  let fontSize = preferredSize;
  let lineHeight = Math.round(fontSize * 1.32);
  let lines: string[] = [];

  while (fontSize >= minSize) {
    ctx.font = `700 ${fontSize}px ${FONT_FAMILY}`;
    lineHeight = Math.round(fontSize * 1.32);
    lines = wrapAllLines(ctx, text, maxWidth);
    if (lines.length * lineHeight <= maxHeight) break;
    fontSize -= 3;
  }

  ctx.font = `700 ${fontSize}px ${FONT_FAMILY}`;
  ctx.textAlign = centered ? "center" : "left";

  let y = startY;
  lines.forEach((line, idx) => {
    const isAccent = lines.length >= 2 && idx === lines.length - 1;
    ctx.fillStyle = isAccent ? accentColor : primaryColor;
    ctx.fillText(line, x, y);
    y += lineHeight;
  });

  ctx.textAlign = "left";
  return y;
}

function drawAutoFitBody(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  startY: number,
  maxWidth: number,
  maxHeight: number,
  preferredSize: number,
  minSize: number,
  color: string,
  centered = false
): number {
  let fontSize = preferredSize;
  let lineHeight = Math.round(fontSize * 1.56);
  let lines: string[] = [];

  while (fontSize >= minSize) {
    ctx.font = `400 ${fontSize}px ${FONT_FAMILY}`;
    lineHeight = Math.round(fontSize * 1.56);
    lines = wrapAllLines(ctx, text, maxWidth);
    if (lines.length * lineHeight <= maxHeight) break;
    fontSize -= 2;
  }

  ctx.fillStyle = color;
  ctx.font = `400 ${fontSize}px ${FONT_FAMILY}`;
  ctx.textAlign = centered ? "center" : "left";

  let y = startY;
  for (const line of lines) {
    ctx.fillText(line, x, y);
    y += lineHeight;
  }

  ctx.textAlign = "left";
  return y;
}

function drawSwissBackground(
  ctx: CanvasRenderingContext2D,
  theme: ThemePreset,
  W: number,
  H: number
) {
  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, theme.bg);
  grad.addColorStop(1, theme.bgSecondary);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Subtle architectural editorial grid lines
  ctx.save();
  ctx.strokeStyle = theme.gridColor;
  ctx.lineWidth = 1;
  const step = 90;
  for (let gx = step; gx < W; gx += step) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, H);
    ctx.stroke();
  }
  for (let gy = step; gy < H; gy += step) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(W, gy);
    ctx.stroke();
  }
  ctx.restore();

  // Subtle ambient corner glow
  if (!theme.isLight) {
    ctx.save();
    const glow = ctx.createRadialGradient(W * 0.85, H * 0.14, 20, W * 0.85, H * 0.14, 520);
    glow.addColorStop(0, theme.accentSoft);
    glow.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }
}

function drawPillBadge(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  bgColor: string,
  textColor: string,
  borderColor?: string,
  centered = false
): number {
  ctx.save();
  ctx.font = `700 22px ${FONT_FAMILY}`;
  const label = text.toUpperCase();
  const tw = ctx.measureText(label).width;
  const padX = 22;
  const h = 44;
  const w = tw + padX * 2;
  const drawX = centered ? x - w / 2 : x;

  roundedRectPath(ctx, drawX, y, w, h, 999);
  ctx.fillStyle = bgColor;
  ctx.fill();
  if (borderColor) {
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  ctx.fillStyle = textColor;
  ctx.textBaseline = "middle";
  ctx.fillText(label, drawX + padX, y + h / 2 + 1);
  ctx.restore();
  return y + h;
}

function drawBrandHeader(
  ctx: CanvasRenderingContext2D,
  theme: ThemePreset,
  logoImg: HTMLImageElement | null,
  slideNumber: number,
  overDarkPhoto: boolean
) {
  const W = 1080;
  const onLight = theme.isLight && !overDarkPhoto;
  const titleColor = onLight ? "#121212" : "#ffffff";
  const subColor = onLight ? "#ea580c" : theme.accent;
  const mutedColor = onLight ? "rgba(18,18,18,0.45)" : "rgba(255,255,255,0.48)";

  const x = 68;
  const y = 52;
  const logoSize = 66;

  // Draw crisp rounded Tech News Logo badge
  ctx.save();
  if (logoImg) {
    drawRoundedCoverImage(ctx, logoImg, x, y, logoSize, logoSize, 18);
    roundedRectPath(ctx, x, y, logoSize, logoSize, 18);
    ctx.strokeStyle = overDarkPhoto ? "rgba(255,255,255,0.28)" : theme.surfaceBorder;
    ctx.lineWidth = 2;
    ctx.stroke();
  } else {
    roundedRectPath(ctx, x, y, logoSize, logoSize, 18);
    ctx.fillStyle = "#0e120e";
    ctx.fill();
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = theme.accent;
    ctx.font = `700 34px ${FONT_FAMILY}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("⚡", x + logoSize / 2, y + logoSize / 2 + 2);
  }
  ctx.restore();

  // Brand title & subtitle
  ctx.save();
  ctx.textAlign = "left";
  ctx.fillStyle = titleColor;
  ctx.font = `700 31px ${FONT_FAMILY}`;
  ctx.fillText("Tech News", x + logoSize + 18, y + 31);

  ctx.fillStyle = subColor;
  ctx.font = `700 15px ${FONT_FAMILY}`;
  ctx.fillText("AI  ·  TECH  ·  DEVICES", x + logoSize + 18, y + 56);

  // Slide counter pill on top-right
  const numText = `0${slideNumber}`;
  const totalText = " / 05";
  ctx.font = `700 28px ${FONT_FAMILY}`;
  const wNum = ctx.measureText(numText).width;
  ctx.font = `600 22px ${FONT_FAMILY}`;
  const wTotal = ctx.measureText(totalText).width;

  const rightX = W - 68;
  ctx.fillStyle = mutedColor;
  ctx.fillText(totalText, rightX - wTotal, y + 40);

  ctx.fillStyle = subColor;
  ctx.font = `700 28px ${FONT_FAMILY}`;
  ctx.fillText(numText, rightX - wTotal - wNum, y + 40);
  ctx.restore();
}

function drawProgressFooter(
  ctx: CanvasRenderingContext2D,
  theme: ThemePreset,
  slideNumber: number,
  badge: string,
  overDarkPhoto: boolean
) {
  const W = 1080;
  const onLight = theme.isLight && !overDarkPhoto;
  const trackInactive = onLight ? "rgba(18,18,18,0.14)" : "rgba(255,255,255,0.18)";
  const accentColor = onLight ? "#ea580c" : theme.accent;
  const labelColor = onLight ? "#27272a" : "rgba(255,255,255,0.82)";

  // 5-segment progress bar
  const barY = 1228;
  const startX = 68;
  const totalW = W - 136;
  const gap = 14;
  const segW = (totalW - gap * 4) / 5;

  for (let i = 0; i < 5; i++) {
    const sx = startX + i * (segW + gap);
    roundedRectPath(ctx, sx, barY, segW, 5, 3);
    ctx.fillStyle = i < slideNumber ? accentColor : trackInactive;
    ctx.fill();
  }

  // Footer left tag
  ctx.save();
  ctx.fillStyle = labelColor;
  ctx.font = `600 22px ${FONT_FAMILY}`;
  ctx.textAlign = "left";
  ctx.fillText(`✦  ${badge.toUpperCase()}`, 68, 1286);

  // Footer right action
  if (slideNumber < 5) {
    ctx.fillStyle = accentColor;
    ctx.font = `700 24px ${FONT_FAMILY}`;
    ctx.textAlign = "right";
    ctx.fillText("Swipe  →", W - 68, 1286);
  } else {
    const pillW = 196;
    const pillH = 54;
    const px = W - 68 - pillW;
    const py = 1252;
    roundedRectPath(ctx, px, py, pillW, pillH, 999);
    ctx.fillStyle = accentColor;
    ctx.fill();

    ctx.fillStyle = theme.accentText;
    ctx.font = `700 24px ${FONT_FAMILY}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("Follow  +", px + pillW / 2, py + pillH / 2 + 1);
  }
  ctx.restore();
}

export async function renderDynamicSlide(
  slide: DesignSlideData,
  themeId: DesignThemeId,
  slideVisual: HTMLImageElement | null,
  logoImg: HTMLImageElement | null
): Promise<string> {
  const W = 1080;
  const H = 1350;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");

  const theme = THEME_PRESETS[themeId] ?? THEME_PRESETS["midnight-signal"];
  const layout = resolveSlideLayout(slide);

  // ---------------------------------------------------------------------------
  // 1. HERO POSTER (Full-bleed cinematic cover with bold hook typography)
  // ---------------------------------------------------------------------------
  if (layout === "hero_poster") {
    drawSwissBackground(ctx, theme, W, H);
    if (slideVisual) {
      drawCoverImage(ctx, slideVisual, 0, 0, W, H);
    }

    // Top cinematic scrim for logo legibility
    const topScrim = ctx.createLinearGradient(0, 0, 0, 320);
    topScrim.addColorStop(0, `rgba(${theme.scrimRgb}, 0.82)`);
    topScrim.addColorStop(1, `rgba(${theme.scrimRgb}, 0)`);
    ctx.fillStyle = topScrim;
    ctx.fillRect(0, 0, W, 320);

    // Bottom deep editorial scrim for massive hook typography
    const botScrim = ctx.createLinearGradient(0, 480, 0, H);
    botScrim.addColorStop(0, `rgba(${theme.scrimRgb}, 0)`);
    botScrim.addColorStop(0.35, `rgba(${theme.scrimRgb}, 0.72)`);
    botScrim.addColorStop(0.68, `rgba(${theme.scrimRgb}, 0.94)`);
    botScrim.addColorStop(1, `rgba(${theme.scrimRgb}, 0.98)`);
    ctx.fillStyle = botScrim;
    ctx.fillRect(0, 480, W, H - 480);

    drawBrandHeader(ctx, theme, logoImg, slide.slide_number, true);

    const pillBottom = drawPillBadge(
      ctx,
      `${slide.emoji}  ${slide.badge}`,
      68,
      748,
      theme.accent,
      theme.accentText
    );

    const nextY = drawAutoFitTwoToneHeadline(
      ctx,
      slide.headline_mm,
      68,
      pillBottom + 64,
      W - 136,
      240,
      66,
      40,
      "#ffffff",
      theme.accent
    );

    drawAutoFitBody(
      ctx,
      slide.body_mm,
      68,
      nextY + 20,
      W - 136,
      1195 - (nextY + 20),
      33,
      22,
      "rgba(255,255,255,0.88)"
    );

    drawProgressFooter(ctx, theme, slide.slide_number, slide.badge, true);
    return canvas.toDataURL("image/png");
  }

  // ---------------------------------------------------------------------------
  // 2. SPLIT EDITORIAL (High-fashion magazine cover: bold top type + bottom visual)
  // ---------------------------------------------------------------------------
  if (layout === "split_editorial") {
    drawSwissBackground(ctx, theme, W, H);
    drawBrandHeader(ctx, theme, logoImg, slide.slide_number, false);

    // Crisp Swiss hairline rule under header
    ctx.fillStyle = theme.surfaceBorder;
    ctx.fillRect(68, 146, W - 136, 2);

    const pillBottom = drawPillBadge(
      ctx,
      `${slide.emoji}  ${slide.badge}`,
      68,
      178,
      theme.accentSoft,
      theme.accent,
      theme.surfaceBorder
    );

    const nextY = drawAutoFitTwoToneHeadline(
      ctx,
      slide.headline_mm,
      68,
      pillBottom + 66,
      W - 136,
      245,
      62,
      38,
      theme.textPrimary,
      theme.accent
    );

    drawAutoFitBody(
      ctx,
      slide.body_mm,
      68,
      nextY + 14,
      W - 136,
      635 - (nextY + 14),
      30,
      22,
      theme.textSecondary
    );

    // Bottom edge-to-edge editorial photo block with clean rounded corners
    const imgY = 655;
    const imgH = 535;
    if (slideVisual) {
      drawRoundedCoverImage(ctx, slideVisual, 48, imgY, W - 96, imgH, 32);
      // Subtle border
      ctx.save();
      roundedRectPath(ctx, 48, imgY, W - 96, imgH, 32);
      ctx.strokeStyle = theme.surfaceBorder;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }

    drawProgressFooter(ctx, theme, slide.slide_number, slide.badge, false);
    return canvas.toDataURL("image/png");
  }

  // ---------------------------------------------------------------------------
  // 3. MAGAZINE TOP PHOTO (Full-bleed top image seamlessly fading into canvas)
  // ---------------------------------------------------------------------------
  if (layout === "magazine_top_photo") {
    drawSwissBackground(ctx, theme, W, H);

    const photoH = 680;
    if (slideVisual) {
      drawCoverImage(ctx, slideVisual, 0, 0, W, photoH);
    }

    // Top scrim for logo
    const topScrim = ctx.createLinearGradient(0, 0, 0, 220);
    topScrim.addColorStop(0, `rgba(${theme.scrimRgb}, 0.78)`);
    topScrim.addColorStop(1, `rgba(${theme.scrimRgb}, 0)`);
    ctx.fillStyle = topScrim;
    ctx.fillRect(0, 0, W, 220);

    // Seamless bottom fade from photo into theme background
    const fade = ctx.createLinearGradient(0, 380, 0, photoH + 20);
    fade.addColorStop(0, "rgba(0,0,0,0)");
    fade.addColorStop(0.55, theme.isLight ? "rgba(245,241,232,0.72)" : `rgba(${theme.scrimRgb}, 0.78)`);
    fade.addColorStop(1, theme.bg);
    ctx.fillStyle = fade;
    ctx.fillRect(0, 380, W, photoH - 360);

    drawBrandHeader(ctx, theme, logoImg, slide.slide_number, true);

    const pillBottom = drawPillBadge(
      ctx,
      `${slide.emoji}  ${slide.badge}`,
      68,
      620,
      theme.accentSoft,
      theme.accent,
      theme.surfaceBorder
    );

    const nextY = drawAutoFitTwoToneHeadline(
      ctx,
      slide.headline_mm,
      68,
      pillBottom + 62,
      W - 136,
      200,
      54,
      36,
      theme.textPrimary,
      theme.accent
    );

    // Subtle accent bar beside body copy
    ctx.fillStyle = theme.accent;
    roundedRectPath(ctx, 68, nextY + 14, 6, Math.min(180, 1185 - (nextY + 14)), 3);
    ctx.fill();

    drawAutoFitBody(
      ctx,
      slide.body_mm,
      98,
      nextY + 42,
      W - 166,
      1190 - (nextY + 42),
      31,
      21,
      theme.textSecondary
    );

    drawProgressFooter(ctx, theme, slide.slide_number, slide.badge, false);
    return canvas.toDataURL("image/png");
  }

  // ---------------------------------------------------------------------------
  // 4. FULL BLEED GLASS (Full-bleed AI art + frosted floating glass editorial card)
  // ---------------------------------------------------------------------------
  if (layout === "full_bleed_glass") {
    drawSwissBackground(ctx, theme, W, H);
    if (slideVisual) {
      drawCoverImage(ctx, slideVisual, 0, 0, W, H);
    }

    // Atmospheric vignette so the floating card pops dramatically
    const veil = ctx.createLinearGradient(0, 0, 0, H);
    veil.addColorStop(0, `rgba(${theme.scrimRgb}, 0.72)`);
    veil.addColorStop(0.42, `rgba(${theme.scrimRgb}, 0.25)`);
    veil.addColorStop(1, `rgba(${theme.scrimRgb}, 0.88)`);
    ctx.fillStyle = veil;
    ctx.fillRect(0, 0, W, H);

    drawBrandHeader(ctx, theme, logoImg, slide.slide_number, true);

    // Floating editorial glass card
    const cardX = 56;
    const cardY = 610;
    const cardW = W - 112;
    const cardH = 576;

    ctx.save();
    roundedRectPath(ctx, cardX, cardY, cardW, cardH, 34);
    ctx.fillStyle = theme.isLight ? "rgba(248, 245, 238, 0.93)" : theme.surface;
    ctx.fill();
    ctx.strokeStyle = theme.surfaceBorder;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    // Accent top bar inside card
    ctx.save();
    roundedRectPath(ctx, cardX + 46, cardY + 38, 84, 6, 3);
    ctx.fillStyle = theme.accent;
    ctx.fill();
    ctx.restore();

    const pillBottom = drawPillBadge(
      ctx,
      `${slide.emoji}  ${slide.badge}`,
      cardX + 46,
      cardY + 64,
      theme.accentSoft,
      theme.accent
    );

    const nextY = drawAutoFitTwoToneHeadline(
      ctx,
      slide.headline_mm,
      cardX + 46,
      pillBottom + 60,
      cardW - 92,
      190,
      50,
      34,
      theme.textPrimary,
      theme.accent
    );

    drawAutoFitBody(
      ctx,
      slide.body_mm,
      cardX + 46,
      nextY + 20,
      cardW - 92,
      cardY + cardH - 36 - (nextY + 20),
      30,
      21,
      theme.textSecondary
    );

    drawProgressFooter(ctx, theme, slide.slide_number, slide.badge, true);
    return canvas.toDataURL("image/png");
  }

  // ---------------------------------------------------------------------------
  // 5. ASYMMETRIC SPLIT (Swiss editorial left type + right bleed-to-edge photo)
  // ---------------------------------------------------------------------------
  if (layout === "asymmetric_split") {
    drawSwissBackground(ctx, theme, W, H);

    // Right vertical full-bleed photo strip (x: 565..1080, y: 175..1180)
    if (slideVisual) {
      drawRoundedCoverImage(ctx, slideVisual, 565, 175, 540, 1000, 36);
      // Soft left-edge blend shadow
      const sideBlend = ctx.createLinearGradient(565, 0, 680, 0);
      sideBlend.addColorStop(0, theme.isLight ? "rgba(245,241,232,0.55)" : `rgba(${theme.scrimRgb}, 0.65)`);
      sideBlend.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = sideBlend;
      ctx.fillRect(565, 175, 115, 1000);
    }

    drawBrandHeader(ctx, theme, logoImg, slide.slide_number, false);

    // Left editorial column
    const colX = 68;
    const colW = 460;

    const pillBottom = drawPillBadge(
      ctx,
      `${slide.emoji}  ${slide.badge}`,
      colX,
      220,
      theme.accentSoft,
      theme.accent,
      theme.surfaceBorder
    );

    const nextY = drawAutoFitTwoToneHeadline(
      ctx,
      slide.headline_mm,
      colX,
      pillBottom + 68,
      colW,
      330,
      54,
      34,
      theme.textPrimary,
      theme.accent
    );

    // Accent divider line
    ctx.fillStyle = theme.accent;
    roundedRectPath(ctx, colX, nextY + 18, 96, 6, 3);
    ctx.fill();

    drawAutoFitBody(
      ctx,
      slide.body_mm,
      colX,
      nextY + 72,
      colW,
      1165 - (nextY + 72),
      30,
      20,
      theme.textSecondary
    );

    drawProgressFooter(ctx, theme, slide.slide_number, slide.badge, false);
    return canvas.toDataURL("image/png");
  }

  // ---------------------------------------------------------------------------
  // 6. BENTO CHECKLIST (Editorial banner + 3 modern floating Bento Cards)
  // ---------------------------------------------------------------------------
  if (layout === "bento_checklist") {
    drawSwissBackground(ctx, theme, W, H);
    drawBrandHeader(ctx, theme, logoImg, slide.slide_number, false);

    // Top visual hero banner with embedded headline
    const bannerX = 60;
    const bannerY = 158;
    const bannerW = W - 120;
    const bannerH = 310;

    if (slideVisual) {
      drawRoundedCoverImage(ctx, slideVisual, bannerX, bannerY, bannerW, bannerH, 30);
    } else {
      roundedRectPath(ctx, bannerX, bannerY, bannerW, bannerH, 30);
      ctx.fillStyle = theme.bgSecondary;
      ctx.fill();
    }

    // Dark gradient overlay on banner for ultra-crisp text legibility
    ctx.save();
    roundedRectPath(ctx, bannerX, bannerY, bannerW, bannerH, 30);
    ctx.clip();
    const bannerScrim = ctx.createLinearGradient(bannerX, bannerY, bannerX + bannerW, bannerY + bannerH);
    bannerScrim.addColorStop(0, `rgba(${theme.scrimRgb}, 0.88)`);
    bannerScrim.addColorStop(0.65, `rgba(${theme.scrimRgb}, 0.62)`);
    bannerScrim.addColorStop(1, `rgba(${theme.scrimRgb}, 0.25)`);
    ctx.fillStyle = bannerScrim;
    ctx.fillRect(bannerX, bannerY, bannerW, bannerH);
    ctx.restore();

    drawPillBadge(
      ctx,
      `${slide.emoji}  ${slide.badge}`,
      bannerX + 38,
      bannerY + 36,
      theme.accent,
      theme.accentText
    );

    drawAutoFitTwoToneHeadline(
      ctx,
      slide.headline_mm,
      bannerX + 38,
      bannerY + 148,
      bannerW - 140,
      145,
      50,
      34,
      "#ffffff",
      theme.accent
    );

    // 3 Bento Cards below
    const bullets =
      Array.isArray(slide.bullets_mm) && slide.bullets_mm.length > 0
        ? slide.bullets_mm.slice(0, 3)
        : [slide.body_mm];

    const startCardY = 500;
    const cardGap = 24;
    const cardH = 214;

    bullets.forEach((rawBullet, idx) => {
      const cy = startCardY + idx * (cardH + cardGap);
      ctx.save();
      roundedRectPath(ctx, 60, cy, W - 120, cardH, 26);
      ctx.fillStyle = theme.surface;
      ctx.fill();
      ctx.strokeStyle = theme.surfaceBorder;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();

      // Numbered accent pill
      const badgeX = 92;
      const badgeY = cy + 36;
      ctx.save();
      roundedRectPath(ctx, badgeX, badgeY, 76, 76, 20);
      ctx.fillStyle = theme.accentSoft;
      ctx.fill();
      ctx.strokeStyle = theme.accent;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = theme.accent;
      ctx.font = `700 32px ${FONT_FAMILY}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(`0${idx + 1}`, badgeX + 38, badgeY + 40);
      ctx.restore();

      const colonIdx = rawBullet.indexOf(":");
      const itemTitle =
        colonIdx > 0 && colonIdx < 48 ? rawBullet.slice(0, colonIdx).trim() : rawBullet;
      const itemDesc =
        colonIdx > 0 && colonIdx < 48 ? rawBullet.slice(colonIdx + 1).trim() : "";

      const textX = 196;
      const textMaxW = W - 284;

      if (itemDesc) {
        let titleSize = 31;
        ctx.font = `700 ${titleSize}px ${FONT_FAMILY}`;
        while (titleSize > 23 && ctx.measureText(itemTitle).width > textMaxW) {
          titleSize -= 2;
          ctx.font = `700 ${titleSize}px ${FONT_FAMILY}`;
        }
        ctx.fillStyle = theme.textPrimary;
        ctx.fillText(itemTitle, textX, cy + 68);

        drawAutoFitBody(
          ctx,
          itemDesc,
          textX,
          cy + 114,
          textMaxW,
          86,
          25,
          19,
          theme.textSecondary
        );
      } else {
        drawAutoFitBody(
          ctx,
          itemTitle,
          textX,
          cy + 74,
          textMaxW,
          120,
          28,
          20,
          theme.textPrimary
        );
      }
    });

    drawProgressFooter(ctx, theme, slide.slide_number, slide.badge, false);
    return canvas.toDataURL("image/png");
  }

  // ---------------------------------------------------------------------------
  // 7. SPOTLIGHT QUOTE (Dramatic editorial spotlight card over atmospheric visual)
  // ---------------------------------------------------------------------------
  if (layout === "spotlight_quote") {
    drawSwissBackground(ctx, theme, W, H);

    if (slideVisual) {
      drawCoverImage(ctx, slideVisual, 0, 0, W, H);
      ctx.fillStyle = theme.isLight ? "rgba(245, 241, 232, 0.78)" : `rgba(${theme.scrimRgb}, 0.74)`;
      ctx.fillRect(0, 0, W, H);
    }

    drawBrandHeader(ctx, theme, logoImg, slide.slide_number, !theme.isLight);

    // High-contrast floating spotlight panel
    const px = 64;
    const py = 250;
    const pw = W - 128;
    const ph = 860;

    ctx.save();
    roundedRectPath(ctx, px, py, pw, ph, 36);
    ctx.fillStyle = theme.surface;
    ctx.fill();
    ctx.strokeStyle = theme.surfaceBorder;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    // Bold left editorial accent bar
    ctx.save();
    roundedRectPath(ctx, px + 44, py + 72, 10, ph - 144, 5);
    ctx.fillStyle = theme.accent;
    ctx.fill();
    ctx.restore();

    const pillBottom = drawPillBadge(
      ctx,
      `${slide.emoji}  ${slide.badge}`,
      px + 86,
      py + 78,
      theme.accentSoft,
      theme.accent
    );

    const nextY = drawAutoFitTwoToneHeadline(
      ctx,
      slide.headline_mm,
      px + 86,
      pillBottom + 76,
      pw - 140,
      290,
      58,
      36,
      theme.textPrimary,
      theme.accent
    );

    // Subtle hairline rule
    ctx.fillStyle = theme.surfaceBorder;
    ctx.fillRect(px + 86, nextY + 12, pw - 160, 2);

    drawAutoFitBody(
      ctx,
      slide.body_mm,
      px + 86,
      nextY + 66,
      pw - 140,
      py + ph - 60 - (nextY + 66),
      33,
      22,
      theme.textSecondary
    );

    drawProgressFooter(ctx, theme, slide.slide_number, slide.badge, !theme.isLight);
    return canvas.toDataURL("image/png");
  }

  // ---------------------------------------------------------------------------
  // 8. CTA OUTRO (Atmospheric closing slide + centered Logo + engagement prompt)
  // ---------------------------------------------------------------------------
  drawSwissBackground(ctx, theme, W, H);
  if (slideVisual) {
    drawCoverImage(ctx, slideVisual, 0, 0, W, H);
    const veil = ctx.createLinearGradient(0, 0, 0, H);
    veil.addColorStop(0, `rgba(${theme.scrimRgb}, 0.72)`);
    veil.addColorStop(0.5, `rgba(${theme.scrimRgb}, 0.62)`);
    veil.addColorStop(1, `rgba(${theme.scrimRgb}, 0.94)`);
    ctx.fillStyle = veil;
    ctx.fillRect(0, 0, W, H);
  }

  drawBrandHeader(ctx, theme, logoImg, slide.slide_number, true);

  // Centered glowing Tech News Emblem
  const emblemSize = 136;
  const ex = W / 2 - emblemSize / 2;
  const ey = 280;
  ctx.save();
  const halo = ctx.createRadialGradient(W / 2, ey + emblemSize / 2, 20, W / 2, ey + emblemSize / 2, 160);
  halo.addColorStop(0, theme.accentSoft);
  halo.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = halo;
  ctx.fillRect(W / 2 - 180, ey - 100, 360, 360);

  if (logoImg) {
    drawRoundedCoverImage(ctx, logoImg, ex, ey, emblemSize, emblemSize, 34);
    roundedRectPath(ctx, ex, ey, emblemSize, emblemSize, 34);
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  ctx.restore();

  const pillBottom = drawPillBadge(
    ctx,
    `${slide.emoji}  ${slide.badge}`,
    W / 2,
    468,
    theme.accent,
    theme.accentText,
    undefined,
    true
  );

  const nextY = drawAutoFitTwoToneHeadline(
    ctx,
    slide.headline_mm,
    W / 2,
    pillBottom + 76,
    W - 150,
    240,
    58,
    36,
    "#ffffff",
    theme.accent,
    true
  );

  drawAutoFitBody(
    ctx,
    slide.body_mm,
    W / 2,
    nextY + 28,
    W - 180,
    1060 - (nextY + 28),
    32,
    22,
    "rgba(255,255,255,0.88)",
    true
  );

  // Save · Comment · Share engagement strip
  const actions = ["🔖 Save ထားမယ်", "💬 Comment ရေးမယ်", "↗ Share လုပ်မယ်"];
  ctx.save();
  ctx.font = `600 22px ${FONT_FAMILY}`;
  const pillWidths = actions.map((a) => ctx.measureText(a).width + 40);
  const gap = 18;
  const totalPillW = pillWidths.reduce((s, w) => s + w, 0) + gap * (actions.length - 1);
  let curX = (W - totalPillW) / 2;
  const stripY = 1098;

  actions.forEach((label, i) => {
    const pw = pillWidths[i];
    roundedRectPath(ctx, curX, stripY, pw, 54, 999);
    ctx.fillStyle = "rgba(255,255,255,0.10)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.22)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, curX + pw / 2, stripY + 28);
    curX += pw + gap;
  });
  ctx.restore();

  drawProgressFooter(ctx, theme, slide.slide_number, slide.badge, true);
  return canvas.toDataURL("image/png");
}
