import type { NewsCategory } from "./types";

export const CATEGORY_LABELS: Record<NewsCategory | "all", string> = {
  all: "All",
  mobile: "Mobile & Phones",
  apple: "Apple & Mac",
  gadgets: "Gadgets & Electronics",
  ai: "AI & Software",
  general: "General Tech & Dev",
};

const dateFormat = new Intl.DateTimeFormat("en", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

export function formatArticleDate(value: string | null) {
  if (!value) return null;
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return null;
  return {
    iso: date.toISOString(),
    label: dateFormat.format(date),
  };
}

export function httpUrl(value: string | null) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol) && !url.username && !url.password
      ? url.href
      : null;
  } catch {
    return null;
  }
}

export function matchTrackedKeywords(
  article: { title: string; summary_en: string | null },
  keywords: string[]
): string[] {
  if (keywords.length === 0) return [];
  const haystack = `${article.title} ${article.summary_en ?? ""}`.toLowerCase();
  return keywords.filter((keyword) => {
    const trimmed = keyword.trim().toLowerCase();
    return trimmed.length > 0 && haystack.includes(trimmed);
  });
}

export function cleanDisplaySummary(
  summary: string | null,
  source: string
): string | null {
  if (!summary) return null;

  // Format Hacker News raw RSS metadata ("Article URL: ... Points: 43 # Comments: 10") cleanly
  if (source === "Hacker News" && summary.includes("Article URL:")) {
    const urlMatch = summary.match(/Article URL:\s*(https?:\/\/[^\s]+)/i);
    const pointsMatch = summary.match(/Points:\s*(\d+)/i);
    const commentsMatch = summary.match(/Comments:\s*(\d+)/i);

    const parts: string[] = [];
    if (urlMatch?.[1]) {
      try {
        const host = new URL(urlMatch[1]).hostname.replace(/^www\./, "");
        parts.push(host);
      } catch {
        // ignore
      }
    }
    if (pointsMatch?.[1]) parts.push(`${pointsMatch[1]} points`);
    if (commentsMatch?.[1]) parts.push(`${commentsMatch[1]} comments`);
    if (parts.length > 0) {
      return `Trending on Hacker News · ${parts.join(" · ")}`;
    }
  }

  return summary;
}
