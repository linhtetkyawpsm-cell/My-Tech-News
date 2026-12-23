"use client";

import {
  ArrowUpRight,
  FileText,
  KeyRound,
  Play,
  PlaySquare,
  RefreshCw,
  Sparkles,
  Unlock,
  X,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { formatArticleDate } from "@/lib/format";
import {
  getYouTubeEmbedUrl,
  getYouTubeThumbnail,
  type YouTubeCategory,
  type YouTubeSummary,
  type YouTubeSummaryMode,
  type YouTubeVideoItem,
} from "@/lib/youtube";
import { CreativeAiLoader } from "./LoadingVisuals";
import VoiceExplainPlayer from "./VoiceExplainPlayer";

type Filter = "all" | YouTubeCategory;
const STORAGE_KEY = "my_tech_news_yt_summaries_v2";

function cacheKey(videoId: string, mode: YouTubeSummaryMode) {
  return `${videoId}:${mode}`;
}

function loadCached(): Record<string, YouTubeSummary> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, YouTubeSummary>) : {};
  } catch {
    return {};
  }
}

function saveCached(summary: YouTubeSummary) {
  if (typeof window === "undefined") return;
  try {
    const existing = loadCached();
    existing[cacheKey(summary.videoId, summary.mode)] = summary;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(existing));
  } catch {
    // ignore
  }
}

