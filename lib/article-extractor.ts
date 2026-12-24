import "server-only";
import { DomUtils, parseDocument } from "htmlparser2";
import type { ChildNode, Element } from "domhandler";

const BLOCKED_TAGS = new Set([
  "script",
  "style",
  "noscript",
  "iframe",
  "svg",
  "nav",
  "header",
  "footer",
  "aside",
  "form",
  "button",
  "input",
  "select",
  "textarea",
  "figure",
  "figcaption",
  "menu",
  "dialog",
]);

function isSafePublicUrl(raw: string): URL | null {
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    if (url.username || url.password) return null;

    const host = url.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host.endsWith(".local") ||
      host.endsWith(".internal") ||
      host === "127.0.0.1" ||
      host === "::1" ||
      host === "0.0.0.0" ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
      /^169\.254\./.test(host)
    ) {
      return null;
    }

    return url;
  } catch {
    return null;
  }
}

function stripNoise(nodes: ChildNode[]): void {
  for (let i = nodes.length - 1; i >= 0; i--) {
    const node = nodes[i];
    if (node.type === "tag" || node.type === "script" || node.type === "style") {
      const el = node as Element;
      const tag = el.name.toLowerCase();
      const cls = `${el.attribs?.class ?? ""} ${el.attribs?.id ?? ""}`.toLowerCase();
      const isNoisyClass =
        /\b(newsletter|subscribe|promo|advert|ad-slot|sidebar|related|comments|share-bar|social-share|cookie|popup|modal|author-bio|breadcrumb|recommended|most-popular|trending)\b/.test(
          cls
        );

      if (BLOCKED_TAGS.has(tag) || isNoisyClass) {
        nodes.splice(i, 1);
        continue;
      }

      if (el.children?.length) {
        stripNoise(el.children);
      }
    }
  }
}

function extractParagraphsFromElement(root: Element): string[] {
  const blocks = DomUtils.findAll(
    (el) =>
      el.name === "p" ||
      el.name === "h2" ||
      el.name === "h3" ||
      el.name === "blockquote" ||
      el.name === "li",
    [root]
  );

  const lines: string[] = [];
  const seen = new Set<string>();

  for (const el of blocks) {
    const text = DomUtils.textContent(el).replace(/\s+/gu, " ").trim();
    const isHeading = el.name === "h2" || el.name === "h3";

    if (isHeading && text.length < 8) continue;
    if (!isHeading && text.length < 30) continue;
    if (
      /^(sign up|subscribe|read more|follow us|advertisement|copyright|all rights reserved|share this|comments|related articles)/i.test(
        text
      )
    ) {
      continue;
    }
    if (seen.has(text)) continue;
    seen.add(text);
    lines.push(isHeading ? `## ${text}` : text);
  }

  return lines;
}

async function fetchViaDirectHtml(safeUrl: URL): Promise<string | null> {
  try {
    const response = await fetch(safeUrl.href, {
      signal: AbortSignal.timeout(10_000),
      redirect: "follow",
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml",
        "Accept-Language": "en-US,en;q=0.9",
      },
    });

    if (!response.ok) return null;

    const contentType = response.headers.get("content-type") ?? "";
    if (!contentType.includes("text/html") && !contentType.includes("application/xhtml")) {
      return null;
    }

    const html = (await response.text()).slice(0, 1_800_000);
    const doc = parseDocument(html);
    stripNoise(doc.children);

    const candidates = DomUtils.findAll((el) => {
      const tag = el.name.toLowerCase();
      if (tag === "article" || tag === "main") return true;
      if (el.attribs?.role === "main") return true;
      const cls = `${el.attribs?.class ?? ""} ${el.attribs?.id ?? ""}`.toLowerCase();
      return /\b(article-body|post-content|entry-content|story-body|article-content|content-body)\b/.test(
        cls
      );
    }, doc.children);

    let bestLines: string[] = [];
    let bestLength = 0;

    for (const candidate of candidates) {
      const lines = extractParagraphsFromElement(candidate);
      const totalLength = lines.reduce((sum, line) => sum + line.length, 0);
      if (totalLength > bestLength) {
        bestLength = totalLength;
        bestLines = lines;
      }
    }

    if (bestLength < 600) {
      const body = DomUtils.findOne((el) => el.name.toLowerCase() === "body", doc.children);
      if (body) {
        const bodyLines = extractParagraphsFromElement(body);
        const bodyLength = bodyLines.reduce((sum, line) => sum + line.length, 0);
        if (bodyLength > bestLength) {
          bestLines = bodyLines;
          bestLength = bodyLength;
        }
      }
    }

    if (bestLines.length === 0) return null;
    return bestLines.join("\n\n").slice(0, 28_000);
  } catch {
    return null;
  }
}

