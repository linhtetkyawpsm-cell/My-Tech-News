# Personal All-in-One Tech News App — Master Blueprint (`PROJECT_PLAN.md`)

> **Instructions for Codex / AI Coding Agent:**
> Read this entire file before writing code. Build strictly **one milestone at a time**. Do **not** implement Phase 2 features until Phase 1 passes `npm run build` and is verified working. Never hardcode secrets or expose `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, or `TELEGRAM_BOT_TOKEN` to client components.

---

## 1. Project Overview

A personal, mobile-first **All-in-One Tech & Electronics News Aggregator (PWA)** that collects up-to-date news across phones, MacBooks/Apple, consumer electronics/gadgets, AI/software, and general tech/dev.

**Core Goals:**
1. Read original **English** tech articles first, then toggle smoothly to **tech-friendly Burmese** (`EN ↔ မြန်မာ`) on demand with database caching.
2. Understand complex tech topics easily (3-bullet summaries + AI tech-term explainers).
3. Quickly record clean sharing videos using a lightweight, clutter-free **Clean View** layout (no heavy video editor needed).
4. Automate daily curation via scheduled GitHub Actions (plus optional Telegram Top 5 morning digest).

---

## 2. Tech Stack

- **Framework:** Next.js (App Router, TypeScript, Tailwind CSS)
- **PWA:** `app/manifest.ts` + icons in `public/` (`icon-192.png`, `icon-512.png`)
- **Typography:** Clean sans-serif with proper Myanmar rendering (`Noto Sans Myanmar` via `next/font/google` paired with `Inter` / system fallback)
- **Database:** Supabase (PostgreSQL)
- **Automation / Cron Jobs:** GitHub Actions running standalone Node.js (`.mjs`) scripts
- **RSS Parsing:** `rss-parser`
- **AI Engine:** Google Gemini API via `@google/genai` (model name configured via `GEMINI_MODEL` env var — do not hardcode an unverified version string)
- **Deployment:** Vercel (connected to GitHub `main` branch)
- **Design Aesthetic:** Modern dark-mode-first UI (`zinc-950` background, `zinc-900` cards, crisp borders, high readability for long-form reading & screen recording)

---

## 3. Environment Variables (`.env.example`)

Create `.env.example` with placeholders only. Store real values in `.env.local`, Vercel Environment Variables, and GitHub Actions Secrets:

```env
# Public (safe for browser via Next.js)
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=

# Server-only (API routes & GitHub Actions — NEVER expose to client)
SUPABASE_SERVICE_ROLE_KEY=
GEMINI_API_KEY=
GEMINI_MODEL=
APP_ACCESS_PIN=

