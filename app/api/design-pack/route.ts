import { NextResponse } from "next/server";
import { z } from "zod";
import { fetchFullArticleText } from "@/lib/article-extractor";
import { gatherSubjectVisualAssets } from "@/lib/article-visuals";
import { hasPinSession } from "@/lib/auth";
import { generateDesignPackInBurmese } from "@/lib/gemini";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import type { NewsCategory } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 45;

const requestSchema = z.object({
  articleId: z.string().uuid(),
  regenerate: z.boolean().optional().default(false),
});

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
};

export async function POST(request: Request) {
  if (!(await hasPinSession())) {
    return NextResponse.json(
      { error: "PIN unlock required to generate design pack." },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON body." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Valid articleId is required." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const { articleId } = parsed.data;

  try {
    const supabase = createSupabaseServerClient();
    const { data: article, error: fetchError } = await supabase
      .from("news_articles")
      .select("id,url,title,image_url,summary_en,content_en,summary_mm,source,category")
      .eq("id", articleId)
      .maybeSingle();

    if (fetchError) {
      return NextResponse.json(
        { error: "Failed to load article." },
        { status: 500, headers: NO_STORE_HEADERS }
      );
    }
    if (!article) {
      return NextResponse.json(
        { error: "Article not found." },
        { status: 404, headers: NO_STORE_HEADERS }
      );
    }

    let contentEn = article.content_en as string | null;
    if (!contentEn || contentEn.length < 1000) {
      const extracted = await fetchFullArticleText(article.url);
      if (extracted && extracted.length > (contentEn?.length ?? 0)) {
        contentEn = extracted;
        await supabase
          .from("news_articles")
          .update({ content_en: contentEn })
          .eq("id", article.id);
      }
    }

    const pack = await generateDesignPackInBurmese({
      title: article.title,
      summary_en: article.summary_en,
      content_en: contentEn,
      summary_mm: article.summary_mm,
      source: article.source,
      category: article.category as NewsCategory,
    });

    const visual_assets = await gatherSubjectVisualAssets({
      articleUrl: article.url,
      heroImageUrl: article.image_url as string | null,
      subjectName: pack.subject_name,
      subjectDomain: pack.subject_domain,
    });

    return NextResponse.json(
      { cached: false, pack, visual_assets },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to generate design pack.";
    return NextResponse.json({ error: message }, { status: 500, headers: NO_STORE_HEADERS });
  }
}
