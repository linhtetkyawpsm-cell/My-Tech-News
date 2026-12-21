import DigestBanner from "@/components/DigestBanner";
import FeedClient from "@/components/FeedClient";
import type { FeedArticle } from "@/components/ArticleCard";
import { createSupabaseReadClient } from "@/lib/supabase-server";
import type { DailyDigest } from "@/lib/types";
import type { YouTubeVideoItem } from "@/lib/youtube";
import { getYouTubeFeedVideos } from "@/lib/youtube-feed";

export const revalidate = 120;

const ARTICLE_SELECT =
  "id,title,title_mm,summary_en,summary_mm,url,image_url,source,category,published_at,is_bookmarked";

export default async function Home() {
  const supabase = createSupabaseReadClient();

  let initialAiTech: FeedArticle[] | undefined;
  let initialDevices: FeedArticle[] | undefined;
  let initialHasNext = false;
  let initialKeywords: string[] | undefined;
  let initialDigest: DailyDigest | null = null;
  let initialVideos: YouTubeVideoItem[] = [];

  const ytPromise = getYouTubeFeedVideos().catch(() => ({ videos: [] as YouTubeVideoItem[] }));

  if (supabase) {
    try {
      const [aiTechRes, devicesRes, keywordsRes, digestRes, ytRes] = await Promise.all([
        supabase
          .from("news_articles")
          .select(ARTICLE_SELECT)
          .in("category", ["ai", "general"])
          .order("published_at", { ascending: false, nullsFirst: false })
          .order("id", { ascending: false })
          .limit(7),
        supabase
          .from("news_articles")
          .select(ARTICLE_SELECT)
          .in("category", ["mobile", "apple", "gadgets"])
          .order("published_at", { ascending: false, nullsFirst: false })
          .order("id", { ascending: false })
          .limit(7),
        supabase
          .from("tracked_keywords")
          .select("keyword")
          .order("created_at", { ascending: true }),
        supabase
          .from("daily_digests")
          .select("id,digest_date,headline_mm,items,sent_to_telegram,created_at")
          .order("digest_date", { ascending: false })
          .limit(1)
          .maybeSingle(),
        ytPromise,
      ]);

      if (!aiTechRes.error && !devicesRes.error) {
        const aiRows = (aiTechRes.data ?? []) as FeedArticle[];
        const deviceRows = (devicesRes.data ?? []) as FeedArticle[];
        initialAiTech = aiRows.slice(0, 6);
        initialDevices = deviceRows.slice(0, 6);
        initialHasNext = aiRows.length > 6 || deviceRows.length > 6;
      }

      if (!keywordsRes.error && Array.isArray(keywordsRes.data)) {
        initialKeywords = (keywordsRes.data as { keyword?: unknown }[])
          .map((row) => (typeof row.keyword === "string" ? row.keyword : ""))
          .filter(Boolean);
      }

      if (!digestRes.error && digestRes.data) {
        initialDigest = digestRes.data as DailyDigest;
      }

      initialVideos = ytRes.videos;
    } catch {
      const ytRes = await ytPromise;
      initialVideos = ytRes.videos;
    }
  } else {
    const ytRes = await ytPromise;
    initialVideos = ytRes.videos;
  }

  return (
    <main className="mx-auto max-w-7xl px-5 pb-28 sm:px-8 sm:pb-16">
      <DigestBanner initialDigest={initialDigest} />
      <FeedClient
        initialAiTech={initialAiTech}
        initialDevices={initialDevices}
        initialHasNext={initialHasNext}
        initialKeywords={initialKeywords}
        initialVideos={initialVideos}
      />
    </main>
  );
}
