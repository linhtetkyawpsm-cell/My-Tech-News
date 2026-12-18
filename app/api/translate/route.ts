import { NextResponse } from "next/server";
import { z } from "zod";
import { hasPinSession } from "@/lib/auth";
import { translateArticleToBurmese } from "@/lib/gemini";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import type { NewsCategory } from "@/lib/types";

const requestSchema = z.object({
  articleId: z.string().uuid(),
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

  try {
    const supabase = createSupabaseServerClient();
    const { data: article, error: fetchError } = await supabase
      .from("news_articles")
      .select("id,title,summary_en,content_en,source,category,title_mm,summary_mm,bullets_mm,translated_at")
      .eq("id", parsed.data.articleId)
      .maybeSingle();

    if (fetchError) {
      return NextResponse.json({ error: "Failed to load article." }, { status: 500 });
    }
    if (!article) {
      return NextResponse.json({ error: "Article not found." }, { status: 404 });
    }

    if (
      article.title_mm &&
      article.summary_mm &&
      Array.isArray(article.bullets_mm) &&
      article.bullets_mm.length > 0
    ) {
      return NextResponse.json({
        cached: true,
        title_mm: article.title_mm,
        summary_mm: article.summary_mm,
        bullets_mm: article.bullets_mm,
        translated_at: article.translated_at,
      });
    }

    const translated = await translateArticleToBurmese({
      title: article.title,
      summary_en: article.summary_en,
      content_en: article.content_en,
      source: article.source,
      category: article.category as NewsCategory,
    });

    const translatedAt = new Date().toISOString();
    const { error: updateError } = await supabase
      .from("news_articles")
      .update({
        title_mm: translated.title_mm,
        summary_mm: translated.summary_mm,
        bullets_mm: translated.bullets_mm,
        translated_at: translatedAt,
      })
      .eq("id", article.id);

    if (updateError) {
      return NextResponse.json({ error: "Failed to cache translation." }, { status: 500 });
    }

    return NextResponse.json({
      cached: false,
      ...translated,
      translated_at: translatedAt,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Translation failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
