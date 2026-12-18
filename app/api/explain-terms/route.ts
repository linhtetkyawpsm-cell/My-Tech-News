import { NextResponse } from "next/server";
import { z } from "zod";
import { hasPinSession } from "@/lib/auth";
import { explainTechTermsInBurmese } from "@/lib/gemini";
import { createSupabaseServerClient } from "@/lib/supabase-server";

const requestSchema = z.object({
  articleId: z.string().uuid(),
});

export async function POST(request: Request) {
  if (!(await hasPinSession())) {
    return NextResponse.json(
      { error: "PIN unlock required to explain tech terms." },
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
      .select("id,title,summary_en,content_en,tech_terms_mm")
      .eq("id", parsed.data.articleId)
      .maybeSingle();

    if (fetchError) {
      return NextResponse.json({ error: "Failed to load article." }, { status: 500 });
    }
    if (!article) {
      return NextResponse.json({ error: "Article not found." }, { status: 404 });
    }

    if (Array.isArray(article.tech_terms_mm)) {
      return NextResponse.json({
        cached: true,
        terms: article.tech_terms_mm,
      });
    }

    const terms = await explainTechTermsInBurmese({
      title: article.title,
      summary_en: article.summary_en,
      content_en: article.content_en,
    });

    const { error: updateError } = await supabase
      .from("news_articles")
      .update({ tech_terms_mm: terms })
      .eq("id", article.id);

    if (updateError) {
      return NextResponse.json({ error: "Failed to cache tech terms." }, { status: 500 });
    }

    return NextResponse.json({
      cached: false,
      terms,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to explain terms.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
