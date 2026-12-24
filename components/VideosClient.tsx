"use client";

import {
  ArrowUpRight,
  Check,
  Compass,
  Copy,
  FileText,
  Globe,
  KeyRound,
  Link2,
  MapPin,
  Play,
  PlaySquare,
  RefreshCw,
  Sparkles,
  Unlock,
  X,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { formatArticleDate } from "@/lib/format";
import {
  extractYouTubeVideoId,
  getYouTubeEmbedUrl,
  getYouTubeThumbnail,
  type YouTubeCategory,
  type YouTubeSummary,
  type YouTubeSummaryMode,
  type YouTubeVideoItem,
} from "@/lib/youtube";
import { CreativeAiLoader, CreativeVideoSkeleton } from "./LoadingVisuals";
import VoiceExplainPlayer from "./VoiceExplainPlayer";

type VideoFilter = "all" | YouTubeCategory;

const STORAGE_KEY = "my_tech_news_yt_summaries_v2";

function summaryCacheKey(videoId: string, mode: YouTubeSummaryMode) {
  return `${videoId}:${mode}`;
}

function loadCachedSummaries(): Record<string, YouTubeSummary> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, YouTubeSummary>;
  } catch {
    return {};
  }
}

function saveCachedSummary(summary: YouTubeSummary) {
  if (typeof window === "undefined") return;
  try {
    const existing = loadCachedSummaries();
    existing[summaryCacheKey(summary.videoId, summary.mode)] = summary;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(existing));
  } catch {
    // Ignore storage quota errors
  }
}