# Phase 2 optional (Telegram daily digest)
TELEGRAM_BOT_TOKEN=
TELEGRAM_CHAT_ID=
```

> **Security Rule for Personal Write Operations & AI Endpoints:**
> - Keep `articles` and `daily_digests` readable via `anon` key (or behind `APP_ACCESS_PIN` if preferred).
> - Never grant `anon` write permissions (`INSERT`/`UPDATE`/`DELETE`) in Supabase RLS.
> - All AI calls (`/api/translate`, `/api/explain-terms`) and personal state mutations (bookmarks, `to_film`, notes, tracked keywords) must go through **Next.js Server Route Handlers (`app/api/**`)** using `SUPABASE_SERVICE_ROLE_KEY`, protected by a lightweight `APP_ACCESS_PIN` HTTP-only session cookie check (optional bypass only during `NODE_ENV === "development"` if `APP_ACCESS_PIN` is unset).

---

## 4. Target Directory Structure

```text
my-tech-news/
├── .github/
│   └── workflows/
│       ├── fetch-news.yml          # Phase 1: runs every 2 hours
│       └── daily-digest.yml        # Phase 2: runs daily at 01:30 UTC (08:00 AM MMT)
├── app/
│   ├── layout.tsx                  # Dark mode theme + Inter & Noto Sans Myanmar fonts
│   ├── globals.css
│   ├── manifest.ts                 # PWA manifest
│   ├── page.tsx                    # Home feed (Category tabs, Search, Digest pin, Cards)
│   ├── article/[id]/page.tsx       # Article detail (EN/MM toggle, Clean View, AI tools, Notes)
│   ├── saved/page.tsx              # Bookmarks & "To-Film" content queue
│   ├── settings/page.tsx           # Phase 2: Tracked Keywords management + PIN unlock
│   └── api/
│       ├── auth/pin/route.ts       # Lightweight PIN login/logout cookie
│       ├── translate/route.ts      # Phase 1: On-demand EN -> MM translation + Supabase cache
│       ├── articles/[id]/route.ts  # Update bookmark, to_film status, personal_note
│       ├── explain-terms/route.ts  # Phase 2: On-demand Tech Terms Explainer + cache
│       └── keywords/route.ts       # Phase 2: CRUD tracked keywords
├── components/
│   ├── FeedClient.tsx              # Category tabs, search bar, tracked filter, article list
│   ├── ArticleCard.tsx             # Card with image, source badge, category, keyword badges
│   ├── ArticleDetailClient.tsx     # EN/MM toggle, Clean View switch, highlightable bullets
│   ├── CleanViewOverlay.tsx        # Clutter-free 9:16-friendly screen-recording view
│   ├── DigestBanner.tsx            # Phase 2: Pinned Daily Top 5 Digest card
│   └── NavHeader.tsx               # Compact sticky mobile-friendly top nav
├── lib/
│   ├── supabase-browser.ts         # Public anon client (read-only)
│   ├── supabase-server.ts          # Service-role client (server-only)
│   ├── gemini.ts                   # Shared Gemini API client & Burmese tech prompts
│   ├── auth.ts                     # PIN session cookie helper
│   ├── sources.ts                  # Shared RSS source definitions (5 categories)
│   └── types.ts                    # Shared TypeScript interfaces
├── public/
│   ├── icon-192.png
│   └── icon-512.png
├── scripts/
│   ├── fetch-news.mjs              # Phase 1: RSS ingestion + image extraction + upsert
│   └── daily-digest.mjs            # Phase 2: Top 5 curation + DB save + Telegram send
├── supabase/
│   └── schema.sql                  # Full Phase 1 + Phase 2 SQL schema
├── .env.example
└── PROJECT_PLAN.md
```

---

## 5. News Categories & RSS Sources

Organize feeds into **5 categories**. Verify each RSS URL during Phase 1 testing (`node scripts/fetch-news.mjs`); if a site changes or blocks its feed, log a warning and continue without crashing the entire run.

| Category Slug | Display Label | Suggested RSS Sources (verify live during setup) |
| :--- | :--- | :--- |
| `mobile` | Mobile & Phones | GSMArena (`https://www.gsmarena.com/rss-news-reviews.php3`), 9to5Google (`https://9to5google.com/feed/`), Android Authority (`https://www.androidauthority.com/feed/`) |
| `apple` | Apple & Mac | 9to5Mac (`https://9to5mac.com/feed/`), MacRumors (`https://feeds.macrumors.com/MacRumors-All`) |
| `gadgets` | Gadgets & Electronics | The Verge (`https://www.theverge.com/rss/index.xml`), Engadget (`https://www.engadget.com/rss.xml`), Tom's Hardware (`https://www.tomshardware.com/feeds/all`) |
| `ai` | AI & Software | TechCrunch AI (`https://techcrunch.com/category/artificial-intelligence/feed/`), VentureBeat AI (`https://venturebeat.com/category/ai/feed/`) |
| `general` | General Tech & Dev | Ars Technica (`https://feeds.arstechnica.com/arstechnica/index`), Wired (`https://www.wired.com/feed/rss`), Hacker News (`https://hnrss.org/frontpage`) |

**Fetcher Requirements (`scripts/fetch-news.mjs`):**
- Fetch latest ~10 items per feed.
- Extract `image_url` using fallback priority: `media:content`, `media:thumbnail`, `enclosure.url`, first `<img src="...">` in `content:encoded` / `content`. Reject invalid/non-http URLs.
- Strip HTML tags cleanly to generate `summary_en` (clean excerpt, up to ~600 chars) and keep `content_en` if RSS includes fuller content.
- Upsert into `news_articles` with `onConflict: 'url'` and `ignoreDuplicates: true`.
- Print clear summary counts per source (fetched / inserted / skipped / failed).

---

## 6. Database Schema (`supabase/schema.sql`)

### Phase 1 Schema (Core + Prepared Nullable Columns)

```sql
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
```

### Phase 2 Schema Additions

```sql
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
```

---

## 7. AI Prompt Rules (`lib/gemini.ts`)

Always return **valid JSON** (use structured output / `responseMimeType: "application/json"` where supported) and validate before caching in Supabase.

### A. Tech-Friendly Burmese Translation + 3-Bullet Summary (`/api/translate`)
- **Input:** `title`, `summary_en` (and `content_en` if available), `source`, `category`.
- **Output JSON:**
  ```json
  {
    "title_mm": "...",
    "summary_mm": "...",
    "bullets_mm": [
      "ဘာဖြစ်တာလဲ: ...",
      "ဘာကြောင့် အရေးကြီးတာလဲ: ...",
      "ဘယ်သူတွေအတွက် သက်ရောက်မှုရှိလဲ: ..."
    ]
  }
  ```
- **Prompt Guidance:** Translate naturally into modern, conversational Burmese as if one tech-savvy friend is explaining the news to another. Do **not** translate literally word-for-word. Keep established technical terms, product names, chip names, and acronyms (e.g., `API`, `LLM`, `GPU`, `NPU`, `OLED`, `Open-source`, `Benchmark`, `iOS`, `MacBook`) in English inline with Burmese sentences. Stick strictly to facts present in the source text—do not invent specs or prices.

### B. Tech Terms Explainer (`/api/explain-terms`)
- **Input:** `title`, `summary_en`, `content_en`.
- **Output JSON:**
  ```json
  {
    "terms": [
      {
        "term": "Exact English term",
        "explanation_mm": "Short, clear 1-2 sentence explanation in plain Burmese with an everyday analogy if helpful."
      }
    ]
  }
  ```
- Extract **3 to 5** technical or niche terms from the article. If the article contains very few complex terms, return fewer rather than padding.

### C. Daily Top 5 Digest (`scripts/daily-digest.mjs`)
- **Input:** Up to 40 most recent articles from the last 24 hours (`id`, `title`, `source`, `category`, `summary_en`, `url`).
- **Selection Goal:** Pick the **5 most important and varied** tech/electronics stories (try to avoid picking 5 stories about the exact same event).
- **Output JSON:** `{ "headline_mm": "...", "items": [ { "article_id": "...", "title_mm": "...", "why_it_matters_mm": "...", "source": "...", "url": "..." } ] }`.

---

## 8. Phased Implementation Plan

### Phase 1 — Core App & Reading Experience (Build First)

- **Milestone 1.1: Project Bootstrap & Supabase Setup**
  - Initialize Next.js (TypeScript, Tailwind CSS, App Router) and install `@supabase/supabase-js`, `rss-parser`, `lucide-react`, `@google/genai`, `zod`.
  - Add `supabase/schema.sql`, `lib/supabase-browser.ts`, `lib/supabase-server.ts`, `lib/types.ts`, `lib/sources.ts`, `.env.example`, and `lib/auth.ts` (lightweight `APP_ACCESS_PIN` cookie helper).
- **Milestone 1.2: RSS Fetcher & GitHub Action**
  - Build `scripts/fetch-news.mjs` covering all 5 categories with thumbnail extraction and deduplicated upsert.
  - Add `.github/workflows/fetch-news.yml` running every 2 hours (`cron: '0 */2 * * *'`) plus `workflow_dispatch`.
  - Test locally and confirm articles appear cleanly in Supabase.
