import { NextResponse } from "next/server";
import { z } from "zod";
import { httpUrl } from "@/lib/format";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import type { NewsCategory } from "@/lib/types";

const requestSchema = z.object({
  title: z.string().trim().min(1).max(400),
  summary_en: z.string().max(2000).nullable().optional(),
  url: z.string().url(),
  image_url: z.string().nullable().optional(),
  source: z.string().trim().min(1).max(120),
  category: z.enum(["phone", "safety", "ai_life", "home_life"]),
  published_at: z.string().nullable().optional(),
});

function mapToNewsCategory(cat: "phone" | "safety" | "ai_life" | "home_life"): NewsCategory {
  if (cat === "ai_life") return "ai";
  if (cat === "phone") return "mobile";
  if (cat === "safety") return "general";
  return "gadgets";
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid article payload." }, { status: 400 });
  }

  const cleanUrl = httpUrl(parsed.data.url);
  if (!cleanUrl) {
    return NextResponse.json({ error: "Valid http(s) URL is required." }, { status: 400 });
  }

  try {
    const supabase = createSupabaseServerClient();

    await supabase.from("news_articles").upsert(
      {
        title: parsed.data.title,
        summary_en: parsed.data.summary_en || null,
        content_en: null,
        url: cleanUrl,
        image_url: httpUrl(parsed.data.image_url ?? null),
        source: parsed.data.source,
        category: mapToNewsCategory(parsed.data.category),
        published_at: parsed.data.published_at || new Date().toISOString(),
      },
      { onConflict: "url", ignoreDuplicates: true }
    );

    const { data, error } = await supabase
      .from("news_articles")
      .select("id")
      .eq("url", cleanUrl)
      .maybeSingle();

    if (error || !data?.id) {
      return NextResponse.json({ error: "Failed to open article." }, { status: 500 });
    }

    return NextResponse.json({ id: data.id });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to open article.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
