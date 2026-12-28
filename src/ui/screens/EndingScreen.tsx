import { ArrowRight, Award, Coins, Sparkles, Star } from "lucide-react";
import { useGameStore } from "../../store/gameStore.js";
import { resolveCgSrc } from "../../visuals/assetCache.js";
import { RichProse } from "../components/RichProse.js";

export function EndingScreen() {
  const pendingEnding = useGameStore((s) => s.pendingEnding);
  const packAssets = useGameStore((s) => s.packAssets);
  const advanceEndingScene = useGameStore((s) => s.advanceEndingScene);
  const returnToHubFromEnding = useGameStore((s) => s.returnToHubFromEnding);

  if (!pendingEnding) return null;
  const { ending, frame, commit } = pendingEnding;

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl items-center justify-center px-4 py-10">
      <article className="hearth-surface w-full overflow-hidden rounded-3xl">
        <img
          src={resolveCgSrc(
            ending.postRun.unlockPortrait ?? frame.cg ?? "lanternford_bridge",
            ending.title,
            packAssets ?? undefined,
          )}
          alt={ending.title}
          className="h-52 w-full border-b border-amber-lantern/18 object-cover sm:h-64"
        />
        <div className="space-y-6 p-6 sm:p-9">
          <header className="space-y-1 text-center">
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-amber-glow">
              <Sparkles className="h-3.5 w-3.5" />
              {ending.tier.replace(/_/g, " ")} · Priority {ending.priority}
            </p>
            <h1 className="font-display text-3xl font-semibold text-ink sm:text-4xl">
              {ending.title}
            </h1>
          </header>

          {!commit && frame.kind !== "ended" && (
            <>
              <RichProse text={frame.renderedText} />
              <div className="flex justify-center pt-2">
                <button
                  id="btn-ending-continue"
                  type="button"
                  onClick={() => advanceEndingScene({ kind: "continue" })}
                  className="tap-target inline-flex items-center gap-2 rounded-xl bg-amber-lantern px-6 py-3 text-sm font-semibold text-hearth hover:bg-amber-glow"
                >
                  Continue to Summary <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </>
          )}

          {commit && (
            <div className="space-y-5">
              <div className="grid grid-cols-3 gap-3 text-center tabular-nums">
                <div className="hearth-card rounded-xl p-3.5">
                  <Coins className="mx-auto mb-1 h-5 w-5 text-amber-glow" />
                  <p className="text-lg font-semibold text-ink">+{commit.rewardGold}g</p>
                  <p className="text-[11px] text-ink-muted">Gold Grant</p>
                </div>
                <div className="hearth-card rounded-xl p-3.5">
                  <Award className="mx-auto mb-1 h-5 w-5 text-sage" />
                  <p className="text-lg font-semibold text-ink">+{commit.rewardSkillPts} SP</p>
                  <p className="text-[11px] text-ink-muted">Trainer SP</p>
                </div>
                <div className="hearth-card rounded-xl p-3.5">
                  <Star className="mx-auto mb-1 h-5 w-5 text-teal" />
                  <p className="text-lg font-semibold text-ink">+{commit.rewardRenown}</p>
                  <p className="text-[11px] text-ink-muted">Renown</p>
                </div>
              </div>

              <div className="hearth-card rounded-xl p-4 text-sm text-ink-secondary">
                <strong className="text-ink">{commit.npcRecord.name}</strong> is now settled in Lanternford as{" "}
                <strong className="text-amber-glow">
                  {commit.npcRecord.romanceActive
                    ? "an ongoing romantic partner & assistant"
                    : commit.npcRecord.postRunStatus.replace("_", " ")}
                </strong>{" "}
                ({commit.npcRecord.weeklyWageGold}g/wk assistant contract).
              </div>

              <div className="flex justify-center">
                <button
                  id="btn-ending-return-hub"
                  type="button"
                  onClick={returnToHubFromEnding}
                  className="tap-target inline-flex items-center gap-2 rounded-xl bg-amber-lantern px-7 py-3 text-sm font-semibold text-hearth hover:bg-amber-glow"
                >
                  Return to Sanctuary Hub <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </article>
    </main>
  );
}
