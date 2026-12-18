import { notFound } from "next/navigation";
import ArticleDetailClient from "@/components/ArticleDetailClient";
import { createSupabaseReadClient } from "@/lib/supabase-server";
import type { NewsArticle } from "@/lib/types";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function ArticlePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  if (!UUID_RE.test(id)) {
    notFound();
  }

  const supabase = createSupabaseReadClient();
  if (!supabase) {
    return (
      <main className="mx-auto max-w-3xl px-5 py-16 sm:px-8">
        <p className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-6 text-zinc-300">
          Connect Supabase to view articles.
        </p>
      </main>
    );
  }

  const { data, error } = await supabase
    .from("news_articles")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error || !data) {
    notFound();
  }

  const article = data as NewsArticle;

  return (
    <main className="mx-auto max-w-6xl px-5 sm:px-8">
      <ArticleDetailClient initialArticle={article} />
    </main>
  );
}
