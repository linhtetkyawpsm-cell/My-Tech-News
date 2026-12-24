"use client";

import {
  ChevronLeft,
  ChevronRight,
  Cpu,
  Globe,
  Hash,
  Newspaper,
  PlaySquare,
  Search,
  Smartphone,
  X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { matchTrackedKeywords } from "@/lib/format";
import { createSupabaseBrowserClient } from "@/lib/supabase-browser";
import type { NewsCategory } from "@/lib/types";
import type { YouTubeVideoItem } from "@/lib/youtube";
import ArticleCard, { type FeedArticle } from "./ArticleCard";
import HomeVideoPanel from "./HomeVideoPanel";
import { CreativeAiLoader, CreativeFeedSkeleton } from "./LoadingVisuals";

// AI & Tech prioritized first, then Devices & Others
const CATEGORY_LABELS = {
  all: "All",
  ai: "AI & Software",
  general: "General Tech & Dev",
  mobile: "Mobile & Phones",
  apple: "Apple & Mac",
  gadgets: "Gadgets & Electronics",
  tracked: "Tracked",
} satisfies Record<NewsCategory | "all" | "tracked", string>;

type Category = keyof typeof CATEGORY_LABELS;
const CATEGORIES = Object.keys(CATEGORY_LABELS) as Category[];
const PAGE_SIZE = 10;
const ARTICLE_SELECT =
  "id,title,title_mm,summary_en,summary_mm,url,image_url,source,category,published_at,is_bookmarked";

const feedConfigured = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);

type FeedResult =
  | { key: string; status: "error" }
  | {
      key: string;
      status: "ready";
      articles: FeedArticle[];
      aiTechArticles?: FeedArticle[];
      deviceArticles?: FeedArticle[];
      hasNext: boolean;
      liveSources?: string[];
    };

