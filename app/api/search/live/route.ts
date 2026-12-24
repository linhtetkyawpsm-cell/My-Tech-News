import { NextResponse } from "next/server";
import { DomUtils, parseDocument } from "htmlparser2";
import Parser from "rss-parser";
import { z } from "zod";
import { httpUrl } from "@/lib/format";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import type { NewsCategory } from "@/lib/types";

export const maxDuration = 30;

const requestSchema = z.object({
  query: z.string().trim().min(2).max(120),
});

interface CandidateArticle {
  title: string;
  summary_en: string | null;
  content_en: string | null;
  url: string;
  image_url: string | null;
  source: string;
  category: NewsCategory;
  published_at: string;
}

type RssCustomItem = {
  title?: string;
  link?: string;
  isoDate?: string;
  pubDate?: string;
  content?: string;
  summary?: string;
  encodedContent?: string;
  enclosure?: { url?: string; type?: string };
  mediaContent?: Array<{ $?: { url?: string; medium?: string; type?: string } }>;
  mediaThumbnail?: Array<{ $?: { url?: string } }>;
  source?: string | { _?: string };
};

const parser = new Parser<Record<string, unknown>, RssCustomItem>({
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

function extractImageFromItem(item: RssCustomItem): string | null {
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

function inferCategoryFromSource(source: string): NewsCategory {
  const s = source.toLowerCase();
  if (s.includes("9to5mac") || s.includes("macrumors")) return "apple";
  if (s.includes("9to5google") || s.includes("gsmarena") || s.includes("android authority")) {
    return "mobile";
  }
  if (s.includes("techcrunch") || s.includes("venturebeat")) return "ai";
  if (s.includes("verge") || s.includes("engadget") || s.includes("tom's hardware")) {
    return "gadgets";
  }
  return "general";
}

async function searchWpRss(
  name: string,
  category: NewsCategory,
  feedUrl: string,
  limit = 4
): Promise<CandidateArticle[]> {
  try {
    const res = await fetch(feedUrl, {
      signal: AbortSignal.timeout(5500),
      headers: { "User-Agent": "my-tech-news/1.0" },
    });
    if (!res.ok) return [];
    const xml = await res.text();
    const feed = await parser.parseString(xml);

    const out: CandidateArticle[] = [];
    for (const item of (feed.items ?? []).slice(0, limit)) {
      const url = httpUrl(item.link ?? null);
      const title = stripHtml(item.title);
      if (!url || !title) continue;

      const summary = stripHtml(item.summary || item.content || item.encodedContent).slice(0, 600);
      const published = Date.parse(item.isoDate ?? item.pubDate ?? "");

      out.push({
        title,
        summary_en: summary || null,
        content_en: null,
        url,
        image_url: extractImageFromItem(item),
        source: name,
        category,
        published_at: Number.isFinite(published)
          ? new Date(published).toISOString()
          : new Date().toISOString(),
      });
    }
    return out;
  } catch {
    return [];
  }
}

async function searchRssAndFilter(
  name: string,
  category: NewsCategory,
  feedUrl: string,
  queryLower: string,
  limit = 3
): Promise<CandidateArticle[]> {
  try {
    const res = await fetch(feedUrl, {
      signal: AbortSignal.timeout(5000),
      headers: { "User-Agent": "my-tech-news/1.0" },
    });
    if (!res.ok) return [];
    const xml = await res.text();
    const feed = await parser.parseString(xml);

    const out: CandidateArticle[] = [];
    for (const item of feed.items ?? []) {
      const url = httpUrl(item.link ?? null);
      const title = stripHtml(item.title);
      if (!url || !title) continue;

      const summary = stripHtml(item.summary || item.content || item.encodedContent);
      const hay = `${title} ${summary}`.toLowerCase();
      if (!hay.includes(queryLower)) continue;

      const published = Date.parse(item.isoDate ?? item.pubDate ?? "");
      out.push({
        title,
        summary_en: summary.slice(0, 600) || null,
        content_en: null,
        url,
        image_url: extractImageFromItem(item),
        source: name,
        category,
        published_at: Number.isFinite(published)
          ? new Date(published).toISOString()
          : new Date().toISOString(),
      });

      if (out.length >= limit) break;
    }
    return out;
  } catch {
    return [];
  }
}

async function searchHackerNews(query: string): Promise<CandidateArticle[]> {
  try {
    const res = await fetch(
      `https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(query)}&tags=story&hitsPerPage=5`,
      { signal: AbortSignal.timeout(5000) }
    );
    if (!res.ok) return [];
    const data = (await res.json()) as {
      hits?: Array<{
        objectID?: string;
        title?: string;
        url?: string;
        points?: number;
        num_comments?: number;
        created_at?: string;
      }>;
    };

    const out: CandidateArticle[] = [];
    for (const hit of data.hits ?? []) {
      const title = hit.title?.trim();
      const url = httpUrl(
        hit.url || (hit.objectID ? `https://news.ycombinator.com/item?id=${hit.objectID}` : null)
      );
      if (!title || !url) continue;

      const host = (() => {
        try {
          return new URL(url).hostname.replace(/^www\./, "");
        } catch {
          return "news.ycombinator.com";
        }
      })();

      out.push({
        title,
        summary_en: `Trending on Hacker News · ${host} · ${hit.points ?? 0} points · ${hit.num_comments ?? 0} comments`,
        content_en: null,
        url,
        image_url: null,
        source: "Hacker News",
        category: "general",
        published_at: hit.created_at || new Date().toISOString(),
      });
    }
    return out;
  } catch {
    return [];
  }
}

async function searchGoogleNewsScoped(query: string): Promise<CandidateArticle[]> {
  const siteFilter =
    "(site:theverge.com OR site:engadget.com OR site:wired.com OR site:arstechnica.com OR site:tomshardware.com OR site:gsmarena.com OR site:androidauthority.com OR site:macrumors.com OR site:techcrunch.com OR site:9to5mac.com OR site:9to5google.com)";
  const feedUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(
    `${query} ${siteFilter}`
  )}&hl=en-US&gl=US&ceid=US:en`;

  try {
    const res = await fetch(feedUrl, {
      signal: AbortSignal.timeout(6000),
      headers: { "User-Agent": "my-tech-news/1.0" },
    });
    if (!res.ok) return [];
    const xml = await res.text();
    const feed = await parser.parseString(xml);

    const out: CandidateArticle[] = [];
    for (const item of (feed.items ?? []).slice(0, 6)) {
      const url = httpUrl(item.link ?? null);
      const rawTitle = stripHtml(item.title);
      if (!url || !rawTitle) continue;

      const sourceRaw =
        typeof item.source === "string"
          ? item.source
          : typeof item.source?._ === "string"
            ? item.source._
            : "Tech News";
      const cleanTitle = rawTitle.replace(new RegExp(`\\s+-\\s+${sourceRaw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i"), "").trim();
      const published = Date.parse(item.isoDate ?? item.pubDate ?? "");

      out.push({
        title: cleanTitle || rawTitle,
        summary_en: stripHtml(item.summary || item.content).slice(0, 500) || null,
        content_en: null,
        url,
        image_url: null,
        source: sourceRaw,
        category: inferCategoryFromSource(sourceRaw),
        published_at: Number.isFinite(published)
          ? new Date(published).toISOString()
          : new Date().toISOString(),
      });
    }
    return out;
  } catch {
    return [];
  }
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Search query must be between 2 and 120 characters." },
      { status: 400 }
    );
  }

  const query = parsed.data.query;
  const queryLower = query.toLowerCase();

  try {
    const [tc, mac, google, hn, verge, engadget, wired, toms, gsm] = await Promise.all([
      searchWpRss(
        "TechCrunch AI",
        "ai",
        `https://techcrunch.com/?s=${encodeURIComponent(query)}&feed=rss2`,
        4
      ),
      searchWpRss(
        "9to5Mac",
        "apple",
        `https://9to5mac.com/?s=${encodeURIComponent(query)}&feed=rss2`,
        3
      ),
      searchWpRss(
        "9to5Google",
        "mobile",
        `https://9to5google.com/?s=${encodeURIComponent(query)}&feed=rss2`,
        3
      ),
      searchHackerNews(query),
      searchRssAndFilter("The Verge", "gadgets", "https://www.theverge.com/rss/index.xml", queryLower, 2),
      searchRssAndFilter("Engadget", "gadgets", "https://www.engadget.com/rss.xml", queryLower, 2),
      searchRssAndFilter("Wired", "general", "https://www.wired.com/feed/rss", queryLower, 2),
      searchRssAndFilter("Tom's Hardware", "gadgets", "https://www.tomshardware.com/feeds/all", queryLower, 2),
      searchRssAndFilter("GSMArena", "mobile", "https://www.gsmarena.com/rss-news-reviews.php3", queryLower, 2),
    ]);

    let candidates = [...tc, ...mac, ...google, ...verge, ...engadget, ...wired, ...toms, ...gsm, ...hn];

    if (candidates.length < 4) {
      const scoped = await searchGoogleNewsScoped(query);
      candidates = [...candidates, ...scoped];
    }

    // Deduplicate by URL and take top 12 newest
    const seenUrls = new Set<string>();
    const unique = candidates
      .filter((c) => {
        if (seenUrls.has(c.url)) return false;
        seenUrls.add(c.url);
        return true;
      })
      .sort((a, b) => Date.parse(b.published_at) - Date.parse(a.published_at))
      .slice(0, 12);

    if (unique.length === 0) {
      return NextResponse.json({ articles: [], sources: [] });
    }

    const supabase = createSupabaseServerClient();

    // Upsert into news_articles without overwriting existing translations/bookmarks
    await supabase
      .from("news_articles")
      .upsert(unique, { onConflict: "url", ignoreDuplicates: true });

    // Fetch canonical rows (with UUIDs & any existing translations)
    const urls = unique.map((item) => item.url);
    const { data: savedRows, error: selectError } = await supabase
      .from("news_articles")
      .select(
        "id,title,title_mm,summary_en,summary_mm,url,image_url,source,category,published_at,is_bookmarked"
      )
      .in("url", urls)
      .order("published_at", { ascending: false, nullsFirst: false });

    if (selectError) {
      return NextResponse.json({ error: "Failed to save live search results." }, { status: 500 });
    }

    const articles = savedRows ?? [];
    const sources = [...new Set(articles.map((a) => a.source as string))];

    return NextResponse.json({ articles, sources });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Live search failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
