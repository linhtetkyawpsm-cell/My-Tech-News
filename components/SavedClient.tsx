"use client";

import { Bookmark, CheckCircle2, Clapperboard } from "lucide-react";
import { useEffect, useState } from "react";
import { CATEGORY_LABELS } from "@/lib/format";
import { createSupabaseBrowserClient } from "@/lib/supabase-browser";
import ArticleCard, { type FeedArticle } from "./ArticleCard";

type SavedTab = "bookmarked" | "to_film" | "filmed";

const TABS: { id: SavedTab; label: string; icon: typeof Bookmark }[] = [
  { id: "bookmarked", label: "Bookmarked", icon: Bookmark },
  { id: "to_film", label: "To-Film", icon: Clapperboard },
  { id: "filmed", label: "Filmed", icon: CheckCircle2 },
];

const feedConfigured = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);

export default function SavedClient() {
  const [tab, setTab] = useState<SavedTab>("bookmarked");
  const [articles, setArticles] = useState<FeedArticle[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">(
    feedConfigured ? "loading" : "ready"
  );
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (!feedConfigured) return;

    const controller = new AbortController();
    async function load() {
      setStatus("loading");
      try {
        const client = createSupabaseBrowserClient();
        let query = client
          .from("news_articles")
          .select("id,title,title_mm,summary_en,summary_mm,url,image_url,source,category,published_at,is_bookmarked")
          .order("published_at", { ascending: false, nullsFirst: false })
          .limit(50);

        if (tab === "bookmarked") {
          query = query.eq("is_bookmarked", true);
        } else {
          query = query.eq("film_status", tab);
        }

        const { data, error } = await query.abortSignal(controller.signal);

        if (controller.signal.aborted) return;
        if (error) throw error;

        setArticles((data ?? []) as FeedArticle[]);
        setStatus("ready");
      } catch {
        if (!controller.signal.aborted) setStatus("error");
      }
    }

    load();
    return () => controller.abort();
  }, [tab, retry]);

  function handleBookmarkChange(id: string, isBookmarked: boolean) {
    if (tab === "bookmarked" && !isBookmarked) {
      setArticles((prev) => prev.filter((item) => item.id !== id));
    }
  }

  const emptyMessage =
    tab === "bookmarked"
      ? "No bookmarked articles yet. Tap the bookmark icon on any story to save it here."
      : tab === "to_film"
        ? "Your To-Film queue is empty. Mark an article with “Video လုပ်မယ်” to queue it here."
        : "No filmed articles yet.";

  return (
    <section className="pt-6 pb-28 sm:pt-12 sm:pb-16">
      <div className="mb-6 flex items-center gap-3">
        <span className="grid size-10 place-items-center rounded-xl border border-lime-300/25 bg-lime-300/10 text-lime-300">
          <Bookmark aria-hidden="true" size={20} />
        </span>
        <div>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Saved & Queue</h1>
          <p className="text-sm text-zinc-400">Bookmarks and your video content workflow</p>
        </div>
      </div>

      <div
        role="tablist"
        aria-label="Saved views"
        className="mb-7 flex max-w-full gap-2 overflow-x-auto border-b border-zinc-800 pb-4"
      >
        {TABS.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(item.id)}
              className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition-colors ${
                active
                  ? "border-lime-300 bg-lime-300 text-zinc-950"
                  : "border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-600 hover:text-zinc-100"
              }`}
            >
              <Icon aria-hidden="true" size={15} />
              {item.label}
            </button>
          );
        })}
      </div>

      {!feedConfigured ? (
        <p role="status" className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-6 text-zinc-300">
          Connect Supabase to view your saved articles.
        </p>
      ) : status === "loading" ? (
        <div role="status" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <span className="sr-only">Loading saved articles</span>
          <div aria-hidden="true" className="h-64 rounded-2xl border border-zinc-800 bg-zinc-900 motion-safe:animate-pulse" />
          <div aria-hidden="true" className="h-64 rounded-2xl border border-zinc-800 bg-zinc-900 motion-safe:animate-pulse" />
        </div>
      ) : status === "error" ? (
        <div role="status" className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-6">
          <p className="text-zinc-300">Couldn’t load saved articles.</p>
          <button
            type="button"
            className="mt-3 font-medium text-lime-300 underline underline-offset-4"
            onClick={() => setRetry((value) => value + 1)}
          >
            Try again
          </button>
        </div>
      ) : articles.length === 0 ? (
        <p role="status" className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-6 text-zinc-300">
          {emptyMessage}
        </p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {articles.map((article) => (
            <div key={article.id} className="grid min-w-0">
              <ArticleCard
                article={article}
                categoryLabel={CATEGORY_LABELS[article.category]}
                onBookmarkChange={handleBookmarkChange}
              />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