function quoteSearchTerm(term: string) {
  const escaped = term.replace(/[\\"]/g, "\\$&");
  return `"***=${escaped}"`;
}

export default function FeedClient({
  initialAiTech,
  initialDevices,
  initialHasNext = false,
  initialKeywords,
  initialVideos = [],
}: {
  initialAiTech?: FeedArticle[];
  initialDevices?: FeedArticle[];
  initialHasNext?: boolean;
  initialKeywords?: string[];
  initialVideos?: YouTubeVideoItem[];
} = {}) {
  const hasServerSeed = Array.isArray(initialAiTech) && Array.isArray(initialDevices);
  const initialKey = JSON.stringify(["all", "", 0, 0, ""]);
  const showSplitVideos = initialVideos.length > 0;

  const headingRef = useRef<HTMLHeadingElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const [category, setCategory] = useState<Category>("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [retry, setRetry] = useState(0);
  const [result, setResult] = useState<FeedResult | null>(() =>
    hasServerSeed
      ? {
          key: initialKey,
          status: "ready",
          articles: [...initialAiTech, ...initialDevices],
          aiTechArticles: initialAiTech,
          deviceArticles: initialDevices,
          hasNext: initialHasNext,
        }
      : null
  );
  const [trackedKeywords, setTrackedKeywords] = useState<string[]>(initialKeywords ?? []);
  const [keywordsLoaded, setKeywordsLoaded] = useState(
    !feedConfigured || Array.isArray(initialKeywords)
  );
  const [liveSearchingKey, setLiveSearchingKey] = useState<string | null>(null);

  useEffect(() => {
    if (!feedConfigured || Array.isArray(initialKeywords)) return;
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
  }, [initialKeywords]);

  const term = search.trim();
  const isCuratedHome = page === 0 && category === "all" && !term;
  const keywordsKey = category === "tracked" ? trackedKeywords.join("|") : "";
  const key = JSON.stringify([category, term, page, retry, keywordsKey]);
  const current = result?.key === key ? result : null;
  const pending =
    feedConfigured &&
    (current === null || (category === "tracked" && !keywordsLoaded));

  const articles = current?.status === "ready" ? current.articles : [];
  const aiTechArticles = current?.status === "ready" ? current.aiTechArticles ?? [] : [];
  const deviceArticles = current?.status === "ready" ? current.deviceArticles ?? [] : [];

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
    if (hasServerSeed && key === initialKey) return;

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        if (category === "tracked" && trackedKeywords.length === 0) {
          setResult({ key, status: "ready", articles: [], hasNext: false });
          return;
        }

        const client = createSupabaseBrowserClient();

        // Curated Home: show AI & Tech first, then Devices & Gadgets
        if (isCuratedHome) {
          const [aiTechRes, devicesRes] = await Promise.all([
            client
              .from("news_articles")
              .select(ARTICLE_SELECT)
              .in("category", ["ai", "general"])
              .order("published_at", { ascending: false, nullsFirst: false })
              .order("id", { ascending: false })
              .limit(7)
              .abortSignal(controller.signal),
            client
              .from("news_articles")
              .select(ARTICLE_SELECT)
              .in("category", ["mobile", "apple", "gadgets"])
              .order("published_at", { ascending: false, nullsFirst: false })
              .order("id", { ascending: false })
              .limit(7)
              .abortSignal(controller.signal),
          ]);

          if (controller.signal.aborted) return;
          if (aiTechRes.error) throw aiTechRes.error;
          if (devicesRes.error) throw devicesRes.error;

          const aiRows = (aiTechRes.data ?? []) as FeedArticle[];
          const deviceRows = (devicesRes.data ?? []) as FeedArticle[];

          setResult({
            key,
            status: "ready",
            articles: [...aiRows.slice(0, 6), ...deviceRows.slice(0, 6)],
            aiTechArticles: aiRows.slice(0, 6),
            deviceArticles: deviceRows.slice(0, 6),
            hasNext: aiRows.length > 6 || deviceRows.length > 6,
          });
          return;
        }

        const offset = page * PAGE_SIZE;
        let query = client
          .from("news_articles")
          .select(ARTICLE_SELECT)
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
          query = query.or(
            `title.imatch.${pattern},summary_en.imatch.${pattern},title_mm.imatch.${pattern},summary_mm.imatch.${pattern}`
          );
        }

        const { data, error } = await query.abortSignal(controller.signal);
        if (controller.signal.aborted) return;
        if (error) throw error;

        const rows = (data ?? []) as FeedArticle[];

        // If searching locally returned 0 matches, automatically search live across our configured websites
        if (term.length >= 2 && page === 0 && rows.length === 0) {
          setLiveSearchingKey(key);
          try {
            const liveRes = await fetch("/api/search/live", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ query: term }),
              signal: controller.signal,
            });
            if (controller.signal.aborted) return;
            if (liveRes.ok) {
              const livePayload = (await liveRes.json()) as {
                articles?: FeedArticle[];
                sources?: string[];
              };
              const liveArticles = livePayload.articles ?? [];
              setResult({
                key,
                status: "ready",
                articles: liveArticles,
                hasNext: false,
                liveSources: livePayload.sources ?? [],
              });
              return;
            }
          } catch {
            if (controller.signal.aborted) return;
          } finally {
            if (!controller.signal.aborted) {
              setLiveSearchingKey((curr) => (curr === key ? null : curr));
            }
          }
        }

        setResult({
          key,
          status: "ready",
          articles: rows.slice(0, PAGE_SIZE),
          hasNext: rows.length > PAGE_SIZE,
        });
      } catch {
        if (!controller.signal.aborted) setResult({ key, status: "error" });
      }
    }, term ? 250 : 0);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [category, hasServerSeed, initialKey, isCuratedHome, key, keywordsLoaded, page, term, trackedKeywords]);

  function changeSearch(value: string) {
    setSearch(value);
    setPage(0);
  }

  function changePage(nextPage: number) {
    setPage(nextPage);
    headingRef.current?.focus();
  }

  async function triggerManualLiveSearch() {
    if (term.length < 2 || liveSearchingKey === key) return;
    setLiveSearchingKey(key);
    try {
      const liveRes = await fetch("/api/search/live", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: term }),
      });
      if (!liveRes.ok) return;
      const livePayload = (await liveRes.json()) as {
        articles?: FeedArticle[];
        sources?: string[];
      };
      const liveArticles = livePayload.articles ?? [];
      if (liveArticles.length === 0) return;

      setResult((prev) => {
        const existing = prev?.status === "ready" && prev.key === key ? prev.articles : [];
        const seen = new Set(existing.map((a) => a.id));
        const merged = [...existing, ...liveArticles.filter((a) => !seen.has(a.id))];
        return {
          key,
          status: "ready",
          articles: merged,
          hasNext: prev?.status === "ready" ? prev.hasNext : false,
          liveSources: livePayload.sources ?? [],
        };
      });
    } finally {
      setLiveSearchingKey((curr) => (curr === key ? null : curr));
    }
  }

  const isLiveSearching = liveSearchingKey === key;
  const liveSources =
    current?.status === "ready" && Array.isArray(current.liveSources)
      ? current.liveSources
      : [];

  return (
    <>
      <div className="grid gap-4 pt-6 pb-5 sm:pt-10 sm:pb-7 md:grid-cols-[1fr_minmax(16rem,24rem)] md:items-end">
        <div>
          <h1 className="text-3xl font-bold leading-tight tracking-[-0.03em] text-zinc-50 sm:text-5xl">
            Today in tech
          </h1>
          <p className="mt-1.5 text-xs text-zinc-400 sm:text-sm">
            AI & Tech news first · မြန်မာ / English အပြည့်အစုံ ဖတ်နိုင်ပါသည်
          </p>
        </div>

        <div role="search" className="relative">
          <label htmlFor="feed-search" className="sr-only">
            Search articles
          </label>
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-3 left-3.5 size-5 text-zinc-400"
          />
          <input
            id="feed-search"
            ref={searchRef}
            type="text"
            maxLength={200}
            value={search}
            onChange={(event) => changeSearch(event.target.value)}
            placeholder="Search AI, MacBook, chips..."
            className="h-11 w-full rounded-2xl border border-zinc-800/90 bg-zinc-900/80 pl-11 pr-11 text-sm text-zinc-100 outline-none placeholder:text-zinc-500 focus:border-lime-300/75 sm:h-12 sm:text-base"
          />
          {search && (
            <button
              type="button"
              onClick={() => {
                changeSearch("");
                searchRef.current?.focus();
              }}
              aria-label="Clear search"
              className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-r-2xl text-zinc-400 hover:text-zinc-100 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-lime-300"
            >
              <X aria-hidden="true" size={18} />
            </button>
          )}
        </div>
      </div>

      {/* Scrollable Category Chips */}
      <div
        role="group"
        aria-label="Article categories"
        className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto border-b border-zinc-800/80 px-5 pt-0.5 pb-4 sm:mx-0 sm:px-0.5"
      >
        {CATEGORIES.map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={category === value}
            onClick={() => {
              setCategory(value);
              setPage(0);
            }}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold outline-lime-300 transition-all active:scale-95 focus-visible:outline-2 sm:px-4 sm:py-2.5 sm:text-sm ${
              category === value
                ? "border-lime-300 bg-lime-300 text-zinc-950 shadow-[0_0_20px_rgba(190,242,100,0.18)]"
                : "border-zinc-800 bg-zinc-900/80 text-zinc-300 hover:border-zinc-600 hover:text-zinc-100"
            }`}
          >
            {value === "tracked" && <Hash aria-hidden="true" size={13} />}
            {CATEGORY_LABELS[value]}
          </button>
        ))}
      </div>

      {/* Mobile quick switcher between News half & Videos half */}
      {showSplitVideos && (
        <div className="mt-4 flex gap-2 lg:hidden">
          <a
            href="#home-news"
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-lime-300/35 bg-lime-300/10 py-2 text-xs font-semibold text-lime-200"
          >
            <Newspaper aria-hidden="true" size={14} />
            News (50%)
          </a>
          <a
            href="#home-videos"
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900 py-2 text-xs font-semibold text-zinc-200"
          >
            <PlaySquare aria-hidden="true" size={14} />
            Videos (50%)
          </a>
        </div>
      )}

      <div
        className={
          showSplitVideos
            ? "mt-6 grid gap-8 lg:mt-7 lg:grid-cols-2 lg:items-start lg:gap-7"
            : "mt-6 sm:mt-7"
        }
      >
        <section
          id="home-news"
          aria-labelledby="feed-heading"
          aria-busy={pending}
          className="min-w-0"
        >
          <div className={isCuratedHome ? "sr-only" : "mb-4 flex flex-wrap items-center justify-between gap-2"}>
            <h2
              id="feed-heading"
              ref={headingRef}
              tabIndex={-1}
              className="text-xl font-semibold tracking-tight"
            >
              {heading}
            </h2>
            {term.length >= 2 && !isLiveSearching && (
              <button
                type="button"
                onClick={() => void triggerManualLiveSearch()}
                className="inline-flex items-center gap-1.5 rounded-full border border-lime-300/35 bg-lime-300/10 px-3 py-1.5 text-xs font-semibold text-lime-200 transition-colors hover:bg-lime-300/20"
              >
                <Globe aria-hidden="true" size={13} />
                Website တွေမှာ ထပ်ရှာမယ်
              </button>
            )}
          </div>

          {liveSources.length > 0 && (
            <div className="mb-4 flex flex-wrap items-center gap-2 rounded-2xl border border-lime-300/25 bg-lime-300/[0.07] px-4 py-2.5 text-xs text-lime-200">
              <Globe aria-hidden="true" size={14} className="shrink-0 text-lime-300" />
              <span>
                Live fetched from{" "}
                <strong className="font-semibold text-lime-100">
                  {liveSources.join(", ")}
                </strong>
              </span>
            </div>
          )}

          {!feedConfigured ? (
            <p role="status" className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-6 text-zinc-300">
              Connect Supabase to load your news feed.
            </p>
          ) : isLiveSearching ? (
            <CreativeAiLoader
              title={`"${term}" ကို Tech News Website တွေမှာ တိုက်ရိုက်သွားရှာနေပါသည်...`}
              subtitle="TechCrunch, 9to5Mac, 9to5Google, The Verge, Engadget, Wired, GSMArena, Hacker News"
            />
          ) : pending ? (
            <CreativeFeedSkeleton featured={false} count={4} />
          ) : current?.status === "error" ? (
            <div role="status" className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-6">
              <p className="text-zinc-300">Couldn’t load articles.</p>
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
          ) : isCuratedHome ? (
            <div className="space-y-8">
              {/* Section 1: AI & Tech First */}
              {aiTechArticles.length > 0 && (
                <div>
                  <div className="mb-4 flex items-center justify-between gap-2">
                    <h3 className="inline-flex items-center gap-2 text-lg font-bold tracking-tight text-zinc-50 sm:text-xl">
                      <span className="grid size-7 place-items-center rounded-lg border border-lime-300/30 bg-lime-300/10 text-lime-300">
                        <Cpu aria-hidden="true" size={15} />
                      </span>
                      AI & Tech News
                    </h3>
                    <button
                      type="button"
                      onClick={() => {
                        setCategory("ai");
                        setPage(0);
                      }}
                      className="text-xs font-semibold text-lime-300 hover:underline"
                    >
                      See all AI →
                    </button>
                  </div>

                  <div className="space-y-3">
                    {aiTechArticles.map((article, index) => (
                      <ArticleCard
                        key={article.id}
                        article={article}
                        categoryLabel={CATEGORY_LABELS[article.category]}
                        variant={index === 0 ? "hero" : "row"}
                        priority={index < 3}
                        matchedKeywords={matchTrackedKeywords(article, trackedKeywords)}
                      />
                    ))}
                  </div>
                </div>
              )}

              {/* Section 2: Devices & Other Information */}
              {deviceArticles.length > 0 && (
                <div>
                  <div className="mb-4 flex items-center justify-between gap-2">
                    <h3 className="inline-flex items-center gap-2 text-lg font-bold tracking-tight text-zinc-50 sm:text-xl">
                      <span className="grid size-7 place-items-center rounded-lg border border-zinc-700 bg-zinc-900 text-zinc-200">
                        <Smartphone aria-hidden="true" size={15} />
                      </span>
                      Devices & Gadgets
                    </h3>
                    <button
                      type="button"
                      onClick={() => {
                        setCategory("mobile");
                        setPage(0);
                      }}
                      className="text-xs font-semibold text-zinc-300 hover:text-lime-300"
                    >
                      Phones & Apple →
                    </button>
                  </div>

                  <div className="space-y-3">
                    {deviceArticles.map((article) => (
                      <ArticleCard
                        key={article.id}
                        article={article}
                        categoryLabel={CATEGORY_LABELS[article.category]}
                        variant="row"
                        matchedKeywords={matchTrackedKeywords(article, trackedKeywords)}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {articles.map((article, index) => (
                <ArticleCard
                  key={article.id}
                  article={article}
                  categoryLabel={CATEGORY_LABELS[article.category]}
                  variant={index === 0 ? "hero" : "row"}
                  priority={index < 2}
                  matchedKeywords={matchTrackedKeywords(article, trackedKeywords)}
                />
              ))}
            </div>
          )}

          {current?.status === "ready" && (page > 0 || current.hasNext) && (
            <nav aria-label="Feed pages" className="mt-8 flex items-center justify-between gap-3 text-sm">
              <button
                type="button"
                disabled={page === 0}
                onClick={() => changePage(page - 1)}
                className="flex items-center gap-1 rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-2.5 font-medium hover:border-lime-300 disabled:opacity-40"
              >
                <ChevronLeft aria-hidden="true" size={16} /> Previous
              </button>
              <span className="text-xs font-medium text-zinc-400">Page {page + 1}</span>
              <button
                type="button"
                disabled={!current.hasNext}
                onClick={() => changePage(page + 1)}
                className="flex items-center gap-1 rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-2.5 font-medium hover:border-lime-300 disabled:opacity-40"
              >
                Next <ChevronRight aria-hidden="true" size={16} />
              </button>
            </nav>
          )}
        </section>

        {/* Right Half (50%): AI, Myanmar & Global Tech Videos */}
        {showSplitVideos && (
          <div className="border-t border-zinc-800/80 pt-8 lg:border-t-0 lg:border-l lg:border-zinc-800/80 lg:pt-0 lg:pl-7">
            <HomeVideoPanel initialVideos={initialVideos} />
          </div>
        )}
      </div>
    </>
  );
}
