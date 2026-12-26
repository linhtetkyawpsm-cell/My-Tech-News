export interface SubjectVisualAssets {
  subject_name: string | null;
  brand_logo_url: string | null;
  gallery_images: string[];
}

const AGGREGATOR_HOSTS = new Set([
  "news.ycombinator.com",
  "techcrunch.com",
  "theverge.com",
  "wired.com",
  "arstechnica.com",
  "reuters.com",
  "bloomberg.com",
  "engadget.com",
  "cnet.com",
  "gizmodo.com",
  "mashable.com",
  "zdnet.com",
  "9to5mac.com",
  "macrumors.com",
  "androidauthority.com",
  "gsmarena.com",
  "tomshardware.com",
  "venturebeat.com",
  "reddit.com",
  "www.reddit.com",
  "medium.com",
  "substack.com",
  "github.com",
]);

const NOISE_IMAGE_PATTERN =
  /(?:avatar|gravatar|profile|author|icon|favicon|emoji|pixel|tracking|spacer|blank|loader|spinner|badge|button|share|social|doubleclick|googlesyndication|adservice|analytics|1x1|banner-ad|newsletter|subscribe|\.svg(?:\?|$)|\.gif(?:\?|$)|\.ico(?:\?|$))/i;

function normalizeHttpUrl(raw: string | null | undefined, baseUrl?: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.startsWith("data:") || trimmed.startsWith("blob:")) return null;
  try {
    const resolved = baseUrl ? new URL(trimmed, baseUrl) : new URL(trimmed);
    if (resolved.protocol !== "https:" && resolved.protocol !== "http:") return null;
    return resolved.href;
  } catch {
    return null;
  }
}

function cleanDomain(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .split("/")[0]
    ?.trim();
  if (!cleaned || !cleaned.includes(".") || cleaned.includes(" ")) return null;
  return cleaned;
}

async function extractImagesFromArticleHtml(
  articleUrl: string,
  heroImageUrl?: string | null
): Promise<string[]> {
  const seen = new Set<string>();
  const results: string[] = [];

  const pushUnique = (raw: string | null | undefined) => {
    const url = normalizeHttpUrl(raw, articleUrl);
    if (!url || seen.has(url) || NOISE_IMAGE_PATTERN.test(url)) return;
    seen.add(url);
    results.push(url);
  };

  // Start with the article's known hero image first
  pushUnique(heroImageUrl);

  try {
    const res = await fetch(articleUrl, {
      signal: AbortSignal.timeout(7000),
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml",
      },
    });
    if (!res.ok) return results;

    const html = (await res.text()).slice(0, 180_000);

    // 1. Meta og:image & twitter:image
    const metaRegex =
      /<meta[^>]+(?:property|name)=["'](?:og:image|twitter:image)["'][^>]+content=["']([^"']+)["'][^>]*>/gi;
    for (const match of html.matchAll(metaRegex)) {
      pushUnique(match[1]);
    }

    // 2. Real in-article <img> tags (prefer larger images by checking width/height attributes when present)
    const imgRegex = /<img\b[^>]*>/gi;
    for (const match of html.matchAll(imgRegex)) {
      const tag = match[0];
      const wMatch = tag.match(/\bwidth=["']?(\d+)/i);
      const hMatch = tag.match(/\bheight=["']?(\d+)/i);
      if (wMatch && Number(wMatch[1]) < 240) continue;
      if (hMatch && Number(hMatch[1]) < 160) continue;

      const srcMatch =
        tag.match(/\b(?:data-src|data-original|src)=["']([^"']+)["']/i);
      if (srcMatch?.[1]) {
        pushUnique(srcMatch[1]);
      }
      if (results.length >= 6) break;
    }
  } catch {
    // Graceful fallback to whatever we already collected
  }

  return results.slice(0, 5);
}

async function fetchWikipediaSubjectImage(subjectName: string): Promise<string | null> {
  const cleaned = subjectName.trim();
  if (cleaned.length < 2 || cleaned.length > 60) return null;

  try {
    const endpoint = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(
      cleaned
    )}`;
    const res = await fetch(endpoint, {
      signal: AbortSignal.timeout(4500),
      headers: {
        "User-Agent": "MyTechNews/1.0 (https://my-tech-news-kappa.vercel.app)",
        Accept: "application/json",
      },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      type?: string;
      originalimage?: { source?: string; width?: number; height?: number };
      thumbnail?: { source?: string; width?: number; height?: number };
    };
    if (data.type === "disambiguation") return null;

    const candidate = data.originalimage?.source || data.thumbnail?.source;
    const url = normalizeHttpUrl(candidate);
    if (!url || NOISE_IMAGE_PATTERN.test(url)) return null;
    return url;
  } catch {
    return null;
  }
}

export async function gatherSubjectVisualAssets(input: {
  articleUrl: string;
  heroImageUrl?: string | null;
  subjectName?: string | null;
  subjectDomain?: string | null;
}): Promise<SubjectVisualAssets> {
  const subjectName = input.subjectName?.trim() || null;

  // Determine official brand domain (prefer Gemini's identified official domain, else article host if not a news aggregator)
  let brandDomain = cleanDomain(input.subjectDomain);
  if (!brandDomain) {
    try {
      const host = new URL(input.articleUrl).hostname.toLowerCase().replace(/^www\./, "");
      if (!AGGREGATOR_HOSTS.has(host)) {
        brandDomain = host;
      }
    } catch {
      brandDomain = null;
    }
  }

  const brandLogoUrl = brandDomain
    ? `https://www.google.com/s2/favicons?domain=${encodeURIComponent(brandDomain)}&sz=256`
    : null;

  const [galleryImages, wikiImage] = await Promise.all([
    extractImagesFromArticleHtml(input.articleUrl, input.heroImageUrl),
    subjectName ? fetchWikipediaSubjectImage(subjectName) : Promise.resolve(null),
  ]);

  const merged = [...galleryImages];
  if (wikiImage && !merged.includes(wikiImage)) {
    merged.push(wikiImage);
  }

  return {
    subject_name: subjectName,
    brand_logo_url: brandLogoUrl,
    gallery_images: merged.slice(0, 5),
  };
}
