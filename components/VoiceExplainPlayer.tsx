"use client";

import { Download, RefreshCw, Volume2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { CreativeAiLoader } from "./LoadingVisuals";

export type NaraVoice = "shoon" | "thazin" | "ko-banyar" | "htet-myat";

const VOICES: { id: NaraVoice; label: string; tag: string }[] = [
  { id: "shoon", label: "Shoon", tag: "F" },
  { id: "thazin", label: "Thazin", tag: "F" },
  { id: "ko-banyar", label: "Ko Banyar", tag: "M" },
  { id: "htet-myat", label: "Htet Myat", tag: "M" },
];

function cleanSpeechText(raw: string): string {
  return raw
    .replace(/^##\s+/gm, "")
    .replace(/[*_`#]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 3200);
}

export default function VoiceExplainPlayer({
  text,
  label = "အသံနဲ့ ရှင်းပြမယ် (Nara Voice)",
  fileName = "tech-news-voice",
  compact = false,
}: {
  text: string;
  label?: string;
  fileName?: string;
  compact?: boolean;
}) {
  const [voice, setVoice] = useState<NaraVoice>("shoon");
  const [audioUrls, setAudioUrls] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement>(null);
  const createdUrlsRef = useRef<string[]>([]);

  useEffect(() => {
    const urls = createdUrlsRef.current;
    return () => {
      for (const u of urls) {
        URL.revokeObjectURL(u);
      }
    };
  }, []);

  const speechText = cleanSpeechText(text);
  const cacheKey = `${voice}:${speechText.slice(0, 120)}:${speechText.length}`;
  const currentAudioUrl = audioUrls[cacheKey] ?? null;

  async function handleGenerate(targetVoice: NaraVoice = voice) {
    if (!speechText || loading) return;
    const key = `${targetVoice}:${speechText.slice(0, 120)}:${speechText.length}`;
    if (audioUrls[key]) {
      setTimeout(() => {
        void audioRef.current?.play().catch(() => {});
      }, 40);
      return;
    }

    setError(null);
    setLoading(true);
    try {
      const response = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: speechText,
          voice: targetVoice,
          normalizeNumbers: true,
        }),
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(payload.error || "Failed to generate voice audio.");
      }

      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      createdUrlsRef.current.push(objectUrl);

      setAudioUrls((prev) => ({ ...prev, [key]: objectUrl }));
      setTimeout(() => {
        void audioRef.current?.play().catch(() => {});
      }, 60);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Voice generation failed.");
    } finally {
      setLoading(false);
    }
  }

  if (!speechText) return null;

  return (
    <div
      className={`rounded-2xl border border-lime-300/25 bg-gradient-to-br from-lime-300/[0.06] via-zinc-900/90 to-zinc-950 ${
        compact ? "p-3.5" : "p-4 sm:p-5"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="inline-flex items-center gap-2 text-xs font-bold text-lime-300 sm:text-sm">
          <span className="grid size-7 place-items-center rounded-lg border border-lime-300/30 bg-lime-300/10">
            <Volume2 aria-hidden="true" size={15} />
          </span>
          <span>{label}</span>
        </div>

        {/* 4 Nara Mini v1 Voices */}
        <div role="group" aria-label="Select voice" className="flex flex-wrap gap-1">
          {VOICES.map((v) => (
            <button
              key={v.id}
              type="button"
              disabled={loading}
              aria-pressed={voice === v.id}
              onClick={() => setVoice(v.id)}
              className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-all ${
                voice === v.id
                  ? "border-lime-300 bg-lime-300 text-zinc-950"
                  : "border-zinc-800 bg-zinc-950/70 text-zinc-300 hover:border-zinc-600"
              }`}
            >
              {v.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-3.5">
        {loading ? (
          <CreativeAiLoader
            compact
            title={`Nara Voice (${VOICES.find((v) => v.id === voice)?.label}) ဖြင့် အသံဖိုင် ဖန်တီးနေပါသည်...`}
            subtitle="မြန်မာ & English စကားလုံးများကို 24kHz audio အဖြစ် ပြောင်းနေပါသည်"
          />
        ) : currentAudioUrl ? (
          <div className="space-y-2.5">
            <audio
              ref={audioRef}
              key={currentAudioUrl}
              src={currentAudioUrl}
              controls
              className="h-10 w-full rounded-xl"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] text-zinc-400">
                Voice:{" "}
                <strong className="text-zinc-200">
                  {VOICES.find((v) => v.id === voice)?.label}
                </strong>{" "}
                · Powered by{" "}
                <a
                  href="https://naraaudio.app"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline hover:text-lime-300"
                >
                  Nara Mini v1
                </a>
              </span>

              <div className="flex items-center gap-1.5">
                <a
                  href={currentAudioUrl}
                  download={`${fileName}-${voice}.wav`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-lime-300/40 bg-lime-300/15 px-3 py-1.5 text-xs font-semibold text-lime-200 transition-colors hover:bg-lime-300/25"
                >
                  <Download aria-hidden="true" size={13} />
                  Download WAV
                </a>
                <button
                  type="button"
                  onClick={() => void handleGenerate(voice)}
                  className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-zinc-300 hover:border-lime-300 hover:text-lime-300"
                >
                  <RefreshCw aria-hidden="true" size={12} />
                  Regenerate
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => void handleGenerate(voice)}
              className="inline-flex items-center gap-2 rounded-xl bg-lime-300 px-4 py-2.5 text-xs font-bold text-zinc-950 transition-colors hover:bg-lime-200 active:scale-[0.98] sm:text-sm"
            >
              <Volume2 aria-hidden="true" size={15} />
              အသံဖိုင်ထုတ်ပြီး နားထောင်မယ်
            </button>
            <span className="text-[11px] text-zinc-500">
              Nara Mini v1 (MM + EN · WAV Download)
            </span>
          </div>
        )}

        {error && (
          <p role="alert" className="mt-2.5 text-xs text-amber-300">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
