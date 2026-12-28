import { ArrowRight, Flame, Sparkles } from "lucide-react";
import { useGameStore } from "../../store/gameStore.js";

export function TitleScreen() {
  const startCreation = useGameStore((s) => s.startCreation);
  const quickStartDemo = useGameStore((s) => s.quickStartDemo);
  const registry = useGameStore((s) => s.registry);

  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center px-5 py-12">
      <div className="hearth-surface w-full max-w-2xl rounded-3xl px-7 py-10 sm:px-12 sm:py-14">
        <div className="flex flex-col items-center text-center">
          {/* Lanternford amber lamp emblem */}
          <svg
            viewBox="0 0 96 96"
            className="mb-6 h-20 w-20"
            aria-hidden="true"
          >
            <defs>
              <radialGradient id="titleGlow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#f2be6b" stopOpacity="0.55" />
                <stop offset="100%" stopColor="#dfa046" stopOpacity="0" />
              </radialGradient>
            </defs>
            <circle cx="48" cy="48" r="44" fill="url(#titleGlow)" />
            <path
              d="M36 22 H60 L54 32 H42 Z M32 32 H64 L60 66 H36 Z M38 66 H58 L52 74 H44 Z"
              fill="#2a221c"
              stroke="#dfa046"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            <ellipse cx="48" cy="49" rx="10" ry="12" fill="#f0bc68" opacity="0.88" />
            <ellipse cx="48" cy="50" rx="4.5" ry="6" fill="#fff4d6" />
          </svg>

          <h1 className="font-display text-4xl font-semibold tracking-tight text-ink sm:text-5xl">
            Hearth &amp; Horizon
          </h1>

          <p className="font-prose mt-4 max-w-lg text-lg leading-relaxed text-ink-secondary">
            Tend the amber lamps of <em>The Wayfarer&apos;s Hearth</em> in post-war
            Lanternford. Guide adventurers, scholars, and travelers across a
            360-day frontier year—built on warmth, real agency, and trust.
          </p>

          <div className="mt-9 flex w-full max-w-md flex-col gap-3 sm:flex-row">
            <button
              id="btn-create-mentor"
              type="button"
              onClick={startCreation}
              className="tap-target flex flex-1 items-center justify-center gap-2 rounded-xl bg-amber-lantern px-6 py-3.5 text-sm font-semibold text-hearth transition hover:bg-amber-glow"
            >
              Create Your Mentor
              <ArrowRight className="h-4 w-4" />
            </button>

            <button
              id="btn-quick-start"
              type="button"
              onClick={quickStartDemo}
              className="tap-target flex flex-1 items-center justify-center gap-2 rounded-xl border border-amber-lantern/30 bg-elevated px-6 py-3.5 text-sm font-semibold text-ink transition hover:border-amber-lantern/60 hover:bg-card"
            >
              <Flame className="h-4 w-4 text-amber-lantern" />
              Quick Start (Talia)
            </button>
          </div>

          {registry && (
            <div className="mt-10 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 border-t border-amber-lantern/12 pt-6 text-xs text-ink-muted">
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 text-amber-lantern/80" />
                {Object.keys(registry.characters).length} Starter Characters
              </span>
              <span>{Object.keys(registry.skills).length} Derived Skills</span>
              <span>{Object.keys(registry.activities).length} Activities</span>
              <span>{Object.keys(registry.endings).length} Endings</span>
              <span>QuickJS WASM Ready</span>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
