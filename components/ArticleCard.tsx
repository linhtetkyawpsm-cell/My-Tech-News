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
  | "title_mm"
  | "summary_en"
  | "summary_mm"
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

  const hasBurmese = Boolean(article.title_mm);
  const displayTitle = article.title_mm || article.title;
  const displaySummary = article.summary_mm || article.summary_en;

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
    <article
      className={`group relative grid min-w-0 overflow-hidden rounded-2xl border border-zinc-800/90 bg-gradient-to-b from-zinc-900/90 to-zinc-900/60 shadow-[0_1px_0_0_rgba(255,255,255,0.04)_inset] transition-all duration-200 hover:border-zinc-700 hover:shadow-[0_10px_30px_-15px_rgba(0,0,0,0.8)] ${
        featured ? "md:grid-cols-[1.15fr_1fr]" : "grid-rows-[auto_1fr]"
      }`}
    >
      <Link
        href={`/article/${article.id}`}
        tabIndex={-1}
        aria-hidden="true"
        className={`relative grid aspect-[16/9] place-items-center overflow-hidden bg-zinc-900 ${
          featured ? "md:aspect-auto md:min-h-72" : ""
        }`}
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
            className="absolute inset-0 size-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        )}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-zinc-950/75 to-transparent"
        />
        <span className="absolute bottom-3 left-3 rounded-full border border-zinc-700/70 bg-zinc-950/75 px-2.5 py-1 text-[11px] font-semibold text-lime-300 backdrop-blur-md">
          {categoryLabel}
        </span>
      </Link>

      <div
        className={`flex min-w-0 flex-col items-start p-4 sm:p-5 ${
          featured ? "justify-center md:p-8" : ""
        }`}
      >
        <div className="mb-2.5 flex w-full items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-zinc-400">
            <span className="font-medium text-zinc-300">{article.source}</span>
            {date && (
              <>
                <span aria-hidden="true" className="text-zinc-600">·</span>
                <time dateTime={date.iso}>{date.label}</time>
              </>
            )}
            {hasBurmese && (
              <span className="rounded-md border border-lime-300/30 bg-lime-300/10 px-1.5 py-0.5 text-[10px] font-bold text-lime-300">
                MM
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={toggleBookmark}
            disabled={savingBookmark}
            aria-label={bookmarked ? "Remove bookmark" : "Bookmark article"}
            aria-pressed={bookmarked}
            className={`grid size-8 shrink-0 place-items-center rounded-xl border transition-all active:scale-90 ${
              bookmarked
                ? "border-lime-300/40 bg-lime-300/15 text-lime-300"
                : "border-zinc-800 bg-zinc-950/60 text-zinc-400 hover:border-zinc-600 hover:text-zinc-100"
            }`}
          >
            <Bookmark aria-hidden="true" size={14} className={bookmarked ? "fill-current" : ""} />
          </button>
        </div>

        <h3
          className={`font-semibold tracking-tight wrap-anywhere text-zinc-50 ${
            featured
              ? hasBurmese
                ? "text-xl leading-[1.48] sm:text-2xl"
                : "text-xl leading-snug sm:text-3xl"
              : hasBurmese
                ? "text-[16px] leading-[1.55]"
                : "text-[17px] leading-snug"
          }`}
        >
          <Link
            href={`/article/${article.id}`}
            className="rounded-sm outline-lime-300 transition-colors hover:text-lime-200 focus-visible:outline-2 focus-visible:outline-offset-4"
          >
            {displayTitle}
          </Link>
        </h3>

        {displaySummary && (
          <p
            className={`mt-2.5 text-sm wrap-anywhere text-zinc-400 ${
              hasBurmese ? "leading-[1.8]" : "leading-relaxed"
            } ${featured ? "line-clamp-3 sm:line-clamp-4" : "line-clamp-3"}`}
          >
            {displaySummary}
          </p>
        )}

        {matchedKeywords.length > 0 && (
          <div className="mt-3.5 flex flex-wrap gap-1.5">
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
      </div>
    </article>
  );
}
