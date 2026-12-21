"use client";

import { ChevronDown, Sparkles } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase-browser";
import type { DailyDigest } from "@/lib/types";

const feedConfigured = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);

export default function DigestBanner({
  initialDigest = null,
}: {
  initialDigest?: DailyDigest | null;
}) {
  const [digest, setDigest] = useState<DailyDigest | null>(initialDigest);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    if (!feedConfigured || initialDigest) return;
    const controller = new AbortController();

    async function loadDigest() {
      try {
        const client = createSupabaseBrowserClient();
        const { data, error } = await client
          .from("daily_digests")
          .select("id,digest_date,headline_mm,items,sent_to_telegram,created_at")
          .order("digest_date", { ascending: false })
          .limit(1)
          .abortSignal(controller.signal)
          .maybeSingle();

        if (!controller.signal.aborted && !error && data) {
          setDigest(data as DailyDigest);
        }
      } catch {
        // Hide banner silently if digest cannot be loaded
      }
    }

    loadDigest();
    return () => controller.abort();
  }, [initialDigest]);

  if (!digest || !Array.isArray(digest.items) || digest.items.length === 0) {
    return null;
  }

  return (
    <section
      aria-label="Daily Top 5 Digest"
      className="mt-6 rounded-2xl border border-lime-300/25 bg-gradient-to-br from-lime-300/[0.08] via-zinc-900/90 to-zinc-900/90"
    >
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
        className="flex w-full items-start justify-between gap-4 p-4 text-left sm:p-5"
      >
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-lime-300">
            <span className="inline-flex items-center gap-1.5">
              <Sparkles aria-hidden="true" size={14} />
              Daily Top 5 Digest
            </span>
            <span aria-hidden="true" className="text-zinc-600">·</span>
            <span className="font-normal text-zinc-400">{digest.digest_date}</span>
          </div>
          <p className="mt-1.5 text-base leading-[1.6] font-semibold text-zinc-100 sm:text-lg">
            {digest.headline_mm}
          </p>
        </div>
        <ChevronDown
          aria-hidden="true"
          size={20}
          className={`mt-1 shrink-0 text-zinc-400 transition-transform ${
            expanded ? "rotate-180" : ""
          }`}
        />
      </button>

      {expanded && (
        <ol className="space-y-2.5 border-t border-zinc-800/80 p-4 sm:p-5">
          {digest.items.map((item, index) => (
            <li key={`${item.article_id}-${index}`}>
              <Link
                href={`/article/${item.article_id}`}
                className="block rounded-xl border border-zinc-800/80 bg-zinc-950/60 p-3.5 transition-colors hover:border-lime-300/40"
              >
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-md bg-lime-300/15 text-xs font-bold text-lime-300">
                    {index + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm leading-[1.65] font-semibold text-zinc-100">
                      {item.title_mm}
                    </p>
                    <p className="mt-1 text-xs leading-[1.75] text-zinc-400">
                      {item.why_it_matters_mm}
                    </p>
                    <p className="mt-1.5 text-[11px] font-medium text-zinc-500">
                      {item.source}
                    </p>
                  </div>
                </div>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
