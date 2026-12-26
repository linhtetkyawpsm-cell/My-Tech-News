import "server-only";
import { createHash } from "node:crypto";
import { DomUtils, parseDocument } from "htmlparser2";
import Parser from "rss-parser";
import { httpUrl } from "./format";
import type { EverydayCategory, EverydayTipItem } from "./everyday";

const EVERYDAY_SOURCES: readonly {
  name: string;
  url: string;
  forcedCategory?: EverydayCategory;
}[] = [
  {
    name: "ZDNET AI",
    url: "https://www.zdnet.com/topic/artificial-intelligence/rss.xml",
    forcedCategory: "ai_life",
  },
  {
    name: "Tom's Guide AI",
    url: "https://www.tomsguide.com/feeds/tag/ai",
    forcedCategory: "ai_life",
  },
  { name: "How-To Geek", url: "https://www.howtogeek.com/feed/" },
  { name: "MakeUseOf", url: "https://www.makeuseof.com/feed/" },
  { name: "Tom's Guide", url: "https://www.tomsguide.com/feeds/all" },
  { name: "Lifehacker", url: "https://lifehacker.com/rss" },
  { name: "CNET", url: "https://www.cnet.com/rss/news/" },
];

type RssItem = {
  title?: string;
  link?: string;
  isoDate?: string;
  pubDate?: string;
  content?: string;
  summary?: string;
  encodedContent?: string;
  enclosure?: { url?: string };
  mediaContent?: Array<{ $?: { url?: string } }>;
  mediaThumbnail?: Array<{ $?: { url?: string } }>;
};

const parser = new Parser<Record<string, unknown>, RssItem>({
  customFields: {
    item: [
      ["media:content", "mediaContent", { keepArray: true }],
      ["media:thumbnail", "mediaThumbnail", { keepArray: true }],
      ["content:encoded", "encodedContent"],
    ],
  },
});

function stripHtml(html: string | undefined): string {
  if (!html) return "";
  try {
    return DomUtils.textContent(parseDocument(html)).replace(/\s+/gu, " ").trim();
  } catch {
    return html.replace(/<[^>]+>/g, " ").replace(/\s+/gu, " ").trim();
  }
}

function extractImage(item: RssItem): string | null {
  const candidates = [
    ...(item.mediaContent ?? []).map((m) => m.$?.url),
    ...(item.mediaThumbnail ?? []).map((m) => m.$?.url),
    item.enclosure?.url,
  ];

  for (const c of candidates) {
    const valid = httpUrl(c ?? null);
    if (valid) return valid;
  }

  for (const html of [item.encodedContent, item.content, item.summary]) {
    if (!html) continue;
    try {
      const imgs = DomUtils.findAll((el) => el.name === "img", parseDocument(html).children);
      for (const img of imgs) {
        const valid = httpUrl(img.attribs?.src ?? null);
        if (valid) return valid;
      }
    } catch {
      // ignore
    }
  }

  return null;
}

function classifyEverydayCategory(title: string, summary: string): EverydayCategory {
  const text = `${title} ${summary}`.toLowerCase();

  if (
    /\b(scam|phishing|password|hack|hacked|privacy|security|fraud|2fa|spam|malware|virus|protect|safe|safety|theft|stolen)\b/.test(
      text
    )
  ) {
    return "safety";
  }

  if (
    /\b(chatgpt|gemini|claude|copilot|ai tool|ai feature|artificial intelligence|\bai\b|prompt|voice assistant)\b/.test(
      text
    )
  ) {
    return "ai_life";
  }

  if (
    /\b(iphone|android|samsung|galaxy|pixel|whatsapp|telegram|facebook|instagram|tiktok|battery|charging|ios|app|apps|phone|smartphone|camera)\b/.test(
      text
    )
  ) {
    return "phone";
  }

  return "home_life";
}

// Prefer practical everyday consumer articles over hardcore developer/enterprise stories
function isHardcoreDevOnly(title: string): boolean {
  return /\b(kubernetes|docker|rustlang|compiler|kernel|cve-\d+|terraform|postgres|graphql|webpack|linux distro)\b/i.test(
    title
  );
}

let cachedFeed: { fetchedAt: number; items: EverydayTipItem[] } | null = null;
const CACHE_TTL_MS = 15 * 60 * 1000;

async function fetchSource(source: (typeof EVERYDAY_SOURCES)[number]): Promise<EverydayTipItem[]> {
  try {
    const res = await fetch(source.url, {
      signal: AbortSignal.timeout(5500),
      headers: { "User-Agent": "my-tech-news/1.0" },
    });
    if (!res.ok) return [];
    const xml = await res.text();
    const feed = await parser.parseString(xml);

    const out: EverydayTipItem[] = [];
    for (const item of (feed.items ?? []).slice(0, 12)) {
      const url = httpUrl(item.link ?? null);
      const title = stripHtml(item.title);
      if (!url || !title || isHardcoreDevOnly(title)) continue;

      const summary = stripHtml(item.summary || item.content || item.encodedContent).slice(0, 400);
      const published = Date.parse(item.isoDate ?? item.pubDate ?? "");
      const id = createHash("sha1").update(url).digest("hex").slice(0, 16);

      out.push({
        id,
        title,
        summary_en: summary || null,
        url,
        image_url: extractImage(item),
        source: source.name,
        category: source.forcedCategory ?? classifyEverydayCategory(title, summary),
        published_at: Number.isFinite(published)
          ? new Date(published).toISOString()
          : new Date().toISOString(),
      });

      if (out.length >= 6) break;
    }

    return out;
  } catch {
    return [];
  }
}

export async function getEverydayTechTips(): Promise<{
  items: EverydayTipItem[];
  cached: boolean;
}> {
  if (cachedFeed && Date.now() - cachedFeed.fetchedAt < CACHE_TTL_MS) {
    return { items: cachedFeed.items, cached: true };
  }

  const results = await Promise.all(EVERYDAY_SOURCES.map(fetchSource));
  const seen = new Set<string>();
  const items = results
    .flat()
    .filter((item) => {
      if (seen.has(item.url)) return false;
      seen.add(item.url);
      return true;
    })
    .sort((a, b) => {
      const ta = a.published_at ? Date.parse(a.published_at) : 0;
      const tb = b.published_at ? Date.parse(b.published_at) : 0;
      return tb - ta;
    });

  if (items.length > 0) {
    cachedFeed = { fetchedAt: Date.now(), items };
  }

  return { items, cached: false };
}
