import { GoogleGenAI } from "@google/genai";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";

const digestSchema = z.object({
  headline_mm: z.string().min(1),
  items: z
    .array(
      z.object({
        article_id: z.string().uuid(),
        title_mm: z.string().min(1),
        why_it_matters_mm: z.string().min(1),
      })
    )
    .min(1)
    .max(5),
});

function getYangonDateString(date = new Date()) {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Yangon",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return formatter.format(date);
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function parseJsonResponse(text) {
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

async function sendTelegramDigest({ token, chatId, digestDate, headlineMm, items }) {
  const lines = [
    `<b>Daily Tech Top 5 (${escapeHtml(digestDate)})</b>`,
    `${escapeHtml(headlineMm)}`,
    "",
    ...items.map((item, idx) => {
      const safeTitle = escapeHtml(item.title_mm);
      const safeWhy = escapeHtml(item.why_it_matters_mm);
      const safeSource = escapeHtml(item.source);
      const safeUrl = escapeHtml(item.url);
      return `${idx + 1}. <b>${safeTitle}</b>\n${safeWhy}\n<i>${safeSource}</i> · <a href="${safeUrl}">Read</a>`;
    }),
  ];

  const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      text: lines.join("\n"),
      parse_mode: "HTML",
      disable_web_page_preview: true,
    }),
  });

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new Error(`Telegram API error (${response.status}): ${body}`);
  }
}

async function main() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const geminiApiKey = process.env.GEMINI_API_KEY;
  const geminiModel = process.env.GEMINI_MODEL;

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required.");
  }
  if (!geminiApiKey || !geminiModel) {
    throw new Error("GEMINI_API_KEY and GEMINI_MODEL are required.");
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });

  const sinceIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { data: articles, error: fetchError } = await supabase
    .from("news_articles")
    .select("id,title,source,category,summary_en,url,published_at")
    .gte("published_at", sinceIso)
    .order("published_at", { ascending: false })
    .limit(40);

  if (fetchError) {
    throw new Error(`Failed to fetch recent articles: ${fetchError.message}`);
  }

  if (!articles || articles.length === 0) {
    console.log("No articles found in the past 24 hours. Skipping daily digest.");
    return;
  }

  const articleById = new Map(articles.map((article) => [article.id, article]));

  const ai = new GoogleGenAI({ apiKey: geminiApiKey });
  const prompt = [
    "You are a Burmese tech news editor curating the Daily Top 5 Tech Digest.",
    "Rules:",
    "- Pick up to 5 of the most important and varied tech/electronics stories from the list below (avoid picking multiple stories about the exact same event).",
    "- Write natural, modern, conversational Burmese. Keep established technical terms, product names, chip names, and acronyms in English inline.",
    "- Every article_id MUST come verbatim from the provided list.",
    "- Return ONLY valid JSON matching this exact shape:",
    '{ "headline_mm": "...", "items": [{ "article_id": "uuid", "title_mm": "...", "why_it_matters_mm": "..." }] }',
    "",
    "Articles:",
    JSON.stringify(
      articles.map((a) => ({
        id: a.id,
        title: a.title,
        source: a.source,
        category: a.category,
        summary_en: a.summary_en,
      }))
    ),
  ].join("\n");

  const response = await ai.models.generateContent({
    model: geminiModel,
    contents: prompt,
    config: {
      responseMimeType: "application/json",
    },
  });

  const parsed = digestSchema.parse(parseJsonResponse(response.text));

  const seenIds = new Set();
  const normalizedItems = [];
  for (const item of parsed.items) {
    if (seenIds.has(item.article_id)) continue;
    const sourceArticle = articleById.get(item.article_id);
    if (!sourceArticle) continue;
    seenIds.add(item.article_id);
    normalizedItems.push({
      article_id: sourceArticle.id,
      title_mm: item.title_mm,
      why_it_matters_mm: item.why_it_matters_mm,
      source: sourceArticle.source,
      url: sourceArticle.url,
    });
  }

  if (normalizedItems.length === 0) {
    throw new Error("Gemini returned no valid article IDs from the 24-hour pool.");
  }

  const digestDate = getYangonDateString();

  const { data: savedDigest, error: upsertError } = await supabase
    .from("daily_digests")
    .upsert(
      {
        digest_date: digestDate,
        headline_mm: parsed.headline_mm,
        items: normalizedItems,
      },
      { onConflict: "digest_date" }
    )
    .select("id,sent_to_telegram")
    .single();

  if (upsertError) {
    throw new Error(`Failed to save daily digest: ${upsertError.message}`);
  }

  console.log(`Saved daily digest for ${digestDate} with ${normalizedItems.length} items.`);

  const telegramToken = process.env.TELEGRAM_BOT_TOKEN;
  const telegramChatId = process.env.TELEGRAM_CHAT_ID;

  if (telegramToken && telegramChatId && !savedDigest.sent_to_telegram) {
    await sendTelegramDigest({
      token: telegramToken,
      chatId: telegramChatId,
      digestDate,
      headlineMm: parsed.headline_mm,
      items: normalizedItems,
    });

    const { error: markError } = await supabase
      .from("daily_digests")
      .update({ sent_to_telegram: true })
      .eq("id", savedDigest.id);

    if (markError) {
      console.warn(`Digest sent to Telegram, but failed to update flag: ${markError.message}`);
    } else {
      console.log("Sent daily digest to Telegram.");
    }
  } else if (!telegramToken || !telegramChatId) {
    console.log("Telegram secrets not configured; skipping Telegram delivery.");
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
