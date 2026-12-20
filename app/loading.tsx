import { NeuralSignalBars, OrbitalBrandSpinner } from "@/components/LoadingVisuals";

export default function Loading() {
  return (
    <main className="mx-auto flex min-h-[65dvh] max-w-6xl flex-col items-center justify-center px-5 py-16">
      <OrbitalBrandSpinner size="lg" />

      <div className="mt-6 flex items-center gap-2.5">
        <NeuralSignalBars />
        <p className="text-sm font-semibold tracking-tight text-zinc-200">
          Loading Tech News...
        </p>
      </div>

      <div
        aria-hidden="true"
        className="mt-4 h-1 w-44 overflow-hidden rounded-full bg-zinc-800"
      >
        <div className="animate-beam h-full w-2/5 rounded-full bg-gradient-to-r from-transparent via-lime-300 to-transparent shadow-[0_0_12px_rgba(190,242,100,0.85)]" />
      </div>
    </main>
  );
}
