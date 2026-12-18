create extension if not exists pgcrypto;

create table if not exists news_articles (
  id uuid default gen_random_uuid() primary key,
  title text not null,
  summary_en text,
  content_en text,
  url text unique not null,
  image_url text,
  source text not null,
  category text not null check (category in ('mobile', 'apple', 'gadgets', 'ai', 'general')),
  published_at timestamp with time zone default now(),
  created_at timestamp with time zone default now(),

  -- Phase 1: On-demand Burmese translation cache
  title_mm text,
  summary_mm text,
  bullets_mm jsonb,                 -- ["bullet 1", "bullet 2", "bullet 3"]
  translated_at timestamp with time zone,

  -- Phase 1: Bookmarks (Phase 2 adds 'to_film' / 'filmed' queue use)
  is_bookmarked boolean not null default false,

  -- Phase 2 fields
  film_status text not null default 'none' check (film_status in ('none', 'to_film', 'filmed')),
  personal_note text,
  tech_terms_mm jsonb               -- [{ "term": "NPU", "explanation_mm": "..." }]
);

create index if not exists idx_news_published_at on news_articles (published_at desc);
create index if not exists idx_news_category on news_articles (category);
create index if not exists idx_news_bookmarked on news_articles (is_bookmarked) where is_bookmarked = true;
create index if not exists idx_news_film_status on news_articles (film_status) where film_status <> 'none';

alter table news_articles enable row level security;

drop policy if exists "Allow public read news_articles" on news_articles;
create policy "Allow public read news_articles"
on news_articles for select
to anon
using (true);


create table if not exists daily_digests (
  id uuid default gen_random_uuid() primary key,
  digest_date date unique not null,
  headline_mm text not null,
  items jsonb not null,             -- [{ "article_id": "uuid", "title_mm": "...", "why_it_matters_mm": "...", "source": "...", "url": "..." }]
  sent_to_telegram boolean not null default false,
  created_at timestamp with time zone default now()
);

create table if not exists tracked_keywords (
  id uuid default gen_random_uuid() primary key,
  keyword text unique not null,
  created_at timestamp with time zone default now()
);

alter table daily_digests enable row level security;
alter table tracked_keywords enable row level security;

drop policy if exists "Allow public read daily_digests" on daily_digests;
create policy "Allow public read daily_digests"
on daily_digests for select
to anon
using (true);

drop policy if exists "Allow public read tracked_keywords" on tracked_keywords;
create policy "Allow public read tracked_keywords"
on tracked_keywords for select
to anon
using (true);

-- Optional starter keywords
insert into tracked_keywords (keyword)
values ('iPhone'), ('MacBook'), ('Gemini'), ('Nvidia')
on conflict (keyword) do nothing;

-- Explicit Data API privileges for Supabase projects with restricted defaults.
revoke insert, update, delete, truncate on news_articles, daily_digests, tracked_keywords from anon;
grant select on news_articles, daily_digests, tracked_keywords to anon;
grant select, insert, update, delete on news_articles, daily_digests, tracked_keywords to service_role;
