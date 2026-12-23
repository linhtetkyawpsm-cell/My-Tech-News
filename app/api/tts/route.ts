import { NextResponse } from "next/server";
import { z } from "zod";
import { hasPinSession } from "@/lib/auth";

export const maxDuration = 60;

const DEFAULT_SPACE_URL = "https://hugging-apps-nara-mini-v1-tts.hf.space";

const requestSchema = z.object({
  text: z.string().trim().min(1).max(3500),
  voice: z.enum(["shoon", "thazin", "ko-banyar", "htet-myat"]).optional().default("shoon"),
  normalizeNumbers: z.boolean().optional().default(true),
});

function getSpaceBaseUrl(): string {
  const custom = process.env.NARA_TTS_SPACE_URL?.trim();
  if (custom && /^https?:\/\//i.test(custom)) {
    return custom.replace(/\/+$/, "");
  }
  return DEFAULT_SPACE_URL;
}

function parseGradioSseAudioUrl(sseText: string, baseUrl: string): string | null {
  const lines = sseText.split(/\r?\n/);
  let currentEvent = "";

  for (const line of lines) {
    if (line.startsWith("event:")) {
      currentEvent = line.slice("event:".length).trim();
    } else if (line.startsWith("data:") && currentEvent === "complete") {
      const jsonStr = line.slice("data:".length).trim();
      try {
        const parsed = JSON.parse(jsonStr) as Array<{ url?: string; path?: string }>;
        const first = parsed?.[0];
        if (first?.url && /^https?:\/\//i.test(first.url)) {
          return first.url;
        }
        if (first?.path) {
          return `${baseUrl}/gradio_api/file=${encodeURIComponent(first.path)}`;
        }
      } catch {
        return null;
      }
    } else if (line.startsWith("data:") && currentEvent === "error") {
      throw new Error(`TTS service error: ${line.slice("data:".length).trim()}`);
    }
  }

  return null;
}

export async function POST(request: Request) {
  if (!(await hasPinSession())) {
    return NextResponse.json(
      { error: "PIN unlock required to generate voice audio." },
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
    return NextResponse.json(
      { error: "Text (1–3500 chars) and a valid Nara voice are required." },
      { status: 400 }
    );
  }

  const { text, voice, normalizeNumbers } = parsed.data;
  const baseUrl = getSpaceBaseUrl();

  try {
    // Step 1: Queue Gradio /generate job
    const startRes = await fetch(`${baseUrl}/gradio_api/call/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        data: [text, voice, normalizeNumbers],
      }),
      signal: AbortSignal.timeout(15_000),
    });

    if (!startRes.ok) {
      throw new Error(`Nara TTS queue failed (HTTP ${startRes.status})`);
    }

    const startData = (await startRes.json()) as { event_id?: string };
    if (!startData.event_id) {
      throw new Error("Nara TTS did not return an event_id.");
    }

    // Step 2: Wait for SSE completion and audio URL
    const sseRes = await fetch(
      `${baseUrl}/gradio_api/call/generate/${encodeURIComponent(startData.event_id)}`,
      {
        signal: AbortSignal.timeout(45_000),
      }
    );

    if (!sseRes.ok) {
      throw new Error(`Nara TTS stream failed (HTTP ${sseRes.status})`);
    }

    const sseText = await sseRes.text();
    const audioUrl = parseGradioSseAudioUrl(sseText, baseUrl);
    if (!audioUrl) {
      throw new Error("Nara TTS did not produce an audio file.");
    }

    // Step 3: Fetch generated WAV audio and stream back to client
    const audioRes = await fetch(audioUrl, {
      signal: AbortSignal.timeout(20_000),
    });

    if (!audioRes.ok) {
      throw new Error(`Failed to download generated audio (HTTP ${audioRes.status})`);
    }

    const audioBuffer = await audioRes.arrayBuffer();

    return new NextResponse(audioBuffer, {
      status: 200,
      headers: {
        "Content-Type": "audio/wav",
        "Content-Disposition": `inline; filename="nara-${voice}.wav"`,
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to generate Burmese voice audio.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
