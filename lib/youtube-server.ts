import "server-only";
import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import {
  sanitizeBurmeseText,
  sanitizeStringArray,
  STRICT_BURMESE_SCRIPT_RULE,
} from "./burmese-sanitize";
import type { YouTubeSummary, YouTubeSummaryMode } from "./youtube";

const quickSummarySchema = z.object({
  title_mm: z.string().min(1),
  summary_mm: z.string().min(1),
  key_points_mm: z.array(z.string().min(1)).min(1).max(6),
  takeaway_mm: z.string().min(1),
});

const fullSummarySchema = z.object({
  title_mm: z.string().min(1),
  summary_mm: z.string().min(1),
  key_points_mm: z.array(z.string().min(1)).min(1).max(8),
  takeaway_mm: z.string().min(1),
  sections_mm: z
    .array(
      z.object({
        heading_mm: z.string().min(1),
        content_mm: z.string().min(1),
      })
    )
    .min(1)
    .max(8),
});

function parseJsonResponse(text: string | undefined): unknown {
  if (!text?.trim()) {
    throw new Error("Empty response from Gemini");
  }
  const cleaned = text
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  return JSON.parse(cleaned);
}

function decodeXmlEntities(value: string): string {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export async function fetchYouTubeMetadataAndTranscript(videoId: string): Promise<{
  title: string;
  channel: string;
  description: string | null;
  transcript: string | null;
}> {
  const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;
  let title = "YouTube Video";
  let channel = "YouTube";
  let description: string | null = null;
  let transcript: string | null = null;

  try {
    const oembedRes = await fetch(
      `https://www.youtube.com/oembed?url=${encodeURIComponent(watchUrl)}&format=json`,
      { signal: AbortSignal.timeout(8000) }
    );
    if (oembedRes.ok) {
      const oembed = (await oembedRes.json()) as {
        title?: string;
        author_name?: string;
      };
      if (oembed.title) title = oembed.title;
      if (oembed.author_name) channel = oembed.author_name;
    }
  } catch {
    // Non-fatal
  }

  try {
    const pageRes = await fetch(watchUrl, {
      signal: AbortSignal.timeout(10_000),
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        "Accept-Language": "en-US,en;q=0.9,my;q=0.8",
      },
    });

    if (pageRes.ok) {
      const html = await pageRes.text();

      const descMatch = html.match(/"shortDescription":"((?:[^"\\]|\\.)*)"/);
      if (descMatch?.[1]) {
        try {
          description = JSON.parse(`"${descMatch[1]}"`) as string;
        } catch {
          description = descMatch[1];
        }
      }

      const tracksMatch = html.match(/"captionTracks":(\[.*?\])/);
      if (tracksMatch?.[1]) {
        try {
          const tracks = JSON.parse(tracksMatch[1]) as {
            baseUrl?: string;
            languageCode?: string;
            kind?: string;
          }[];

          const preferred =
            tracks.find((t) => t.languageCode === "my") ??
            tracks.find((t) => t.languageCode === "en" && t.kind !== "asr") ??
            tracks.find((t) => t.languageCode?.startsWith("en")) ??
            tracks[0];

          if (preferred?.baseUrl) {
            const capRes = await fetch(preferred.baseUrl, {
              signal: AbortSignal.timeout(8000),
            });
            if (capRes.ok) {
              const xml = await capRes.text();
              const parts: string[] = [];
              for (const match of xml.matchAll(/<text[^>]*>([\s\S]*?)<\/text>/g)) {
                const text = decodeXmlEntities(match[1]);
                if (text) parts.push(text);
              }
              const joined = parts.join(" ").trim();
              if (joined.length >= 80) {
                transcript = joined.slice(0, 24_000);
              }
            }
          }
        } catch {
          // Caption parsing fallback
        }
      }
    }
  } catch {
    // Non-fatal
  }

  return { title, channel, description, transcript };
}

function buildRules(mode: YouTubeSummaryMode): string {
  if (mode === "full") {
    return [
      "You are a Burmese tech creator writing a FULL, COMPREHENSIVE Burmese breakdown of a YouTube tech/AI video (whether the original video is in English or Burmese) so the reader understands everything discussed from start to finish without missing any key detail.",
      "Rules:",
      "- Write naturally in modern, conversational Burmese as if one tech-savvy friend is thoroughly explaining the entire video to another.",
      "- Keep established technical terms, product names, chip names, AI model names, and acronyms (e.g., API, LLM, GPU, NPU, iOS, MacBook, OpenAI, Gemini, Claude, Benchmark) in English inline with Burmese sentences.",
      STRICT_BURMESE_SCRIPT_RULE,
      "- In sections_mm, break the entire video down into 4 to 7 clear, ordered sections (each with heading_mm and detailed multi-sentence content_mm covering specs, arguments, comparisons, demos, pros/cons, and examples mentioned).",
      "- In key_points_mm, provide 5 to 7 concise key takeaways.",
      "- In summary_mm, write a well-structured overview (2-3 paragraphs separated by \\n\\n).",
      "- In takeaway_mm, write 1 clear bottom-line conclusion.",
      "- Return ONLY valid JSON matching this exact shape:",
      '{ "title_mm": "...", "summary_mm": "...", "key_points_mm": ["...", "..."], "takeaway_mm": "...", "sections_mm": [{ "heading_mm": "...", "content_mm": "..." }] }',
    ].join("\n");
  }

  return [
    "You are a Burmese tech creator summarizing a YouTube tech/AI video (whether the original video is in English or Burmese) into natural, modern, conversational Burmese.",
    "Rules:",
    "- Write naturally as if one tech-savvy friend is explaining what this YouTuber talked about in the video.",
    "- Keep established technical terms, product names, chip names, AI model names, and acronyms (e.g., API, LLM, GPU, NPU, iOS, MacBook, OpenAI, Gemini, Claude) in English inline with Burmese sentences.",
    STRICT_BURMESE_SCRIPT_RULE,
    "- Separate paragraphs in summary_mm with double newlines (\\n\\n) for easy mobile reading.",
    "- Provide 3 to 5 clear bullet points in key_points_mm covering the main ideas from the video.",
    "- Provide 1 concise bottom-line sentence in takeaway_mm.",
    "- Return ONLY valid JSON matching this exact shape:",
    '{ "title_mm": "...", "summary_mm": "Paragraph 1...\\n\\nParagraph 2...", "key_points_mm": ["...", "...", "..."], "takeaway_mm": "..." }',
  ].join("\n");
}

