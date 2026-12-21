import "server-only";
import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import type { NewsCategory } from "./types";

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL;

  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured");
  }
  if (!model) {
    throw new Error("GEMINI_MODEL is not configured");
  }

  return {
    ai: new GoogleGenAI({ apiKey }),
    model,
  };
}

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

const translationSchema = z.object({
  title_mm: z.string().min(1),
  summary_mm: z.string().min(1),
  bullets_mm: z.array(z.string().min(1)).min(1).max(5),
});

export type TranslationResult = z.infer<typeof translationSchema>;

export async function translateArticleToBurmese(input: {
  title: string;
  summary_en: string | null;
  content_en: string | null;
  source: string;
  category: NewsCategory;
}): Promise<TranslationResult> {
  const { ai, model } = getGeminiClient();

  const body = (input.content_en || input.summary_en || "").slice(0, 4500);

  const prompt = [
    "You are a Burmese tech journalist translating an English tech news article into natural, modern, conversational Burmese.",
    "Rules:",
    "- Translate naturally as if one tech-savvy friend is explaining the news to another. Do NOT translate literally word-for-word.",
    "- Keep established technical terms, product names, chip names, and acronyms (e.g., API, LLM, GPU, NPU, OLED, Open-source, Benchmark, iOS, MacBook, iPhone) in English inline with Burmese sentences.",
    "- Stick strictly to facts present in the source text. Do NOT invent specs, dates, or prices.",
    "- Return ONLY valid JSON matching this exact shape:",
    '{ "title_mm": "...", "summary_mm": "...", "bullets_mm": ["ဘာဖြစ်တာလဲ: ...", "ဘာကြောင့် အရေးကြီးတာလဲ: ...", "ဘယ်သူတွေအတွက် သက်ရောက်မှုရှိလဲ: ..."] }',
    "",
    `Source: ${input.source}`,
    `Category: ${input.category}`,
    `Title: ${input.title}`,
    body ? `Content:\n${body}` : "Content: (Only title available)",
  ].join("\n");

  const response = await ai.models.generateContent({
    model,
    contents: prompt,
    config: {
      responseMimeType: "application/json",
    },
  });

  const parsed = parseJsonResponse(response.text);
  return translationSchema.parse(parsed);
}

export async function translateFullArticleToBurmese(input: {
  title: string;
  summary_en: string | null;
  content_en: string | null;
  source: string;
  category: NewsCategory;
}): Promise<TranslationResult> {
  const { ai, model } = getGeminiClient();

  const body = (input.content_en || input.summary_en || "").slice(0, 22_000);

  const prompt = [
    "You are a senior Burmese tech journalist translating a COMPLETE English tech article into full-length, natural, modern Burmese so the reader can read the ENTIRE article from start to finish without missing any paragraph, quote, spec, or detail.",
    "STRICT RULES:",
    "- DO NOT summarize or condense the body into a short blurb! Translate EVERY paragraph and section of the source article thoroughly and completely into summary_mm.",
    "- Preserve subheadings by prefixing them with '## ' on their own paragraph, and separate every paragraph cleanly with double newlines (\\n\\n) inside summary_mm.",
    "- Use natural, modern conversational Burmese (not stiff word-for-word translation).",
    "- Keep established technical terms, product names, chip names, company names, and acronyms (e.g., API, LLM, GPU, NPU, OLED, Open-source, Benchmark, iOS, MacBook, iPhone, OpenAI, Nvidia) in English inline with Burmese sentences.",
    "- Stick strictly to facts present in the source text. Do NOT invent specs, dates, or prices.",
    "- Also provide 3 concise takeaway bullets in bullets_mm.",
    "- Return ONLY valid JSON matching this exact shape:",
    '{ "title_mm": "...", "summary_mm": "Paragraph 1...\\n\\n## Subheading\\n\\nParagraph 2...\\n\\nParagraph 3...", "bullets_mm": ["ဘာဖြစ်တာလဲ: ...", "ဘာကြောင့် အရေးကြီးတာလဲ: ...", "ဘယ်သူတွေအတွက် သက်ရောက်မှုရှိလဲ: ..."] }',
    "",
    `Source: ${input.source}`,
    `Category: ${input.category}`,
    `Title: ${input.title}`,
    body ? `Full Article Content:\n${body}` : "Content: (Only title available)",
  ].join("\n");

  const response = await ai.models.generateContent({
    model,
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      maxOutputTokens: 8192,
    },
  });

  const parsed = parseJsonResponse(response.text);
  return translationSchema.parse(parsed);
}

