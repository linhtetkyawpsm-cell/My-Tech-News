import { NextResponse } from "next/server";
import { fetchFullArticleText } from "@/lib/article-extractor";
import { hasPinSession } from "@/lib/auth";
import { createSupabaseReadClient, createSupabaseServerClient } from "@/lib/supabase-server";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  if (!UUID_RE.test(id)) {
    return NextResponse.json({ error: "Invalid article ID." }, { status: 400 });
  }

  const readClient = createSupabaseReadClient();
  if (!readClient) {
    return NextResponse.json({ error: "Supabase is not configured." }, { status: 500 });
  }

  const { data: article, error: fetchError } = await readClient
    .from("news_articles")
    .select("id,url,summary_en,content_en")
    .eq("id", id)
    .maybeSingle();

  if (fetchError) {
    return NextResponse.json({ error: "Failed to load article." }, { status: 500 });
  }
  if (!article) {
    return NextResponse.json({ error: "Article not found." }, { status: 404 });
  }

  if (article.content_en && article.content_en.length >= 1500) {
    return NextResponse.json({
      cached: true,
      content_en: article.content_en,
    });
  }

  const extracted = await fetchFullArticleText(article.url);
  if (!extracted) {
    return NextResponse.json(
      {
        cached: false,
        content_en: article.content_en || article.summary_en || null,
        fallback: true,
        error: "Could not extract full article from publisher (may be paywalled or blocked).",
      },
      { status: 200 }
    );
  }

  if (await hasPinSession()) {
    try {
      const serverClient = createSupabaseServerClient();
      await serverClient
        .from("news_articles")
        .update({ content_en: extracted })
        .eq("id", article.id);
    } catch {
      // Non-fatal: still return extracted content to the reader
    }
  }

  return NextResponse.json({
    cached: false,
    content_en: extracted,
    fallback: false,
  });
}
