export type YouTubeCategory = "ai" | "devices" | "myanmar";
export type YouTubeSummaryMode = "summary" | "full";

export interface YouTubeChannel {
  id: string;
  name: string;
  category: YouTubeCategory;
}

// AI & Tech YouTubers first, then Devices & Tech, then Myanmar Tech YouTubers
export const YOUTUBE_CHANNELS: readonly YouTubeChannel[] = [
  // AI & Dev
  { id: "UCsBjURrPoezykLs9EqgamOA", name: "Fireship", category: "ai" },
  { id: "UChpleBmo18P08aKCIgti38g", name: "Matt Wolfe", category: "ai" },
  { id: "UCNJ1Ymd5yFuUPtn21xtRbbw", name: "AI Explained", category: "ai" },
  { id: "UCbfYPyITQ-7l4upoX8nvctg", name: "Two Minute Papers", category: "ai" },

  // Global Tech & Devices
  { id: "UCBJycsmduvYEL83R_U4JriQ", name: "MKBHD", category: "devices" },
  { id: "UCVYamHliCI9rw1tHR1xbkfw", name: "Dave2D", category: "devices" },
  { id: "UCddiUEpeqJcYeBxX1IVBKvQ", name: "The Verge", category: "devices" },
  { id: "UCXuqSBlHAE6Xw-yeJA0Tunw", name: "Linus Tech Tips", category: "devices" },

  // Myanmar Tech YouTubers
  { id: "UCP235oUhop0rvk7wuJTjx6A", name: "TBH Labs", category: "myanmar" },
  { id: "UCjyXBwpjAiT_mr2T2D8EPHg", name: "MyTech Myanmar", category: "myanmar" },
  { id: "UCNtaeUC1jZUf2vR94zMnwxw", name: "MMTR", category: "myanmar" },
  { id: "UCjisr0H_Q-9IgnzxxyoZs9w", name: "Creative Coder Myanmar", category: "myanmar" },
  { id: "UCDM9VKzj-MH923Si4ZT7Jkw", name: "Tech X", category: "myanmar" },
];

export interface YouTubeVideoItem {
  videoId: string;
  title: string;
  channel: string;
  channelId: string;
  category: YouTubeCategory;
  publishedAt: string | null;
  thumbnail: string;
  description: string | null;
  url: string;
}

export interface YouTubeFullSection {
  heading_mm: string;
  content_mm: string;
}

export interface YouTubeSummary {
  videoId: string;
  mode: YouTubeSummaryMode;
  title: string;
  channel: string;
  title_mm: string;
  summary_mm: string;
  key_points_mm: string[];
  takeaway_mm: string;
  sections_mm?: YouTubeFullSection[];
  source_type: "transcript" | "video" | "metadata";
}

const VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/;

export function extractYouTubeVideoId(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (VIDEO_ID_RE.test(trimmed)) return trimmed;

  let candidate = trimmed;
  if (!/^https?:\/\//i.test(candidate)) {
    candidate = `https://${candidate}`;
  }

  try {
    const url = new URL(candidate);
    const host = url.hostname.replace(/^www\./, "").toLowerCase();

    if (host === "youtu.be") {
      const id = url.pathname.split("/").filter(Boolean)[0];
      return id && VIDEO_ID_RE.test(id) ? id : null;
    }

    if (
      host === "youtube.com" ||
      host === "m.youtube.com" ||
      host === "music.youtube.com" ||
      host === "youtube-nocookie.com"
    ) {
      const vParam = url.searchParams.get("v");
      if (vParam && VIDEO_ID_RE.test(vParam)) return vParam;

      const segments = url.pathname.split("/").filter(Boolean);
      if (
        segments.length >= 2 &&
        ["shorts", "embed", "live", "v"].includes(segments[0]) &&
        VIDEO_ID_RE.test(segments[1])
      ) {
        return segments[1];
      }
    }
  } catch {
    return null;
  }

  return null;
}

export function getYouTubeThumbnail(videoId: string): string {
  return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
}

export function getYouTubeEmbedUrl(videoId: string): string {
  return `https://www.youtube-nocookie.com/embed/${videoId}?rel=0&modestbranding=1`;
}