- **Milestone 1.3: Home Feed UI + Search + Category Filters**
  - Build mobile-first dark UI in `app/page.tsx` + `components/FeedClient.tsx` + `components/ArticleCard.tsx`.
  - Horizontal scrollable category chips: `All`, `Mobile & Phones`, `Apple & Mac`, `Gadgets & Electronics`, `AI & Software`, `General Tech & Dev`.
  - Live keyword search across title and summary (case-insensitive).
  - Clean image fallback when an RSS item has no thumbnail.
- **Milestone 1.4: Article Detail + On-Demand `EN ↔ မြန်မာ` Toggle**
  - Build `app/article/[id]/page.tsx` and `app/api/translate/route.ts`.
  - Default view shows **English** (`title` + `summary_en`/`content_en`).
  - Top segmented toggle `[ EN | မြန်မာ ]`:
    - If `title_mm` & `summary_mm` already exist in DB, switch instantly with zero API call.
    - Otherwise call `POST /api/translate`, show clean loading skeleton, save to Supabase, and render Burmese translation + 3-bullet summary.
  - Always include a prominent `Read Original Article` external link.
- **Milestone 1.5: Lightweight Clean View (Screen Record Mode)**
  - Small `Clean View` icon button in the article header.
  - Toggles `components/CleanViewOverlay.tsx`: hides navigation bar, buttons, and footer; renders a crisp, centered, high-contrast 9:16-friendly layout (hero image, large readable headline, current EN or MM text/3 bullets, subtle source tag).
  - Tap a bullet or paragraph to gently highlight it while dimming the others (optional one-click aid for voiceover recording).
  - Single subtle exit button (or tap `ESC` on desktop) to return.
