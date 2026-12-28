import { useState } from "react";
import {
  Copy,
  Lock,
  Moon,
  Play,
  Plus,
  Save,
  Sun,
  Trash2,
} from "lucide-react";
import { WEEKDAYS } from "../../engine/calendar.js";
import type { SupervisionMode } from "../../engine/types.js";
import { useGameStore } from "../../store/gameStore.js";

function bandStyle(band: string, unlocked: boolean): string {
  if (!unlocked) return "bg-hearth text-ink-muted border-ink-muted/20";
  switch (band) {
    case "enthusiastic":
      return "bg-sage/20 text-sage border-sage/35";
    case "willing":
      return "bg-teal/20 text-teal border-teal/35";
    case "reluctant":
      return "bg-ochre/20 text-amber-glow border-ochre/35";
    default:
      return "bg-rose/20 text-rose border-rose/35";
  }
}

export function WeeklyPlanner() {
  const world = useGameStore((s) => s.world);
  const registry = useGameStore((s) => s.registry);
  const selectedDayIndex = useGameStore((s) => s.selectedDayIndex);
  const setSelectedDayIndex = useGameStore((s) => s.setSelectedDayIndex);
  const addBlock = useGameStore((s) => s.addBlock);
  const removeBlock = useGameStore((s) => s.removeBlock);
  const updateBlock = useGameStore((s) => s.updateBlock);
  const copyDayPlan = useGameStore((s) => s.copyDayPlan);
  const saveCurrentTemplate = useGameStore((s) => s.saveCurrentTemplate);
  const applySavedTemplate = useGameStore((s) => s.applySavedTemplate);
  const togglePauseEveryNight = useGameStore((s) => s.togglePauseEveryNight);
  const runOneDay = useGameStore((s) => s.runOneDay);
  const runFullWeek = useGameStore((s) => s.runFullWeek);
  const previewActivity = useGameStore((s) => s.previewActivity);

  const [phase, setPhase] = useState<"day" | "night">("day");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [tplName, setTplName] = useState("");

  if (!world?.run || !registry) return null;
  const run = world.run;
  const dayPlan = run.schedule.days[selectedDayIndex]!;
  const isWeekend = selectedDayIndex >= 5;
  const dayHoursUsed = dayPlan.dayBlocks.reduce(
    (s, b) => s + (registry.activities[b.activityId]?.hours ?? 0),
    0,
  );
  const nightHoursUsed = dayPlan.nightBlocks.reduce(
    (s, b) => s + (registry.activities[b.activityId]?.hours ?? 0),
    0,
  );
  const currentBlocks = phase === "day" ? dayPlan.dayBlocks : dayPlan.nightBlocks;
  const budget = phase === "day" ? registry.tuning.dayHours : registry.tuning.nightHours;
  const used = phase === "day" ? dayHoursUsed : nightHoursUsed;

  const playerSelfActivities = Object.values(registry.activities).filter(
    (a) => a.playerSelfOnly,
  );

  const eligibleActivities = Object.values(registry.activities).filter((act) => {
    if (act.playerSelfOnly) return false;
    if (!act.slotEligibility.includes(phase)) return false;
    if (isWeekend && !act.allowWeekends) return false;
    if (categoryFilter !== "all" && act.category !== categoryFilter) return false;
    return true;
  });

  const categories = [
    "all",
    "training",
    "study",
    "job",
    "rest",
    "outing",
    "bonding",
    "intimate",
    "expedition",
  ];

  return (
    <div className="space-y-4">
      {/* Toolbar: Run controls + Night Pause */}
      <div className="hearth-surface flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:items-center sm:justify-between">
        <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-ink-secondary">
          <input
            id="toggle-pause-every-night"
            type="checkbox"
            checked={world.contentSettings.pauseEveryNight}
            onChange={togglePauseEveryNight}
            className="h-4 w-4 accent-amber-lantern"
          />
          <span>Pause Every Night (Interactive Evening)</span>
        </label>
        <div className="flex flex-wrap gap-2">
          <button
            id="btn-planner-run-day"
            type="button"
            onClick={runOneDay}
            className="tap-target inline-flex items-center gap-1.5 rounded-lg border border-amber-lantern/35 bg-card px-3.5 py-2 text-xs font-semibold text-ink hover:border-amber-lantern"
          >
            <Play className="h-3.5 w-3.5" /> Run 1 Day
          </button>
          <button
            id="btn-planner-run-week"
            type="button"
            onClick={runFullWeek}
            className="tap-target inline-flex items-center gap-1.5 rounded-lg bg-amber-lantern px-4 py-2 text-xs font-semibold text-hearth hover:bg-amber-glow"
          >
            <Play className="h-3.5 w-3.5" /> Run Full Week
          </button>
        </div>
      </div>

      {/* 7-Day Selector Bar (mobile-safe, zero horizontal overflow) */}
      <div className="grid grid-cols-7 gap-1.5">
        {WEEKDAYS.map((wd, idx) => {
          const plan = run.schedule.days[idx]!;
          const dH = plan.dayBlocks.reduce(
            (s, b) => s + (registry.activities[b.activityId]?.hours ?? 0),
            0,
          );
          const nH = plan.nightBlocks.reduce(
            (s, b) => s + (registry.activities[b.activityId]?.hours ?? 0),
            0,
          );
          const active = idx === selectedDayIndex;
          const isCurrentCursor = idx === run.cursor.dayOfWeek;
          return (
            <button
              key={wd}
              type="button"
              onClick={() => setSelectedDayIndex(idx)}
              className={`tap-target flex flex-col items-center justify-center rounded-xl border px-1 py-2 text-center transition ${
                active
                  ? "border-amber-lantern bg-elevated text-ink"
                  : idx >= 5
                    ? "border-amber-lantern/18 bg-card/70 text-ink-secondary hover:border-amber-lantern/40"
                    : "border-amber-lantern/10 bg-card text-ink-secondary hover:border-amber-lantern/35"
              }`}
            >
              <span className="text-[11px] font-semibold">
                {wd}
                {isCurrentCursor ? "•" : ""}
              </span>
              <span className="mt-0.5 tabular-nums text-[10px] text-ink-muted">
                {dH}d/{nH}n
              </span>
            </button>
          );
        })}
      </div>

      {/* Day / Night Phase Switcher + Copy */}
      <div className="hearth-surface space-y-4 rounded-2xl p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setPhase("day")}
              className={`tap-target inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                phase === "day"
                  ? "bg-amber-lantern text-hearth"
                  : "bg-card text-ink-secondary hover:text-ink"
              }`}
            >
              <Sun className="h-3.5 w-3.5" /> Day ({dayHoursUsed}/{registry.tuning.dayHours}h)
            </button>
            <button
              type="button"
              onClick={() => setPhase("night")}
              className={`tap-target inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                phase === "night"
                  ? "bg-amber-lantern text-hearth"
                  : "bg-card text-ink-secondary hover:text-ink"
              }`}
            >
              <Moon className="h-3.5 w-3.5" /> Night ({nightHoursUsed}/{registry.tuning.nightHours}h)
            </button>
          </div>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => copyDayPlan(selectedDayIndex, "weekdays")}
              className="tap-target inline-flex items-center gap-1 rounded-lg border border-amber-lantern/20 bg-card px-2.5 py-1.5 text-[11px] font-medium text-ink-secondary hover:text-ink"
            >
              <Copy className="h-3 w-3" /> → Mon–Fri
            </button>
            <button
              type="button"
              onClick={() => copyDayPlan(selectedDayIndex, "all")}
              className="tap-target inline-flex items-center gap-1 rounded-lg border border-amber-lantern/20 bg-card px-2.5 py-1.5 text-[11px] font-medium text-ink-secondary hover:text-ink"
            >
              <Copy className="h-3 w-3" /> → All 7
            </button>
          </div>
        </div>

        {/* Hour Budget Bar */}
        <div className="space-y-1">
          <div className="h-2 w-full overflow-hidden rounded-full bg-hearth">
            <div
              className="h-full rounded-full bg-amber-lantern transition-all duration-300"
              style={{ width: `${Math.min(100, (used / budget) * 100)}%` }}
            />
          </div>
          <p className="text-[11px] text-ink-muted">
            {budget - used > 0
              ? `${budget - used}h remaining (empty hours automatically become Free Light Rest).`
              : "Block is fully scheduled."}
          </p>
        </div>

        {/* Scheduled Blocks */}
        <div className="space-y-2">
          {currentBlocks.length === 0 && (
            <p className="rounded-xl border border-dashed border-amber-lantern/18 bg-hearth/40 px-4 py-5 text-center text-xs text-ink-muted">
              No activities scheduled yet for {WEEKDAYS[selectedDayIndex]} {phase}. Choose from the library below.
            </p>
          )}
          {currentBlocks.map((block, bIdx) => {
            const act = registry.activities[block.activityId];
            if (!act) return null;
            return (
              <div
                key={`${block.activityId}-${bIdx}`}
                className="hearth-card flex flex-row items-start justify-between gap-2.5 rounded-xl p-3 sm:items-center"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-semibold text-ink">
                      {act.name}
                    </span>
                    <span className="shrink-0 tabular-nums rounded bg-hearth px-1.5 py-0.5 text-[10px] font-semibold text-amber-glow">
                      {act.hours}h
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <select
                      aria-label={`Supervision for ${act.name}`}
                      value={block.supervision}
                      onChange={(e) =>
                        updateBlock(selectedDayIndex, phase, bIdx, {
                          supervision: e.target.value as SupervisionMode,
                        })
                      }
                      className="rounded-md border border-amber-lantern/20 bg-hearth px-2 py-1.5 text-[11px] text-ink"
                    >
                      <option value="player">Coach: Player</option>
                      <option value="assistant" disabled={!run.activeAssistantId}>
                        Coach: Assistant {!run.activeAssistantId ? "(None)" : ""}
                      </option>
                      <option value="unsupervised">Solo / Unsupervised</option>
                    </select>
                    {block.supervision !== "player" && (
                      <select
                        aria-label={`Player self-action during ${act.name}`}
                        value={block.playerSelfActivityId ?? ""}
                        onChange={(e) =>
                          updateBlock(selectedDayIndex, phase, bIdx, {
                            playerSelfActivityId: e.target.value || undefined,
                          })
                        }
                        className="rounded-md border border-amber-lantern/20 bg-hearth px-2 py-1.5 text-[11px] text-ink"
                      >
                        <option value="">Player: Rest / Free</option>
                        {playerSelfActivities.map((pa) => (
                          <option key={pa.id} value={pa.id}>
                            Player: {pa.name}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  aria-label={`Remove ${act.name}`}
                  onClick={() => removeBlock(selectedDayIndex, phase, bIdx)}
                  className="tap-target inline-flex shrink-0 items-center justify-center rounded-lg border border-rose/25 bg-hearth/60 p-2 text-rose hover:bg-rose/15"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            );
          })}
        </div>

        {/* Templates Bar */}
        <div className="flex flex-col gap-2 border-t border-amber-lantern/12 pt-4 sm:flex-row sm:items-center">
          <div className="flex flex-1 gap-2">
            <input
              type="text"
              placeholder="Save week template as…"
              value={tplName}
              onChange={(e) => setTplName(e.target.value)}
              className="tap-target min-w-0 flex-1 rounded-lg border border-amber-lantern/20 bg-hearth px-3 py-1.5 text-xs text-ink placeholder:text-ink-muted"
            />
            <button
              type="button"
              onClick={() => {
                if (!tplName.trim()) return;
                saveCurrentTemplate(tplName, "week", selectedDayIndex);
                setTplName("");
              }}
              className="tap-target inline-flex shrink-0 items-center gap-1 rounded-lg border border-amber-lantern/30 bg-elevated px-3 py-1.5 text-xs font-semibold text-ink hover:border-amber-lantern"
            >
              <Save className="h-3.5 w-3.5" /> Save
            </button>
          </div>
          {world.savedTemplates.length > 0 && (
            <select
              aria-label="Load saved schedule template"
              defaultValue=""
              onChange={(e) => {
                if (e.target.value) {
                  applySavedTemplate(e.target.value, selectedDayIndex);
                  e.target.value = "";
                }
              }}
              className="tap-target rounded-lg border border-amber-lantern/20 bg-hearth px-3 py-1.5 text-xs text-ink"
            >
              <option value="">Load template…</option>
              {world.savedTemplates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.scope})
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Activity Library with Live Willingness & Unlock Badges */}
      <div className="hearth-surface space-y-3 rounded-2xl p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-lg font-semibold text-ink">
            Activity Library ({phase === "day" ? "Day" : "Night"})
          </h2>
          <div className="flex flex-wrap gap-1">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`rounded-md px-2 py-1 text-[11px] font-medium capitalize transition ${
                  categoryFilter === cat
                    ? "bg-amber-lantern text-hearth"
                    : "bg-card text-ink-muted hover:text-ink"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {eligibleActivities.map((act) => {
            const preview = previewActivity(act.id);
            const unlocked = preview?.unlocked ?? true;
            const will = preview?.willingness;
            const bandLabel = !unlocked
              ? "Locked"
              : will
                ? `${will.band} (${Math.round(will.score)})`
                : "Ready";
            const tooltip = !unlocked
              ? "Requires perk, quest, or funds."
              : will?.line ?? act.summary;

            return (
              <button
                key={act.id}
                type="button"
                title={tooltip}
                onClick={() =>
                  addBlock(selectedDayIndex, phase, {
                    activityId: act.id,
                    supervision:
                      act.category === "rest" ? "unsupervised" : "player",
                  })
                }
                className="hearth-card tap-target flex flex-col justify-between gap-2 rounded-xl p-3 text-left transition hover:border-amber-lantern/45 hover:bg-elevated"
              >
                <div className="flex w-full items-start justify-between gap-2">
                  <span className="text-sm font-semibold text-ink">{act.name}</span>
                  <span className="inline-flex shrink-0 items-center gap-1 tabular-nums text-[11px] font-semibold text-amber-glow">
                    <Plus className="h-3 w-3" /> {act.hours}h
                  </span>
                </div>
                <p className="text-[11px] leading-snug text-ink-muted">
                  {act.summary}
                </p>
                <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1">
                  <span
                    className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-semibold capitalize ${bandStyle(
                      will?.band ?? "willing",
                      unlocked,
                    )}`}
                  >
                    {!unlocked && <Lock className="h-2.5 w-2.5" />}
                    {bandLabel}
                  </span>
                  <span className="tabular-nums text-[10px] text-ink-secondary">
                    {act.goldReward > 0 ? `+${act.goldReward}g base` : ""}
                    {act.goldCost > 0 ? `-${act.goldCost}g` : ""}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
