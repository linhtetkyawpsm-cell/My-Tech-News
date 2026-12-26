import { NextResponse } from "next/server";
import { hasPinSession } from "@/lib/auth";

export const maxDuration = 30;

const THEME_ART_DIRECTION: Record<string, string> = {
  "editorial-cream":
    "warm natural studio daylight, clean minimalist Kinfolk and Wired magazine editorial photography, soft neutral tones, crisp focus",
  "midnight-signal":
    "deep dark obsidian studio lighting, subtle electric lime green rim light, ultra sleek 3D editorial tech photography",
  "breaking-crimson":
    "dramatic high-contrast dark newsroom cinematography, bold signal crimson and warm amber rim light, moody photorealistic editorial art",
  "cobalt-glass":
    "sleek Apple-style dark midnight blue studio lighting, crisp electric cyan glass reflections, minimalist industrial product photography",
  "violet-future":
    "futuristic deep indigo studio atmosphere, luminous violet and soft magenta holographic lighting, ultra clean 3D editorial art",
  "emerald-growth":
    "refined dark pine and brushed metal studio lighting, subtle mint emerald accent glow, modern business magazine photography",
};

export async function GET(request: Request) {
  if (!(await hasPinSession())) {
    return NextResponse.json({ error: "PIN unlock required." }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const rawPrompt = searchParams.get("prompt")?.trim();
  const theme = searchParams.get("theme")?.trim() || "midnight-signal";
  const w = Math.min(1080, Math.max(384, Number(searchParams.get("w")) || 800));
  const h = Math.min(1080, Math.max(384, Number(searchParams.get("h")) || 512));
  const seed = Number(searchParams.get("seed")) || 42;

  if (!rawPrompt || rawPrompt.length < 4) {
    return NextResponse.json({ error: "prompt is required" }, { status: 400 });
  }

  const artStyle = THEME_ART_DIRECTION[theme] ?? THEME_ART_DIRECTION["midnight-signal"];
  const styledPrompt = `${rawPrompt.slice(0, 260)}, ${artStyle}, no text, no letters, no words, no watermark`;
  const targetUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(
    styledPrompt
  )}?width=${w}&height=${h}&seed=${seed}&nologo=true&enhance=false`;

  try {
    const response = await fetch(targetUrl, {
      signal: AbortSignal.timeout(18_000),
      headers: {
        "User-Agent": "MyTechNews/1.0",
        Accept: "image/*,*/*;q=0.8",
      },
    });

    if (!response.ok) {
      return NextResponse.json(
        { error: `Image generator returned HTTP ${response.status}` },
        { status: 502 }
      );
    }

    const contentType = response.headers.get("content-type") ?? "";
    if (!contentType.startsWith("image/")) {
      return NextResponse.json({ error: "Upstream did not return an image" }, { status: 502 });
    }

    const buffer = await response.arrayBuffer();
    if (buffer.byteLength < 4096) {
      return NextResponse.json({ error: "Generated image too small" }, { status: 502 });
    }

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=86400",
      },
    });
  } catch {
    return NextResponse.json({ error: "Image generation timed out" }, { status: 504 });
  }
}
