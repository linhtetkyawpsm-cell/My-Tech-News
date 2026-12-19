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
  FileText,
  KeyRound,
  Languages,
  Maximize2,
  NotebookPen,
  Sparkles,
  Unlock,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { CATEGORY_LABELS, formatArticleDate, httpUrl } from "@/lib/format";
import type { FilmStatus, NewsArticle } from "@/lib/types";
import CleanViewOverlay from "./CleanViewOverlay";

type Language = "mm" | "en";
type ReadMode = "summary" | "full";

function splitParagraphs(text: string | null | undefined): string[] {
  if (!text) return [];
  return text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
}

export default function ArticleDetailClient({
  initialArticle,
}: {
  initialArticle: NewsArticle;
}) {
  const initialHasTranslation = Boolean(
    initialArticle.title_mm &&
      initialArticle.summary_mm &&
      Array.isArray(initialArticle.bullets_mm) &&
      initialArticle.bullets_mm.length > 0
  );

  const [article, setArticle] = useState<NewsArticle>(initialArticle);
  const [lang, setLang] = useState<Language>("mm");
  const [readMode, setReadMode] = useState<ReadMode>("summary");

  const [translating, setTranslating] = useState(!initialHasTranslation);
  const [loadingFullEn, setLoadingFullEn] = useState(false);
  const [translateError, setTranslateError] = useState<string | null>(null);
  const [fullFallbackNote, setFullFallbackNote] = useState<string | null>(null);
  const [needsPinUnlock, setNeedsPinUnlock] = useState(false);
  const [pinInput, setPinInput] = useState("");
  const [pinBusy, setPinBusy] = useState(false);
  const [pinError, setPinError] = useState<string | null>(null);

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

  const autoRequestedRef = useRef(false);

  const imageUrl = httpUrl(article.image_url);
  const originalUrl = httpUrl(article.url);
  const date = formatArticleDate(article.published_at);

  const hasTranslation = Boolean(
    article.title_mm &&
      article.summary_mm &&
      Array.isArray(article.bullets_mm) &&
      article.bullets_mm.length > 0
  );

  const hasFullBurmese =
    hasTranslation &&
    typeof article.summary_mm === "string" &&
    article.summary_mm.length >= 900 &&
    article.summary_mm.includes("\n\n");

  const hasFullEnglish =
    typeof article.content_en === "string" && article.content_en.length >= 900;

  const requestBurmeseTranslation = useCallback(
    async (mode: ReadMode) => {
      setTranslateError(null);
      setNeedsPinUnlock(false);
      setTranslating(true);
      try {
        const response = await fetch("/api/translate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ articleId: article.id, mode }),
        });

        const payload = (await response.json().catch(() => ({}))) as {
          error?: string;
          content_en?: string | null;
          title_mm?: string;
          summary_mm?: string;
          bullets_mm?: string[];
          translated_at?: string;
        };

        if (response.status === 401) {
          setNeedsPinUnlock(true);
          setTranslateError(payload.error || "PIN unlock required.");
          return;
        }

        if (!response.ok) {
          throw new Error(payload.error || "Failed to translate article.");
        }

        setArticle((prev) => ({
          ...prev,
          content_en: payload.content_en ?? prev.content_en,
          title_mm: payload.title_mm ?? prev.title_mm,
          summary_mm: payload.summary_mm ?? prev.summary_mm,
          bullets_mm: payload.bullets_mm ?? prev.bullets_mm,
          translated_at: payload.translated_at ?? prev.translated_at,
        }));
      } catch (error) {
        setTranslateError(error instanceof Error ? error.message : "Translation failed.");
      } finally {
        setTranslating(false);
      }
    },
    [article.id]
  );

  const requestFullEnglish = useCallback(async () => {
    setFullFallbackNote(null);
    setLoadingFullEn(true);
    try {
      const response = await fetch(`/api/articles/${article.id}/full`, {
        method: "POST",
      });
      const payload = (await response.json().catch(() => ({}))) as {
        content_en?: string | null;
        fallback?: boolean;
        error?: string;
      };
      if (payload.content_en) {
        setArticle((prev) => ({ ...prev, content_en: payload.content_en ?? prev.content_en }));
      }
      if (payload.fallback && payload.error) {
        setFullFallbackNote(payload.error);
      }
    } catch {
      setFullFallbackNote("Could not load full article from publisher.");
    } finally {
      setLoadingFullEn(false);
    }
  }, [article.id]);

  // Burmese-first: auto-translate on first open if not yet cached
  useEffect(() => {
    if (autoRequestedRef.current || initialHasTranslation) return;
    autoRequestedRef.current = true;

    let active = true;
    fetch("/api/translate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ articleId: initialArticle.id, mode: "summary" }),
    })
      .then(async (response) => {
        const payload = (await response.json().catch(() => ({}))) as {
          error?: string;
          content_en?: string | null;
          title_mm?: string;
          summary_mm?: string;
          bullets_mm?: string[];
          translated_at?: string;
        };
        if (!active) return;
        if (response.status === 401) {
          setNeedsPinUnlock(true);
          setTranslateError(payload.error || "PIN unlock required.");
          return;
        }
        if (!response.ok) {
          setTranslateError(payload.error || "Failed to translate article.");
          return;
        }
        setArticle((prev) => ({
          ...prev,
          content_en: payload.content_en ?? prev.content_en,
          title_mm: payload.title_mm ?? prev.title_mm,
          summary_mm: payload.summary_mm ?? prev.summary_mm,
          bullets_mm: payload.bullets_mm ?? prev.bullets_mm,
          translated_at: payload.translated_at ?? prev.translated_at,
        }));
      })
      .catch(() => {
        if (active) setTranslateError("Translation failed.");
      })
      .finally(() => {
        if (active) setTranslating(false);
      });

    return () => {
      active = false;
    };
  }, [initialArticle.id, initialHasTranslation]);

  async function handleSelectLanguage(next: Language) {
    setTranslateError(null);
    setLang(next);

    if (next === "mm") {
      if (readMode === "full" && !hasFullBurmese && !translating) {
        await requestBurmeseTranslation("full");
      } else if (!hasTranslation && !translating) {
        await requestBurmeseTranslation("summary");
      }
    } else if (next === "en" && readMode === "full" && !hasFullEnglish && !loadingFullEn) {
      await requestFullEnglish();
    }
  }

  async function handleSelectReadMode(nextMode: ReadMode) {
    setReadMode(nextMode);
    if (nextMode === "summary") return;

    if (lang === "mm") {
      if (!hasFullBurmese && !translating) {
        await requestBurmeseTranslation("full");
      }
    } else if (!hasFullEnglish && !loadingFullEn) {
      await requestFullEnglish();
    }
  }

  async function handleInlinePinUnlock(event: React.FormEvent) {
    event.preventDefault();
    if (!pinInput.trim() || pinBusy) return;
    setPinBusy(true);
    setPinError(null);
    try {
      const response = await fetch("/api/auth/pin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin: pinInput.trim() }),
      });
      const payload = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setPinError(payload.error || "Invalid PIN.");
        return;
      }
      setNeedsPinUnlock(false);
      setPinInput("");
      setTranslateError(null);
      await requestBurmeseTranslation(readMode);
    } catch {
      setPinError("Failed to verify PIN.");
    } finally {
      setPinBusy(false);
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

  const burmeseParagraphs = splitParagraphs(article.summary_mm);
  const englishSummaryParagraphs = splitParagraphs(article.summary_en || article.content_en);
  const englishFullParagraphs = splitParagraphs(article.content_en || article.summary_en);

  return (
    <article className="mx-auto max-w-3xl pt-5 pb-28 sm:pt-9 sm:pb-16">
      {/* Top Toolbar */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2.5">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900/90 px-3 py-2 text-sm font-medium text-zinc-300 transition-colors hover:border-zinc-600 hover:text-zinc-100 active:scale-[0.98]"
        >
          <ArrowLeft aria-hidden="true" size={16} />
          <span>Feed</span>
        </Link>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <div
            role="group"
            aria-label="Article language"
            className="inline-flex rounded-xl border border-zinc-800 bg-zinc-900 p-1"
          >
            <button
              type="button"
              aria-pressed={lang === "mm"}
              onClick={() => handleSelectLanguage("mm")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors sm:px-3.5 sm:text-sm ${
                lang === "mm"
                  ? "bg-lime-300 text-zinc-950 shadow-sm"
                  : "text-zinc-300 hover:text-zinc-100"
              }`}
            >
              <Languages aria-hidden="true" size={14} />
              မြန်မာ
            </button>
            <button
              type="button"
              aria-pressed={lang === "en"}
              onClick={() => handleSelectLanguage("en")}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors sm:px-3.5 sm:text-sm ${
                lang === "en"
                  ? "bg-lime-300 text-zinc-950 shadow-sm"
                  : "text-zinc-300 hover:text-zinc-100"
              }`}
            >
              EN
            </button>
          </div>

          <button
            type="button"
            onClick={handleToggleBookmark}
            disabled={savingBookmark}
            aria-pressed={article.is_bookmarked}
            aria-label={article.is_bookmarked ? "Remove bookmark" : "Bookmark article"}
            className={`inline-flex size-9 items-center justify-center gap-1.5 rounded-xl border text-sm font-medium transition-colors sm:h-9 sm:w-auto sm:px-3 ${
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
            title="Video status"
            className={`inline-flex size-9 items-center justify-center gap-1.5 rounded-xl border text-sm font-medium transition-colors sm:h-9 sm:w-auto sm:px-3 ${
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
                  : "Video"}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setCleanViewOpen(true)}
            title="Clean View (Screen Record Mode)"
            className="inline-flex size-9 items-center justify-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900 text-sm font-medium text-zinc-300 transition-colors hover:border-zinc-600 hover:text-zinc-100 sm:h-9 sm:w-auto sm:px-3"
          >
            <Maximize2 aria-hidden="true" size={15} />
            <span className="hidden sm:inline">Clean</span>
          </button>
        </div>
      </div>

      {actionError && (
        <p role="alert" className="mb-4 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-sm text-amber-200">
          {actionError}
        </p>
      )}

      {/* Meta Badges */}
      <div className="mb-3 flex flex-wrap items-center gap-2 text-xs text-zinc-400">
        <span className="rounded-full border border-lime-300/30 bg-lime-300/10 px-2.5 py-0.5 font-semibold text-lime-300">
          {CATEGORY_LABELS[article.category]}
        </span>
        <span className="font-medium text-zinc-300">{article.source}</span>
        {date && (
          <>
            <span aria-hidden="true" className="text-zinc-600">·</span>
            <time dateTime={date.iso}>{date.label}</time>
          </>
        )}
      </div>

      {/* Inline PIN Unlock Card if locked */}
      {needsPinUnlock && lang === "mm" && (
        <div className="mb-5 rounded-2xl border border-lime-300/30 bg-zinc-900/90 p-4 sm:p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-lime-300">
            <KeyRound aria-hidden="true" size={16} />
            မြန်မာဘာသာပြန်ဖတ်ဖို့ PIN Unlock လုပ်ပါ
          </div>
          <p className="mt-1 text-xs text-zinc-400">
            တစ်ခါ unlock လုပ်ထားရင် ၇ ရက်ကြာ မှတ်ထားပေးပါမယ် (ဒါမှမဟုတ် အပေါ်က EN နှိပ်ပြီး English လို ဖတ်နိုင်ပါတယ်)။
          </p>
          <form onSubmit={handleInlinePinUnlock} className="mt-3 flex gap-2">
            <input
              type="password"
              inputMode="numeric"
              value={pinInput}
              onChange={(event) => setPinInput(event.target.value)}
              placeholder="Enter PIN"
              className="h-10 flex-1 rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 text-sm outline-none focus:border-lime-300"
            />
            <button
              type="submit"
              disabled={pinBusy || !pinInput.trim()}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-lime-300 px-4 text-sm font-semibold text-zinc-950 hover:bg-lime-200 disabled:opacity-50"
            >
              <Unlock aria-hidden="true" size={14} />
              Unlock
            </button>
          </form>
          {pinError && <p className="mt-2 text-xs text-amber-300">{pinError}</p>}
        </div>
      )}

      {/* Title */}
      {lang === "mm" && translating && !hasTranslation ? (
        <div role="status" className="space-y-3">
          <span className="sr-only">Translating article to Burmese</span>
          <div className="h-9 w-11/12 rounded-xl bg-zinc-900 motion-safe:animate-pulse" />
          <div className="h-8 w-2/3 rounded-xl bg-zinc-900 motion-safe:animate-pulse" />
        </div>
      ) : (
        <h1
          className={`text-2xl font-bold tracking-tight text-zinc-50 sm:text-4xl ${
            lang === "mm" && article.title_mm ? "leading-[1.45]" : "leading-tight"
          }`}
        >
          {lang === "mm" && article.title_mm ? article.title_mm : article.title}
        </h1>
      )}

      {/* Hero Image */}
      <div className="relative mt-5 aspect-[16/9] w-full overflow-hidden rounded-2xl border border-zinc-800/90 bg-zinc-900 shadow-lg">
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

      {/* Summary vs Full Article Mode Switcher */}
      <div className="mt-6 flex items-center justify-between gap-2 rounded-2xl border border-zinc-800/90 bg-zinc-900/70 p-1.5">
        <button
          type="button"
          onClick={() => handleSelectReadMode("summary")}
          aria-pressed={readMode === "summary"}
          className={`inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold transition-all sm:text-sm ${
            readMode === "summary"
              ? "bg-zinc-800 text-lime-300 shadow-sm"
              : "text-zinc-400 hover:text-zinc-200"
          }`}
        >
          <Sparkles aria-hidden="true" size={15} />
          {lang === "mm" ? "အတိုချုပ် (Summary)" : "Quick Summary"}
        </button>
        <button
          type="button"
          onClick={() => handleSelectReadMode("full")}
          aria-pressed={readMode === "full"}
          className={`inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold transition-all sm:text-sm ${
            readMode === "full"
              ? "bg-lime-300 text-zinc-950 shadow-sm"
              : "text-zinc-400 hover:text-zinc-200"
          }`}
        >
          <FileText aria-hidden="true" size={15} />
          {lang === "mm" ? "ဆောင်းပါးအပြည့် (Full)" : "Full Article"}
        </button>
      </div>

      {/* Article Body */}
      {lang === "mm" ? (
        translating ? (
          <div role="status" className="mt-6 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-5 sm:p-6">
            <div className="flex items-center gap-2 text-sm font-medium text-lime-300">
              <Sparkles aria-hidden="true" size={16} className="motion-safe:animate-pulse" />
              {readMode === "full"
                ? "ဆောင်းပါးအပြည့်အစုံကို မြန်မာဘာသာသို့ ပြန်ဆိုနေပါသည်..."
                : "မြန်မာဘာသာသို့ ပြန်ဆိုနေပါသည်..."}
            </div>
            <div className="mt-4 space-y-2.5">
              <div className="h-4 w-full rounded bg-zinc-800 motion-safe:animate-pulse" />
              <div className="h-4 w-11/12 rounded bg-zinc-800 motion-safe:animate-pulse" />
              <div className="h-4 w-5/6 rounded bg-zinc-800 motion-safe:animate-pulse" />
              <div className="h-4 w-4/5 rounded bg-zinc-800 motion-safe:animate-pulse" />
            </div>
          </div>
        ) : translateError && !needsPinUnlock ? (
          <div
            role="alert"
            className="mt-6 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-5 text-sm text-amber-200"
          >
            <p>{translateError}</p>
            <div className="mt-3 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => requestBurmeseTranslation(readMode)}
                className="font-semibold text-lime-300 underline underline-offset-4"
              >
                ပြန်စမ်းကြည့်မယ်
              </button>
              <button
                type="button"
                onClick={() => handleSelectLanguage("en")}
                className="font-medium text-zinc-200 underline underline-offset-4"
              >
                English လို ဖတ်မယ်
              </button>
            </div>
          </div>
        ) : hasTranslation ? (
          <div className="mt-6 space-y-6">
            {article.bullets_mm && article.bullets_mm.length > 0 && (
              <section
                aria-label="3-bullet summary"
                className="rounded-2xl border border-lime-300/20 bg-gradient-to-br from-lime-300/[0.06] to-zinc-900/90 p-5 sm:p-6"
              >
                <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-lime-300">
                  <Sparkles aria-hidden="true" size={15} />
                  အဓိကအချက် (၃) ချက်
                </h2>
                <ul className="space-y-3 text-[15.5px] leading-[1.9] text-zinc-100 sm:text-base">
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

            <div className="space-y-5 text-[16px] leading-[1.98] text-zinc-200 sm:text-[17px]">
              {(readMode === "summary" ? burmeseParagraphs.slice(0, 2) : burmeseParagraphs).map(
                (paragraph, index) => (
                  <p key={index} className="wrap-anywhere">
                    {paragraph}
                  </p>
                )
              )}
            </div>

            {readMode === "summary" && (
              <button
                type="button"
                onClick={() => handleSelectReadMode("full")}
                className="flex w-full items-center justify-center gap-2 rounded-2xl border border-lime-300/35 bg-lime-300/10 px-5 py-3.5 text-sm font-semibold text-lime-200 transition-colors hover:bg-lime-300/20 active:scale-[0.99]"
              >
                <FileText aria-hidden="true" size={16} />
                Website မသွားဘဲ ဆောင်းပါးအပြည့်အစုံ ဖတ်မယ် (မြန်မာ)
              </button>
            )}
          </div>
        ) : (
          <div className="mt-6 space-y-4 text-base leading-relaxed text-zinc-300">
            {englishSummaryParagraphs.map((paragraph, index) => (
              <p key={index} className="wrap-anywhere">
                {paragraph}
              </p>
            ))}
          </div>
        )
      ) : loadingFullEn ? (
        <div role="status" className="mt-6 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-5 sm:p-6">
          <div className="flex items-center gap-2 text-sm font-medium text-lime-300">
            <FileText aria-hidden="true" size={16} className="motion-safe:animate-pulse" />
            Loading full article...
          </div>
          <div className="mt-4 space-y-2.5">
            <div className="h-4 w-full rounded bg-zinc-800 motion-safe:animate-pulse" />
            <div className="h-4 w-11/12 rounded bg-zinc-800 motion-safe:animate-pulse" />
            <div className="h-4 w-4/5 rounded bg-zinc-800 motion-safe:animate-pulse" />
          </div>
        </div>
      ) : (
        <div className="mt-6 space-y-5 text-[16px] leading-[1.8] text-zinc-200 sm:text-[17px]">
          {fullFallbackNote && (
            <p className="rounded-xl border border-amber-500/25 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
              {fullFallbackNote}
            </p>
          )}
          {(readMode === "full" ? englishFullParagraphs : englishSummaryParagraphs).length > 0 ? (
            (readMode === "full" ? englishFullParagraphs : englishSummaryParagraphs).map(
              (paragraph, index) => (
                <p key={index} className="wrap-anywhere">
                  {paragraph}
                </p>
              )
            )
          ) : (
            <p className="text-zinc-400">
              No summary excerpt was provided in this RSS feed. Tap Full Article or open the original source.
            </p>
          )}

          {readMode === "summary" && (
            <button
              type="button"
              onClick={() => handleSelectReadMode("full")}
              className="flex w-full items-center justify-center gap-2 rounded-2xl border border-lime-300/35 bg-lime-300/10 px-5 py-3.5 text-sm font-semibold text-lime-200 transition-colors hover:bg-lime-300/20 active:scale-[0.99]"
            >
              <FileText aria-hidden="true" size={16} />
              Read Full Article In-App (EN)
            </button>
          )}
        </div>
      )}

      {/* Tech Terms Explainer */}
      <section className="mt-8 rounded-2xl border border-zinc-800/90 bg-zinc-900/60">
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
              <dl className="space-y-3.5">
                {article.tech_terms_mm.map((item, index) => (
                  <div
                    key={`${item.term}-${index}`}
                    className="rounded-xl border border-zinc-800/80 bg-zinc-950/60 p-3.5"
                  >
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

      {/* Personal Note & Video Queue */}
      <section className="mt-5 rounded-2xl border border-zinc-800/90 bg-zinc-900/60 p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="inline-flex items-center gap-2 text-sm font-semibold text-zinc-100">
            <NotebookPen aria-hidden="true" size={16} className="text-lime-300" />
            Personal Note & Video Status
          </h2>
          <div
            role="group"
            aria-label="Film status"
            className="inline-flex rounded-lg border border-zinc-800 bg-zinc-950 p-0.5 text-xs"
          >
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

      {/* Original Source Link */}
      {originalUrl && (
        <div className="mt-7 flex items-center justify-between gap-3 border-t border-zinc-800/80 pt-5">
          <span className="text-xs text-zinc-500">Original publisher: {article.source}</span>
          <a
            href={originalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-2.5 text-xs font-semibold text-zinc-200 transition-colors hover:border-lime-300 hover:text-lime-300 sm:text-sm"
          >
            Original Website
            <ArrowUpRight aria-hidden="true" size={15} />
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
