"use client";

import {
  ArrowUpRight,
  Check,
  Copy,
  KeyRound,
  Lightbulb,
  RefreshCw,
  Share2,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Unlock,
  Wifi,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  EVERYDAY_CATEGORY_LABELS,
  type EverydayCategory,
  type EverydayGuideResult,
  type EverydayTipItem,
} from "@/lib/everyday";
import { formatArticleDate, httpUrl } from "@/lib/format";
import { CreativeAiLoader, CreativeFeedSkeleton } from "./LoadingVisuals";
import VoiceExplainPlayer from "./VoiceExplainPlayer";

type Filter = "all" | EverydayCategory;

const QUICK_TOPICS = [
  { emoji: "🔋", label: "ဖုန်းဘက်ထရီ ကြာကြာခံနည်း" },
  { emoji: "🛡️", label: "Online Scam & အကောင့်ဟက်ခံရမှု ကာကွယ်နည်း" },
  { emoji: "🤖", label: "နေ့စဉ်ဘဝမှာ AI ကို လွယ်လွယ်သုံးနည်း" },
  { emoji: "📶", label: "အိမ် Wi-Fi ပိုမြန်အောင် လုပ်နည်း" },
  { emoji: "📸", label: "ဖုန်း Storage ပြည့်တာ ရှင်းနည်း" },
];

const CATEGORY_ICONS: Record<EverydayCategory, typeof Smartphone> = {
  phone: Smartphone,
  safety: ShieldCheck,
  ai_life: Sparkles,
  home_life: Wifi,
};

function getFallbackCoverForEveryday(category: EverydayCategory): string {
  if (category === "ai_life") return "/covers/ai-tech.jpg";
  if (category === "safety") return "/covers/hacker-news.jpg";
  return "/covers/devices.jpg";
}

