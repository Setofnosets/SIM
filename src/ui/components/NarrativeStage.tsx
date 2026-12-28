import { useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CalendarCheck,
  ChevronDown,
  ChevronUp,
  HeartHandshake,
  Moon,
  Play,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { useGameStore } from "../../store/gameStore.js";
import { resolveCgSrc } from "../../visuals/assetCache.js";
import { RichProse } from "./RichProse.js";

function oddsTone(label: string): string {
  switch (label) {
    case "Near Certain":
      return "bg-sage/20 text-sage border-sage/40";
    case "Favored":
      return "bg-teal/20 text-teal border-teal/40";
    case "Even Odds":
      return "bg-ochre/20 text-amber-glow border-ochre/40";
    case "Risky":
      return "bg-amber-deep/35 text-amber-glow border-amber-lantern/40";
    default:
      return "bg-rose/20 text-rose border-rose/40";
  }
}

export function NarrativeStage() {
  const world = useGameStore((s) => s.world);
  const registry = useGameStore((s) => s.registry);
  const packAssets = useGameStore((s) => s.packAssets);
  const activeSceneFrame = useGameStore((s) => s.activeSceneFrame);
  const advanceSceneAction = useGameStore((s) => s.advanceSceneAction);
  const resumeFromPause = useGameStore((s) => s.resumeFromPause);
  const resolveCurrentRefusal = useGameStore((s) => s.resolveCurrentRefusal);
  const runOneDay = useGameStore((s) => s.runOneDay);
  const runFullWeek = useGameStore((s) => s.runFullWeek);
  const setActiveCenterTab = useGameStore((s) => s.setActiveCenterTab);
  const triggerManualGraduation = useGameStore((s) => s.triggerManualGraduation);

  const [logOpen, setLogOpen] = useState(true);
  const [replacementId, setReplacementId] = useState("core.activity_hearth_rest");
  const [cgZoomed, setCgZoomed] = useState(false);

  if (!world?.run || !registry) return null;
  const run = world.run;
  const charDef = registry.characters[run.trainee.characterId];
  const pause = run.pauseReason;
  const showOdds = world.contentSettings.showExactOdds;

  const recentLogs = [...run.log].slice(-18).reverse();

  return (
    <div className="flex flex-col gap-4">
      {/* Active Story Scene */}
      {activeSceneFrame && activeSceneFrame.kind !== "ended" && (
        <article className="hearth-surface overflow-hidden rounded-2xl">
          {activeSceneFrame.cg && (
            <button
              type="button"
              onClick={() => setCgZoomed((z) => !z)}
              className="block w-full overflow-hidden border-b border-amber-lantern/15"
              title="Click to toggle CG zoom"
            >
              <img
                src={resolveCgSrc(
                  activeSceneFrame.cg,
                  activeSceneFrame.title,
                  packAssets ?? undefined,
                )}
                alt={activeSceneFrame.title}
                className={`w-full object-cover transition-all duration-300 ${
                  cgZoomed ? "max-h-[460px]" : "max-h-52"
                }`}
              />
            </button>
          )}
          <div className="space-y-5 p-5 sm:p-7">
            <header className="flex flex-wrap items-baseline justify-between gap-2 border-b border-amber-lantern/12 pb-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-widest text-amber-glow">
                  {activeSceneFrame.title}
                </p>
                {activeSceneFrame.speaker && (
                  <h2 className="font-display mt-0.5 text-2xl font-semibold text-ink">
                    {activeSceneFrame.speaker}
                  </h2>
                )}
              </div>
              {activeSceneFrame.lastSkillCheckOutcome && (
                <span className="rounded-lg border border-amber-lantern/25 bg-elevated px-2.5 py-1 text-xs font-semibold text-amber-glow">
                  Check:{" "}
                  {activeSceneFrame.lastSkillCheckOutcome.outcome.replace(/_/g, " ")}{" "}
                  ({Math.round(activeSceneFrame.lastSkillCheckOutcome.odds.successProb * 100)}%)
                </span>
              )}
            </header>

            <RichProse text={activeSceneFrame.renderedText} />

            {activeSceneFrame.kind === "narrative" && (
              <div className="flex justify-end pt-2">
                <button
                  id="btn-scene-continue"
                  type="button"
                  onClick={() => advanceSceneAction({ kind: "continue" })}
                  className="tap-target inline-flex items-center gap-2 rounded-xl bg-amber-lantern px-6 py-3 text-sm font-semibold text-hearth transition hover:bg-amber-glow"
                >
                  Continue <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            )}

            {activeSceneFrame.kind === "choice" && activeSceneFrame.choices && (
              <div className="space-y-2.5 pt-2">
                {activeSceneFrame.choices.map((opt) => (
                  <button
                    key={opt.index}
                    id={`btn-scene-choice-${opt.index}`}
                    type="button"
                    disabled={!opt.available}
                    onClick={() =>
                      advanceSceneAction({ kind: "choose", optionIndex: opt.index })
                    }
                    className={`tap-target flex w-full flex-col gap-1.5 rounded-xl border p-4 text-left transition sm:flex-row sm:items-center sm:justify-between ${
                      opt.available
                        ? "border-amber-lantern/25 bg-card hover:border-amber-lantern hover:bg-elevated"
                        : "cursor-not-allowed border-ink-muted/15 bg-hearth/50 opacity-60"
                    }`}
                  >
                    <div className="space-y-0.5">
                      <p className="text-sm font-semibold text-ink">{opt.label}</p>
                      {opt.hint && (
                        <p className="text-xs text-ink-muted">{opt.hint}</p>
                      )}
                      {!opt.available && opt.lockedReason && (
                        <p className="text-xs font-medium text-rose">{opt.lockedReason}</p>
                      )}
                    </div>
                    {opt.skillCheckPreview && (
                      <span
                        className={`inline-flex shrink-0 items-center rounded-md border px-2.5 py-1 text-xs font-semibold tabular-nums ${oddsTone(
                          opt.skillCheckPreview.oddsLabel,
                        )}`}
                      >
                        {opt.skillCheckPreview.oddsLabel}
                        {showOdds &&
                          ` (${Math.round(opt.skillCheckPreview.successProb * 100)}%)`}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>
        </article>
      )}

      {/* Refusal Pause Card (respectful, binary consent-aware) */}
      {!activeSceneFrame && pause?.kind === "refusal" && (
        <section className="hearth-surface space-y-4 rounded-2xl border border-amber-lantern/30 p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <HeartHandshake className="mt-0.5 h-6 w-6 shrink-0 text-amber-lantern" />
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-widest text-amber-glow">
                Boundary &amp; Willingness Pause
              </p>
              <h2 className="font-display text-xl font-semibold text-ink">
                {registry.activities[pause.activityId]?.name ?? pause.activityId} Declined
              </h2>
            </div>
          </div>
          <RichProse text={pause.line} />
          {registry.activities[pause.activityId]?.tags.includes("intimate") && (
            <p className="rounded-lg bg-teal/15 px-3 py-2 text-xs text-teal">
              Respecting this boundary builds Trust (and softens protective walls where relevant).
            </p>
          )}
          <div className="flex flex-col gap-2.5 pt-2 sm:flex-row sm:items-center">
            <button
              id="btn-refusal-rest"
              type="button"
              onClick={() => resolveCurrentRefusal({ kind: "swap_rest" })}
              className="tap-target rounded-xl bg-amber-lantern px-4 py-2.5 text-sm font-semibold text-hearth hover:bg-amber-glow"
            >
              Respect &amp; Swap to Light Rest
            </button>
            <div className="flex flex-1 gap-2">
              <select
                value={replacementId}
                onChange={(e) => setReplacementId(e.target.value)}
                className="tap-target min-w-0 flex-1 rounded-lg border border-amber-lantern/20 bg-hearth px-3 py-2 text-xs text-ink"
              >
                {Object.values(registry.activities)
                  .filter((a) => !a.playerSelfOnly && !a.tags.includes("intimate"))
                  .map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({a.hours}h)
                    </option>
                  ))}
              </select>
              <button
                type="button"
                onClick={() =>
                  resolveCurrentRefusal({ kind: "replace", activityId: replacementId })
                }
                className="tap-target shrink-0 rounded-lg border border-amber-lantern/30 bg-elevated px-3.5 py-2 text-xs font-semibold text-ink hover:border-amber-lantern"
              >
                Replace
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Other Pause Cards */}
      {!activeSceneFrame && pause?.kind === "condition_warning" && (
        <section className="hearth-surface flex flex-col gap-3 rounded-2xl p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-ochre" />
            <div>
              <h2 className="font-display text-lg font-semibold text-ink">
                Condition Warning: {pause.condition} at {Math.round(pause.value)}
              </h2>
              <p className="text-xs text-ink-secondary">
                {charDef?.shortName} is getting worn thin. Consider adjusting the week or resting soon.
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setActiveCenterTab("planner")}
              className="tap-target rounded-lg border border-amber-lantern/30 bg-card px-3.5 py-2 text-xs font-semibold text-ink"
            >
              Edit Plan
            </button>
            <button
              type="button"
              onClick={resumeFromPause}
              className="tap-target rounded-lg bg-amber-lantern px-4 py-2 text-xs font-semibold text-hearth"
            >
              Continue
            </button>
          </div>
        </section>
      )}

      {!activeSceneFrame && pause?.kind === "night_pause" && (
        <section className="hearth-surface flex flex-col gap-3 rounded-2xl p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <Moon className="mt-0.5 h-5 w-5 shrink-0 text-amber-glow" />
            <div>
              <h2 className="font-display text-lg font-semibold text-ink">
                Evening at the Hearth (20:00)
              </h2>
              <p className="text-xs text-ink-secondary">
                Day blocks finished cleanly. Continue scheduled evening routines or adjust tonight in the Planner.
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setActiveCenterTab("planner")}
              className="tap-target rounded-lg border border-amber-lantern/30 bg-card px-3.5 py-2 text-xs font-semibold text-ink"
            >
              Adjust Night
            </button>
            <button
              id="btn-resume-night"
              type="button"
              onClick={resumeFromPause}
              className="tap-target rounded-lg bg-amber-lantern px-4 py-2 text-xs font-semibold text-hearth"
            >
              Run Evening
            </button>
          </div>
        </section>
      )}

      {!activeSceneFrame && pause?.kind === "crisis" && (
        <section className="hearth-surface flex flex-col gap-3 rounded-2xl border border-rose/40 p-5">
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 h-6 w-6 shrink-0 text-rose" />
            <div>
              <h2 className="font-display text-xl font-semibold text-ink">
                Crisis Interruption: {pause.crisisType}
              </h2>
              <p className="text-sm text-ink-secondary">
                Lanternford&apos;s clinic intervened to keep {charDef?.shortName} safe. Review your schedule and add rest blocks before resuming.
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setActiveCenterTab("planner")}
              className="tap-target rounded-lg bg-amber-lantern px-4 py-2 text-xs font-semibold text-hearth"
            >
              Open Planner
            </button>
            <button
              type="button"
              onClick={resumeFromPause}
              className="tap-target rounded-lg border border-amber-lantern/30 bg-card px-4 py-2 text-xs font-semibold text-ink"
            >
              Acknowledge &amp; Resume
            </button>
          </div>
        </section>
      )}

      {!activeSceneFrame && pause?.kind === "graduation_ready" && (
        <section className="hearth-surface flex flex-col gap-3 rounded-2xl p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <Sparkles className="h-6 w-6 text-amber-glow" />
            <div>
              <h2 className="font-display text-lg font-semibold text-ink">
                Horizon Reached — Ready to Graduate
              </h2>
              <p className="text-xs text-ink-secondary">
                {charDef?.name}&apos;s deadline arrived. Conclude training to view the ending and earn rewards.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={triggerManualGraduation}
            className="tap-target rounded-xl bg-amber-lantern px-5 py-2.5 text-sm font-semibold text-hearth"
          >
            View Ending
          </button>
        </section>
      )}

      {/* Idle Stage Prompt */}
      {!activeSceneFrame && (!pause || pause.kind === "week_end") && (
        <section className="hearth-surface space-y-4 rounded-2xl p-6 text-center sm:p-8">
          <CalendarCheck className="mx-auto h-9 w-9 text-amber-lantern" />
          <div className="space-y-1">
            <h2 className="font-display text-2xl font-semibold text-ink">
              {pause?.kind === "week_end"
                ? "Week Wrapped — Ready for Monday"
                : `Guiding ${charDef?.name ?? "Your Trainee"}`}
            </h2>
            <p className="mx-auto max-w-md text-sm text-ink-secondary">
              Plan your 7-day Day/Night routine or jump straight into executing the week. Story scenes, refusals, and warnings pause automatically.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              id="btn-stage-open-planner"
              type="button"
              onClick={() => setActiveCenterTab("planner")}
              className="tap-target rounded-xl border border-amber-lantern/35 bg-elevated px-5 py-2.5 text-sm font-semibold text-ink hover:border-amber-lantern"
            >
              Open Weekly Planner
            </button>
            <button
              id="btn-stage-run-day"
              type="button"
              onClick={runOneDay}
              className="tap-target inline-flex items-center gap-1.5 rounded-xl border border-amber-lantern/35 bg-card px-5 py-2.5 text-sm font-semibold text-ink hover:border-amber-lantern"
            >
              <Play className="h-3.5 w-3.5" /> Run 1 Day
            </button>
            <button
              id="btn-stage-run-week"
              type="button"
              onClick={runFullWeek}
              className="tap-target inline-flex items-center gap-1.5 rounded-xl bg-amber-lantern px-5 py-2.5 text-sm font-semibold text-hearth hover:bg-amber-glow"
            >
              <Play className="h-3.5 w-3.5" /> Run Full Week
            </button>
          </div>
        </section>
      )}

      {/* Collapsible Hearth Chronicle Log */}
      <section className="hearth-card overflow-hidden rounded-xl">
        <button
          type="button"
          onClick={() => setLogOpen((o) => !o)}
          className="tap-target flex w-full items-center justify-between px-4 py-3 text-left text-xs font-semibold uppercase tracking-widest text-ink-muted hover:text-ink"
        >
          <span className="inline-flex items-center gap-2">
            <BookOpen className="h-3.5 w-3.5 text-amber-lantern" />
            Hearth Log ({run.log.length})
          </span>
          {logOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>
        {logOpen && (
          <div className="max-h-64 space-y-1.5 overflow-y-auto border-t border-amber-lantern/10 px-4 py-3">
            {recentLogs.map((entry, idx) => (
              <div
                key={`${entry.day}-${idx}`}
                className="flex gap-2.5 text-xs leading-relaxed"
              >
                <span className="shrink-0 tabular-nums text-ink-muted">
                  D{entry.day}
                </span>
                <span
                  className={
                    entry.category === "economy"
                      ? "text-amber-glow"
                      : entry.category === "hook"
                        ? "text-teal"
                        : entry.category === "milestone"
                          ? "font-medium text-sage"
                          : "text-ink-secondary"
                  }
                >
                  {entry.message}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