async function fetchViaJinaReader(safeUrl: URL): Promise<string | null> {
  try {
    const response = await fetch(`https://r.jina.ai/${safeUrl.href}`, {
      signal: AbortSignal.timeout(12_000),
      headers: {
        Accept: "text/plain",
        "X-Return-Format": "text",
      },
    });
    if (!response.ok) return null;

    const raw = await response.text();
    // Strip Jina header block (Title: / URL Source: / Markdown Content:)
    const markerIndex = raw.indexOf("Markdown Content:");
    const body = (markerIndex >= 0 ? raw.slice(markerIndex + "Markdown Content:".length) : raw)
      .replace(/!\[[^\]]*\]\([^)]+\)/g, "") // remove markdown images
      .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1") // unwrap links to plain text
      .replace(/^#{1,6}\s+/gm, "## ")
      .replace(/\r/g, "");

    const paragraphs = body
      .split(/\n{2,}/)
      .map((p) => p.replace(/\s+/gu, " ").trim())
      .filter((p) => {
        if (p.startsWith("## ")) return p.length >= 8;
        if (p.length < 40) return false;
        if (/^(cookie|sign in|subscribe|advertisement|privacy policy|terms of service|skip to)/i.test(p)) {
          return false;
        }
        return true;
      });

    if (paragraphs.length === 0) return null;
    return paragraphs.join("\n\n").slice(0, 28_000);
  } catch {
    return null;
  }
}

const BOT_BLOCK_PATTERNS = [
  /blocked by network security/i,
  /log in to your reddit account/i,
  /file a ticket/i,
  /verify you are (a )?human/i,
  /enable javascript and cookies/i,
  /please enable cookies/i,
  /checking your browser before accessing/i,
  /attention required!?\s*\|?\s*cloudflare/i,
  /just a moment\.\.\./i,
  /access to this page has been denied/i,
  /you have been blocked/i,
  /unusual traffic from your computer/i,
];

export function isBlockedPageText(text: string | null | undefined): boolean {
  if (!text) return false;
  const sample = text.slice(0, 1500);
  // Real long articles might mention "Cloudflare" or "blocked" in news, so only flag short block pages
  // or pages with explicit anti-bot / login-wall phrases
  if (sample.length < 1200) {
    return BOT_BLOCK_PATTERNS.some((re) => re.test(sample));
  }
  return (
    /blocked by network security/i.test(sample) ||
    /log in to your reddit account/i.test(sample) ||
    /verify you are (a )?human/i.test(sample) ||
    /checking your browser before accessing/i.test(sample)
  );
}

export async function fetchFullArticleText(rawUrl: string): Promise<string | null> {
  const safeUrl = isSafePublicUrl(rawUrl);
  if (!safeUrl) return null;

  const rawDirect = await fetchViaDirectHtml(safeUrl);
  const direct = rawDirect && !isBlockedPageText(rawDirect) ? rawDirect : null;
  if (direct && direct.length >= 1200) {
    return direct;
  }

  const rawReader = await fetchViaJinaReader(safeUrl);
  const reader = rawReader && !isBlockedPageText(rawReader) ? rawReader : null;
  if (reader && reader.length > (direct?.length ?? 0)) {
    return reader;
  }

  return direct || reader || null;
}
