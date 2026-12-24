import { NextResponse } from "next/server";
import { z } from "zod";
import { fetchFullArticleText, isBlockedPageText } from "@/lib/article-extractor";
import { hasPinSession } from "@/lib/auth";
import {
  translateArticleToBurmese,
  translateFullArticleToBurmese,
} from "@/lib/gemini";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import type { NewsCategory } from "@/lib/types";

const requestSchema = z.object({
  articleId: z.string().uuid(),
  mode: z.enum(["summary", "full"]).optional().default("summary"),
});

export async function POST(request: Request) {
  if (!(await hasPinSession())) {
    return NextResponse.json(
      { error: "PIN unlock required to translate articles." },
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
    return NextResponse.json({ error: "Valid articleId is required." }, { status: 400 });
  }

  const { articleId, mode } = parsed.data;

  try {
    const supabase = createSupabaseServerClient();
    const { data: article, error: fetchError } = await supabase
      .from("news_articles")
      .select("id,url,title,summary_en,content_en,source,category,title_mm,summary_mm,bullets_mm,translated_at")
      .eq("id", articleId)
      .maybeSingle();

    if (fetchError) {
      return NextResponse.json({ error: "Failed to load article." }, { status: 500 });
    }
    if (!article) {
      return NextResponse.json({ error: "Article not found." }, { status: 404 });
    }

    const hasCachedSummary =
      Boolean(article.title_mm) &&
      Boolean(article.summary_mm) &&
      Array.isArray(article.bullets_mm) &&
      article.bullets_mm.length > 0;

    const hasCachedFullMm =
      hasCachedSummary &&
      typeof article.summary_mm === "string" &&
      article.summary_mm.length >= 1600 &&
      article.summary_mm.split("\n\n").length >= 3;

    if (mode === "summary" && hasCachedSummary) {
      return NextResponse.json({
        cached: true,
        is_full: hasCachedFullMm,
        content_en: article.content_en,
        title_mm: article.title_mm,
        summary_mm: article.summary_mm,
        bullets_mm: article.bullets_mm,
        translated_at: article.translated_at,
      });
    }

    if (mode === "full" && hasCachedFullMm && article.content_en && article.content_en.length >= 1500) {
      return NextResponse.json({
        cached: true,
        is_full: true,
        content_en: article.content_en,
        title_mm: article.title_mm,
        summary_mm: article.summary_mm,
        bullets_mm: article.bullets_mm,
        translated_at: article.translated_at,
      });
    }

    let fullContentEn = isBlockedPageText(article.content_en as string | null)
      ? null
      : (article.content_en as string | null);
    if (mode === "full" && (!fullContentEn || fullContentEn.length < 1500)) {
      const extracted = await fetchFullArticleText(article.url);
      if (extracted && extracted.length > (fullContentEn?.length ?? 0)) {
        fullContentEn = extracted;
      }
    }

    const translated =
      mode === "full"
        ? await translateFullArticleToBurmese({
            title: article.title,
            summary_en: article.summary_en,
            content_en: fullContentEn,
            source: article.source,
            category: article.category as NewsCategory,
          })
        : await translateArticleToBurmese({
            title: article.title,
            summary_en: article.summary_en,
            content_en: fullContentEn,
            source: article.source,
            category: article.category as NewsCategory,
          });

    const translatedAt = new Date().toISOString();
    const updatePayload: Record<string, unknown> = {
      title_mm: translated.title_mm,
      summary_mm: translated.summary_mm,
      bullets_mm: translated.bullets_mm,
      translated_at: translatedAt,
    };

    if (fullContentEn && fullContentEn !== article.content_en) {
      updatePayload.content_en = fullContentEn;
    }

    const { error: updateError } = await supabase
      .from("news_articles")
      .update(updatePayload)
      .eq("id", article.id);

    if (updateError) {
      return NextResponse.json({ error: "Failed to cache translation." }, { status: 500 });
    }

    return NextResponse.json({
      cached: false,
      is_full: mode === "full",
      content_en: fullContentEn,
      ...translated,
      translated_at: translatedAt,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Translation failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