export default function EverydayClient({
  initialItems,
}: {
  initialItems?: EverydayTipItem[];
} = {}) {
  const router = useRouter();
  const guideRef = useRef<HTMLDivElement>(null);
  const hasServerItems = Array.isArray(initialItems) && initialItems.length > 0;

  const [items, setItems] = useState<EverydayTipItem[]>(initialItems ?? []);
  const [feedStatus, setFeedStatus] = useState<"loading" | "ready" | "error">(
    hasServerItems ? "ready" : "loading"
  );
  const [feedRetry, setFeedRetry] = useState(0);
  // Start with Everyday AI first
  const [filter, setFilter] = useState<Filter>("ai_life");
  const [openingId, setOpeningId] = useState<string | null>(null);

  const [topicInput, setTopicInput] = useState("");
  const [activeRequest, setActiveRequest] = useState<{
    topic?: string;
    title?: string;
    summary_en?: string | null;
    url?: string;
    source?: string;
  } | null>(null);

  const [guide, setGuide] = useState<EverydayGuideResult | null>(null);
  const [loadingGuide, setLoadingGuide] = useState(false);
  const [guideError, setGuideError] = useState<string | null>(null);
  const [copiedShare, setCopiedShare] = useState(false);

  const [needsPin, setNeedsPin] = useState(false);
  const [pinInput, setPinInput] = useState("");
  const [pinBusy, setPinBusy] = useState(false);
  const [pinError, setPinError] = useState<string | null>(null);

  useEffect(() => {
    if (hasServerItems && feedRetry === 0) return;
    let active = true;
    fetch("/api/everyday/feed")
      .then(async (res) => {
        if (!res.ok) throw new Error("Feed failed");
        const data = (await res.json()) as { items?: EverydayTipItem[] };
        if (!active) return;
        setItems(data.items ?? []);
        setFeedStatus("ready");
      })
      .catch(() => {
        if (active) setFeedStatus("error");
      });
    return () => {
      active = false;
    };
  }, [feedRetry, hasServerItems]);

  const requestGuide = useCallback(
    async (
      req: {
        topic?: string;
        title?: string;
        summary_en?: string | null;
        url?: string;
        source?: string;
      },
      regenerate = false
    ) => {
      setActiveRequest(req);
      setGuideError(null);
      setNeedsPin(false);
      setLoadingGuide(true);
      setTimeout(() => {
        guideRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 60);

      try {
        const res = await fetch("/api/everyday/explain", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...req, regenerate }),
        });

        const payload = (await res.json().catch(() => ({}))) as {
          error?: string;
          guide?: EverydayGuideResult;
        };

        if (res.status === 401) {
          setNeedsPin(true);
          setGuideError(payload.error || "PIN unlock required.");
          return;
        }

        if (!res.ok || !payload.guide) {
          throw new Error(payload.error || "Failed to generate everyday guide.");
        }

        setGuide(payload.guide);
      } catch (err) {
        setGuideError(err instanceof Error ? err.message : "Failed to generate guide.");
      } finally {
        setLoadingGuide(false);
      }
    },
    []
  );

  function handleTopicSubmit(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = topicInput.trim();
    if (trimmed.length < 2) return;
    void requestGuide({ topic: trimmed }, false);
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
      setGuideError(null);
      if (activeRequest) {
        await requestGuide(activeRequest, false);
      }
    } catch {
      setPinError("Failed to verify PIN.");
    } finally {
      setPinBusy(false);
    }
  }

  function formatShareText(g: EverydayGuideResult) {
    return `${g.share_post_mm}\n\n${g.hashtags
      .map((t) => (t.startsWith("#") ? t : `#${t}`))
      .join(" ")}`;
  }

  async function handleCopyShare() {
    if (!guide) return;
    const text = formatShareText(guide);
    let ok = false;
    try {
      await navigator.clipboard.writeText(text);
      ok = true;
    } catch {
      try {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        ok = document.execCommand("copy");
        document.body.removeChild(ta);
      } catch {
        ok = false;
      }
    }
    if (ok) {
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 2000);
    }
  }

  async function handleNativeShare() {
    if (!guide) return;
    const text = formatShareText(guide);
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: guide.headline_mm,
          text,
        });
        return;
      } catch {
        // User cancelled or unsupported — fall back to copy
      }
    }
    await handleCopyShare();
  }

  async function handleOpenArticleCard(item: EverydayTipItem) {
    if (openingId) return;
    setOpeningId(item.id);
    try {
      const res = await fetch("/api/everyday/open", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: item.title,
          summary_en: item.summary_en,
          url: item.url,
          image_url: item.image_url,
          source: item.source,
          category: item.category,
          published_at: item.published_at,
        }),
      });
      const payload = (await res.json().catch(() => ({}))) as { id?: string };
      if (res.ok && payload.id) {
        router.push(`/article/${payload.id}`);
        return;
      }
      // Fallback to inline guide if DB open fails
      void requestGuide({
        title: item.title,
        summary_en: item.summary_en,
        url: item.url,
        source: item.source,
      });
    } catch {
      void requestGuide({
        title: item.title,
        summary_en: item.summary_en,
        url: item.url,
        source: item.source,
      });
    } finally {
      setOpeningId(null);
    }
  }

  const visibleItems =
    filter === "all" ? items : items.filter((item) => item.category === filter);

  return (
    <section className="pt-6 pb-28 sm:pt-10 sm:pb-16">
      {/* Header */}
      <div className="mb-6">
        <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-lime-300/25 bg-lime-300/10 px-3 py-1 text-xs font-semibold text-lime-300">
          <Lightbulb aria-hidden="true" size={14} />
          Everyday Tech · လူတိုင်းအတွက် လက်တွေ့အသုံးဝင် နည်းပညာ
        </div>
        <h1 className="text-3xl font-bold tracking-[-0.03em] text-zinc-50 sm:text-5xl">
          Daily Tech Tips
        </h1>
        <p className="mt-1.5 text-xs text-zinc-400 sm:text-sm">
          Tech နဲ့ မရင်းနှီးသူတွေအတွက် နေ့စဉ်ဘဝမှာ တကယ်အသုံးဝင်တဲ့ နည်းလမ်းတွေကို မြန်မာလို ရိုးရိုးရှင်းရှင်း ဖတ်ပြီး တန်း Share နိုင်ပါတယ်
        </p>
      </div>

      {/* Quick Everyday Topic Explainer & Share Generator */}
      <div className="mb-7 rounded-2xl border border-lime-300/25 bg-gradient-to-br from-lime-300/[0.07] via-zinc-900/90 to-zinc-900/80 p-4 sm:p-5">
        <div className="mb-2.5 flex items-center gap-2 text-xs font-semibold text-lime-300 sm:text-sm">
          <Sparkles aria-hidden="true" size={15} />
          ဘာအကြောင်း ရိုးရိုးရှင်းရှင်း ရှင်းပြပြီး Share ချင်လဲ?
        </div>
        <form onSubmit={handleTopicSubmit} className="flex flex-col gap-2.5 sm:flex-row">
          <label htmlFor="everyday-topic-input" className="sr-only">
            Everyday tech topic
          </label>
          <input
            id="everyday-topic-input"
            type="text"
            maxLength={200}
            value={topicInput}
            onChange={(e) => setTopicInput(e.target.value)}
            placeholder="ဥပမာ - iPhone ဘက်ထရီ ကြာကြာခံနည်း၊ Telegram Scam ကာကွယ်နည်း..."
            className="h-11 flex-1 rounded-xl border border-zinc-800 bg-zinc-950/90 px-4 text-sm text-zinc-100 outline-none placeholder:text-zinc-500 focus:border-lime-300/75"
          />
          <button
            type="submit"
            disabled={topicInput.trim().length < 2 || loadingGuide}
            className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-lime-300 px-5 text-sm font-bold text-zinc-950 transition-colors hover:bg-lime-200 active:scale-[0.98] disabled:opacity-50"
          >
            <Lightbulb aria-hidden="true" size={16} />
            ရှင်းပြ & Share Post ထုတ်မယ်
          </button>
        </form>

        {/* Quick Starter Topic Chips */}
        <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto pb-0.5">
          {QUICK_TOPICS.map((t) => (
            <button
              key={t.label}
              type="button"
              onClick={() => {
                setTopicInput(t.label);
                void requestGuide({ topic: t.label }, false);
              }}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-zinc-800 bg-zinc-950/75 px-3 py-1.5 text-xs font-medium text-zinc-200 transition-colors hover:border-lime-300/50 hover:text-lime-200"
            >
              <span>{t.emoji}</span>
              <span>{t.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Active Beginner-Friendly Guide & Share Studio */}
      <div ref={guideRef} className="scroll-mt-20">
        {activeRequest && (
          <div className="mb-9 overflow-hidden rounded-3xl border border-lime-300/30 bg-zinc-900/90 shadow-2xl">
            <div className="flex items-center justify-between gap-3 border-b border-zinc-800 px-4 py-3 sm:px-6">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-lime-300">
                  {activeRequest.source || "Everyday Tech Guide"}
                </p>
                <p className="truncate text-sm font-semibold text-zinc-100">
                  {guide?.headline_mm || activeRequest.title || activeRequest.topic}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                {activeRequest.url && (
                  <a
                    href={activeRequest.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs font-medium text-zinc-200 hover:border-lime-300 hover:text-lime-300"
                  >
                    Source <ArrowUpRight aria-hidden="true" size={12} />
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setActiveRequest(null);
                    setGuide(null);
                  }}
                  aria-label="Close guide"
                  className="grid size-8 place-items-center rounded-lg border border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-100"
                >
                  <X aria-hidden="true" size={16} />
                </button>
              </div>
            </div>

            <div className="p-4 sm:p-6">
              {needsPin && (
                <div className="mb-4 rounded-2xl border border-lime-300/30 bg-zinc-950/90 p-4">
                  <p className="flex items-center gap-2 text-sm font-semibold text-lime-300">
                    <KeyRound aria-hidden="true" size={15} />
                    မြန်မာလို ရှင်းပြချက်ထုတ်ဖို့ PIN Unlock လုပ်ပါ
                  </p>
                  <form onSubmit={handlePinUnlock} className="mt-3 flex gap-2">
                    <input
                      type="password"
                      inputMode="numeric"
                      value={pinInput}
                      onChange={(e) => setPinInput(e.target.value)}
                      placeholder="Enter PIN"
                      className="h-10 flex-1 rounded-xl border border-zinc-700 bg-zinc-900 px-3.5 text-sm outline-none focus:border-lime-300"
                    />
                    <button
                      type="submit"
                      disabled={pinBusy || !pinInput.trim()}
                      className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-lime-300 px-4 text-sm font-semibold text-zinc-950"
                    >
                      <Unlock aria-hidden="true" size={14} /> Unlock
                    </button>
                  </form>
                  {pinError && <p className="mt-2 text-xs text-amber-300">{pinError}</p>}
                </div>
              )}

              {loadingGuide ? (
                <CreativeAiLoader
                  title="Tech မသိသူတွေပါ အလွယ်တကူ နားလည်အောင် မြန်မာလို ရှင်းပြပေးနေပါသည်..."
                  subtitle="Step-by-step လမ်းညွှန် + လူတွေကို Share လုပ်ဖို့ Post ပါ တစ်ခါတည်း ထုတ်ပေးနေပါသည်"
                />
              ) : guideError && !needsPin ? (
                <div role="alert" className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200">
                  <p>{guideError}</p>
                  <button
                    type="button"
                    onClick={() => void requestGuide(activeRequest, false)}
                    className="mt-2 inline-flex items-center gap-1.5 font-semibold text-lime-300 underline"
                  >
                    <RefreshCw aria-hidden="true" size={13} /> ပြန်စမ်းကြည့်မယ်
                  </button>
                </div>
              ) : guide ? (
                <div className="space-y-6">
                  <div>
                    <h2 className="text-xl leading-[1.5] font-bold text-zinc-50 sm:text-2xl">
                      {guide.headline_mm}
                    </h2>
                    <p className="mt-2.5 text-[15.5px] leading-[1.9] text-zinc-300">
                      {guide.why_it_matters_mm}
                    </p>
                  </div>

                  {/* Step-by-Step Practical Actions */}
                  <div>
                    <h3 className="mb-3 text-sm font-bold text-lime-300">
                      လက်တွေ့ လုပ်ဆောင်နည်း အဆင့်ဆင့်
                    </h3>
                    <ol className="space-y-2.5">
                      {guide.steps_mm.map((step, idx) => (
                        <li
                          key={idx}
                          className="flex items-start gap-3 rounded-2xl border border-zinc-800/90 bg-zinc-950/65 p-3.5 text-[15px] leading-[1.85] text-zinc-200"
                        >
                          <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-lg bg-lime-300/15 text-xs font-bold text-lime-300">
                            {idx + 1}
                          </span>
                          <span>{step}</span>
                        </li>
                      ))}
                    </ol>
                  </div>

                  {/* Bonus Pro Tip */}
                  <div className="rounded-2xl border border-amber-300/25 bg-amber-300/[0.06] p-4">
                    <p className="text-xs font-bold tracking-wide text-amber-300 uppercase">
                      💡 သိထားသင့်တဲ့ အချက်
                    </p>
                    <p className="mt-1.5 text-[15px] leading-[1.85] text-zinc-100">
                      {guide.pro_tip_mm}
                    </p>
                  </div>

                  {/* Nara Voice Player */}
                  <VoiceExplainPlayer
                    compact
                    text={[
                      guide.headline_mm,
                      guide.why_it_matters_mm,
                      ...guide.steps_mm,
                      guide.pro_tip_mm,
                    ].join("\n")}
                    label="အသံနဲ့ ရှင်းပြမယ် (Nara Voice)"
                    fileName="everyday-tech-tip"
                  />

                  {/* Ready-to-Share Social Post Box */}
                  <div className="rounded-2xl border border-lime-300/25 bg-zinc-950/80 p-4 sm:p-5">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-lime-300">
                        <Share2 aria-hidden="true" size={14} />
                        လူတွေကို Share လုပ်ဖို့ အသင့် Post
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void handleCopyShare()}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-zinc-100 hover:border-lime-300 hover:text-lime-300"
                        >
                          {copiedShare ? (
                            <Check aria-hidden="true" size={13} className="text-lime-300" />
                          ) : (
                            <Copy aria-hidden="true" size={13} />
                          )}
                          {copiedShare ? "Copied!" : "Copy"}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleNativeShare()}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-lime-300 px-3 py-1.5 text-xs font-bold text-zinc-950 hover:bg-lime-200"
                        >
                          <Share2 aria-hidden="true" size={13} />
                          Share
                        </button>
                        <button
                          type="button"
                          onClick={() => void requestGuide(activeRequest, true)}
                          title="Regenerate"
                          className="grid size-7 place-items-center rounded-lg border border-zinc-700 bg-zinc-900 text-zinc-300 hover:border-lime-300 hover:text-lime-300"
                        >
                          <RefreshCw aria-hidden="true" size={12} />
                        </button>
                      </div>
                    </div>

                    <div className="select-text whitespace-pre-line text-sm leading-[1.9] text-zinc-200">
                      {guide.share_post_mm}
                    </div>

                    <div className="mt-3 flex flex-wrap gap-1.5 border-t border-zinc-800/80 pt-3">
                      {guide.hashtags.map((tag, i) => (
                        <span
                          key={i}
                          className="rounded-full border border-lime-300/25 bg-lime-300/10 px-2.5 py-0.5 text-xs font-medium text-lime-200"
                        >
                          {tag.startsWith("#") ? tag : `#${tag}`}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        )}
      </div>

      {/* Category Filter Chips — AI First, then other everyday categories */}
      <div
        role="group"
        aria-label="Everyday tech categories"
        className="no-scrollbar -mx-5 mb-6 flex gap-2 overflow-x-auto border-b border-zinc-800/80 px-5 pb-4 sm:mx-0 sm:px-0"
      >
        {(["ai_life", "phone", "safety", "home_life", "all"] as const).map((cat) => (
          <button
            key={cat}
            type="button"
            aria-pressed={filter === cat}
            onClick={() => setFilter(cat)}
            className={`shrink-0 rounded-full border px-4 py-2 text-xs font-semibold transition-all active:scale-95 sm:text-sm ${
              filter === cat
                ? "border-lime-300 bg-lime-300 text-zinc-950 shadow-[0_0_18px_rgba(190,242,100,0.18)]"
                : "border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-600 hover:text-zinc-100"
            }`}
          >
            {EVERYDAY_CATEGORY_LABELS[cat]}
          </button>
        ))}
      </div>

      {/* Everyday Practical Tech Articles Grid */}
      {feedStatus === "loading" ? (
        <CreativeFeedSkeleton count={6} />
      ) : feedStatus === "error" ? (
        <div role="status" className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-6">
          <p className="text-zinc-300">Couldn’t load everyday tech tips.</p>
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
      ) : visibleItems.length === 0 ? (
        <p role="status" className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-6 text-zinc-300">
          No tips in this category yet. Try another category or enter your own topic above.
        </p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visibleItems.map((item, index) => {
            const Icon = CATEGORY_ICONS[item.category];
            const date = formatArticleDate(item.published_at);
            const coverSrc = httpUrl(item.image_url) || getFallbackCoverForEveryday(item.category);
            const isOpening = openingId === item.id;
            const featured = index === 0;

            return (
              <button
                key={item.id}
                type="button"
                disabled={openingId !== null}
                onClick={() => void handleOpenArticleCard(item)}
                className={`group grid min-w-0 overflow-hidden rounded-2xl border text-left transition-all active:scale-[0.99] disabled:opacity-75 ${
                  featured
                    ? "sm:col-span-2 md:grid-cols-[1.15fr_1fr] lg:col-span-3"
                    : "grid-rows-[auto_1fr]"
                } ${
                  isOpening
                    ? "border-lime-300 bg-zinc-900 shadow-[0_0_24px_rgba(190,242,100,0.16)]"
                    : "border-zinc-800/90 bg-gradient-to-b from-zinc-900/90 to-zinc-900/60 hover:border-zinc-700"
                }`}
              >
                <div
                  className={`relative aspect-[16/9] w-full overflow-hidden bg-zinc-950 ${
                    featured ? "md:aspect-auto md:min-h-72" : ""
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={coverSrc}
                    alt=""
                    loading={featured ? "eager" : "lazy"}
                    decoding="async"
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      e.currentTarget.src = getFallbackCoverForEveryday(item.category);
                    }}
                    className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-zinc-950/80 via-transparent to-transparent"
                  />
                  <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full border border-zinc-700/70 bg-zinc-950/80 px-2.5 py-1 text-[11px] font-semibold text-lime-300 backdrop-blur-md">
                    <Icon aria-hidden="true" size={12} />
                    {EVERYDAY_CATEGORY_LABELS[item.category]}
                  </span>
                </div>

                <div
                  className={`flex min-w-0 flex-col p-4 sm:p-5 ${
                    featured ? "justify-center md:p-8" : ""
                  }`}
                >
                  <div className="mb-2 flex items-center gap-1.5 text-xs text-zinc-400">
                    <span className="font-medium text-zinc-300">{item.source}</span>
                    {date && (
                      <>
                        <span aria-hidden="true" className="text-zinc-600">·</span>
                        <time dateTime={date.iso}>{date.label}</time>
                      </>
                    )}
                  </div>

                  <h3
                    className={`font-semibold tracking-tight text-zinc-50 group-hover:text-lime-200 ${
                      featured ? "text-xl leading-snug sm:text-3xl" : "line-clamp-2 text-[16px] leading-snug"
                    }`}
                  >
                    {item.title}
                  </h3>

                  {item.summary_en && (
                    <p
                      className={`mt-2.5 text-sm leading-relaxed text-zinc-400 ${
                        featured ? "line-clamp-3 sm:line-clamp-4" : "line-clamp-3"
                      }`}
                    >
                      {item.summary_en}
                    </p>
                  )}

                  <div className="mt-auto flex items-center justify-between pt-4 text-xs font-semibold text-lime-300">
                    <span className="inline-flex items-center gap-1.5">
                      <Sparkles aria-hidden="true" size={13} />
                      {isOpening
                        ? "ဖွင့်နေပါသည်..."
                        : "ဖတ်မယ် · ဘာသာပြန် · Design · Video · Voice"}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