- **Milestone 1.6: Bookmarks & PWA Setup**
  - Wire bookmark button on cards & detail view through `PATCH /api/articles/[id]`.
  - Build `app/saved/page.tsx` to browse bookmarked items.
  - Add `app/manifest.ts`, placeholder icons, dark viewport metadata, and `Noto Sans Myanmar` font config.
  - **Gate:** Run `npm run lint && npm run build`. Verify zero TypeScript or build errors before moving to Phase 2.

---

### Phase 2 — Learning, Efficiency & Content Workflow (Build After Phase 1)

- **Milestone 2.1: AI Tech Terms Explainer**
  - Add `POST /api/explain-terms` using Gemini JSON output and cache into `news_articles.tech_terms_mm`.
  - Add `"Tech စကားလုံးများ ရှင်းပြပါ"` collapsible section on `app/article/[id]/page.tsx`. Show cached terms instantly on repeat visits.
- **Milestone 2.2: Keyword Tracking (Watchlist)**
  - Add `GET/POST/DELETE /api/keywords` and `app/settings/page.tsx` (also houses PIN unlock/lock control).
  - Match article `title` + `summary_en` against `tracked_keywords` (case-insensitive).
  - Show glowing subtle tag badge (e.g., `#MacBook`) on matching cards and add a `Tracked` filter chip on the Home Feed.
- **Milestone 2.3: "To-Film" Content Queue & Quick Personal Notes**
  - Extend `PATCH /api/articles/[id]` to update `film_status` (`none` / `to_film` / `filmed`) and `personal_note`.
  - Add `"Video လုပ်မယ်"` quick toggle button + compact auto-saving/save-button `Personal Note` box at the bottom of the article page.
  - Add tabs on `app/saved/page.tsx`: `Bookmarked` | `To-Film` | `Filmed`.
- **Milestone 2.4: Daily Top 5 Digest (App Banner + Optional Telegram Bot)**
  - Build `scripts/daily-digest.mjs`: queries past 24 hours, calls Gemini to select/summarize top 5 in Burmese, upserts into `daily_digests` by `digest_date` (Asia/Yangon date).
  - If `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID` are set, send a cleanly formatted Telegram message (using HTML or escaped plain text to avoid Markdown parse failures) and set `sent_to_telegram = true`.
  - Add `.github/workflows/daily-digest.yml` scheduled at `cron: '30 1 * * *'` (`01:30 UTC` = `08:00 AM` Yangon time) + `workflow_dispatch`.
  - Render `components/DigestBanner.tsx` pinned at the top of `app/page.tsx` (expandable card showing the 5 items linking to `/article/[id]`).

---

## 9. Verification Checklist

Before declaring any milestone done:
- [ ] `npm run lint` passes with zero errors
- [ ] `npm run build` succeeds cleanly
- [ ] No secret env vars (`SERVICE_ROLE`, `GEMINI_API_KEY`, `TELEGRAM_BOT_TOKEN`) imported in any `"use client"` file
- [ ] Mobile viewport (`390x844`) layout has no horizontal overflow and Burmese text renders cleanly with comfortable line-height
- [ ] Failed RSS feed or missing article image does not crash the feed or UI
- [ ] Repeated clicks on `မြန်မာဘာသာ` or `Tech စကားလုံးများ ရှင်းပြပါ` hit the Supabase cache without calling Gemini again

---

## 10. Non-Goals (Keep Scope Lean)

- Do **not** build a built-in video recorder, audio editor, or caption renderer — `Clean View` is intentionally lightweight for external screen recording.
- Do **not** scrape full paywalled article bodies — rely on RSS content/summaries plus link out to the original publisher.
- Do **not** add complex multi-user auth, comments, or social feeds — this is a fast, personal tool.