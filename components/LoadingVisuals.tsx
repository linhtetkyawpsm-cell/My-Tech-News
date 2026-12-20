"use client";

export function OrbitalBrandSpinner({ size = "md" }: { size?: "sm" | "md" | "lg" }) {
  const dims =
    size === "sm"
      ? { box: "size-10", inner: "size-6", bolt: "size-3.5" }
      : size === "lg"
        ? { box: "size-20", inner: "size-11", bolt: "size-6" }
        : { box: "size-14", inner: "size-8", bolt: "size-4" };

  return (
    <div aria-hidden="true" className={`relative grid place-items-center ${dims.box} shrink-0`}>
      {/* Soft ambient radial glow */}
      <div className="absolute inset-0 rounded-full bg-lime-300/15 blur-md" />

      {/* Outer dashed counter-rotating orbital ring */}
      <div className="animate-orbit-reverse absolute inset-0 rounded-full border border-dashed border-lime-300/35" />

      {/* Inner glowing conic sweep ring */}
      <div
        className="animate-orbit absolute inset-[3px] rounded-full p-[2px]"
        style={{
          background:
            "conic-gradient(from 0deg, transparent 0deg, transparent 210deg, rgba(190,242,100,0.95) 340deg, transparent 360deg)",
          WebkitMask:
            "radial-gradient(farthest-side, transparent calc(100% - 2.5px), #000 calc(100% - 2px))",
          mask: "radial-gradient(farthest-side, transparent calc(100% - 2.5px), #000 calc(100% - 2px))",
        }}
      />

      {/* Core obsidian badge with lightning prism */}
      <div
        className={`relative grid place-items-center rounded-full border border-lime-300/30 bg-zinc-950 shadow-[0_0_20px_rgba(190,242,100,0.22)] ${dims.inner}`}
      >
        <svg viewBox="0 0 32 32" className={`${dims.bolt} text-lime-300`} fill="none">
          <path
            d="M17.5 4.5L7.5 17.5H15L13.5 27.5L24.5 14H16.8L17.5 4.5Z"
            fill="currentColor"
            stroke="currentColor"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
        </svg>
      </div>
    </div>
  );
}

export function NeuralSignalBars() {
  return (
    <span aria-hidden="true" className="inline-flex h-4 items-center gap-[3px]">
      <span className="animate-wave-1 h-full w-[3px] rounded-full bg-lime-300" />
      <span className="animate-wave-2 h-full w-[3px] rounded-full bg-lime-300" />
      <span className="animate-wave-3 h-full w-[3px] rounded-full bg-lime-300" />
      <span className="animate-wave-4 h-full w-[3px] rounded-full bg-lime-300" />
    </span>
  );
}

export function CreativeAiLoader({
  title,
  subtitle,
  compact = false,
}: {
  title: string;
  subtitle?: string;
  compact?: boolean;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`relative overflow-hidden rounded-2xl border border-lime-300/25 bg-gradient-to-br from-lime-300/[0.07] via-zinc-900/95 to-zinc-950 ${
        compact ? "p-4" : "p-5 sm:p-6"
      }`}
    >
      {/* Top animated neon light beam */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-[2px] overflow-hidden bg-zinc-800/80"
      >
        <div className="animate-beam h-full w-2/5 rounded-full bg-gradient-to-r from-transparent via-lime-300 to-transparent shadow-[0_0_12px_rgba(190,242,100,0.8)]" />
      </div>

      <div className="flex items-center gap-4">
        <OrbitalBrandSpinner size={compact ? "sm" : "md"} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2.5">
            <NeuralSignalBars />
            <p className="text-sm font-semibold text-lime-200 sm:text-[15px]">{title}</p>
          </div>
          {subtitle && (
            <p className="mt-1 text-xs text-zinc-400">{subtitle}</p>
          )}
        </div>
      </div>

      {/* Liquid shimmer text preview lines */}
      {!compact && (
        <div aria-hidden="true" className="mt-5 space-y-2.5">
          <div className="shimmer-surface h-3.5 w-full rounded-lg" />
          <div className="shimmer-surface h-3.5 w-11/12 rounded-lg" />
          <div className="shimmer-surface h-3.5 w-4/5 rounded-lg" />
          <div className="shimmer-surface h-3.5 w-2/3 rounded-lg" />
        </div>
      )}
    </div>
  );
}

export function CreativeFeedSkeleton({
  featured = false,
  count = 4,
}: {
  featured?: boolean;
  count?: number;
}) {
  return (
    <div role="status" className="space-y-5">
      <span className="sr-only">Loading stories</span>
      <div className="flex items-center gap-3">
        <NeuralSignalBars />
        <span className="text-xs font-medium tracking-wide text-zinc-400">
          Syncing latest tech stories...
        </span>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {featured && (
          <div
            aria-hidden="true"
            className="grid overflow-hidden rounded-2xl border border-zinc-800/90 bg-zinc-900/60 sm:col-span-2 md:grid-cols-[1.15fr_1fr] lg:col-span-3"
          >
            <div className="shimmer-surface aspect-[16/9] md:aspect-auto md:min-h-72" />
            <div className="flex flex-col justify-center space-y-3 p-5 md:p-8">
              <div className="shimmer-surface h-4 w-28 rounded-full" />
              <div className="shimmer-surface h-7 w-full rounded-lg" />
              <div className="shimmer-surface h-7 w-4/5 rounded-lg" />
              <div className="shimmer-surface mt-2 h-3.5 w-full rounded-lg" />
              <div className="shimmer-surface h-3.5 w-11/12 rounded-lg" />
            </div>
          </div>
        )}

        {Array.from({ length: count }).map((_, index) => (
          <div
            key={index}
            aria-hidden="true"
            className="overflow-hidden rounded-2xl border border-zinc-800/90 bg-zinc-900/60"
          >
            <div className="shimmer-surface aspect-[16/9] w-full" />
            <div className="space-y-2.5 p-4 sm:p-5">
              <div className="flex items-center justify-between">
                <div className="shimmer-surface h-3.5 w-24 rounded-full" />
                <div className="shimmer-surface size-7 rounded-xl" />
              </div>
              <div className="shimmer-surface h-5 w-full rounded-lg" />
              <div className="shimmer-surface h-5 w-4/5 rounded-lg" />
              <div className="shimmer-surface h-3.5 w-full rounded-lg" />
              <div className="shimmer-surface h-3.5 w-2/3 rounded-lg" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function CreativeVideoSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div role="status" className="space-y-5">
      <span className="sr-only">Loading YouTube videos</span>
      <div className="flex items-center gap-3">
        <NeuralSignalBars />
        <span className="text-xs font-medium tracking-wide text-zinc-400">
          Loading AI & Myanmar Tech YouTubers...
        </span>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: count }).map((_, index) => (
          <div
            key={index}
            aria-hidden="true"
            className="overflow-hidden rounded-2xl border border-zinc-800/90 bg-zinc-900/60"
          >
            <div className="shimmer-surface relative aspect-video w-full">
              <div className="absolute right-3 bottom-3 size-10 rounded-full bg-zinc-800/90" />
            </div>
            <div className="space-y-2.5 p-4">
              <div className="shimmer-surface h-4 w-full rounded-lg" />
              <div className="shimmer-surface h-4 w-3/4 rounded-lg" />
              <div className="flex items-center justify-between pt-2">
                <div className="shimmer-surface h-3 w-20 rounded-full" />
                <div className="shimmer-surface h-3 w-20 rounded-full" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
