"use client";

import { Hash, KeyRound, Lock, Plus, Settings, Trash2, Unlock } from "lucide-react";
import { useEffect, useState } from "react";
import type { TrackedKeyword } from "@/lib/types";

export default function SettingsClient() {
  const [unlocked, setUnlocked] = useState(false);
  const [pinConfigured, setPinConfigured] = useState(false);
  const [pinInput, setPinInput] = useState("");
  const [pinBusy, setPinBusy] = useState(false);
  const [pinMessage, setPinMessage] = useState<string | null>(null);

  const [keywords, setKeywords] = useState<TrackedKeyword[]>([]);
  const [loadingKeywords, setLoadingKeywords] = useState(true);
  const [newKeyword, setNewKeyword] = useState("");
  const [keywordBusy, setKeywordBusy] = useState(false);
  const [keywordError, setKeywordError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [pinRes, kwRes] = await Promise.all([
          fetch("/api/auth/pin"),
          fetch("/api/keywords"),
        ]);

        if (!active) return;

        if (pinRes.ok) {
          const pinData = (await pinRes.json()) as {
            unlocked?: boolean;
            pinConfigured?: boolean;
          };
          setUnlocked(Boolean(pinData.unlocked));
          setPinConfigured(Boolean(pinData.pinConfigured));
        }

        if (kwRes.ok) {
          const kwData = (await kwRes.json()) as { keywords?: TrackedKeyword[] };
          setKeywords(kwData.keywords ?? []);
        }
      } finally {
        if (active) setLoadingKeywords(false);
      }
    }

    load();
    return () => {
      active = false;
    };
  }, []);

  async function handleUnlock(event: React.FormEvent) {
    event.preventDefault();
    if (!pinInput.trim() || pinBusy) return;
    setPinBusy(true);
    setPinMessage(null);
    try {
      const response = await fetch("/api/auth/pin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin: pinInput.trim() }),
      });
      const payload = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setPinMessage(payload.error || "Invalid PIN.");
        return;
      }
      setUnlocked(true);
      setPinInput("");
      setPinMessage("Unlocked for 7 days.");
    } catch {
      setPinMessage("Failed to verify PIN.");
    } finally {
      setPinBusy(false);
    }
  }

  async function handleLock() {
    if (pinBusy) return;
    setPinBusy(true);
    setPinMessage(null);
    try {
      await fetch("/api/auth/pin", { method: "DELETE" });
      setUnlocked(false);
      setPinMessage("Session locked.");
    } finally {
      setPinBusy(false);
    }
  }

  async function handleAddKeyword(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = newKeyword.trim();
    if (!trimmed || keywordBusy) return;

    setKeywordBusy(true);
    setKeywordError(null);
    try {
      const response = await fetch("/api/keywords", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ keyword: trimmed }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
        keyword?: TrackedKeyword;
      };

      if (!response.ok) {
        setKeywordError(payload.error || "Failed to add keyword.");
        return;
      }

      if (payload.keyword) {
        setKeywords((prev) => [...prev, payload.keyword!]);
      }
      setNewKeyword("");
    } catch {
      setKeywordError("Failed to add keyword.");
    } finally {
      setKeywordBusy(false);
    }
  }

  async function handleDeleteKeyword(id: string) {
    if (keywordBusy) return;
    setKeywordBusy(true);
    setKeywordError(null);
    try {
      const response = await fetch(`/api/keywords?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      const payload = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setKeywordError(payload.error || "Failed to remove keyword.");
        return;
      }
      setKeywords((prev) => prev.filter((item) => item.id !== id));
    } catch {
      setKeywordError("Failed to remove keyword.");
    } finally {
      setKeywordBusy(false);
    }
  }

  return (
    <section className="mx-auto max-w-2xl pt-6 pb-28 sm:pt-12 sm:pb-16">
      <div className="mb-8 flex items-center gap-3">
        <span className="grid size-10 place-items-center rounded-xl border border-lime-300/25 bg-lime-300/10 text-lime-300">
          <Settings aria-hidden="true" size={20} />
        </span>
        <div>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Settings</h1>
          <p className="text-sm text-zinc-400">PIN access & tracked keyword watchlist</p>
        </div>
      </div>

      <div className="space-y-6">
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <KeyRound aria-hidden="true" size={18} className="text-lime-300" />
              <h2 className="text-lg font-semibold">Personal Access PIN</h2>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${
                unlocked
                  ? "border border-lime-300/30 bg-lime-300/10 text-lime-300"
                  : "border border-zinc-700 bg-zinc-800 text-zinc-300"
              }`}
            >
              {unlocked ? (
                <>
                  <Unlock aria-hidden="true" size={13} /> Unlocked
                </>
              ) : (
                <>
                  <Lock aria-hidden="true" size={13} /> Locked
                </>
              )}
            </span>
          </div>

          <p className="mt-2 text-sm text-zinc-400">
            Required in production for AI translations, tech term explainers, bookmarks, notes, and keyword edits.
          </p>

          {!pinConfigured ? (
            <p className="mt-4 rounded-xl border border-zinc-800 bg-zinc-950/60 px-4 py-3 text-sm text-zinc-300">
              <code className="text-lime-300">APP_ACCESS_PIN</code> is not set. Local development bypasses PIN checks automatically.
            </p>
          ) : unlocked ? (
            <div className="mt-4">
              <button
                type="button"
                onClick={handleLock}
                disabled={pinBusy}
                className="inline-flex items-center gap-2 rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-2.5 text-sm font-medium text-zinc-200 transition-colors hover:border-zinc-500 disabled:opacity-50"
              >
                <Lock aria-hidden="true" size={15} />
                Lock Session
              </button>
            </div>
          ) : (
            <form onSubmit={handleUnlock} className="mt-4 flex flex-col gap-2.5 sm:flex-row">
              <label htmlFor="pin-input" className="sr-only">
                Access PIN
              </label>
              <input
                id="pin-input"
                type="password"
                inputMode="numeric"
                value={pinInput}
                onChange={(event) => setPinInput(event.target.value)}
                placeholder="Enter PIN"
                className="h-11 flex-1 rounded-xl border border-zinc-800 bg-zinc-950 px-4 text-sm outline-none placeholder:text-zinc-500 focus:border-lime-300/75"
              />
              <button
                type="submit"
                disabled={pinBusy || !pinInput.trim()}
                className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-lime-300 px-5 text-sm font-semibold text-zinc-950 transition-colors hover:bg-lime-200 disabled:opacity-50"
              >
                <Unlock aria-hidden="true" size={15} />
                Unlock
              </button>
            </form>
          )}

          {pinMessage && (
            <p role="status" className="mt-3 text-sm text-zinc-300">
              {pinMessage}
            </p>
          )}
        </div>

        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5 sm:p-6">
          <div className="flex items-center gap-2.5">
            <Hash aria-hidden="true" size={18} className="text-lime-300" />
            <h2 className="text-lg font-semibold">Tracked Keywords</h2>
          </div>
          <p className="mt-2 text-sm text-zinc-400">
            Articles matching these keywords get highlighted badges and appear in the Tracked feed filter.
          </p>

          <form onSubmit={handleAddKeyword} className="mt-4 flex flex-col gap-2.5 sm:flex-row">
            <label htmlFor="keyword-input" className="sr-only">
              Add tracked keyword
            </label>
            <input
              id="keyword-input"
              type="text"
              maxLength={50}
              value={newKeyword}
              onChange={(event) => setNewKeyword(event.target.value)}
              placeholder="e.g., iPhone, MacBook, Gemini, Nvidia"
              className="h-11 flex-1 rounded-xl border border-zinc-800 bg-zinc-950 px-4 text-sm outline-none placeholder:text-zinc-500 focus:border-lime-300/75"
            />
            <button
              type="submit"
              disabled={keywordBusy || !newKeyword.trim()}
              className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-lime-300 px-4 text-sm font-semibold text-zinc-950 transition-colors hover:bg-lime-200 disabled:opacity-50"
            >
              <Plus aria-hidden="true" size={16} />
              Add
            </button>
          </form>

          {keywordError && (
            <p role="alert" className="mt-3 text-sm text-amber-200">
              {keywordError}
            </p>
          )}

          <div className="mt-5">
            {loadingKeywords ? (
              <div className="h-10 rounded-xl bg-zinc-800/70 motion-safe:animate-pulse" />
            ) : keywords.length === 0 ? (
              <p className="text-sm text-zinc-400">No tracked keywords yet.</p>
            ) : (
              <ul className="flex flex-wrap gap-2">
                {keywords.map((item) => (
                  <li
                    key={item.id}
                    className="inline-flex items-center gap-2 rounded-full border border-lime-300/30 bg-lime-300/10 py-1.5 pr-2 pl-3.5 text-sm font-medium text-lime-200"
                  >
                    <span>#{item.keyword}</span>
                    <button
                      type="button"
                      onClick={() => handleDeleteKeyword(item.id)}
                      disabled={keywordBusy}
                      aria-label={`Remove ${item.keyword}`}
                      className="grid size-6 place-items-center rounded-full text-lime-300/75 transition-colors hover:bg-lime-300/20 hover:text-lime-100 disabled:opacity-40"
                    >
                      <Trash2 aria-hidden="true" size={13} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
