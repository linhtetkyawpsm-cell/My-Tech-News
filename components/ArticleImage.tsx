"use client";

import { Cpu, Globe, Laptop, Smartphone, Sparkles } from "lucide-react";
import { useState } from "react";
import { httpUrl } from "@/lib/format";
import type { NewsCategory } from "@/lib/types";

const CATEGORY_VISUALS: Record<
  NewsCategory,
  {
    gradient: string;
    accent: string;
    icon: typeof Cpu;
  }
> = {
  ai: {
    gradient:
      "bg-[radial-gradient(circle_at_25%_20%,rgba(190,242,100,0.22),transparent_55%),radial-gradient(circle_at_80%_80%,rgba(16,185,129,0.18),transparent_55%),linear-gradient(135deg,#121814_0%,#0c0d10_100%)]",
    accent: "text-lime-300/75",
    icon: Sparkles,
  },
  general: {
    gradient:
      "bg-[radial-gradient(circle_at_25%_20%,rgba(56,189,248,0.2),transparent_55%),radial-gradient(circle_at_80%_80%,rgba(190,242,100,0.14),transparent_55%),linear-gradient(135deg,#10161d_0%,#0b0c10_100%)]",
    accent: "text-sky-300/75",
    icon: Globe,
  },
  mobile: {
    gradient:
      "bg-[radial-gradient(circle_at_25%_20%,rgba(251,191,36,0.18),transparent_55%),radial-gradient(circle_at_80%_80%,rgba(190,242,100,0.12),transparent_55%),linear-gradient(135deg,#191611_0%,#0b0c10_100%)]",
    accent: "text-amber-300/75",
    icon: Smartphone,
  },
  apple: {
    gradient:
      "bg-[radial-gradient(circle_at_25%_20%,rgba(228,228,231,0.18),transparent_55%),radial-gradient(circle_at_80%_80%,rgba(161,161,170,0.14),transparent_55%),linear-gradient(135deg,#18181b_0%,#09090b_100%)]",
    accent: "text-zinc-200/75",
    icon: Laptop,
  },
  gadgets: {
    gradient:
      "bg-[radial-gradient(circle_at_25%_20%,rgba(167,139,250,0.2),transparent_55%),radial-gradient(circle_at_80%_80%,rgba(190,242,100,0.12),transparent_55%),linear-gradient(135deg,#16131f_0%,#0b0c10_100%)]",
    accent: "text-violet-300/75",
    icon: Cpu,
  },
};

export default function ArticleImage({
  src,
  category,
  source,
  priority = false,
  size = "card",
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

  const visual = CATEGORY_VISUALS[category] ?? CATEGORY_VISUALS.general;
  const Icon = visual.icon;
  const showImage = Boolean(imageUrl && failedUrl !== imageUrl);
  const isLoaded = Boolean(imageUrl && loadedUrl === imageUrl);

  return (
    <div className={`absolute inset-0 overflow-hidden ${visual.gradient}`}>
      {/* Subtle architectural grid pattern for instant editorial look */}
      <div
        aria-hidden="true"
        className="absolute inset-0 opacity-[0.07]"
        style={{
          backgroundImage:
            "linear-gradient(to right, #fff 1px, transparent 1px), linear-gradient(to bottom, #fff 1px, transparent 1px)",
          backgroundSize: "28px 28px",
        }}
      />

      {/* Instant editorial cover emblem (visible immediately, no spinner) */}
      <div
        aria-hidden="true"
        className={`absolute inset-0 flex flex-col items-center justify-center gap-2 transition-opacity duration-300 ${
          isLoaded ? "opacity-0" : "opacity-100"
        }`}
      >
        <div
          className={`grid place-items-center rounded-2xl border border-white/10 bg-zinc-950/60 backdrop-blur-sm ${
            size === "card" ? "size-12" : "size-16"
          } ${visual.accent}`}
        >
          <Icon size={size === "card" ? 24 : 32} strokeWidth={1.5} />
        </div>
        <span className="max-w-[80%] truncate rounded-full border border-white/10 bg-zinc-950/60 px-3 py-0.5 text-[11px] font-medium tracking-wide text-zinc-300">
          {source}
        </span>
      </div>

      {/* Actual article photo fades in smoothly once downloaded */}
      {showImage && imageUrl && (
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