export default function HomeVideoPanel({
  initialVideos,
}: {
  initialVideos: YouTubeVideoItem[];
}) {
  const [filter, setFilter] = useState<Filter>("all");
  const [selected, setSelected] = useState<YouTubeVideoItem | null>(null);
  const [mode, setMode] = useState<YouTubeSummaryMode>("summary");
  const [summaries, setSummaries] = useState<Record<string, YouTubeSummary>>({});
  const [summarizing, setSummarizing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsPin, setNeedsPin] = useState(false);
  const [pinInput, setPinInput] = useState("");
  const [pinBusy, setPinBusy] = useState(false);
  const [pinError, setPinError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) setSummaries(loadCached());
    });
    return () => {
      active = false;
    };
  }, []);

  const requestSummary = useCallback(
    async (video: YouTubeVideoItem, targetMode: YouTubeSummaryMode) => {
      setError(null);
      setNeedsPin(false);
      setSummarizing(true);
      try {
        const res = await fetch("/api/youtube/summarize", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            videoId: video.videoId,
            url: video.url,
            mode: targetMode,
            title: video.title,
            channel: video.channel,
            description: video.description,
          }),
        });
        const payload = (await res.json().catch(() => ({}))) as {
          error?: string;
          summary?: YouTubeSummary;
        };
        if (res.status === 401) {
          setNeedsPin(true);
          setError(payload.error || "PIN unlock required.");
          return;
        }
        if (!res.ok || !payload.summary) {
          throw new Error(payload.error || "Failed to summarize video.");
        }
        saveCached(payload.summary);
        setSummaries((prev) => ({
          ...prev,
          [cacheKey(payload.summary!.videoId, payload.summary!.mode)]: payload.summary!,
        }));
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to summarize video.");
      } finally {
        setSummarizing(false);
      }
    },
    []
  );

  function selectVideo(video: YouTubeVideoItem) {
    setSelected(video);
    setMode("summary");
    setError(null);
    setNeedsPin(false);
    if (!summaries[cacheKey(video.videoId, "summary")]) {
      void requestSummary(video, "summary");
    }
  }

  function switchMode(nextMode: YouTubeSummaryMode) {
    setMode(nextMode);
    if (!selected) return;
    if (!summaries[cacheKey(selected.videoId, nextMode)] && !summarizing) {
      void requestSummary(selected, nextMode);
    }
  }

  async function handlePinUnlock(event: React.FormEvent) {
    event.preventDefault();
    if (!pinInput.trim() || pinBusy) return;
    setPinBusy(true);
    setPinError(null);
    try {
      const res = await fetch("/api/auth/pin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin: pinInput.trim() }),
      });
      const payload = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setPinError(payload.error || "Invalid PIN.");
        return;
      }
      setNeedsPin(false);
      setPinInput("");
      setError(null);
      if (selected) await requestSummary(selected, mode);
    } catch {
      setPinError("Failed to verify PIN.");
    } finally {
      setPinBusy(false);
    }
  }

  // Show a balanced mix across Europe, Asia, and Local Myanmar in "all" view
  const europeList = initialVideos.filter((v) => v.category === "europe").slice(0, 4);
  const asiaList = initialVideos.filter((v) => v.category === "asia").slice(0, 3);
  const myanmarList = initialVideos.filter((v) => v.category === "myanmar").slice(0, 3);

  const visibleVideos =
    filter === "all"
      ? [...europeList, ...asiaList, ...myanmarList]
      : initialVideos.filter((v) => v.category === filter).slice(0, 10);

  const activeSummary = selected
    ? summaries[cacheKey(selected.videoId, mode)] ?? null
    : null;

  return (
    <section id="home-videos" aria-label="AI & Tech Videos" className="min-w-0">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 className="inline-flex items-center gap-2 text-lg font-bold tracking-tight text-zinc-50 sm:text-xl">
          <span className="grid size-7 place-items-center rounded-lg border border-lime-300/30 bg-lime-300/10 text-lime-300">
            <PlaySquare aria-hidden="true" size={15} />
          </span>
          AI & Tech Videos
        </h2>
        <Link
          href="/videos"
          className="text-xs font-semibold text-lime-300 hover:underline"
        >
          All Videos & URL →
        </Link>
      </div>

      {/* Video Category Chips: Europe | Asia | Local Myanmar */}
      <div className="no-scrollbar mb-4 flex gap-1.5 overflow-x-auto pb-1">
        {(
          [
            { id: "all", label: "All" },
            { id: "europe", label: "Europe" },
            { id: "asia", label: "Asia" },
            { id: "myanmar", label: "Local Myanmar" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            aria-pressed={filter === tab.id}
            onClick={() => setFilter(tab.id)}
            className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold transition-all ${
              filter === tab.id
                ? "border-lime-300 bg-lime-300 text-zinc-950"
                : "border-zinc-800 bg-zinc-900/80 text-zinc-300 hover:border-zinc-600"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Inline Video Preview Player + Burmese Summary */}
      {selected && (
        <div className="mb-5 overflow-hidden rounded-2xl border border-lime-300/30 bg-zinc-900/90 shadow-xl">
          <div className="flex items-center justify-between gap-2 border-b border-zinc-800 px-3.5 py-2.5">
            <div className="min-w-0">
              <p className="truncate text-[11px] font-semibold text-lime-300">
                {selected.channel}
              </p>
              <p className="truncate text-xs font-semibold text-zinc-100">
                {selected.title}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <a
                href={selected.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-950 px-2 py-1 text-[11px] font-medium text-zinc-200 hover:border-lime-300 hover:text-lime-300"
              >
                YT <ArrowUpRight aria-hidden="true" size={12} />
              </a>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Close video"
                className="grid size-7 place-items-center rounded-lg border border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-100"
              >
                <X aria-hidden="true" size={14} />
              </button>
            </div>
          </div>

          <div className="relative aspect-video w-full bg-black">
            <iframe
              key={selected.videoId}
              src={getYouTubeEmbedUrl(selected.videoId)}
              title={selected.title}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
              className="absolute inset-0 size-full border-0"
            />
          </div>

          <div className="border-b border-zinc-800 bg-zinc-950/60 p-2.5">
            <div className="flex gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900 p-1">
              <button
                type="button"
                onClick={() => switchMode("summary")}
                className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold ${
                  mode === "summary"
                    ? "bg-zinc-800 text-lime-300"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                <Sparkles aria-hidden="true" size={13} />
                အတိုချုပ်
              </button>
              <button
                type="button"
                onClick={() => switchMode("full")}
                className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold ${
                  mode === "full"
                    ? "bg-lime-300 text-zinc-950"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                <FileText aria-hidden="true" size={13} />
                Full Version
              </button>
            </div>
          </div>

          <div className="p-4">
            {needsPin && (
              <div className="mb-3 rounded-xl border border-lime-300/30 bg-zinc-950 p-3.5">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-lime-300">
                  <KeyRound aria-hidden="true" size={14} />
                  မြန်မာ Summary ထုတ်ဖို့ PIN Unlock လုပ်ပါ
                </p>
                <form onSubmit={handlePinUnlock} className="mt-2.5 flex gap-2">
                  <input
                    type="password"
                    inputMode="numeric"
                    value={pinInput}
                    onChange={(e) => setPinInput(e.target.value)}
                    placeholder="PIN"
                    className="h-9 flex-1 rounded-lg border border-zinc-700 bg-zinc-900 px-3 text-xs outline-none focus:border-lime-300"
                  />
                  <button
                    type="submit"
                    disabled={pinBusy || !pinInput.trim()}
                    className="inline-flex h-9 items-center gap-1 rounded-lg bg-lime-300 px-3 text-xs font-semibold text-zinc-950"
                  >
                    <Unlock aria-hidden="true" size={13} /> Unlock
                  </button>
                </form>
                {pinError && <p className="mt-1.5 text-xs text-amber-300">{pinError}</p>}
              </div>
            )}

            {summarizing ? (
              <CreativeAiLoader
                compact
                title={
                  mode === "full"
                    ? "တစ်ပုဒ်လုံးစာ (Full Version) ရေးသားနေပါသည်..."
                    : "မြန်မာဘာသာဖြင့် အနှစ်ချုပ်နေပါသည်..."
                }
              />
            ) : error && !needsPin ? (
              <div className="text-xs text-amber-200">
                <p>{error}</p>
                <button
                  type="button"
                  onClick={() => void requestSummary(selected, mode)}
                  className="mt-2 inline-flex items-center gap-1 font-semibold text-lime-300 underline"
                >
                  <RefreshCw aria-hidden="true" size={12} /> ပြန်စမ်းမယ်
                </button>
              </div>
            ) : activeSummary ? (
              <div className="space-y-3.5 text-sm">
                <p className="text-base leading-[1.5] font-bold text-zinc-50">
                  {activeSummary.title_mm}
                </p>
                <p className="rounded-xl border border-lime-300/20 bg-lime-300/[0.06] p-3 text-xs leading-[1.8] text-zinc-100">
                  {activeSummary.takeaway_mm}
                </p>
                <VoiceExplainPlayer
                  compact
                  text={[
                    activeSummary.title_mm,
                    activeSummary.takeaway_mm,
                    ...activeSummary.key_points_mm,
                  ].join("\n")}
                  label="အသံနဲ့ ရှင်းပြမယ်"
                  fileName={`yt-${activeSummary.videoId}`}
                />
                <ul className="space-y-1.5 text-[13.5px] leading-[1.85] text-zinc-200">
                  {activeSummary.key_points_mm.map((pt, i) => (
                    <li key={i} className="flex gap-2">
                      <span className="mt-2 size-1.5 shrink-0 rounded-full bg-lime-300" />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
                {mode === "full" &&
                  Array.isArray(activeSummary.sections_mm) &&
                  activeSummary.sections_mm.length > 0 && (
                    <div className="space-y-2.5 border-t border-zinc-800 pt-3">
                      {activeSummary.sections_mm.map((sec, idx) => (
                        <div
                          key={idx}
                          className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-3"
                        >
                          <p className="text-xs font-bold text-lime-300">
                            {idx + 1}. {sec.heading_mm}
                          </p>
                          <p className="mt-1 text-[13.5px] leading-[1.85] text-zinc-300">
                            {sec.content_mm}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
              </div>
            ) : null}
          </div>
        </div>
      )}

      {/* Video Cards: 1 Hero Feature Video + Sleek Horizontal Editorial Rows */}
      <div className="space-y-3">
        {visibleVideos.map((video, index) => {
          const date = formatArticleDate(video.publishedAt);
          const isSelected = selected?.videoId === video.videoId;
          const hasSaved = Boolean(
            summaries[cacheKey(video.videoId, "summary")] ||
              summaries[cacheKey(video.videoId, "full")]
          );

          if (index === 0) {
            return (
              <button
                key={video.videoId}
                type="button"
                onClick={() => selectVideo(video)}
                className={`group block w-full overflow-hidden rounded-3xl border text-left shadow-[0_12px_36px_-16px_rgba(0,0,0,0.85)] transition-all active:scale-[0.99] ${
                  isSelected
                    ? "border-lime-300 bg-zinc-900"
                    : "border-zinc-800/90 bg-zinc-900/80 hover:border-zinc-700"
                }`}
              >
                <div className="relative aspect-video w-full overflow-hidden bg-zinc-950">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={video.thumbnail || getYouTubeThumbnail(video.videoId)}
                    alt=""
                    loading="eager"
                    decoding="async"
                    className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-950/30 to-transparent"
                  />
                  <span className="absolute top-3.5 left-3.5 rounded-full border border-white/15 bg-zinc-950/75 px-3 py-1 text-[11px] font-semibold text-zinc-100 backdrop-blur-md">
                    {video.channel} · {video.country}
                  </span>
                  <span className="absolute right-4 bottom-4 grid size-12 place-items-center rounded-full bg-lime-300 text-zinc-950 shadow-[0_0_24px_rgba(190,242,100,0.45)] transition-transform group-hover:scale-110">
                    <Play aria-hidden="true" size={19} className="ml-0.5 fill-current" />
                  </span>
                </div>

                <div className="p-5 sm:p-6">
                  <h3 className="line-clamp-2 text-lg leading-snug font-bold text-zinc-50 group-hover:text-lime-200 sm:text-xl">
                    {video.title}
                  </h3>
                  <div className="mt-3 flex items-center justify-between gap-2 text-xs text-zinc-400">
                    <span>{date ? date.label : "Recent"}</span>
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-lime-300/30 bg-lime-300/10 px-2.5 py-1 font-semibold text-lime-300">
                      <Sparkles aria-hidden="true" size={12} />
                      {hasSaved ? "MM Summary Ready" : "Watch + MM Summary"}
                    </span>
                  </div>
                </div>
              </button>
            );
          }

          return (
            <button
              key={video.videoId}
              type="button"
              onClick={() => selectVideo(video)}
              className={`group flex w-full items-stretch gap-3.5 rounded-2xl border p-3 text-left transition-all active:scale-[0.99] sm:gap-4 sm:p-3.5 ${
                isSelected
                  ? "border-lime-300 bg-zinc-900"
                  : "border-zinc-800/80 bg-zinc-900/55 hover:border-zinc-700 hover:bg-zinc-900/90"
              }`}
            >
              <div className="relative w-32 shrink-0 overflow-hidden rounded-xl bg-zinc-950 sm:w-40">
                <div className="aspect-video w-full" />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={video.thumbnail || getYouTubeThumbnail(video.videoId)}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className="absolute inset-0 size-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-zinc-950/70 via-transparent to-transparent"
                />
                <span className="absolute right-2 bottom-2 grid size-7 place-items-center rounded-full bg-lime-300 text-zinc-950 shadow-md transition-transform group-hover:scale-110">
                  <Play aria-hidden="true" size={12} className="ml-0.5 fill-current" />
                </span>
              </div>

              <div className="flex min-w-0 flex-1 flex-col justify-between py-0.5">
                <div>
                  <div className="mb-1 flex items-center gap-1.5 text-[11px]">
                    <span className="truncate font-semibold text-lime-300">{video.channel}</span>
                    <span aria-hidden="true" className="text-zinc-600">·</span>
                    <span className="shrink-0 text-zinc-400">{video.country}</span>
                  </div>
                  <h3 className="line-clamp-2 text-[14.5px] leading-snug font-semibold text-zinc-50 group-hover:text-lime-200 sm:text-[15.5px]">
                    {video.title}
                  </h3>
                </div>
                <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-zinc-400">
                  <span>{date ? date.label : "Recent"}</span>
                  <span className="inline-flex items-center gap-1 font-semibold text-lime-300">
                    <Sparkles aria-hidden="true" size={11} />
                    {hasSaved ? "MM Ready" : "Watch + MM"}
                  </span>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
