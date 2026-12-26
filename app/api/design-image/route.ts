import { NextResponse } from "next/server";
import { hasPinSession } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
};

async function fetchPollinationsImage(
  url: string,
  timeoutMs: number
): Promise<{ buffer: ArrayBuffer; contentType: string } | null> {
  try {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(timeoutMs),
      cache: "no-store",
      headers: {
        "User-Agent": "MyTechNews/1.0",
        Accept: "image/*,*/*;q=0.8",
      },
    });

    if (!response.ok) return null;
    const contentType = response.headers.get("content-type") ?? "";
    if (!contentType.startsWith("image/")) return null;

    const buffer = await response.arrayBuffer();
    if (buffer.byteLength < 4096) return null;

    return { buffer, contentType };
  } catch {
    return null;
  }
}

export async function GET(request: Request) {
  if (!(await hasPinSession())) {
    return NextResponse.json(
      { error: "PIN unlock required." },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  const { searchParams } = new URL(request.url);
  const rawPrompt = searchParams.get("prompt")?.trim();
  const subject = searchParams.get("subject")?.trim();
  const w = Math.min(1080, Math.max(384, Number(searchParams.get("w")) || 800));
  const h = Math.min(1080, Math.max(384, Number(searchParams.get("h")) || 512));
  const seed = Number(searchParams.get("seed")) || 42;

  if (!rawPrompt || rawPrompt.length < 4) {
    return NextResponse.json(
      { error: "prompt is required" },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const subjectLead =
    subject && !rawPrompt.toLowerCase().includes(subject.toLowerCase())
      ? `${subject} tech product visual: `
      : "";
  const styledPrompt = `${subjectLead}${rawPrompt.slice(0, 250)}, deep dark obsidian studio lighting, subtle electric lime green rim light, ultra sleek modern 3D editorial tech photography, clean composition, no text, no letters, no watermark`;
  const targetUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(
    styledPrompt
  )}?width=${w}&height=${h}&seed=${seed}&nologo=true&enhance=false`;

  let result = await fetchPollinationsImage(targetUrl, 11_000);

  if (!result) {
    await new Promise((r) => setTimeout(r, 500));
    const retryUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(
      styledPrompt
    )}?width=${w}&height=${h}&seed=${seed + 13}&nologo=true&enhance=false`;
    result = await fetchPollinationsImage(retryUrl, 10_000);
  }

  if (!result) {
    return NextResponse.json(
      { error: "Image generation failed" },
      { status: 502, headers: NO_STORE_HEADERS }
    );
  }

  return new NextResponse(result.buffer, {
    status: 200,
    headers: {
      "Content-Type": result.contentType,
      ...NO_STORE_HEADERS,
    },
  });
}
