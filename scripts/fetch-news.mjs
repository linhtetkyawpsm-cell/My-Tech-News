import { createClient } from "@supabase/supabase-js";
import { convert } from "html-to-text";
import { DomUtils, parseDocument } from "htmlparser2";
import Parser from "rss-parser";
import { RSS_SOURCES } from "../lib/sources.ts";

const parser = new Parser({
  customFields: {
    item: [
      ["media:content", "mediaContent", { keepArray: true }],
      ["media:thumbnail", "mediaThumbnail", { keepArray: true }],
      ["media:group", "mediaGroups", { keepArray: true }],
      ["content:encoded", "encodedContent"],
      ["content", "fullContent"],
      ["link", "links", { keepArray: true }],
    ],
  },
});

function httpUrl(value, base) {
  if (typeof value !== "string" || !value.trim()) return null;

  try {
    const url = new URL(value.trim(), base);
    if (["https:", "http:"].includes(url.protocol) && !url.username && !url.password) {
      return url.href;
    }
  } catch {
    return null;
  }
  return null;
}

function textValue(value) {
  if (typeof value === "string") return value;
  return typeof value?._ === "string" ? value._ : "";
}

function cleanText(html) {
  return convert(html, {
    wordwrap: false,
    selectors: [
      { selector: "a", options: { ignoreHref: true } },
      { selector: "img", format: "skip" },
    ],
  }).trim();
}

function imageUrl(item, articleUrl, html) {
  const groups = item.mediaGroups ?? [];
  const mediaContent = [...(item.mediaContent ?? []), ...groups.flatMap((group) => group["media:content"] ?? [])];
  const mediaThumbnails = [
    ...(item.mediaThumbnail ?? []),
    ...groups.flatMap((group) => group["media:thumbnail"] ?? []),
    ...mediaContent.flatMap((media) => media["media:thumbnail"] ?? []),
  ];
  const candidates = [
    ...mediaContent.map((media) => media.$),
    ...mediaThumbnails.map((media) => media.$),
    item.enclosure,
    ...(item.links ?? []).filter((link) => link.$?.rel === "enclosure").map((link) => link.$),
  ];

  for (const candidate of candidates) {
    if (candidate?.medium && candidate.medium !== "image") continue;
    if (candidate?.type && !candidate.type.startsWith("image/")) continue;

    const url = httpUrl(candidate?.url ?? candidate?.href, articleUrl);
    if (url) return url;
  }

  for (const value of html) {
    const images = DomUtils.findAll((tag) => tag.name === "img", parseDocument(value).children);
    for (const image of images) {
      const url = httpUrl(image.attribs.src, articleUrl);
      if (url) return url;
    }
  }
  return null;
}

function toArticle(item, source, feedUrl) {
  const url = httpUrl(item.link, feedUrl);
  const title = cleanText(textValue(item.title)).replace(/\s+/gu, " ");
  if (!url || !title) return null;

  const html = [item.encodedContent, item.fullContent, item.content, item.summary].map(textValue);
  const excerpt = cleanText(textValue(item.summary) || textValue(item.content));
  const fullText = cleanText(html[0] || html[1]);
  const summary = (excerpt || fullText).replace(/\s+/gu, " ");
  const published = Date.parse(item.isoDate ?? item.pubDate);

  return {
    title,
    summary_en: Array.from(summary).slice(0, 600).join("") || null,
    content_en: fullText && fullText !== excerpt ? fullText : null,
    url,
    image_url: imageUrl(item, url, html),
    source: source.name,
    category: source.category,
    published_at: Number.isFinite(published) ? new Date(published).toISOString() : new Date().toISOString(),
  };
}

async function fetchOgImage(articleUrl) {
  try {
    const response = await fetch(articleUrl, {
      signal: AbortSignal.timeout(4500),
      redirect: "follow",
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml",
      },
    });
    if (!response.ok) return null;
    const contentType = response.headers.get("content-type") ?? "";
    if (!contentType.includes("text/html") && !contentType.includes("application/xhtml")) {
      return null;
    }
    const html = (await response.text()).slice(0, 80_000);
    const metaTags = DomUtils.findAll((tag) => tag.name === "meta", parseDocument(html).children);
    for (const tag of metaTags) {
      const key = (tag.attribs?.property || tag.attribs?.name || "").toLowerCase();
      if (key === "og:image" || key === "og:image:secure_url" || key === "twitter:image" || key === "twitter:image:src") {
        const url = httpUrl(tag.attribs?.content, articleUrl);
        if (url) return url;
      }
    }
  } catch {
    return null;
  }
  return null;
}

async function fetchSource(source, supabase) {
  const counts = { fetched: 0, inserted: 0, skipped: 0, failed: 0 };
  let rows;
  try {
    const response = await fetch(source.url, {
      signal: AbortSignal.timeout(15_000),
      headers: {
        Accept: "application/rss+xml, application/atom+xml, application/xml, text/xml",
        "User-Agent": "my-tech-news/1.0 (RSS reader)",
      },
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);

    const feed = await parser.parseString(await response.text());
    const items = feed.items.slice(0, 10);
    counts.fetched = items.length;
    rows = [];
    const seenUrls = new Set();

    for (const item of items) {
      const article = toArticle(item, source, response.url || source.url);
      if (!article || seenUrls.has(article.url)) {
        counts.skipped++;
        continue;
      }
      seenUrls.add(article.url);
      rows.push(article);
    }

    // Enrich missing thumbnails from article og:image metadata
    await Promise.all(
      rows
        .filter((row) => !row.image_url)
        .map(async (row) => {
          row.image_url = await fetchOgImage(row.url);
        })
    );
  } catch (error) {
    counts.failed = counts.fetched || 1;
    console.warn(`[${source.name}] Feed failed: ${error.message}`);
    return { counts, feedFailed: true, writeFailed: false };
  }

  if (rows.length) {
    try {
      const { data, error } = await supabase
        .from("news_articles")
        .upsert(rows, { onConflict: "url", ignoreDuplicates: true })
        .select("id");
      if (error) throw error;

      counts.inserted = data.length;
      counts.skipped += rows.length - data.length;
    } catch (error) {
      counts.failed = rows.length;
      console.warn(`[${source.name}] Supabase write failed: ${error.message}`);
      return { counts, feedFailed: false, writeFailed: true };
    }
  }

  return { counts, feedFailed: false, writeFailed: false };
}

function printCounts(name, { fetched, inserted, skipped, failed }) {
  console.log(`[${name}] fetched=${fetched} inserted=${inserted} skipped=${skipped} failed=${failed}`);
}

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!supabaseUrl || !serviceRoleKey) {
  console.error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY before running the fetcher.");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
});

const total = { fetched: 0, inserted: 0, skipped: 0, failed: 0 };
let successfulFeeds = 0;
let writeFailed = false;

for (const source of RSS_SOURCES) {
  const result = await fetchSource(source, supabase);
  printCounts(source.name, result.counts);
  for (const key of Object.keys(total)) {
    total[key] += result.counts[key];
  }
  if (!result.feedFailed) successfulFeeds++;
  writeFailed ||= result.writeFailed;
}

printCounts("Total", total);
if (!successfulFeeds || writeFailed) process.exitCode = 1;