function validateOutput(raw: unknown, mode: YouTubeSummaryMode) {
  if (mode === "full") {
    const parsed = fullSummarySchema.parse(raw);
    return {
      title_mm: sanitizeBurmeseText(parsed.title_mm),
      summary_mm: sanitizeBurmeseText(parsed.summary_mm),
      key_points_mm: sanitizeStringArray(parsed.key_points_mm),
      takeaway_mm: sanitizeBurmeseText(parsed.takeaway_mm),
      sections_mm: parsed.sections_mm.map((s) => ({
        heading_mm: sanitizeBurmeseText(s.heading_mm),
        content_mm: sanitizeBurmeseText(s.content_mm),
      })),
    };
  }
  const parsed = quickSummarySchema.parse(raw);
  return {
    title_mm: sanitizeBurmeseText(parsed.title_mm),
    summary_mm: sanitizeBurmeseText(parsed.summary_mm),
    key_points_mm: sanitizeStringArray(parsed.key_points_mm),
    takeaway_mm: sanitizeBurmeseText(parsed.takeaway_mm),
  };
}

export async function summarizeYouTubeVideoInBurmese(input: {
  videoId: string;
  mode?: YouTubeSummaryMode;
  title?: string;
  channel?: string;
  description?: string | null;
}): Promise<YouTubeSummary> {
  const apiKey = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL;

  if (!apiKey || !model) {
    throw new Error("GEMINI_API_KEY and GEMINI_MODEL are required.");
  }

  const mode: YouTubeSummaryMode = input.mode ?? "summary";
  const meta = await fetchYouTubeMetadataAndTranscript(input.videoId);
  const title = input.title || meta.title;
  const channel = input.channel || meta.channel;
  const description = meta.description || input.description || null;
  const watchUrl = `https://www.youtube.com/watch?v=${input.videoId}`;

  const ai = new GoogleGenAI({ apiKey });
  const baseRules = buildRules(mode);

  // Strategy 1: Transcript available
  if (meta.transcript) {
    const prompt = [
      baseRules,
      "",
      `Channel: ${channel}`,
      `Video Title: ${title}`,
      `Transcript:\n${meta.transcript}`,
    ].join("\n");

    const response = await ai.models.generateContent({
      model,
      contents: prompt,
      config: { responseMimeType: "application/json" },
    });

    const parsed = validateOutput(parseJsonResponse(response.text), mode);
    return {
      videoId: input.videoId,
      mode,
      title,
      channel,
      ...parsed,
      source_type: "transcript",
    };
  }

  // Strategy 2: Direct YouTube video understanding via Gemini fileData
  try {
    const response = await ai.models.generateContent({
      model,
      contents: [
        {
          fileData: {
            fileUri: watchUrl,
            mimeType: "video/mp4",
          },
        },
        `${baseRules}\n\nChannel: ${channel}\nVideo Title: ${title}\nWatch and ${
          mode === "full" ? "create a full section-by-section breakdown of" : "summarize"
        } what the speaker explains in this video.`,
      ],
      config: { responseMimeType: "application/json" },
    });

    const parsed = validateOutput(parseJsonResponse(response.text), mode);
    return {
      videoId: input.videoId,
      mode,
      title,
      channel,
      ...parsed,
      source_type: "video",
    };
  } catch {
    // Fall through to metadata + description
  }

  // Strategy 3: Title + description fallback
  const fallbackPrompt = [
    baseRules,
    "- Note: Only the video title and description are available, so stick strictly to facts mentioned there without inventing details.",
    "",
    `Channel: ${channel}`,
    `Video Title: ${title}`,
    description ? `Video Description:\n${description.slice(0, 6000)}` : "Description: (Not available)",
  ].join("\n");

  const response = await ai.models.generateContent({
    model,
    contents: fallbackPrompt,
    config: { responseMimeType: "application/json" },
  });

  const parsed = validateOutput(parseJsonResponse(response.text), mode);
  return {
    videoId: input.videoId,
    mode,
    title,
    channel,
    ...parsed,
    source_type: "metadata",
  };
}
