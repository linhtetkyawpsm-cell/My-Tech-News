export type YouTubeCategory = "europe" | "asia" | "myanmar";
export type YouTubeSummaryMode = "summary" | "full";

export const YOUTUBE_CATEGORY_LABELS: Record<YouTubeCategory | "all", string> = {
  all: "All Regions",
  europe: "Europe",
  asia: "Asia",
  myanmar: "Local Myanmar",
};

export interface YouTubeChannel {
  id: string;
  name: string;
  category: YouTubeCategory;
  country: string;
  subscribers?: string;
}

// Curated AI & Tech YouTubers grouped into Europe (& West), Asia, and Local Myanmar
export const YOUTUBE_CHANNELS: readonly YouTubeChannel[] = [
  { id: "UC2UXDak6o7rBm23k3Vv5dww", name: "Tina Huang", category: "europe", country: "USA", subscribers: "1.4M" },
  { id: "UC2ojq-nuP8ceeHqiroeKhBA", name: "Nate Herk | AI Automation", category: "europe", country: "USA", subscribers: "1.2M" },
  { id: "UChpleBmo18P08aKCIgti38g", name: "Matt Wolfe", category: "europe", country: "USA", subscribers: "1.04M" },
  { id: "UCui4jxDaMb53Gdh-AZUTPAg", name: "Liam Ottley", category: "europe", country: "New Zealand", subscribers: "877K" },
  { id: "UCawZsQWqfGSbCI5yjkdVkTA", name: "Matthew Berman", category: "europe", country: "USA", subscribers: "655K" },
  { id: "UCHhYXsLBEVVnbvsq57n1MTQ", name: "The AI Advantage", category: "europe", country: "Portugal", subscribers: "515K" },
  { id: "UCNJ1Ymd5yFuUPtn21xtRbbw", name: "AI Explained", category: "europe", country: "UK", subscribers: "465K" },
  { id: "UCbY9xX3_jW5c2fjlZVBI4cg", name: "TheAIGRID", category: "europe", country: "UK", subscribers: "427K" },
  { id: "UCqcbQf6yw5KzRoDDcZ_wBSw", name: "Wes Roth", category: "europe", country: "USA", subscribers: "339K" },
  { id: "UCuU9jE4MHHEIyYMbDfUPSew", name: "Caleb Writes Code", category: "europe", country: "USA", subscribers: "131K" },
  { id: "UCnpBg7yqNauHtlNSpOl5-cg", name: "Peter Yang", category: "europe", country: "USA", subscribers: "112K" },
  { id: "UCYO_jab_esuFRV4b17AJtAw", name: "3Blue1Brown", category: "europe", country: "USA", subscribers: "8.83M" },
  { id: "UCSHZKyawb77ixDdsGog4iWA", name: "Lex Fridman", category: "europe", country: "USA", subscribers: "5.1M" },
  { id: "UCbfYPyITQ-7l4upoX8nvctg", name: "Two Minute Papers", category: "europe", country: "Hungary", subscribers: "1.85M" },
  { id: "UCXUPKJO5MZQN11PqgIvyuvQ", name: "Andrej Karpathy", category: "europe", country: "USA", subscribers: "1.8M" },
  { id: "UCtYLUTtgS3k1Fg4y5tAhLbw", name: "StatQuest", category: "europe", country: "USA", subscribers: "1.73M" },
  { id: "UCfzlCWGWYyIQ0aLC5w48gBQ", name: "sentdex", category: "europe", country: "USA", subscribers: "1.44M" },
  { id: "UCsTcErHg8oDvUnTzoqsYeNw", name: "Unbox Therapy", category: "europe", country: "Canada", subscribers: "25.7M" },
  { id: "UCMiJRAwDNSNzuYeN2uWa0pA", name: "Mrwhosetheboss", category: "europe", country: "UK", subscribers: "23.2M" },
  { id: "UCBJycsmduvYEL83R_U4JriQ", name: "MKBHD", category: "europe", country: "USA", subscribers: "21.5M" },
  { id: "UCXuqSBlHAE6Xw-yeJA0Tunw", name: "Linus Tech Tips", category: "europe", country: "Canada", subscribers: "17M" },
  { id: "UCWFKCr40YwOZQx8FHU_ZqqQ", name: "JerryRigEverything", category: "europe", country: "USA", subscribers: "10.4M" },
  { id: "UCXGgrKt94gR6lmN4aN3mYTg", name: "Austin Evans", category: "europe", country: "USA", subscribers: "5.88M" },
  { id: "UCVYamHliCI9rw1tHR1xbkfw", name: "Dave2D", category: "europe", country: "Canada", subscribers: "3.68M" },
  { id: "UC8butISFwT-Wl7EV0hUK0BQ", name: "freeCodeCamp.org", category: "europe", country: "USA", subscribers: "12M" },
  { id: "UC9x0AN7BWHpCDHSm9NiJFJQ", name: "NetworkChuck", category: "europe", country: "USA", subscribers: "5.5M" },
  { id: "UCsBjURrPoezykLs9EqgamOA", name: "Fireship", category: "europe", country: "USA", subscribers: "3.7M" },
  { id: "UCddiUEpeqJcYeBxX1IVBKvQ", name: "The Verge", category: "europe", country: "USA", subscribers: "3.6M" },
  { id: "UC55ODQSvARtgSyc8ThfiepQ", name: "Sam Witteveen", category: "asia", country: "Singapore", subscribers: "148K" },
  { id: "UCNU_lfiiWBdtULKOw6X0Dig", name: "Krish Naik", category: "asia", country: "India", subscribers: "1.54M" },
  { id: "UCOhHO2ICt0ti9KAh-QHvttQ", name: "Technical Guruji", category: "asia", country: "India", subscribers: "23.7M" },
  { id: "UC1dI4tO13ApuSX0QeX8pHng", name: "GadgetIn", category: "asia", country: "Indonesia", subscribers: "14.3M" },
  { id: "UC1szFCBUWXY3ESff8dJjjzw", name: "Loi Liang Yang", category: "asia", country: "Singapore", subscribers: "1.23M" },
  { id: "UCZUlf2TKB8vATuo5-s1N-5Q", name: "Curious Elephant", category: "asia", country: "Singapore", subscribers: "176K" },
  { id: "UCcEKJT4mB_T-BV8cW-7yyQg", name: "Asia Tech Podcast", category: "asia", country: "Singapore", subscribers: "169K" },
  { id: "UCuROGphRDQe-tN8uxZ2X4_w", name: "Aaron X Loud & Wireless", category: "asia", country: "Singapore", subscribers: "167K" },
  { id: "UCpdTKB0VP4jkoYdy4vGpgjw", name: "Geek Culture", category: "asia", country: "Singapore", subscribers: "163K" },
  { id: "UCSuXIEePGPMy89SDbpYOWvw", name: "TECH360.TV", category: "asia", country: "Singapore", subscribers: "44.2K" },
  { id: "UCVPz_nauEJpqPxxvYiOpCHQ", name: "Kazu Channel", category: "asia", country: "Japan", subscribers: "1.83M" },
  { id: "UC5jLzUQiTIk8CWiShdqQfDQ", name: "TAKOMARU", category: "asia", country: "Japan", subscribers: "671K" },
  { id: "UCV4KlwQA-H7XnT3or0m53Hg", name: "Mizu Ojisan", category: "asia", country: "Japan", subscribers: "600K" },
  { id: "UC8UXXTaoP6Xf-zGRLf0R46w", name: "Kazumasa Watanabe", category: "asia", country: "Japan", subscribers: "420K" },
  { id: "UChxtIA33ty53Hh4MmkXNASg", name: "mikimiki web", category: "asia", country: "Japan", subscribers: "380K" },
  { id: "UCfapRkagDtoQEkGeyD3uERQ", name: "KEITO AI&WEB", category: "asia", country: "Japan", subscribers: "215K" },
  { id: "UCGlgXjYVoHLD86TQQ799WIw", name: "KinoCode", category: "asia", country: "Japan", subscribers: "207K" },
  { id: "UCCIPlDofGZVef3HArQBRrEw", name: "Saki AI", category: "asia", country: "Japan", subscribers: "127K" },
  { id: "UCdUcjkyZtf-1WJyPPiETF1g", name: "ITSub잇섭", category: "asia", country: "South Korea", subscribers: "2.84M" },
  { id: "UCFX6adXoyQKxft933NB3rmA", name: "Techmong", category: "asia", country: "South Korea", subscribers: "959K" },
  { id: "UC_0oo0GPlDUU88ubLDnJkSQ", name: "UNDERkg", category: "asia", country: "South Korea", subscribers: "822K" },
  { id: "UCQNE2JmbasNYbjGAcuBiRRg", name: "JoCoding", category: "asia", country: "South Korea", subscribers: "757K" },
  { id: "UChXOKeqCxhM3AjyNb7rAAOw", name: "LiveREX", category: "asia", country: "South Korea", subscribers: "619K" },
  { id: "UCUpJs89fSBXNolQGOYKn0YQ", name: "Nomad Coders", category: "asia", country: "South Korea", subscribers: "493K" },
  { id: "UC5P5NlgQmjinm_M4OCzbOHA", name: "BT beartai", category: "asia", country: "Thailand", subscribers: "1.62M" },
  { id: "UCoiEtD4v1qMAqHV5MDI5Qpg", name: "9arm", category: "asia", country: "Thailand", subscribers: "1.6M" },
  { id: "UCovADuA7KBuMFORurTzL86A", name: "spin9", category: "asia", country: "Thailand", subscribers: "1.1M" },
  { id: "UCsbSEW758I5Uow-5cCMUSow", name: "DroidSans", category: "asia", country: "Thailand", subscribers: "1.04M" },
  { id: "UC1l9NQ__kCp9JoBnuZsaUjA", name: "Extreme IT", category: "asia", country: "Thailand", subscribers: "1.04M" },
  { id: "UCGVXgdliyi9hv-NiLJ7gG0w", name: "iHAVECPU", category: "asia", country: "Thailand", subscribers: "946K" },
  { id: "UCDSn4Ql7fuyjxsSNOws81iQ", name: "BorntoDev", category: "asia", country: "Thailand", subscribers: "396K" },
  { id: "UCNtaeUC1jZUf2vR94zMnwxw", name: "MMTR", category: "myanmar", country: "Myanmar", subscribers: "191K" },
  { id: "UChlyVBGumiwgu8NJ25xsTMw", name: "Burmese Stack", category: "myanmar", country: "Myanmar", subscribers: "139K" },
  { id: "UCO2q1nmBmj2s4KGnacLvCGw", name: "PM Tech", category: "myanmar", country: "Myanmar", subscribers: "126K" },
  { id: "UCnv9fCURALZllv0EVR4d9ig", name: "Aung Thu Ya - iOS", category: "myanmar", country: "Myanmar", subscribers: "52.4K" },
  { id: "UCfDwRJEsmL1deODPPnPdkWA", name: "Soe Thiha Naung", category: "myanmar", country: "Myanmar", subscribers: "39.8K" },
  { id: "UCJGc7lQnnybTTVCdpYmsCEA", name: "Tech Gadget", category: "myanmar", country: "Myanmar", subscribers: "20.3K" },
  { id: "UCjisr0H_Q-9IgnzxxyoZs9w", name: "Creative Coder Myanmar", category: "myanmar", country: "Myanmar", subscribers: "14.3K" },
  { id: "UCjyXBwpjAiT_mr2T2D8EPHg", name: "MyTech Myanmar", category: "myanmar", country: "Myanmar", subscribers: "250K" },
  { id: "UCP235oUhop0rvk7wuJTjx6A", name: "TBH Labs", category: "myanmar", country: "Myanmar", subscribers: "450K" },
];

export interface YouTubeVideoItem {
  videoId: string;
  title: string;
  channel: string;
  channelId: string;
  category: YouTubeCategory;
  country: string;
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
