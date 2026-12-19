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
        /\b(newsletter|subscribe|promo|advert|ad-slot|sidebar|related|comments|share-bar|social-share|cookie|popup|modal|author-bio|breadcrumb|recommended)\b/.test(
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
  const paragraphs = DomUtils.findAll(
    (el) => el.name === "p" || el.name === "h2" || el.name === "h3" || el.name === "li",
    [root]
  );

  const lines: string[] = [];
  const seen = new Set<string>();

  for (const el of paragraphs) {
    const text = DomUtils.textContent(el)
      .replace(/\s+/gu, " ")
      .trim();

    if (text.length < 35 && el.name === "p") continue;
    if (text.length < 15) continue;
    if (/^(sign up|subscribe|read more|follow us|advertisement|copyright|all rights reserved)/i.test(text)) {
      continue;
    }
    if (seen.has(text)) continue;
    seen.add(text);
    lines.push(text);
  }

  return lines;
}

export async function fetchFullArticleText(rawUrl: string): Promise<string | null> {
  const safeUrl = isSafePublicUrl(rawUrl);
  if (!safeUrl) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12_000);

  try {
    const response = await fetch(safeUrl.href, {
      signal: controller.signal,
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

    const html = (await response.text()).slice(0, 1_500_000);
    const doc = parseDocument(html);
    stripNoise(doc.children);

    const candidates = DomUtils.findAll((el) => {
      const tag = el.name.toLowerCase();
      if (tag === "article" || tag === "main") return true;
      if (el.attribs?.role === "main") return true;
      const cls = `${el.attribs?.class ?? ""} ${el.attribs?.id ?? ""}`.toLowerCase();
      return /\b(article-body|post-content|entry-content|story-body|article-content)\b/.test(cls);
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

    if (bestLength < 400) {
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

    return bestLines.join("\n\n").slice(0, 18_000);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
