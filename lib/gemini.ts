import "server-only";
import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import {
  sanitizeBurmeseText,
  sanitizeStringArray,
  STRICT_BURMESE_SCRIPT_RULE,
} from "./burmese-sanitize";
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
    STRICT_BURMESE_SCRIPT_RULE,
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

  const parsed = translationSchema.parse(parseJsonResponse(response.text));
  return {
    title_mm: sanitizeBurmeseText(parsed.title_mm),
    summary_mm: sanitizeBurmeseText(parsed.summary_mm),
    bullets_mm: sanitizeStringArray(parsed.bullets_mm),
  };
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
    STRICT_BURMESE_SCRIPT_RULE,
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

  const parsed = translationSchema.parse(parseJsonResponse(response.text));
  return {
    title_mm: sanitizeBurmeseText(parsed.title_mm),
    summary_mm: sanitizeBurmeseText(parsed.summary_mm),
    bullets_mm: sanitizeStringArray(parsed.bullets_mm),
  };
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
    STRICT_BURMESE_SCRIPT_RULE,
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

  const parsed = videoScriptSchema.parse(parseJsonResponse(response.text));
  return {
    headline_mm: sanitizeBurmeseText(parsed.headline_mm),
    hook_mm: sanitizeBurmeseText(parsed.hook_mm),
    script_sections: parsed.script_sections.map((s) => ({
      label: sanitizeBurmeseText(s.label),
      content_mm: sanitizeBurmeseText(s.content_mm),
    })),
    cta_mm: sanitizeBurmeseText(parsed.cta_mm),
  };
}

export const DESIGN_THEMES = [
  "editorial-cream",
  "midnight-signal",
  "breaking-crimson",
  "cobalt-glass",
  "violet-future",
  "emerald-growth",
] as const;

export type DesignThemeId = (typeof DESIGN_THEMES)[number];

export const SLIDE_LAYOUTS = [
  "hero_poster",
  "split_editorial",
  "magazine_top_photo",
  "full_bleed_glass",
  "asymmetric_split",
  "bento_checklist",
  "spotlight_quote",
  "cta_outro",
] as const;

export type SlideLayoutId = (typeof SLIDE_LAYOUTS)[number];

const designPackSchema = z.object({
  design_theme: z.enum(DESIGN_THEMES).optional().default("midnight-signal"),
  caption_mm: z.string().min(1),
  hashtags: z.array(z.string().min(1)).min(2).max(10),
  slides: z
    .array(
      z.object({
        slide_number: z.number().int().min(1).max(5),
        badge: z.string().min(1),
        emoji: z.string().min(1),
        headline_mm: z.string().min(1),
        body_mm: z.string().min(1),
        bullets_mm: z.array(z.string().min(1)).max(4).optional(),
        visual_prompt: z.string().min(5),
        layout_style: z.enum(SLIDE_LAYOUTS).optional(),
      })
    )
    .length(5),
});

export type DesignPackResult = z.infer<typeof designPackSchema>;

