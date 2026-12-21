"use client";

import { useState } from "react";
import { httpUrl } from "@/lib/format";
import type { NewsCategory } from "@/lib/types";

function getEditorialCover(category: NewsCategory, source: string): string {
  if (source === "Hacker News") {
    return "/covers/hacker-news.jpg";
  }
  if (category === "ai" || category === "general") {
    return "/covers/ai-tech.jpg";
  }
  return "/covers/devices.jpg";
}

export default function ArticleImage({
  src,
  category,
  source,
  priority = false,
  hoverZoom = false,
}: {
  src: string | null;
  category: NewsCategory;
  source: string;
  priority?: boolean;
  size?: "card" | "featured" | "detail";
  hoverZoom?: boolean;
}) {
  const imageUrl = httpUrl(src);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null);

  const fallbackCover = getEditorialCover(category, source);
  const showArticleImage = Boolean(imageUrl && failedUrl !== imageUrl);
  const isLoaded = Boolean(imageUrl && loadedUrl === imageUrl);

  return (
    <div className="absolute inset-0 overflow-hidden bg-zinc-950">
      {/* Real designed editorial artwork always visible immediately (zero empty box / zero spinner) */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={fallbackCover}
        alt=""
        loading="eager"
        decoding="async"
        className={`absolute inset-0 size-full object-cover transition-transform duration-300 ${
          hoverZoom ? "group-hover:scale-[1.03]" : ""
        }`}
      />

      {/* Subtle brand pill when using the editorial cover */}
      {!isLoaded && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-3 right-3 rounded-full border border-white/15 bg-zinc-950/65 px-2.5 py-0.5 text-[10px] font-semibold tracking-wide text-zinc-200 backdrop-blur-md"
        >
          {source}
        </span>
      )}

      {/* Publisher article photo fades in smoothly on top when available */}
      {showArticleImage && imageUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={imageUrl}
          alt=""
          loading={priority ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : "auto"}
          decoding="async"
          referrerPolicy="no-referrer"
          onLoad={() => setLoadedUrl(imageUrl)}
          onError={() => setFailedUrl(imageUrl)}
          className={`absolute inset-0 size-full object-cover transition-all duration-300 ${
            isLoaded ? "opacity-100" : "opacity-0"
          } ${hoverZoom ? "group-hover:scale-[1.03]" : ""}`}
        />
      )}
    </div>
  );
}
