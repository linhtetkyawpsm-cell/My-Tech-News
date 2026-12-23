import "server-only";
import Parser from "rss-parser";
import {
  getYouTubeThumbnail,
  YOUTUBE_CHANNELS,
  type YouTubeVideoItem,
} from "./youtube";

type CustomFeedItem = {
  title?: string;
  link?: string;
  isoDate?: string;
  pubDate?: string;
  videoId?: string;
  mediaGroup?: {
    "media:description"?: string[];
  };
};

const parser = new Parser<Record<string, unknown>, CustomFeedItem>({
  customFields: {
    item: [
      ["yt:videoId", "videoId"],
      ["media:group", "mediaGroup"],
    ],
  },
});

let cachedFeed: { fetchedAt: number; videos: YouTubeVideoItem[] } | null = null;
const CACHE_TTL_MS = 15 * 60 * 1000;
const CONCURRENCY = 18;
const VIDEOS_PER_CHANNEL = 2;

async function fetchChannelVideos(
  channel: (typeof YOUTUBE_CHANNELS)[number]
): Promise<YouTubeVideoItem[]> {
  const feedUrl = `https://www.youtube.com/feeds/videos.xml?channel_id=${channel.id}`;
  try {
    const response = await fetch(feedUrl, {
      signal: AbortSignal.timeout(4500),
      headers: {
        "User-Agent": "MyTechNews/1.0",
      },
    });
    if (!response.ok) return [];
    const xml = await response.text();
    const feed = await parser.parseString(xml);

    const items: YouTubeVideoItem[] = [];
    for (const item of (feed.items ?? []).slice(0, 5)) {
      const videoId = item.videoId?.trim();
      const title = item.title?.trim();
      if (!videoId || !title) continue;

      const nonHashtagText = title.replace(/#\S+/g, "").trim();
      if (nonHashtagText.length < 6) continue;

      if (items.length >= VIDEOS_PER_CHANNEL) break;

      const rawDesc = item.mediaGroup?.["media:description"]?.[0];
      const description =
        typeof rawDesc === "string" && rawDesc.trim()
          ? rawDesc.trim().slice(0, 800)
          : null;

      items.push({
        videoId,
        title,
        channel: channel.name,
        channelId: channel.id,
        category: channel.category,
        country: channel.country,
        publishedAt: item.isoDate ?? item.pubDate ?? null,
        thumbnail: getYouTubeThumbnail(videoId),
        description,
        url: `https://www.youtube.com/watch?v=${videoId}`,
      });
    }
    return items;
  } catch {
    return [];
  }
}

export async function getYouTubeFeedVideos(): Promise<{
  videos: YouTubeVideoItem[];
  cached: boolean;
}> {
  if (cachedFeed && Date.now() - cachedFeed.fetchedAt < CACHE_TTL_MS) {
    return { videos: cachedFeed.videos, cached: true };
  }

  const allItems: YouTubeVideoItem[] = [];
  for (let i = 0; i < YOUTUBE_CHANNELS.length; i += CONCURRENCY) {
    const batch = YOUTUBE_CHANNELS.slice(i, i + CONCURRENCY);
    const batchResults = await Promise.all(batch.map(fetchChannelVideos));
    for (const items of batchResults) {
      allItems.push(...items);
    }
  }

  const seenVideoIds = new Set<string>();
  const videos = allItems
    .filter((v) => {
      if (seenVideoIds.has(v.videoId)) return false;
      seenVideoIds.add(v.videoId);
      return true;
    })
    .sort((a, b) => {
      const ta = a.publishedAt ? Date.parse(a.publishedAt) : 0;
      const tb = b.publishedAt ? Date.parse(b.publishedAt) : 0;
      return tb - ta;
    });

  if (videos.length > 0) {
    cachedFeed = { fetchedAt: Date.now(), videos };
  }

  return { videos, cached: false };
}
