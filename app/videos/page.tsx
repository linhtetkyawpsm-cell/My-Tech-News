import VideosClient from "@/components/VideosClient";
import { getYouTubeFeedVideos } from "@/lib/youtube-feed";

export const revalidate = 300;

export default async function VideosPage() {
  const { videos } = await getYouTubeFeedVideos().catch(() => ({ videos: [] }));

  return (
    <main className="mx-auto max-w-6xl px-5 sm:px-8">
      <VideosClient initialVideos={videos.length > 0 ? videos : undefined} />
    </main>
  );
}