export async function generateDesignPackInBurmese(input: {
  title: string;
  summary_en: string | null;
  content_en: string | null;
  summary_mm?: string | null;
  source: string;
  category: NewsCategory;
}): Promise<DesignPackResult> {
  const { ai, model } = getGeminiClient();

  const sourceBody = (input.content_en || input.summary_mm || input.summary_en || "").slice(
    0,
    12_000
  );

  const prompt = [
    "You are a top Myanmar Tech Social Media Content Creator & Viral Editorial Carousel Art Director (Instagram / Facebook / TikTok Photo Carousel).",
    "Turn this tech news article into a bespoke, high-engagement 5-slide editorial carousel design pack + detailed Burmese social media post caption with fitting Emojis.",
    "STRICT RULES:",
    "- Write natural, engaging, modern Burmese (tech-page tone, friendly & informative). Keep tech terms, product names, chip names, and acronyms (AI, LLM, GPU, iPhone, MacBook, OpenAI, Nvidia, etc.) in English inline.",
    STRICT_BURMESE_SCRIPT_RULE,
    "- design_theme: Choose the SINGLE BEST visual theme that fits this article's mood & audience:",
    "  * 'editorial-cream' — Warm magazine ivory paper + bold ink + vermilion accent (best for everyday life tips, practical guides, human stories, lifestyle tech)",
    "  * 'midnight-signal' — Deep obsidian + electric lime + Swiss tech grid (best for AI breakthroughs, developer tools, futuristic tech)",
    "  * 'breaking-crimson' — Charcoal black + signal red/orange (best for breaking alerts, security/privacy warnings, major controversies, urgent shifts)",
    "  * 'cobalt-glass' — Midnight navy + electric cyan + frosted glass (best for Apple, smartphones, laptops, gadgets, hardware reviews)",
    "  * 'violet-future' — Cosmic dark indigo + neon violet (best for new AI models, robotics, creative/sci-fi tech)",
    "  * 'emerald-growth' — Deep pine charcoal + mint emerald (best for startups, tech business, productivity, career & money tips)",
    "- caption_mm: The COMPLETE, detailed Burmese social media post (4 to 6 paragraphs / bullet highlights separated by \\n\\n) with fitting Emojis (🚀, 🔥, ⚡, 💡, 📱, 🤖, 👇, etc.) so readers get the full story in the caption, ending with an engaging comment question.",
    "- hashtags: 4 to 7 relevant hashtags (e.g., '#TechNews', '#AI', '#MyanmarTech').",
    "- slides: EXACTLY 5 slides (slide_number 1 to 5). Slide text must be SHORT, PUNCHY, COMPLETE Burmese sentences (ending cleanly with ။ or ? — NEVER long paragraphs). Put deep details in caption_mm, and crisp magazine highlights on the 5 slides:",
    "  - Slide 1 (layout_style: choose 'hero_poster' OR 'split_editorial'): A SCROLL-STOPPING, CURIOSITY-DRIVEN Burmese Hook Headline in headline_mm (max ~34 chars, makes people stop scrolling immediately!) + 1 intriguing subtitle sentence in body_mm (max ~48 chars).",
    "  - Slide 2 (layout_style: choose 'magazine_top_photo' OR 'full_bleed_glass' OR 'asymmetric_split'): Short 2-line Burmese headline_mm (max ~32 chars) + 1 to 2 crisp complete sentences in body_mm (max ~95 chars).",
    "  - Slide 3 (layout_style: 'bento_checklist'): Short 2-line Burmese headline_mm (max ~28 chars) + short body_mm + EXACTLY 3 crisp items in bullets_mm formatted as 'Short Title: Short complete 1-line point (max ~52 chars)'.",
    "  - Slide 4 (layout_style: choose 'spotlight_quote' OR 'asymmetric_split' OR 'full_bleed_glass', different from Slide 2!): Short 2-line Burmese headline_mm (max ~32 chars) + 1 to 2 crisp complete sentences in body_mm (max ~95 chars).",
    "  - Slide 5 (layout_style: 'cta_outro'): Short 2-line Burmese headline_mm (max ~30 chars) + 1 crisp complete CTA sentence in body_mm asking followers to comment or save (max ~75 chars).",
    "- visual_prompt (REQUIRED on EVERY slide 1 to 5): Write a UNIQUE, vivid 12–22 word English editorial photography or 3D art prompt specifically depicting THAT slide's exact subject (e.g., macro close-up of sleek titanium smartphone camera lens, human hand holding glowing AI hologram card, minimalist workspace with laptop and coffee, futuristic cyber security lock, etc.). Do NOT include any text, letters, logos, or watermarks. Make all 5 slides visually distinct from each other!",
    "- Every slide MUST include a fitting single emoji in 'emoji'.",
    "- Stick strictly to facts present in the article. Do NOT fabricate prices or specs.",
    "- Return ONLY valid JSON matching this exact shape:",
    '{ "design_theme": "cobalt-glass", "caption_mm": "...", "hashtags": ["#TechNews", "#AI"], "slides": [{ "slide_number": 1, "badge": "AI HOOK", "emoji": "🚀", "layout_style": "hero_poster", "headline_mm": "...", "body_mm": "...", "bullets_mm": [], "visual_prompt": "cinematic macro close-up of glowing crystalline AI processor floating above glass desk, shallow depth of field, editorial photography" }] }',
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

  const parsed = designPackSchema.parse(parseJsonResponse(response.text));
  return {
    design_theme: parsed.design_theme,
    caption_mm: sanitizeBurmeseText(parsed.caption_mm),
    hashtags: parsed.hashtags,
    slides: parsed.slides.map((s) => ({
      ...s,
      badge: sanitizeBurmeseText(s.badge),
      headline_mm: sanitizeBurmeseText(s.headline_mm),
      body_mm: sanitizeBurmeseText(s.body_mm),
      bullets_mm: s.bullets_mm ? sanitizeStringArray(s.bullets_mm) : undefined,
    })),
  };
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

  const parsed = techTermsSchema.parse(parseJsonResponse(response.text));
  return parsed.terms.map((t) => ({
    term: t.term,
    explanation_mm: sanitizeBurmeseText(t.explanation_mm),
  }));
}
