// Sanitizes Gemini Burmese outputs against accidental Thai/Lao/Khmer/foreign script bleed
// (e.g. "မော်เดယ်" with Thai เ+ด -> "မော်ဒယ်", "ဘလ๊อก" -> "block").

const FOREIGN_SCRIPT_RE = /[\u0E00-\u0E7F\u0E80-\u0EFF\u1780-\u17FF\u0900-\u097F]/g;

const KNOWN_BLEED_REPLACEMENTS: Array<[RegExp, string]> = [
  [/မော်\s*เดယ်/gu, "မော်ဒယ်"],
  [/မော်\s*ดယ်/gu, "မော်ဒယ်"],
  [/မော်\s*เ[ดต]ယ်/gu, "မော်ဒယ်"],
  [/ဘလ[\u0E00-\u0E7F]+/gu, "block "],
  [/[\u0E40\u0E41]?[\u0E14\u0E15](?=ယ်|ါ|ီ|ူ|ဲ)/gu, "ဒ"],
];

export function hasForeignScriptLeak(text: string | null | undefined): boolean {
  if (!text) return false;
  return /[\u0E00-\u0E7F\u0E80-\u0EFF\u1780-\u17FF\u0900-\u097F]/.test(text);
}

export function sanitizeBurmeseText(text: string): string {
  let cleaned = text;

  for (const [pattern, replacement] of KNOWN_BLEED_REPLACEMENTS) {
    cleaned = cleaned.replace(pattern, replacement);
  }

  // Strip any remaining stray Thai/Lao/Khmer/Devanagari characters
  cleaned = cleaned.replace(FOREIGN_SCRIPT_RE, "");

  // Normalize accidental double spaces introduced by stripping (preserve newlines)
  cleaned = cleaned.replace(/[ \t]{2,}/g, " ").trim();

  return cleaned;
}

export function sanitizeStringArray(items: string[]): string[] {
  return items.map((item) => sanitizeBurmeseText(item));
}

export const STRICT_BURMESE_SCRIPT_RULE =
  "- CRITICAL SCRIPT RULE: Use ONLY pure Myanmar Unicode (U+1000–U+109F) and standard English ASCII. NEVER mix Thai (เช่น เด, อก), Lao, Khmer, or any other non-Burmese scripts into Burmese words. Write 'မော်ဒယ်' or 'model' (never Thai characters), and keep English tech loanwords like 'block', 'model', 'agent', 'token', 'chip', 'update' cleanly in English or proper Myanmar Unicode.";
