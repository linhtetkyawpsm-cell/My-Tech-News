export type NewsCategory = "mobile" | "apple" | "gadgets" | "ai" | "general";
export type FilmStatus = "none" | "to_film" | "filmed";

export interface NewsArticle {
  id: string;
  title: string;
  summary_en: string | null;
  content_en: string | null;
  url: string;
  image_url: string | null;
  source: string;
  category: NewsCategory;
  published_at: string | null;
  created_at: string | null;
  title_mm: string | null;
  summary_mm: string | null;
  bullets_mm: string[] | null;
  translated_at: string | null;
  is_bookmarked: boolean;
  film_status: FilmStatus;
  personal_note: string | null;
  tech_terms_mm: { term: string; explanation_mm: string }[] | null;
}

export interface TrackedKeyword {
  id: string;
  keyword: string;
  created_at: string | null;
}

export interface DailyDigestItem {
  article_id: string;
  title_mm: string;
  why_it_matters_mm: string;
  source: string;
  url: string;
}

export interface DailyDigest {
  id: string;
  digest_date: string;
  headline_mm: string;
  items: DailyDigestItem[];
  sent_to_telegram: boolean;
  created_at: string | null;
}