const videoScriptSchema = z.object({
  headline_mm: z.string().min(1),
  hook_mm: z.string().min(1),
  script_sections: z
    .array(
      z.object({
        label: z.string().min(1),
        content_mm: z.string().min(1),
      })
    )
    .min(2)
    .max(6),
  cta_mm: z.string().min(1),
});

export type VideoScriptResult = z.infer<typeof videoScriptSchema>;

export async function generateBurmeseVideoScript(input: {
  title: string;
  summary_en: string | null;
  content_en: string | null;
  summary_mm?: string | null;
  source: string;
  category: NewsCategory;
}): Promise<VideoScriptResult> {
  const { ai, model } = getGeminiClient();

  const sourceBody = (input.content_en || input.summary_mm || input.summary_en || "").slice(
    0,
    12_000
  );

  const prompt = [
    "You are a popular Myanmar tech content creator (TikTok / Reels / YouTube Shorts) turning a tech news story into a ready-to-record Burmese video script.",
    "Rules:",
    "- headline_mm: A punchy, curiosity-driven Burmese video title / thumbnail headline.",
    "- hook_mm: A strong 3-second spoken opening hook in natural spoken Burmese to grab viewers immediately.",
    "- script_sections: 3 to 5 clear spoken talking segments (e.g., 'ဘာဖြစ်တာလဲ', 'အဓိကအချက်များ', 'ဘာကြောင့်အရေးကြီးလဲ', 'ကိုယ့်အမြင်') written in energetic, friendly spoken Burmese (not formal newspaper style).",
    "- Keep tech terms, product names, and acronyms (AI, GPU, iPhone, MacBook, OpenAI, etc.) in English inline.",
    "- cta_mm: A natural closing call-to-action line in Burmese (asking viewers to comment/follow).",
    "- Stick strictly to facts in the article. Do NOT fabricate numbers or prices.",
    "- Return ONLY valid JSON matching this exact shape:",
    '{ "headline_mm": "...", "hook_mm": "...", "script_sections": [{ "label": "ဘာဖြစ်တာလဲ", "content_mm": "..." }], "cta_mm": "..." }',
    "",
    `Source: ${input.source}`,
    `Category: ${input.category}`,
    `Title: ${input.title}`,
    sourceBody ? `Article Details:\n${sourceBody}` : "",
  ].join("\n");

  const response = await ai.models.generateContent({
    model,
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      maxOutputTokens: 4096,
    },
  });

  const parsed = parseJsonResponse(response.text);
  return videoScriptSchema.parse(parsed);
}

const techTermsSchema = z.object({
  terms: z
    .array(
      z.object({
        term: z.string().min(1),
        explanation_mm: z.string().min(1),
      })
    )
    .max(6),
});

export type TechTermExplanation = z.infer<typeof techTermsSchema>["terms"][number];

export async function explainTechTermsInBurmese(input: {
  title: string;
  summary_en: string | null;
  content_en: string | null;
}): Promise<TechTermExplanation[]> {
  const { ai, model } = getGeminiClient();

  const body = (input.content_en || input.summary_en || "").slice(0, 4500);

  const prompt = [
    "You are a Burmese tech educator explaining technical jargon from a tech news article.",
    "Rules:",
    "- Extract 3 to 5 technical or niche terms from the article. If the article contains very few complex terms, return fewer rather than padding.",
    "- Keep each term in its exact English form.",
    "- Write a short, clear 1-2 sentence explanation in plain, modern Burmese with an everyday analogy if helpful.",
    "- Return ONLY valid JSON matching this exact shape:",
    '{ "terms": [{ "term": "Exact English term", "explanation_mm": "..." }] }',
    "",
    `Title: ${input.title}`,
    body ? `Content:\n${body}` : "Content: (Only title available)",
  ].join("\n");

  const response = await ai.models.generateContent({
    model,
    contents: prompt,
    config: {
      responseMimeType: "application/json",
    },
  });

  const parsed = parseJsonResponse(response.text);
  return techTermsSchema.parse(parsed).terms;
}
