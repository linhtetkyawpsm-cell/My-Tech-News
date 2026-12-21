import { NextResponse } from "next/server";
import { getYouTubeFeedVideos } from "@/lib/youtube-feed";

export async function GET() {
  const result = await getYouTubeFeedVideos();
  return NextResponse.json(result);
}
