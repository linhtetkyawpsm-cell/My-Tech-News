import { NextResponse } from "next/server";
import Parser from "rss-parser";
import {
  getYouTubeThumbnail,
  YOUTUBE_CHANNELS,
  type YouTubeVideoItem,
} from "@/lib/youtube";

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
const CACHE_TTL_MS = 10 * 60 * 1000;

async function fetchChannelVideos(
  channel: (typeof YOUTUBE_CHANNELS)[number]
): Promise<YouTubeVideoItem[]> {
  const feedUrl = `https://www.youtube.com/feeds/videos.xml?channel_id=${channel.id}`;
  try {
    const response = await fetch(feedUrl, {
      signal: AbortSignal.timeout(8000),
      headers: {
        "User-Agent": "MyTechNews/1.0",
      },
    });
    if (!response.ok) return [];
    const xml = await response.text();
    const feed = await parser.parseString(xml);

    const items: YouTubeVideoItem[] = [];
    for (const item of (feed.items ?? []).slice(0, 6)) {
      const videoId = item.videoId?.trim();
      const title = item.title?.trim();
      if (!videoId || !title) continue;

      // Skip hashtag-only spam / AI-slop shorts titles
      const nonHashtagText = title.replace(/#\S+/g, "").trim();
      if (nonHashtagText.length < 6) continue;

      if (items.length >= 4) break;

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

export async function GET() {
  if (cachedFeed && Date.now() - cachedFeed.fetchedAt < CACHE_TTL_MS) {
    return NextResponse.json({ videos: cachedFeed.videos, cached: true });
  }

  const results = await Promise.all(YOUTUBE_CHANNELS.map(fetchChannelVideos));
  const videos = results.flat().sort((a, b) => {
    const ta = a.publishedAt ? Date.parse(a.publishedAt) : 0;
    const tb = b.publishedAt ? Date.parse(b.publishedAt) : 0;
    return tb - ta;
  });

  if (videos.length > 0) {
    cachedFeed = { fetchedAt: Date.now(), videos };
  }

  return NextResponse.json({ videos, cached: false });
}
