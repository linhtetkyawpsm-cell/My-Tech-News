"use client";

import { CircuitBoard, X } from "lucide-react";
import { useEffect, useState } from "react";
import { CATEGORY_LABELS, httpUrl } from "@/lib/format";
import type { NewsArticle } from "@/lib/types";

export default function CleanViewOverlay({
  article,
  lang,
  onClose,
}: {
  article: NewsArticle;
  lang: "en" | "mm";
  onClose: () => void;
}) {
  const [highlightedIndex, setHighlightedIndex] = useState<number | null>(null);
  const [failedImage, setFailedImage] = useState<string | null>(null);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose]);

  const imageUrl = httpUrl(article.image_url);
  const isBurmese =
    lang === "mm" &&
    Boolean(article.title_mm && article.summary_mm);

  const headline = isBurmese && article.title_mm ? article.title_mm : article.title;

  const items: string[] = isBurmese
    ? [
        ...(Array.isArray(article.bullets_mm) ? article.bullets_mm : []),
        ...(article.summary_mm ? [article.summary_mm] : []),
      ]
    : (article.content_en || article.summary_en || "")
        .split(/\n{2,}/)
        .map((p) => p.trim())
        .filter(Boolean);

  function toggleHighlight(index: number) {
    setHighlightedIndex((current) => (current === index ? null : index));
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Clean View"
      className="fixed inset-0 z-50 overflow-y-auto bg-zinc-950 text-zinc-50"
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Exit Clean View"
        className="fixed top-4 right-4 z-10 grid size-10 place-items-center rounded-full border border-zinc-800/80 bg-zinc-900/70 text-zinc-400 backdrop-blur transition-colors hover:border-zinc-600 hover:text-zinc-100"
      >
        <X aria-hidden="true" size={18} />
      </button>

      <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-6 py-12">
        <div className="mb-4 flex items-center gap-2 text-xs tracking-wide text-zinc-400">
          <span className="font-semibold text-lime-300">
            {CATEGORY_LABELS[article.category]}
          </span>
          <span aria-hidden="true" className="text-zinc-600">·</span>
          <span>{article.source}</span>
        </div>

        <div className="relative mb-6 aspect-[16/9] w-full overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900">
          <div
            aria-hidden="true"
            className="absolute inset-0 grid place-items-center bg-[radial-gradient(ellipse_at_center,#252e20_0%,#171b17_45%,#111113_76%)] text-lime-300/45"
          >
            <CircuitBoard size={48} strokeWidth={1.25} />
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

        <h1
          className={`text-2xl font-bold tracking-tight text-zinc-50 ${
            isBurmese ? "leading-[1.5]" : "leading-snug"
          }`}
        >
          {headline}
        </h1>

        {items.length > 0 && (
          <div className="mt-6 space-y-3">
            {items.map((text, index) => {
              const isHighlighted = highlightedIndex === index;
              const isDimmed = highlightedIndex !== null && !isHighlighted;
              const isBullet =
                isBurmese &&
                Array.isArray(article.bullets_mm) &&
                index < article.bullets_mm.length;

              return (
                <button
                  key={index}
                  type="button"
                  onClick={() => toggleHighlight(index)}
                  className={`block w-full rounded-xl border p-3.5 text-left transition-all ${
                    isBurmese
                      ? "text-base leading-[1.9]"
                      : "text-base leading-relaxed"
                  } ${
                    isHighlighted
                      ? "border-lime-300/60 bg-zinc-900 text-zinc-50 shadow-[0_0_24px_rgba(190,242,100,0.08)]"
                      : isDimmed
                        ? "border-transparent bg-transparent text-zinc-500 opacity-45"
                        : isBullet
                          ? "border-zinc-800/90 bg-zinc-900/60 text-zinc-100 hover:border-zinc-700"
                          : "border-transparent bg-transparent text-zinc-200 hover:bg-zinc-900/40"
                  }`}
                >
                  {isBullet ? (
                    <span className="flex gap-2.5">
                      <span
                        aria-hidden="true"
                        className="mt-2.5 size-1.5 shrink-0 rounded-full bg-lime-300"
                      />
                      <span>{text}</span>
                    </span>
                  ) : (
                    text
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
