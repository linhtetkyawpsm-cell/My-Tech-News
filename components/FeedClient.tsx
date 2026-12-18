"use client";

import { ChevronLeft, ChevronRight, Hash, Search, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { matchTrackedKeywords } from "@/lib/format";
import { createSupabaseBrowserClient } from "@/lib/supabase-browser";
import type { NewsCategory } from "@/lib/types";
import ArticleCard, { type FeedArticle } from "./ArticleCard";

const CATEGORY_LABELS = {
  all: "All",
  tracked: "Tracked",
  mobile: "Mobile & Phones",
  apple: "Apple & Mac",
  gadgets: "Gadgets & Electronics",
  ai: "AI & Software",
  general: "General Tech & Dev",
} satisfies Record<NewsCategory | "all" | "tracked", string>;

type Category = keyof typeof CATEGORY_LABELS;
const CATEGORIES = Object.keys(CATEGORY_LABELS) as Category[];
const PAGE_SIZE = 10;
const feedConfigured = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);

type FeedResult =
  | { key: string; status: "error" }
  | { key: string; status: "ready"; articles: FeedArticle[]; hasNext: boolean };

function quoteSearchTerm(term: string) {
  // PostgreSQL's ***= prefix treats the entire regex pattern as literal text.
  const escaped = term.replace(/[\\"]/g, "\\$&");
  return `"***=${escaped}"`;
}

export default function FeedClient() {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const [category, setCategory] = useState<Category>("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [retry, setRetry] = useState(0);
  const [result, setResult] = useState<FeedResult | null>(null);
  const [trackedKeywords, setTrackedKeywords] = useState<string[]>([]);
  const [keywordsLoaded, setKeywordsLoaded] = useState(!feedConfigured);

  useEffect(() => {
    if (!feedConfigured) return;
    const controller = new AbortController();
    async function loadKeywords() {
      try {
        const client = createSupabaseBrowserClient();
        const { data } = await client
          .from("tracked_keywords")
          .select("keyword")
          .order("created_at", { ascending: true })
          .abortSignal(controller.signal);
        if (!controller.signal.aborted && Array.isArray(data)) {
          const rows = data as { keyword?: unknown }[];
          setTrackedKeywords(
            rows
              .map((row) => (typeof row.keyword === "string" ? row.keyword : ""))
              .filter(Boolean)
          );
        }
      } catch {
        // Ignore keyword fetch failures so main feed still works
      } finally {
        if (!controller.signal.aborted) setKeywordsLoaded(true);
      }
    }
    loadKeywords();
    return () => controller.abort();
  }, []);

  const term = search.trim();
  const keywordsKey = category === "tracked" ? trackedKeywords.join("|") : "";
  const key = JSON.stringify([category, term, page, retry, keywordsKey]);
  const current = result?.key === key ? result : null;
  const pending =
    feedConfigured &&
    (current === null || (category === "tracked" && !keywordsLoaded));
  const articles = current?.status === "ready" ? current.articles : [];
  const featured = page === 0 && category === "all" && !term;
  const heading = term
    ? "Search results"
    : category === "all"
      ? "Latest stories"
      : category === "tracked"
        ? "Tracked watchlist"
        : CATEGORY_LABELS[category];

  useEffect(() => {
    if (!feedConfigured) return;
    if (category === "tracked" && !keywordsLoaded) return;

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        if (category === "tracked" && trackedKeywords.length === 0) {
          setResult({ key, status: "ready", articles: [], hasNext: false });
          return;
        }

        const client = createSupabaseBrowserClient();
        const offset = page * PAGE_SIZE;
        let query = client
          .from("news_articles")
          .select("id,title,summary_en,url,image_url,source,category,published_at,is_bookmarked")
          .order("published_at", { ascending: false, nullsFirst: false })
          .order("id", { ascending: false })
          .range(offset, offset + PAGE_SIZE);

        if (category === "tracked") {
          const clauses = trackedKeywords.flatMap((kw) => {
            const pattern = quoteSearchTerm(kw);
            return [`title.imatch.${pattern}`, `summary_en.imatch.${pattern}`];
          });
          query = query.or(clauses.join(","));
        } else if (category !== "all") {
          query = query.eq("category", category);
        }

        if (term) {
          const pattern = quoteSearchTerm(term);
          query = query.or(`title.imatch.${pattern},summary_en.imatch.${pattern}`);
        }

        const { data, error } = await query.abortSignal(controller.signal);
        if (controller.signal.aborted) return;
        if (error) throw error;

        setResult({
          key,
          status: "ready",
          articles: (data as FeedArticle[]).slice(0, PAGE_SIZE),
          hasNext: data.length > PAGE_SIZE,
        });
      } catch {
        if (!controller.signal.aborted) setResult({ key, status: "error" });
      }
    }, term ? 250 : 0);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [category, key, keywordsLoaded, page, term, trackedKeywords]);

  function changeSearch(value: string) {
    setSearch(value);
    setPage(0);
  }

  function changePage(nextPage: number) {
    setPage(nextPage);
    headingRef.current?.focus();
  }

  return (
    <>
      <div className="grid gap-5 pt-10 pb-7 sm:pt-14 md:grid-cols-[1fr_minmax(16rem,24rem)] md:items-end">
        <h1 className="text-4xl font-semibold leading-none tracking-[-0.045em] sm:text-5xl">Today in tech</h1>
        <div role="search" className="relative">
          <label htmlFor="feed-search" className="sr-only">Search articles</label>
          <Search aria-hidden="true" className="pointer-events-none absolute top-3.5 left-3.5 size-5 text-zinc-400" />
          <input
            id="feed-search"
            ref={searchRef}
            type="text"
            maxLength={200}
            value={search}
            onChange={(event) => changeSearch(event.target.value)}
            placeholder="Search articles"
            className="h-12 w-full rounded-xl border border-zinc-800 bg-zinc-900 pl-11 pr-11 text-base outline-none placeholder:text-zinc-400 focus:border-lime-300/75"
          />
          {search && (
            <button
              type="button"
              onClick={() => {
                changeSearch("");
                searchRef.current?.focus();
              }}
              aria-label="Clear search"
              className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-r-xl text-zinc-400 hover:text-zinc-100 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-lime-300"
            >
              <X aria-hidden="true" size={18} />
            </button>
          )}
        </div>
      </div>

      <div role="group" aria-label="Article categories" className="flex max-w-full gap-2 overflow-x-auto border-b border-zinc-800 px-0.5 pt-0.5 pb-4">
        {CATEGORIES.map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={category === value}
            onClick={() => {
              setCategory(value);
              setPage(0);
            }}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-4 py-2.5 text-sm font-medium outline-lime-300 focus-visible:outline-2 ${category === value ? "border-lime-300 bg-lime-300 text-zinc-950" : "border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-500 hover:text-zinc-100"}`}
          >
            {value === "tracked" && <Hash aria-hidden="true" size={14} />}
            {CATEGORY_LABELS[value]}
          </button>
        ))}
      </div>

      <section aria-labelledby="feed-heading" aria-busy={pending} className="mt-7">
        <h2 id="feed-heading" ref={headingRef} tabIndex={-1} className="mb-4 text-xl font-semibold tracking-tight">{heading}</h2>
        {!feedConfigured ? (
          <p role="status" className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-6 text-zinc-300">
            Connect Supabase to load your news feed.
          </p>
        ) : pending ? (
          <div role="status">
            <span className="sr-only">Loading articles</span>
            <div aria-hidden="true" className="h-52 rounded-2xl border border-zinc-800 bg-zinc-900 motion-safe:animate-pulse" />
          </div>
        ) : current?.status === "error" ? (
          <div role="status" className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-6">
            <p className="text-zinc-300">Couldn’t load articles.</p>
            <button type="button" className="mt-3 font-medium text-lime-300 underline underline-offset-4" onClick={() => setRetry((value) => value + 1)}>
              Try again
            </button>
          </div>
        ) : articles.length === 0 ? (
          <p role="status" className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-6 text-zinc-300">
            {category === "tracked" && trackedKeywords.length === 0 ? (
              <>
                No tracked keywords configured yet.{" "}
                <Link href="/settings" className="font-medium text-lime-300 underline underline-offset-4">
                  Add keywords in Settings
                </Link>
                .
              </>
            ) : term ? (
              "No articles match your search."
            ) : (
              "No articles in this feed yet."
            )}
          </p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {articles.map((article, index) => (
              <div key={article.id} className={featured && index === 0 ? "grid sm:col-span-2 lg:col-span-3" : "grid min-w-0"}>
                <ArticleCard
                  article={article}
                  categoryLabel={CATEGORY_LABELS[article.category]}
                  featured={featured && index === 0}
                  matchedKeywords={matchTrackedKeywords(article, trackedKeywords)}
                />
              </div>
            ))}
          </div>
        )}

        {current?.status === "ready" && (page > 0 || current.hasNext) && (
          <nav aria-label="Feed pages" className="mt-8 flex items-center justify-between gap-3 text-sm">
            <button
              type="button"
              disabled={page === 0}
              onClick={() => changePage(page - 1)}
              className="flex items-center gap-1 rounded-lg border border-zinc-700 px-3 py-2 font-medium hover:border-lime-300 disabled:opacity-40"
            >
              <ChevronLeft aria-hidden="true" size={16} /> Previous
            </button>
            <span className="text-zinc-400">Page {page + 1}</span>
            <button
              type="button"
              disabled={!current.hasNext}
              onClick={() => changePage(page + 1)}
              className="flex items-center gap-1 rounded-lg border border-zinc-700 px-3 py-2 font-medium hover:border-lime-300 disabled:opacity-40"
            >
              Next <ChevronRight aria-hidden="true" size={16} />
            </button>
          </nav>
        )}
      </section>
    </>
  );
}
