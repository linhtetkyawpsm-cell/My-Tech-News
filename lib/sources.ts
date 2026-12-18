import type { NewsCategory } from "./types";

export const RSS_SOURCES = [
  { name: "GSMArena", category: "mobile", url: "https://www.gsmarena.com/rss-news-reviews.php3" },
  { name: "9to5Google", category: "mobile", url: "https://9to5google.com/feed/" },
  { name: "Android Authority", category: "mobile", url: "https://www.androidauthority.com/feed/" },
  { name: "9to5Mac", category: "apple", url: "https://9to5mac.com/feed/" },
  { name: "MacRumors", category: "apple", url: "https://feeds.macrumors.com/MacRumors-All" },
  { name: "The Verge", category: "gadgets", url: "https://www.theverge.com/rss/index.xml" },
  { name: "Engadget", category: "gadgets", url: "https://www.engadget.com/rss.xml" },
  { name: "Tom's Hardware", category: "gadgets", url: "https://www.tomshardware.com/feeds/all" },
  { name: "TechCrunch AI", category: "ai", url: "https://techcrunch.com/category/artificial-intelligence/feed/" },
  { name: "VentureBeat AI", category: "ai", url: "https://venturebeat.com/category/ai/feed/" },
  { name: "Ars Technica", category: "general", url: "https://feeds.arstechnica.com/arstechnica/index" },
  { name: "Wired", category: "general", url: "https://www.wired.com/feed/rss" },
  { name: "Hacker News", category: "general", url: "https://hnrss.org/frontpage" },
] as const satisfies readonly { name: string; category: NewsCategory; url: string }[];
