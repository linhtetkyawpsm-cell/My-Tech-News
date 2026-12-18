"use client";

import { Bookmark, CircuitBoard } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { formatArticleDate, httpUrl } from "@/lib/format";
import type { NewsArticle } from "@/lib/types";

export type FeedArticle = Pick<
  NewsArticle,
  | "id"
  | "title"
  | "summary_en"
  | "url"
  | "image_url"
  | "source"
  | "category"
  | "published_at"
  | "is_bookmarked"
>;

export default function ArticleCard({
  article,
  categoryLabel,
  featured = false,
  matchedKeywords = [],
  onBookmarkChange,
}: {
  article: FeedArticle;
  categoryLabel: string;
  featured?: boolean;
  matchedKeywords?: string[];
  onBookmarkChange?: (id: string, isBookmarked: boolean) => void;
}) {
  const imageUrl = httpUrl(article.image_url);
  const [failedImage, setFailedImage] = useState<string | null>(null);
  const [bookmarked, setBookmarked] = useState(Boolean(article.is_bookmarked));
  const [savingBookmark, setSavingBookmark] = useState(false);
  const date = formatArticleDate(article.published_at);

  async function toggleBookmark() {
    if (savingBookmark) return;
    const next = !bookmarked;
    setBookmarked(next);
    setSavingBookmark(true);
    try {
      const response = await fetch(`/api/articles/${article.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_bookmarked: next }),
      });
      if (!response.ok) {
        setBookmarked(!next);
        return;
      }
      onBookmarkChange?.(article.id, next);
    } catch {
      setBookmarked(!next);
    } finally {
      setSavingBookmark(false);
    }
  }

  return (
    <article className={`group grid min-w-0 overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900/70 transition-colors hover:border-zinc-600 ${featured ? "md:grid-cols-[1.1fr_1fr]" : "grid-rows-[auto_1fr]"}`}>
      <Link
        href={`/article/${article.id}`}
        tabIndex={-1}
        aria-hidden="true"
        className={`relative grid aspect-[16/9] place-items-center overflow-hidden bg-zinc-900 ${featured ? "md:aspect-auto md:min-h-72" : ""}`}
      >
        <div
          aria-hidden="true"
          className="absolute inset-0 grid place-items-center bg-[radial-gradient(ellipse_at_center,#252e20_0%,#171b17_45%,#111113_76%)] text-lime-300/45"
        >
          <CircuitBoard size={featured ? 56 : 40} strokeWidth={1.25} />
        </div>
        {imageUrl && failedImage !== imageUrl && (
          // RSS publishers serve thumbnails from varying hosts.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={imageUrl}
            alt=""
            loading={featured ? "eager" : "lazy"}
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setFailedImage(imageUrl)}
            className="absolute inset-0 size-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
          />
        )}
      </Link>
      <div className={`flex min-w-0 flex-col items-start p-5 sm:p-6 ${featured ? "justify-center md:p-9" : ""}`}>
        <div className="mb-3 flex w-full items-center justify-between gap-2">
          <p className="text-xs font-semibold text-lime-300">{categoryLabel}</p>
          <button
            type="button"
            onClick={toggleBookmark}
            disabled={savingBookmark}
            aria-label={bookmarked ? "Remove bookmark" : "Bookmark article"}
            aria-pressed={bookmarked}
            className={`grid size-8 place-items-center rounded-lg border transition-colors ${
              bookmarked
                ? "border-lime-300/40 bg-lime-300/15 text-lime-300"
                : "border-zinc-800 bg-zinc-900/80 text-zinc-400 hover:border-zinc-600 hover:text-zinc-100"
            }`}
          >
            <Bookmark aria-hidden="true" size={15} className={bookmarked ? "fill-current" : ""} />
          </button>
        </div>
        <h3 className={`font-semibold leading-tight tracking-tight wrap-anywhere ${featured ? "text-2xl sm:text-3xl" : "text-lg"}`}>
          <Link
            href={`/article/${article.id}`}
            className="rounded-sm outline-lime-300 hover:text-lime-200 focus-visible:outline-2 focus-visible:outline-offset-4"
          >
            {article.title}
          </Link>
        </h3>
        {article.summary_en && (
          <p className={`mt-3 text-sm leading-relaxed wrap-anywhere text-zinc-400 ${featured ? "line-clamp-4" : "line-clamp-3"}`}>{article.summary_en}</p>
        )}
        {matchedKeywords.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {matchedKeywords.slice(0, 3).map((keyword) => (
              <span
                key={keyword}
                className="rounded-full border border-lime-300/35 bg-lime-300/10 px-2.5 py-0.5 text-[11px] font-medium text-lime-200 shadow-[0_0_12px_rgba(190,242,100,0.12)]"
              >
                #{keyword}
              </span>
            ))}
          </div>
        )}
        <div className={`flex flex-wrap items-center gap-x-2 gap-y-1 pt-5 text-xs wrap-anywhere text-zinc-400 ${featured ? "" : "mt-auto"}`}>
          <span className="font-medium text-zinc-300">{article.source}</span>
          {date && (
            <>
              <span aria-hidden="true" className="text-zinc-600">·</span>
              <time dateTime={date.iso}>{date.label}</time>
            </>
          )}
        </div>
      </div>
    </article>
  );
}
