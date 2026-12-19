import { NextResponse } from "next/server";
import { z } from "zod";
import { hasPinSession } from "@/lib/auth";
import { extractYouTubeVideoId, type YouTubeSummary } from "@/lib/youtube";
import { summarizeYouTubeVideoInBurmese } from "@/lib/youtube-server";

const requestSchema = z.object({
  url: z.string().optional(),
  videoId: z.string().optional(),
  title: z.string().max(300).optional(),
  channel: z.string().max(150).optional(),
  description: z.string().max(4000).nullable().optional(),
});

const summaryCache = new Map<string, YouTubeSummary>();

export async function POST(request: Request) {
  if (!(await hasPinSession())) {
    return NextResponse.json(
      { error: "PIN unlock required to summarize YouTube videos." },
      { status: 401 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const candidate = parsed.data.videoId || parsed.data.url || "";
  const videoId = extractYouTubeVideoId(candidate);

  if (!videoId) {
    return NextResponse.json(
      { error: "Valid YouTube URL or video ID is required." },
      { status: 400 }
    );
  }

  const cached = summaryCache.get(videoId);
  if (cached) {
    return NextResponse.json({ cached: true, summary: cached });
  }

  try {
    const summary = await summarizeYouTubeVideoInBurmese({
      videoId,
      title: parsed.data.title,
      channel: parsed.data.channel,
      description: parsed.data.description,
    });

    summaryCache.set(videoId, summary);

    return NextResponse.json({ cached: false, summary });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to summarize video.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
