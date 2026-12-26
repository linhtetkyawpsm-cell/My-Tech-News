export type EverydayCategory = "phone" | "safety" | "ai_life" | "home_life";

export const EVERYDAY_CATEGORY_LABELS: Record<EverydayCategory | "all", string> = {
  all: "အားလုံး (All)",
  phone: "ဖုန်း & Apps",
  safety: "လုံခြုံရေး & Scam",
  ai_life: "နေ့စဉ်သုံး AI",
  home_life: "Wi-Fi & နေ့စဉ်ဘဝ",
};

export interface EverydayTipItem {
  id: string;
  title: string;
  summary_en: string | null;
  url: string;
  image_url: string | null;
  source: string;
  category: EverydayCategory;
  published_at: string | null;
}

export interface EverydayGuideResult {
  headline_mm: string;
  why_it_matters_mm: string;
  steps_mm: string[];
  pro_tip_mm: string;
  share_post_mm: string;
  hashtags: string[];
}
