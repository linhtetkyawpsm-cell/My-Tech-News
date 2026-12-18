"use client";

import {
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  Bookmark,
  Check,
  ChevronDown,
  CircuitBoard,
  Clapperboard,
  Languages,
  Maximize2,
  NotebookPen,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { CATEGORY_LABELS, formatArticleDate, httpUrl } from "@/lib/format";
import type { FilmStatus, NewsArticle } from "@/lib/types";
import CleanViewOverlay from "./CleanViewOverlay";

type Language = "en" | "mm";

export default function ArticleDetailClient({
  initialArticle,
}: {
  initialArticle: NewsArticle;
}) {
  const [article, setArticle] = useState<NewsArticle>(initialArticle);
  const [lang, setLang] = useState<Language>("en");
  const [translating, setTranslating] = useState(false);
  const [translateError, setTranslateError] = useState<string | null>(null);
  const [cleanViewOpen, setCleanViewOpen] = useState(false);
  const [savingBookmark, setSavingBookmark] = useState(false);
  const [savingFilmStatus, setSavingFilmStatus] = useState(false);
  const [noteDraft, setNoteDraft] = useState(initialArticle.personal_note ?? "");
  const [savingNote, setSavingNote] = useState(false);
  const [noteSaved, setNoteSaved] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [termsOpen, setTermsOpen] = useState(false);
  const [loadingTerms, setLoadingTerms] = useState(false);
  const [termsError, setTermsError] = useState<string | null>(null);
  const [failedImage, setFailedImage] = useState<string | null>(null);

  const imageUrl = httpUrl(article.image_url);
  const originalUrl = httpUrl(article.url);
  const date = formatArticleDate(article.published_at);
  const hasTranslation = Boolean(
    article.title_mm &&
      article.summary_mm &&
      Array.isArray(article.bullets_mm) &&
      article.bullets_mm.length > 0
  );

  async function handleSelectLanguage(next: Language) {
    setTranslateError(null);
    setLang(next);

    if (next === "en" || hasTranslation || translating) return;

    setTranslating(true);
    try {
      const response = await fetch("/api/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ articleId: article.id }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
        title_mm?: string;
        summary_mm?: string;
        bullets_mm?: string[];
        translated_at?: string;
      };

      if (!response.ok) {
        throw new Error(payload.error || "Failed to translate article.");
      }

      if (payload.title_mm && payload.summary_mm && Array.isArray(payload.bullets_mm)) {
        setArticle((prev) => ({
          ...prev,
          title_mm: payload.title_mm ?? prev.title_mm,
          summary_mm: payload.summary_mm ?? prev.summary_mm,
          bullets_mm: payload.bullets_mm ?? prev.bullets_mm,
          translated_at: payload.translated_at ?? prev.translated_at,
        }));
      }
    } catch (error) {
      setTranslateError(error instanceof Error ? error.message : "Translation failed.");
    } finally {
      setTranslating(false);
    }
  }

  async function handleToggleBookmark() {
    if (savingBookmark) return;
    setActionError(null);
    const next = !article.is_bookmarked;
    setArticle((prev) => ({ ...prev, is_bookmarked: next }));
    setSavingBookmark(true);
    try {
      const response = await fetch(`/api/articles/${article.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_bookmarked: next }),
      });
      if (!response.ok) {
        const payload = (await response.json().catch(() => ({}))) as { error?: string };
        setArticle((prev) => ({ ...prev, is_bookmarked: !next }));
        setActionError(payload.error || "Failed to update bookmark.");
      }
    } catch {
      setArticle((prev) => ({ ...prev, is_bookmarked: !next }));
      setActionError("Failed to update bookmark.");
    } finally {
      setSavingBookmark(false);
    }
  }

  async function handleFilmStatusChange(nextStatus: FilmStatus) {
    if (savingFilmStatus) return;
    setActionError(null);
    const previous = article.film_status;
    setArticle((prev) => ({ ...prev, film_status: nextStatus }));
    setSavingFilmStatus(true);
    try {
      const response = await fetch(`/api/articles/${article.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ film_status: nextStatus }),
      });
      if (!response.ok) {
        const payload = (await response.json().catch(() => ({}))) as { error?: string };
        setArticle((prev) => ({ ...prev, film_status: previous }));
        setActionError(payload.error || "Failed to update video status.");
      }
    } catch {
      setArticle((prev) => ({ ...prev, film_status: previous }));
      setActionError("Failed to update video status.");
    } finally {
      setSavingFilmStatus(false);
    }
  }

  async function handleSaveNote(event: React.FormEvent) {
    event.preventDefault();
    if (savingNote) return;
    setActionError(null);
    setNoteSaved(false);
    setSavingNote(true);
    const trimmed = noteDraft.trim();
    try {
      const response = await fetch(`/api/articles/${article.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ personal_note: trimmed || null }),
      });
      if (!response.ok) {
        const payload = (await response.json().catch(() => ({}))) as { error?: string };
        setActionError(payload.error || "Failed to save note.");
        return;
      }
      setArticle((prev) => ({ ...prev, personal_note: trimmed || null }));
      setNoteSaved(true);
    } catch {
      setActionError("Failed to save note.");
    } finally {
      setSavingNote(false);
    }
  }

  async function handleToggleTerms() {
    const nextOpen = !termsOpen;
    setTermsOpen(nextOpen);
    setTermsError(null);

    if (!nextOpen || Array.isArray(article.tech_terms_mm) || loadingTerms) {
      return;
    }

    setLoadingTerms(true);
    try {
      const response = await fetch("/api/explain-terms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ articleId: article.id }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
        terms?: { term: string; explanation_mm: string }[];
      };

      if (!response.ok) {
        throw new Error(payload.error || "Failed to explain tech terms.");
      }

      if (Array.isArray(payload.terms)) {
        setArticle((prev) => ({ ...prev, tech_terms_mm: payload.terms ?? [] }));
      }
    } catch (error) {
      setTermsError(error instanceof Error ? error.message : "Failed to explain tech terms.");
    } finally {
      setLoadingTerms(false);
    }
  }

  const englishBody = article.content_en || article.summary_en || "";
  const englishParagraphs = englishBody
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <article className="mx-auto max-w-3xl pt-6 pb-16 sm:pt-10">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm font-medium text-zinc-300 transition-colors hover:border-zinc-600 hover:text-zinc-100"
        >
          <ArrowLeft aria-hidden="true" size={16} />
          Back to feed
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Article language"
            className="inline-flex rounded-xl border border-zinc-800 bg-zinc-900 p-1"
          >
            <button
              type="button"
              aria-pressed={lang === "en"}
              onClick={() => handleSelectLanguage("en")}
              className={`rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors ${
                lang === "en"
                  ? "bg-lime-300 text-zinc-950"
                  : "text-zinc-300 hover:text-zinc-100"
              }`}
            >
              EN
            </button>
            <button
              type="button"
              aria-pressed={lang === "mm"}
              onClick={() => handleSelectLanguage("mm")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors ${
                lang === "mm"
                  ? "bg-lime-300 text-zinc-950"
                  : "text-zinc-300 hover:text-zinc-100"
              }`}
            >
              <Languages aria-hidden="true" size={15} />
              မြန်မာ
            </button>
          </div>

          <button
            type="button"
            onClick={handleToggleBookmark}
            disabled={savingBookmark}
            aria-pressed={article.is_bookmarked}
            aria-label={article.is_bookmarked ? "Remove bookmark" : "Bookmark article"}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-sm font-medium transition-colors ${
              article.is_bookmarked
                ? "border-lime-300/40 bg-lime-300/15 text-lime-300"
                : "border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-600 hover:text-zinc-100"
            }`}
          >
            <Bookmark
              aria-hidden="true"
              size={15}
              className={article.is_bookmarked ? "fill-current" : ""}
            />
            <span className="hidden sm:inline">
              {article.is_bookmarked ? "Saved" : "Save"}
            </span>
          </button>

          <button
            type="button"
            onClick={() =>
              handleFilmStatusChange(
                article.film_status === "to_film"
                  ? "filmed"
                  : article.film_status === "filmed"
                    ? "none"
                    : "to_film"
              )
            }
            disabled={savingFilmStatus}
            aria-pressed={article.film_status !== "none"}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-sm font-medium transition-colors ${
              article.film_status === "to_film"
                ? "border-amber-300/40 bg-amber-300/15 text-amber-200"
                : article.film_status === "filmed"
                  ? "border-emerald-400/40 bg-emerald-400/15 text-emerald-200"
                  : "border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-600 hover:text-zinc-100"
            }`}
          >
            <Clapperboard aria-hidden="true" size={15} />
            <span className="hidden sm:inline">
              {article.film_status === "to_film"
                ? "To-Film"
                : article.film_status === "filmed"
                  ? "Filmed"
                  : "Video လုပ်မယ်"}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setCleanViewOpen(true)}
            title="Clean View (Screen Record Mode)"
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm font-medium text-zinc-300 transition-colors hover:border-zinc-600 hover:text-zinc-100"
          >
            <Maximize2 aria-hidden="true" size={15} />
            <span className="hidden sm:inline">Clean View</span>
          </button>
        </div>
      </div>

      {actionError && (
        <p role="alert" className="mb-4 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-sm text-amber-200">
          {actionError}
        </p>
      )}

      <div className="mb-4 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-zinc-400">
        <span className="font-semibold text-lime-300">
          {CATEGORY_LABELS[article.category]}
        </span>
        <span aria-hidden="true" className="text-zinc-600">·</span>
        <span className="font-medium text-zinc-300">{article.source}</span>
        {date && (
          <>
            <span aria-hidden="true" className="text-zinc-600">·</span>
            <time dateTime={date.iso}>{date.label}</time>
          </>
        )}
      </div>

      {lang === "mm" && translating ? (
        <div role="status" className="space-y-4">
          <span className="sr-only">Translating article to Burmese</span>
          <div className="h-10 w-5/6 rounded-xl bg-zinc-900 motion-safe:animate-pulse" />
          <div className="h-6 w-2/3 rounded-xl bg-zinc-900 motion-safe:animate-pulse" />
          <div className="mt-6 h-48 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-6">
            <div className="flex items-center gap-2 text-sm text-lime-300">
              <Sparkles aria-hidden="true" size={16} className="motion-safe:animate-pulse" />
              မြန်မာဘာသာသို့ ပြန်ဆိုနေပါသည်...
            </div>
            <div className="mt-4 space-y-2.5">
              <div className="h-4 w-full rounded bg-zinc-800 motion-safe:animate-pulse" />
              <div className="h-4 w-11/12 rounded bg-zinc-800 motion-safe:animate-pulse" />
              <div className="h-4 w-4/5 rounded bg-zinc-800 motion-safe:animate-pulse" />
            </div>
          </div>
        </div>
      ) : (
        <>
          <h1
            className={`text-2xl font-semibold tracking-tight text-zinc-50 sm:text-4xl ${
              lang === "mm" ? "leading-[1.45]" : "leading-tight"
            }`}
          >
            {lang === "mm" && article.title_mm ? article.title_mm : article.title}
          </h1>

          {translateError && lang === "mm" && (
            <div
              role="alert"
              className="mt-5 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200"
            >
              <p>{translateError}</p>
              <button
                type="button"
                onClick={() => handleSelectLanguage("mm")}
                className="mt-2 font-medium text-lime-300 underline underline-offset-4"
              >
                Try again
              </button>
            </div>
          )}

          <div className="relative mt-6 aspect-[16/9] w-full overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900">
            <div
              aria-hidden="true"
              className="absolute inset-0 grid place-items-center bg-[radial-gradient(ellipse_at_center,#252e20_0%,#171b17_45%,#111113_76%)] text-lime-300/45"
            >
              <CircuitBoard size={56} strokeWidth={1.25} />
            </div>
            {imageUrl && failedImage !== imageUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={imageUrl}
                alt=""
                decoding="async"
                referrerPolicy="no-referrer"
                onError={() => setFailedImage(imageUrl)}
                className="absolute inset-0 size-full object-cover"
              />
            )}
          </div>

          {lang === "mm" && hasTranslation ? (
            <div className="mt-8 space-y-6">
              {article.bullets_mm && article.bullets_mm.length > 0 && (
                <section
                  aria-label="3-bullet summary"
                  className="rounded-2xl border border-lime-300/20 bg-zinc-900/80 p-5 sm:p-6"
                >
                  <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-lime-300">
                    <Sparkles aria-hidden="true" size={15} />
                    အဓိကအချက် (၃) ချက်
                  </h2>
                  <ul className="space-y-3 text-base leading-[1.9] text-zinc-200">
                    {article.bullets_mm.map((bullet, index) => (
                      <li key={index} className="flex gap-2.5">
                        <span
                          aria-hidden="true"
                          className="mt-2.5 size-1.5 shrink-0 rounded-full bg-lime-300"
                        />
                        <span>{bullet}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              <div className="space-y-4 text-base leading-[1.95] text-zinc-200 sm:text-lg">
                <p>{article.summary_mm}</p>
              </div>
            </div>
          ) : (
            <div className="mt-8 space-y-4 text-base leading-relaxed text-zinc-300 sm:text-lg">
              {englishParagraphs.length > 0 ? (
                englishParagraphs.map((paragraph, index) => (
                  <p key={index} className="wrap-anywhere">
                    {paragraph}
                  </p>
                ))
              ) : (
                <p className="text-zinc-400">
                  No summary excerpt was provided in this RSS feed. Open the original article to read the full story.
                </p>
              )}
            </div>
          )}
        </>
      )}

      <section className="mt-8 rounded-2xl border border-zinc-800 bg-zinc-900/60">
        <button
          type="button"
          onClick={handleToggleTerms}
          aria-expanded={termsOpen}
          className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left text-sm font-semibold text-zinc-100 transition-colors hover:text-lime-300"
        >
          <span className="inline-flex items-center gap-2">
            <BookOpen aria-hidden="true" size={16} className="text-lime-300" />
            Tech စကားလုံးများ ရှင်းပြပါ
            {Array.isArray(article.tech_terms_mm) && (
              <span className="rounded-full bg-zinc-800 px-2 py-0.5 text-xs font-normal text-zinc-400">
                {article.tech_terms_mm.length}
              </span>
            )}
          </span>
          <ChevronDown
            aria-hidden="true"
            size={18}
            className={`text-zinc-400 transition-transform ${termsOpen ? "rotate-180" : ""}`}
          />
        </button>

        {termsOpen && (
          <div className="border-t border-zinc-800 px-5 py-4">
            {loadingTerms ? (
              <div role="status" className="space-y-3">
                <span className="sr-only">Explaining tech terms</span>
                <div className="h-4 w-1/3 rounded bg-zinc-800 motion-safe:animate-pulse" />
                <div className="h-4 w-full rounded bg-zinc-800 motion-safe:animate-pulse" />
                <div className="h-4 w-4/5 rounded bg-zinc-800 motion-safe:animate-pulse" />
              </div>
            ) : termsError ? (
              <div role="alert" className="text-sm text-amber-200">
                <p>{termsError}</p>
                <button
                  type="button"
                  onClick={() => {
                    setTermsOpen(false);
                    setTimeout(() => void handleToggleTerms(), 0);
                  }}
                  className="mt-2 font-medium text-lime-300 underline underline-offset-4"
                >
                  Try again
                </button>
              </div>
            ) : Array.isArray(article.tech_terms_mm) && article.tech_terms_mm.length > 0 ? (
              <dl className="space-y-4">
                {article.tech_terms_mm.map((item, index) => (
                  <div key={`${item.term}-${index}`} className="rounded-xl border border-zinc-800/80 bg-zinc-950/60 p-3.5">
                    <dt className="text-sm font-semibold text-lime-300">{item.term}</dt>
                    <dd className="mt-1.5 text-sm leading-[1.85] text-zinc-300">
                      {item.explanation_mm}
                    </dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="text-sm text-zinc-400">
                ဒီသတင်းထဲမှာ ရှင်းပြစရာ ခက်ခဲတဲ့ Tech စကားလုံး အထူးတလည် မပါဝင်ပါ။
              </p>
            )}
          </div>
        )}
      </section>

      <section className="mt-6 rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="inline-flex items-center gap-2 text-sm font-semibold text-zinc-100">
            <NotebookPen aria-hidden="true" size={16} className="text-lime-300" />
            Personal Note & Video Status
          </h2>
          <div role="group" aria-label="Film status" className="inline-flex rounded-lg border border-zinc-800 bg-zinc-950 p-0.5 text-xs">
            {(
              [
                { value: "none", label: "None" },
                { value: "to_film", label: "Video လုပ်မယ်" },
                { value: "filmed", label: "Filmed" },
              ] as const
            ).map((option) => (
              <button
                key={option.value}
                type="button"
                disabled={savingFilmStatus}
                aria-pressed={article.film_status === option.value}
                onClick={() => handleFilmStatusChange(option.value)}
                className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                  article.film_status === option.value
                    ? "bg-lime-300 text-zinc-950"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleSaveNote} className="space-y-3">
          <label htmlFor="personal-note" className="sr-only">
            Personal note
          </label>
          <textarea
            id="personal-note"
            rows={3}
            maxLength={4000}
            value={noteDraft}
            onChange={(event) => {
              setNoteDraft(event.target.value);
              setNoteSaved(false);
            }}
            placeholder="Video hook ideas, talking points, or quick personal notes..."
            className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm leading-relaxed text-zinc-100 outline-none placeholder:text-zinc-500 focus:border-lime-300/75"
          />
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs text-zinc-400">
              {noteSaved ? (
                <span className="inline-flex items-center gap-1 text-lime-300">
                  <Check aria-hidden="true" size={14} /> Saved
                </span>
              ) : (
                "Saved to your personal database"
              )}
            </span>
            <button
              type="submit"
              disabled={savingNote}
              className="rounded-xl bg-zinc-100 px-4 py-2 text-xs font-semibold text-zinc-950 transition-colors hover:bg-lime-300 disabled:opacity-50"
            >
              {savingNote ? "Saving..." : "Save Note"}
            </button>
          </div>
        </form>
      </section>

      {originalUrl && (
        <div className="mt-10 border-t border-zinc-800 pt-6">
          <a
            href={originalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-xl bg-lime-300 px-5 py-3 text-sm font-semibold text-zinc-950 transition-colors hover:bg-lime-200"
          >
            Read Original Article
            <ArrowUpRight aria-hidden="true" size={17} />
          </a>
        </div>
      )}

      {cleanViewOpen && (
        <CleanViewOverlay
          article={article}
          lang={lang}
          onClose={() => setCleanViewOpen(false)}
        />
      )}
    </article>
  );
}