export default function VideosClient({
  initialVideos,
}: {
  initialVideos?: YouTubeVideoItem[];
} = {}) {
  const playerRef = useRef<HTMLDivElement>(null);
  const hasServerVideos = Array.isArray(initialVideos) && initialVideos.length > 0;

  const [videos, setVideos] = useState<YouTubeVideoItem[]>(initialVideos ?? []);
  const [feedStatus, setFeedStatus] = useState<"loading" | "ready" | "error">(
    hasServerVideos ? "ready" : "loading"
  );
  const [feedRetry, setFeedRetry] = useState(0);
  const [filter, setFilter] = useState<VideoFilter>("all");

  const [urlInput, setUrlInput] = useState("");
  const [urlError, setUrlError] = useState<string | null>(null);

  const [selectedVideo, setSelectedVideo] = useState<{
    videoId: string;
    title?: string;
    channel?: string;
    description?: string | null;
    url: string;
  } | null>(null);

  const [summaryMode, setSummaryMode] = useState<YouTubeSummaryMode>("summary");
  const [summaries, setSummaries] = useState<Record<string, YouTubeSummary>>({});
  const [summarizing, setSummarizing] = useState(false);
  const [summaryError, setSummaryError] = useState<string | null>(null);
  const [needsPinUnlock, setNeedsPinUnlock] = useState(false);
  const [pinInput, setPinInput] = useState("");
  const [pinBusy, setPinBusy] = useState(false);
  const [pinError, setPinError] = useState<string | null>(null);
  const [copiedSummary, setCopiedSummary] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) setSummaries(loadCachedSummaries());
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (hasServerVideos && feedRetry === 0) return;
    let active = true;
    fetch("/api/youtube/feed")
      .then(async (response) => {
        if (!response.ok) throw new Error("Feed failed");
        const data = (await response.json()) as { videos?: YouTubeVideoItem[] };
        if (!active) return;
        setVideos(data.videos ?? []);
        setFeedStatus("ready");
      })
      .catch(() => {
        if (active) setFeedStatus("error");
      });
    return () => {
      active = false;
    };
  }, [feedRetry, hasServerVideos]);

  const requestSummary = useCallback(
    async (
      target: {
        videoId: string;
        title?: string;
        channel?: string;
        description?: string | null;
        url: string;
      },
      mode: YouTubeSummaryMode
    ) => {
      setSummaryError(null);
      setNeedsPinUnlock(false);
      setSummarizing(true);
      try {
        const response = await fetch("/api/youtube/summarize", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            videoId: target.videoId,
            url: target.url,
            mode,
            title: target.title,
            channel: target.channel,
            description: target.description,
          }),
        });

        const payload = (await response.json().catch(() => ({}))) as {
          error?: string;
          summary?: YouTubeSummary;
        };

        if (response.status === 401) {
          setNeedsPinUnlock(true);
          setSummaryError(payload.error || "PIN unlock required.");
          return;
        }

        if (!response.ok || !payload.summary) {
          throw new Error(payload.error || "Failed to summarize video.");
        }

        saveCachedSummary(payload.summary);
        setSummaries((prev) => ({
          ...prev,
          [summaryCacheKey(payload.summary!.videoId, payload.summary!.mode)]:
            payload.summary!,
        }));
      } catch (error) {
        setSummaryError(
          error instanceof Error ? error.message : "Failed to summarize video."
        );
      } finally {
        setSummarizing(false);
      }
    },
    []
  );

  function openVideo(
    target: {
      videoId: string;
      title?: string;
      channel?: string;
      description?: string | null;
      url: string;
    },
    initialMode: YouTubeSummaryMode = "summary"
  ) {
    setSelectedVideo(target);
    setSummaryMode(initialMode);
    setSummaryError(null);
    setNeedsPinUnlock(false);
    playerRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });

    if (!summaries[summaryCacheKey(target.videoId, initialMode)]) {
      void requestSummary(target, initialMode);
    }
  }

  function handleSwitchMode(nextMode: YouTubeSummaryMode) {
    setSummaryMode(nextMode);
    if (!selectedVideo) return;
    if (!summaries[summaryCacheKey(selectedVideo.videoId, nextMode)] && !summarizing) {
      void requestSummary(selectedVideo, nextMode);
    }
  }

  function handleUrlSubmit(event: React.FormEvent) {
    event.preventDefault();
    setUrlError(null);
    const videoId = extractYouTubeVideoId(urlInput);
    if (!videoId) {
      setUrlError(
        "YouTube link အမှန်ထည့်ပေးပါ (ဥပမာ youtube.com/watch?v=... သို့မဟုတ် youtu.be/...)"
      );
      return;
    }

    openVideo(
      {
        videoId,
        url: `https://www.youtube.com/watch?v=${videoId}`,
      },
      "summary"
    );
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
      setSummaryError(null);
      if (selectedVideo) {
        await requestSummary(selectedVideo, summaryMode);
      }
    } catch {
      setPinError("Failed to verify PIN.");
    } finally {
      setPinBusy(false);
    }
  }

  const activeSummary = selectedVideo
    ? summaries[summaryCacheKey(selectedVideo.videoId, summaryMode)] ?? null
    : null;

  async function handleCopySummary() {
    if (!activeSummary) return;
    const sections =
      summaryMode === "full" && Array.isArray(activeSummary.sections_mm)
        ? activeSummary.sections_mm.map((s, i) => `${i + 1}. ${s.heading_mm}\n${s.content_mm}`)
        : [];
    const text = [
      activeSummary.title_mm,
      `Bottom Line: ${activeSummary.takeaway_mm}`,
      ["အဓိကအချက်များ:", ...activeSummary.key_points_mm.map((p) => `• ${p}`)].join("\n"),
      ...sections,
      activeSummary.summary_mm,
      `Channel: ${activeSummary.channel}`,
    ]
      .filter(Boolean)
      .join("\n\n");

    try {
      await navigator.clipboard.writeText(text);
      setCopiedSummary(true);
      setTimeout(() => setCopiedSummary(false), 2000);
    } catch {
      // ignore
    }
  }

  const europeVideos = videos.filter((v) => v.category === "europe");
  const asiaVideos = videos.filter((v) => v.category === "asia");
  const myanmarVideos = videos.filter((v) => v.category === "myanmar");
  const filteredVideos =
    filter === "all" ? videos : videos.filter((v) => v.category === filter);

  return (
    <section className="pt-6 pb-28 sm:pt-10 sm:pb-16">
      {/* Page Header */}
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-lime-300/25 bg-lime-300/10 px-3 py-1 text-xs font-semibold text-lime-300">
            <PlaySquare aria-hidden="true" size={14} />
            Europe · Asia · Local Myanmar
          </div>
          <h1 className="text-3xl font-bold tracking-[-0.03em] text-zinc-50 sm:text-5xl">
            Watch & Summarize
          </h1>
          <p className="mt-1.5 text-xs text-zinc-400 sm:text-sm">
            Europe, Asia & Local Myanmar Tech YouTuber 68 channel တွေကို App ထဲမှာပဲ ကြည့်ပြီး မြန်မာလို အတိုချုပ် / Full Version ဖတ်ပါ
          </p>
        </div>
      </div>

      {/* Paste Any YouTube URL Card */}
      <div className="mb-7 rounded-2xl border border-lime-300/25 bg-gradient-to-br from-lime-300/[0.07] via-zinc-900/90 to-zinc-900/80 p-4 sm:p-5">
        <div className="mb-2.5 flex items-center gap-2 text-xs font-semibold text-lime-300 sm:text-sm">
          <Link2 aria-hidden="true" size={15} />
          YouTube Link တိုက်ရိုက်ထည့်ပြီး ကြည့် + မြန်မာ Summary ထုတ်မယ်
        </div>
        <form onSubmit={handleUrlSubmit} className="flex flex-col gap-2.5 sm:flex-row">
          <label htmlFor="yt-url-input" className="sr-only">
            YouTube video URL
          </label>
          <input
            id="yt-url-input"
            type="text"
            value={urlInput}
            onChange={(event) => {
              setUrlInput(event.target.value);
              if (urlError) setUrlError(null);
            }}
            placeholder="https://www.youtube.com/watch?v=... or https://youtu.be/..."
            className="h-11 flex-1 rounded-xl border border-zinc-800 bg-zinc-950/90 px-4 text-sm text-zinc-100 outline-none placeholder:text-zinc-500 focus:border-lime-300/75"
          />
          <button
            type="submit"
            disabled={!urlInput.trim()}
            className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-lime-300 px-5 text-sm font-semibold text-zinc-950 transition-colors hover:bg-lime-200 active:scale-[0.98] disabled:opacity-50"
          >
            <Sparkles aria-hidden="true" size={16} />
            Watch & Summarize
          </button>
        </form>
        {urlError && (
          <p role="alert" className="mt-2.5 text-xs text-amber-300">
            {urlError}
          </p>
        )}
      </div>

      {/* In-App Video Player + Burmese Summary Panel */}
      <div ref={playerRef} className="scroll-mt-20">
        {selectedVideo && (
          <div className="mb-10 overflow-hidden rounded-3xl border border-zinc-800 bg-zinc-900/80 shadow-2xl">
            <div className="flex items-center justify-between gap-3 border-b border-zinc-800/80 px-4 py-3 sm:px-6">
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-lime-300">
                  {activeSummary?.channel || selectedVideo.channel || "YouTube Video"}
                </p>
                <p className="truncate text-sm font-semibold text-zinc-100">
                  {activeSummary?.title || selectedVideo.title || selectedVideo.videoId}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <a
                  href={selectedVideo.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs font-medium text-zinc-200 hover:border-lime-300 hover:text-lime-300"
                >
                  YouTube
                  <ArrowUpRight aria-hidden="true" size={13} />
                </a>
                <button
                  type="button"
                  onClick={() => setSelectedVideo(null)}
                  aria-label="Close video player"
                  className="grid size-8 place-items-center rounded-lg border border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-100"
                >
                  <X aria-hidden="true" size={16} />
                </button>
              </div>
            </div>

            {/* Embedded YouTube Preview */}
            <div className="relative aspect-video w-full bg-black">
              <iframe
                key={selectedVideo.videoId}
                src={getYouTubeEmbedUrl(selectedVideo.videoId)}
                title={activeSummary?.title || selectedVideo.title || "YouTube video player"}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
                className="absolute inset-0 size-full border-0"
              />
            </div>

            {/* Quick Summary vs Full Version Mode Switcher */}
            <div className="border-b border-zinc-800/80 bg-zinc-950/50 px-4 py-3 sm:px-6">
              <div className="flex items-center gap-2 rounded-2xl border border-zinc-800 bg-zinc-900/90 p-1">
                <button
                  type="button"
                  onClick={() => handleSwitchMode("summary")}
                  aria-pressed={summaryMode === "summary"}
                  className={`inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold transition-all sm:text-sm ${
                    summaryMode === "summary"
                      ? "bg-zinc-800 text-lime-300 shadow-sm"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  <Sparkles aria-hidden="true" size={14} />
                  အတိုချုပ် (Summary)
                </button>
                <button
                  type="button"
                  onClick={() => handleSwitchMode("full")}
                  aria-pressed={summaryMode === "full"}
                  className={`inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold transition-all sm:text-sm ${
                    summaryMode === "full"
                      ? "bg-lime-300 text-zinc-950 shadow-sm"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  <FileText aria-hidden="true" size={14} />
                  တစ်ပုဒ်လုံးစာ (Full Version)
                </button>
              </div>
            </div>

            {/* Burmese Summary Area */}
            <div className="p-4 sm:p-6">
              {needsPinUnlock && (
                <div className="mb-4 rounded-2xl border border-lime-300/30 bg-zinc-950/90 p-4">
                  <div className="flex items-center gap-2 text-sm font-semibold text-lime-300">
                    <KeyRound aria-hidden="true" size={15} />
                    မြန်မာ Summary ထုတ်ဖို့ PIN Unlock လုပ်ပါ
                  </div>
                  <form onSubmit={handleInlinePinUnlock} className="mt-3 flex gap-2">
                    <input
                      type="password"
                      inputMode="numeric"
                      value={pinInput}
                      onChange={(event) => setPinInput(event.target.value)}
                      placeholder="Enter PIN"
                      className="h-10 flex-1 rounded-xl border border-zinc-700 bg-zinc-900 px-3.5 text-sm outline-none focus:border-lime-300"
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

              {summarizing ? (
                <CreativeAiLoader
                  title={
                    summaryMode === "full"
                      ? "Video တစ်ပုဒ်လုံးစာ အသေးစိတ် (Full Version) ရေးသားနေပါသည်..."
                      : "Video ထဲက အကြောင်းအရာတွေကို မြန်မာဘာသာဖြင့် အနှစ်ချုပ်နေပါသည်..."
                  }
                  subtitle="YouTube transcript & Gemini AI ဖြင့် စိစစ်နေပါသည်"
                />
              ) : summaryError && !needsPinUnlock ? (
                <div
                  role="alert"
                  className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200"
                >
                  <p>{summaryError}</p>
                  <button
                    type="button"
                    onClick={() => void requestSummary(selectedVideo, summaryMode)}
                    className="mt-2.5 inline-flex items-center gap-1.5 font-semibold text-lime-300 underline underline-offset-4"
                  >
                    <RefreshCw aria-hidden="true" size={14} />
                    ပြန်စမ်းကြည့်မယ်
                  </button>
                </div>
              ) : activeSummary ? (
                <div className="space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-lime-300/30 bg-lime-300/10 px-3 py-1 text-xs font-semibold text-lime-300">
                      {summaryMode === "full" ? (
                        <>
                          <FileText aria-hidden="true" size={13} />
                          တစ်ပုဒ်လုံးစာ အသေးစိတ် (Full Version)
                        </>
                      ) : (
                        <>
                          <Sparkles aria-hidden="true" size={13} />
                          မြန်မာဘာသာ Video အတိုချုပ်
                        </>
                      )}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleCopySummary()}
                        className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-xs font-semibold text-zinc-200 hover:border-lime-300 hover:text-lime-300"
                      >
                        {copiedSummary ? (
                          <Check aria-hidden="true" size={12} className="text-lime-300" />
                        ) : (
                          <Copy aria-hidden="true" size={12} />
                        )}
                        {copiedSummary ? "Copied!" : "Copy"}
                      </button>
                      <span className="text-[11px] text-zinc-400">
                        Source:{" "}
                        {activeSummary.source_type === "transcript"
                          ? "Full Transcript"
                          : activeSummary.source_type === "video"
                            ? "Gemini Video AI"
                            : "Video Info"}
                      </span>
                    </div>
                  </div>

                  <h2 className="text-xl leading-[1.5] font-bold text-zinc-50 sm:text-2xl">
                    {activeSummary.title_mm}
                  </h2>

                  <div className="rounded-2xl border border-lime-300/20 bg-lime-300/[0.06] p-4">
                    <p className="text-xs font-semibold tracking-wide text-lime-300 uppercase">
                      Bottom Line
                    </p>
                    <p className="mt-1.5 text-[15px] leading-[1.85] font-medium text-zinc-100">
                      {activeSummary.takeaway_mm}
                    </p>
                  </div>

                  <VoiceExplainPlayer
                    text={[
                      activeSummary.title_mm,
                      activeSummary.takeaway_mm,
                      ...activeSummary.key_points_mm,
                      activeSummary.summary_mm,
                    ].join("\n")}
                    label="Video အနှစ်ချုပ်ကို အသံနဲ့ နားထောင်မယ် (Nara Voice)"
                    fileName={`yt-${activeSummary.videoId}`}
                  />

                  <div>
                    <h3 className="mb-2.5 text-sm font-semibold text-lime-300">
                      အဓိက ပြောသွားတဲ့ အချက်များ
                    </h3>
                    <ul className="space-y-2.5 text-[15px] leading-[1.9] text-zinc-200">
                      {activeSummary.key_points_mm.map((point, index) => (
                        <li key={index} className="flex gap-2.5">
                          <span
                            aria-hidden="true"
                            className="mt-2.5 size-1.5 shrink-0 rounded-full bg-lime-300"
                          />
                          <span>{point}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Full Version Detailed Section-by-Section Breakdown */}
                  {summaryMode === "full" &&
                    Array.isArray(activeSummary.sections_mm) &&
                    activeSummary.sections_mm.length > 0 && (
                      <div className="space-y-4 border-t border-zinc-800/80 pt-5">
                        <h3 className="text-sm font-semibold text-lime-300">
                          အပိုင်းလိုက် အသေးစိတ် ရှင်းလင်းချက်
                        </h3>
                        <div className="space-y-3.5">
                          {activeSummary.sections_mm.map((sec, idx) => (
                            <div
                              key={idx}
                              className="rounded-2xl border border-zinc-800/90 bg-zinc-950/65 p-4 sm:p-5"
                            >
                              <h4 className="flex items-start gap-2.5 text-base leading-[1.55] font-bold text-zinc-50">
                                <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-md bg-lime-300/15 text-xs font-bold text-lime-300">
                                  {idx + 1}
                                </span>
                                <span>{sec.heading_mm}</span>
                              </h4>
                              <p className="mt-2.5 text-[15.5px] leading-[1.95] text-zinc-300">
                                {sec.content_mm}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                  {/* Narrative Summary */}
                  <div className="space-y-4 border-t border-zinc-800/80 pt-4 text-[15.5px] leading-[1.95] text-zinc-200">
                    {activeSummary.summary_mm
                      .split(/\n{2,}/)
                      .map((p) => p.trim())
                      .filter(Boolean)
                      .map((paragraph, idx) => (
                        <p key={idx}>{paragraph}</p>
                      ))}
                  </div>

                  {/* CTA to expand to Full Version when in Quick Summary mode */}
                  {summaryMode === "summary" && (
                    <button
                      type="button"
                      onClick={() => handleSwitchMode("full")}
                      className="flex w-full items-center justify-center gap-2 rounded-2xl border border-lime-300/35 bg-lime-300/10 px-5 py-3.5 text-sm font-semibold text-lime-200 transition-colors hover:bg-lime-300/20 active:scale-[0.99]"
                    >
                      <FileText aria-hidden="true" size={16} />
                      တစ်ပုဒ်လုံးစာ အသေးစိတ် ဖတ်မယ် (Full Version)
                    </button>
                  )}
                </div>
              ) : null}
            </div>
          </div>
        )}
      </div>

      {/* Regional Category Filter Chips: Europe | Asia | Local Myanmar */}
      <div
        role="group"
        aria-label="YouTube regional categories"
        className="no-scrollbar -mx-5 mb-6 flex gap-2 overflow-x-auto border-b border-zinc-800/80 px-5 pb-4 sm:mx-0 sm:px-0"
      >
        {(
          [
            { id: "all", label: `All (${videos.length})` },
            { id: "europe", label: `Europe (${europeVideos.length})` },
            { id: "asia", label: `Asia (${asiaVideos.length})` },
            { id: "myanmar", label: `Local Myanmar (${myanmarVideos.length})` },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={filter === item.id}
            onClick={() => setFilter(item.id)}
            className={`shrink-0 rounded-full border px-4 py-2 text-xs font-semibold transition-all active:scale-95 sm:text-sm ${
              filter === item.id
                ? "border-lime-300 bg-lime-300 text-zinc-950 shadow-[0_0_18px_rgba(190,242,100,0.18)]"
                : "border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-600 hover:text-zinc-100"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Curated YouTubers Grid */}
      {feedStatus === "loading" ? (
        <CreativeVideoSkeleton count={6} />
      ) : feedStatus === "error" ? (
        <div role="status" className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-6">
          <p className="text-zinc-300">Couldn’t load YouTube channel videos.</p>
          <button
            type="button"
            onClick={() => {
              setFeedStatus("loading");
              setFeedRetry((n) => n + 1);
            }}
            className="mt-3 font-medium text-lime-300 underline underline-offset-4"
          >
            Try again
          </button>
        </div>
      ) : filter === "all" ? (
        <div className="space-y-10">
          {/* 1. Europe (& West) */}
          {europeVideos.length > 0 && (
            <div>
              <div className="mb-4 flex items-center justify-between gap-2">
                <h2 className="inline-flex items-center gap-2 text-lg font-bold text-zinc-50 sm:text-xl">
                  <span className="grid size-7 place-items-center rounded-lg border border-lime-300/30 bg-lime-300/10 text-lime-300">
                    <Globe aria-hidden="true" size={15} />
                  </span>
                  Europe & West
                </h2>
                <button
                  type="button"
                  onClick={() => setFilter("europe")}
                  className="text-xs font-semibold text-lime-300 hover:underline"
                >
                  See all ({europeVideos.length}) →
                </button>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {europeVideos.slice(0, 9).map((video) => (
                  <VideoCard
                    key={video.videoId}
                    video={video}
                    hasSummary={Boolean(
                      summaries[summaryCacheKey(video.videoId, "summary")] ||
                        summaries[summaryCacheKey(video.videoId, "full")]
                    )}
                    active={selectedVideo?.videoId === video.videoId}
                    onSelect={() => openVideo(video)}
                  />
                ))}
              </div>
            </div>
          )}

          {/* 2. Asia (Singapore, Japan, South Korea, Thailand, India, Indonesia) */}
          {asiaVideos.length > 0 && (
            <div>
              <div className="mb-4 flex items-center justify-between gap-2">
                <h2 className="inline-flex items-center gap-2 text-lg font-bold text-zinc-50 sm:text-xl">
                  <span className="grid size-7 place-items-center rounded-lg border border-sky-300/30 bg-sky-300/10 text-sky-300">
                    <Compass aria-hidden="true" size={15} />
                  </span>
                  Asia
                </h2>
                <button
                  type="button"
                  onClick={() => setFilter("asia")}
                  className="text-xs font-semibold text-sky-300 hover:underline"
                >
                  See all ({asiaVideos.length}) →
                </button>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {asiaVideos.slice(0, 9).map((video) => (
                  <VideoCard
                    key={video.videoId}
                    video={video}
                    hasSummary={Boolean(
                      summaries[summaryCacheKey(video.videoId, "summary")] ||
                        summaries[summaryCacheKey(video.videoId, "full")]
                    )}
                    active={selectedVideo?.videoId === video.videoId}
                    onSelect={() => openVideo(video)}
                  />
                ))}
              </div>
            </div>
          )}

          {/* 3. Local Myanmar */}
          {myanmarVideos.length > 0 && (
            <div>
              <div className="mb-4 flex items-center justify-between gap-2">
                <h2 className="inline-flex items-center gap-2 text-lg font-bold text-zinc-50 sm:text-xl">
                  <span className="grid size-7 place-items-center rounded-lg border border-amber-300/30 bg-amber-300/10 text-amber-300">
                    <MapPin aria-hidden="true" size={15} />
                  </span>
                  Local Myanmar
                </h2>
                <button
                  type="button"
                  onClick={() => setFilter("myanmar")}
                  className="text-xs font-semibold text-amber-300 hover:underline"
                >
                  See all ({myanmarVideos.length}) →
                </button>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {myanmarVideos.slice(0, 9).map((video) => (
                  <VideoCard
                    key={video.videoId}
                    video={video}
                    hasSummary={Boolean(
                      summaries[summaryCacheKey(video.videoId, "summary")] ||
                        summaries[summaryCacheKey(video.videoId, "full")]
                    )}
                    active={selectedVideo?.videoId === video.videoId}
                    onSelect={() => openVideo(video)}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredVideos.map((video) => (
            <VideoCard
              key={video.videoId}
              video={video}
              hasSummary={Boolean(
                summaries[summaryCacheKey(video.videoId, "summary")] ||
                  summaries[summaryCacheKey(video.videoId, "full")]
              )}
              active={selectedVideo?.videoId === video.videoId}
              onSelect={() => openVideo(video)}
            />
          ))}
        </div>
      )}
    </section>
  );
}

function VideoCard({
  video,
  hasSummary,
  active,
  onSelect,
}: {
  video: YouTubeVideoItem;
  hasSummary: boolean;
  active: boolean;
  onSelect: () => void;
}) {
  const date = formatArticleDate(video.publishedAt);

  return (
    <button
      type="button"
      onClick={onSelect}
      className={`group flex min-w-0 flex-col overflow-hidden rounded-2xl border text-left transition-all active:scale-[0.99] ${
        active
          ? "border-lime-300 bg-zinc-900 shadow-[0_0_24px_rgba(190,242,100,0.12)]"
          : "border-zinc-800/90 bg-zinc-900/70 hover:border-zinc-600"
      }`}
    >
      <div className="relative aspect-video w-full overflow-hidden bg-zinc-950">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={video.thumbnail || getYouTubeThumbnail(video.videoId)}
          alt=""
          loading="lazy"
          decoding="async"
          className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-zinc-950/80 via-transparent to-transparent"
        />
        <span className="absolute right-3 bottom-3 grid size-10 place-items-center rounded-full bg-lime-300 text-zinc-950 shadow-lg transition-transform group-hover:scale-110">
          <Play aria-hidden="true" size={17} className="ml-0.5 fill-current" />
        </span>
        <span className="absolute bottom-3 left-3 max-w-[70%] truncate rounded-full border border-zinc-700/70 bg-zinc-950/80 px-2.5 py-1 text-[11px] font-semibold text-zinc-100 backdrop-blur-md">
          {video.channel} · {video.country}
        </span>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <h3 className="line-clamp-2 text-[15px] leading-snug font-semibold text-zinc-100 group-hover:text-lime-200">
          {video.title}
        </h3>
        <div className="mt-auto flex items-center justify-between gap-2 pt-3 text-xs text-zinc-400">
          <span>{date ? date.label : "Recent"}</span>
          <span className="inline-flex items-center gap-1 font-semibold text-lime-300">
            <Sparkles aria-hidden="true" size={12} />
            {hasSummary ? "MM Ready" : "MM Summary"}
          </span>
        </div>
      </div>
    </button>
  );
}
