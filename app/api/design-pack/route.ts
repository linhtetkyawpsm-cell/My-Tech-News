import { NextResponse } from "next/server";
import { z } from "zod";
import { fetchFullArticleText } from "@/lib/article-extractor";
import { gatherSubjectVisualAssets, type SubjectVisualAssets } from "@/lib/article-visuals";
import { hasPinSession } from "@/lib/auth";
import { generateDesignPackInBurmese, type DesignPackResult } from "@/lib/gemini";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import type { NewsCategory } from "@/lib/types";

export const maxDuration = 45;

const requestSchema = z.object({
  articleId: z.string().uuid(),
  regenerate: z.boolean().optional().default(false),
});

interface CachedDesignResponse {
  pack: DesignPackResult;
  visual_assets: SubjectVisualAssets;
}

const packCache = new Map<string, CachedDesignResponse>();

export async function POST(request: Request) {
  if (!(await hasPinSession())) {
    return NextResponse.json(
      { error: "PIN unlock required to generate design pack." },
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

  const { articleId, regenerate } = parsed.data;

  if (!regenerate) {
    const cached = packCache.get(articleId);
    if (cached) {
      return NextResponse.json({
        cached: true,
        pack: cached.pack,
        visual_assets: cached.visual_assets,
      });
    }
  }

  try {
    const supabase = createSupabaseServerClient();
    const { data: article, error: fetchError } = await supabase
      .from("news_articles")
      .select("id,url,title,image_url,summary_en,content_en,summary_mm,source,category")
      .eq("id", articleId)
      .maybeSingle();

    if (fetchError) {
      return NextResponse.json({ error: "Failed to load article." }, { status: 500 });
    }
    if (!article) {
      return NextResponse.json({ error: "Article not found." }, { status: 404 });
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

    packCache.set(articleId, { pack, visual_assets });

    return NextResponse.json({ cached: false, pack, visual_assets });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to generate design pack.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
