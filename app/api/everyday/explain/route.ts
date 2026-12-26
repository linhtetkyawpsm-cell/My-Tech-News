import { GoogleGenAI } from "@google/genai";
import { NextResponse } from "next/server";
import { z } from "zod";
import { fetchFullArticleText } from "@/lib/article-extractor";
import { hasPinSession } from "@/lib/auth";
import {
  sanitizeBurmeseText,
  sanitizeStringArray,
  STRICT_BURMESE_SCRIPT_RULE,
} from "@/lib/burmese-sanitize";
import type { EverydayGuideResult } from "@/lib/everyday";

export const maxDuration = 45;

const requestSchema = z.object({
  topic: z.string().trim().min(2).max(250).optional(),
  title: z.string().trim().max(300).optional(),
  summary_en: z.string().max(2000).nullable().optional(),
  url: z.string().url().optional(),
  source: z.string().max(120).optional(),
  regenerate: z.boolean().optional().default(false),
});

const outputSchema = z.object({
  headline_mm: z.string().min(1),
  why_it_matters_mm: z.string().min(1),
  steps_mm: z.array(z.string().min(1)).min(2).max(6),
  pro_tip_mm: z.string().min(1),
  share_post_mm: z.string().min(1),
  hashtags: z.array(z.string().min(1)).min(2).max(8),
});

const guideCache = new Map<string, EverydayGuideResult>();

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

export async function POST(request: Request) {
  if (!(await hasPinSession())) {
    return NextResponse.json(
      { error: "PIN unlock required to generate everyday tech guides." },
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
  if (!parsed.success || (!parsed.data.topic && !parsed.data.title)) {
    return NextResponse.json(
      { error: "Either a topic or an article title is required." },
      { status: 400 }
    );
  }

  const { topic, title, summary_en, url, source, regenerate } = parsed.data;
  const cacheKey = (url || topic || title || "").toLowerCase();

  if (!regenerate && cacheKey) {
    const cached = guideCache.get(cacheKey);
    if (cached) {
      return NextResponse.json({ cached: true, guide: cached });
    }
  }

  const apiKey = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL;
  if (!apiKey || !model) {
    return NextResponse.json(
      { error: "GEMINI_API_KEY and GEMINI_MODEL are not configured." },
      { status: 500 }
    );
  }

  try {
    let fullContext = summary_en || "";
    if (url) {
      const extracted = await fetchFullArticleText(url);
      if (extracted && extracted.length > fullContext.length) {
        fullContext = extracted.slice(0, 10_000);
      }
    }

    const ai = new GoogleGenAI({ apiKey });
    const prompt = [
      "You are a warm, helpful Myanmar everyday-tech educator explaining practical technology to NON-TECH people (parents, everyday smartphone users, students, office workers) in super simple, friendly Burmese.",
      "STRICT RULES:",
      "- NO confusing developer jargon! If you must mention a common word like Wi-Fi, Password, Battery, iPhone, Android, or ChatGPT, explain it naturally in plain everyday Burmese.",
      "- Focus 100% on what is ACTUALLY USEFUL in daily life.",
      STRICT_BURMESE_SCRIPT_RULE,
      "- headline_mm: A friendly, clear Burmese title that anyone immediately understands.",
      "- why_it_matters_mm: 2-3 simple sentences explaining why this is helpful in real daily life.",
      "- steps_mm: 3 to 5 super clear, practical, step-by-step tips anyone can do right now.",
      "- pro_tip_mm: 1 memorable bonus safety or time-saving tip.",
      "- share_post_mm: A ready-to-share Burmese Facebook / Messenger / Telegram post (with fitting Emojis like 💡, 📱, ✅, ⚠️, 👇) written warmly so the user can copy & share it directly with friends and family.",
      "- hashtags: 3 to 6 everyday Burmese/English hashtags (e.g., '#TechTips', '#EverydayTech', '#MyanmarTips').",
      "- Return ONLY valid JSON matching this exact shape:",
      '{ "headline_mm": "...", "why_it_matters_mm": "...", "steps_mm": ["...", "..."], "pro_tip_mm": "...", "share_post_mm": "...", "hashtags": ["#TechTips"] }',
      "",
      topic ? `User Everyday Topic: ${topic}` : "",
      title ? `Article Title: ${title}` : "",
      source ? `Source: ${source}` : "",
      fullContext ? `Reference Details:\n${fullContext}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    const response = await ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        maxOutputTokens: 4096,
      },
    });

    const raw = outputSchema.parse(parseJsonResponse(response.text));
    const guide: EverydayGuideResult = {
      headline_mm: sanitizeBurmeseText(raw.headline_mm),
      why_it_matters_mm: sanitizeBurmeseText(raw.why_it_matters_mm),
      steps_mm: sanitizeStringArray(raw.steps_mm),
      pro_tip_mm: sanitizeBurmeseText(raw.pro_tip_mm),
      share_post_mm: sanitizeBurmeseText(raw.share_post_mm),
      hashtags: raw.hashtags,
    };

    if (cacheKey) {
      guideCache.set(cacheKey, guide);
    }

    return NextResponse.json({ cached: false, guide });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to generate guide.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
