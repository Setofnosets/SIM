import {
  Award,
  CheckCircle2,
  Gift,
  Home,
  Sparkles,
  UserCheck,
  Users,
} from "lucide-react";
import {
  canManuallyGraduate,
  computeEffectiveCap,
  resolveAssistant,
} from "../../engine/index.js";
import { BASE_ATTRIBUTE_IDS } from "../../engine/types.js";
import { useGameStore } from "../../store/gameStore.js";

const FACILITIES = [
  { id: "training_yard", label: "Training Yard", perk: "+10/tier str/agi/vit/martial cap" },
  { id: "library", label: "Ley-Lit Library", perk: "+10/tier int/arc/scholarship cap" },
  { id: "workshop", label: "Alchemy Workshop", perk: "+10/tier alchemy/crafting/healing cap" },
  { id: "guest_quarters", label: "Guest Quarters", perk: "+20%/tier sleep exhaustion recovery" },
  { id: "bathhouse", label: "Hearth Bathhouse", perk: "Stronger bath & rest stress relief" },
  { id: "parlor", label: "Parlor & Stage", perk: "+10/tier cha/etiquette/performance cap" },
  { id: "kitchen", label: "Kitchen & Pantry", perk: "Lower upkeep & warmer mood drift" },
];

export function InspectorPane() {
  const world = useGameStore((s) => s.world);
  const registry = useGameStore((s) => s.registry);
  const activeInspectorTab = useGameStore((s) => s.activeInspectorTab);
  const setActiveInspectorTab = useGameStore((s) => s.setActiveInspectorTab);
  const giveGiftItem = useGameStore((s) => s.giveGiftItem);
  const buyFacilityUpgrade = useGameStore((s) => s.buyFacilityUpgrade);
  const unlockTrainerPerk = useGameStore((s) => s.unlockTrainerPerk);
  const changeAssistant = useGameStore((s) => s.changeAssistant);
  const launchMilestoneScene = useGameStore((s) => s.launchMilestoneScene);
  const triggerManualGraduation = useGameStore((s) => s.triggerManualGraduation);

  if (!world?.run || !registry) return null;
  const run = world.run;
  const trainee = run.trainee;
  const charDef = registry.characters[trainee.characterId];
  if (!charDef) return null;

  const assistant = resolveAssistant(world, registry, run.activeAssistantId);
  const daysInRun = world.absoluteDay - run.startDay + 1;
  const gradElig = canManuallyGraduate(world, registry);

  const canSwapAssistant =
    run.cursor.dayOfWeek === 0 &&
    run.cursor.phase === "day" &&
    run.cursor.blockIndex === 0 &&
    run.cursor.hoursElapsedInPhase === 0;

  const milestoneSceneForChar =
    charDef.id === "core.talia_redbrier"
      ? { id: "core.scene_talia_silver_trial", label: "Attempt Silver Courier Trial" }
      : charDef.id === "core.vespera_ashbloom"
        ? { id: "core.scene_vespera_charter_review", label: "Face Charter Review Board" }
        : charDef.id === "core.seren_vale"
          ? { id: "core.scene_seren_freedom_climax", label: "Resolve Lord Drell's Pursuit" }
          : null;

  const availableAssistants = [
    ...Object.values(registry.assistants).map((a) => ({
      id: a.id,
      label: `${a.name} (${a.weeklyWageGold}g/wk)`,
    })),
    ...Object.values(world.npcs)
      .filter((n) => n.postRunStatus === "assistant_available")
      .map((n) => ({
        id: n.characterId,
        label: `${n.name} — Past Trainee (${n.weeklyWageGold}g/wk)`,
      })),
  ];

  return (
    <div className="flex flex-col gap-3 p-4">
      {/* Tabs */}
      <div className="grid grid-cols-3 gap-1 rounded-xl bg-hearth/80 p-1">
        {(
          [
            { id: "stats", label: "Sheet" },
            { id: "hearth", label: "Hearth" },
            { id: "mentor", label: "Mentor" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveInspectorTab(tab.id)}
            className={`tap-target rounded-lg px-2 py-2 text-xs font-semibold transition ${
              activeInspectorTab === tab.id
                ? "bg-elevated text-amber-glow"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* SHEET TAB */}
      {activeInspectorTab === "stats" && (
        <div className="space-y-4">
          <section className="hearth-card space-y-2.5 rounded-xl p-3.5">
            <h2 className="text-[11px] font-semibold uppercase tracking-widest text-ink-muted">
              Base Attributes (7)
            </h2>
            <div className="space-y-2">
              {BASE_ATTRIBUTE_IDS.map((attr) => {
                const val = trainee.attributes[attr];
                const cap = computeEffectiveCap(
                  trainee,
                  charDef,
                  attr,
                  world,
                  assistant,
                  registry,
                );
                const pct = Math.min(100, (val / Math.max(1, cap)) * 100);
                return (
                  <div key={attr} className="space-y-0.5">
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold uppercase tracking-wide text-ink-secondary">
                        {attr}
                      </span>
                      <span className="tabular-nums text-ink">
                        {Math.round(val)}
                        <span className="text-ink-muted">/{cap}</span>
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-hearth">
                      <div
                        className="h-full rounded-full bg-amber-lantern transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="hearth-card space-y-2.5 rounded-xl p-3.5">
            <h2 className="text-[11px] font-semibold uppercase tracking-widest text-ink-muted">
              Derived Skills ({Object.keys(registry.skills).length})
            </h2>
            <div className="space-y-2">
              {Object.values(registry.skills).map((skill) => {
                const val = trainee.skills[skill.id] ?? 0;
                const cap = computeEffectiveCap(
                  trainee,
                  charDef,
                  skill.id,
                  world,
                  assistant,
                  registry,
                );
                const pct = Math.min(100, (val / Math.max(1, cap)) * 100);
                return (
                  <div key={skill.id} className="space-y-0.5" title={skill.description}>
                    <div className="flex justify-between text-xs">
                      <span className="text-ink-secondary">{skill.name}</span>
                      <span className="tabular-nums text-ink">
                        {Math.round(val)}
                        <span className="text-ink-muted">/{cap}</span>
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-hearth">
                      <div
                        className="h-full rounded-full bg-teal transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* HEARTH & HORIZON TAB */}
      {activeInspectorTab === "hearth" && (
        <div className="space-y-4">
          <section className="hearth-card space-y-3 rounded-xl p-3.5">
            <h2 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-ink-muted">
              <Sparkles className="h-3.5 w-3.5 text-amber-lantern" /> Horizon &amp; Milestones
            </h2>
            <p className="tabular-nums text-xs text-ink-secondary">
              Day <strong className="text-ink">{daysInRun}</strong> · Minimum baseline:{" "}
              <strong className="text-ink">{charDef.graduation.minDay}d</strong>
              {charDef.graduation.softDeadlineDay
                ? ` · Target: ${charDef.graduation.softDeadlineDay}d`
                : ""}
            </p>
            <div className="space-y-1.5">
              {charDef.graduation.milestones.map((m) => {
                const done =
                  trainee.completedMilestones.includes(m.id) ||
                  world.flags.includes(m.id);
                return (
                  <div
                    key={m.id}
                    className={`flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs ${
                      done ? "bg-sage/15 text-sage" : "bg-hearth/60 text-ink-secondary"
                    }`}
                  >
                    <CheckCircle2 className={`h-3.5 w-3.5 shrink-0 ${done ? "text-sage" : "text-ink-muted"}`} />
                    <span>{m.label}</span>
                  </div>
                );
              })}
            </div>
            {milestoneSceneForChar && (
              <button
                id="btn-launch-milestone"
                type="button"
                onClick={() => launchMilestoneScene(milestoneSceneForChar.id)}
                className="tap-target w-full rounded-lg border border-amber-lantern/35 bg-elevated px-3 py-2 text-xs font-semibold text-amber-glow hover:border-amber-lantern"
              >
                {milestoneSceneForChar.label}
              </button>
            )}
            <button
              id="btn-inspector-graduate"
              type="button"
              disabled={!gradElig.allowed}
              onClick={triggerManualGraduation}
              title={gradElig.reason ?? "Conclude training and view ending"}
              className={`tap-target w-full rounded-lg px-3 py-2 text-xs font-semibold transition ${
                gradElig.allowed
                  ? "bg-amber-lantern text-hearth hover:bg-amber-glow"
                  : "cursor-not-allowed bg-hearth/60 text-ink-muted"
              }`}
            >
              {gradElig.allowed ? "Conclude Training" : `Locked: ${gradElig.reason}`}
            </button>
          </section>

          <section className="hearth-card space-y-2.5 rounded-xl p-3.5">
            <h2 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-ink-muted">
              <Gift className="h-3.5 w-3.5 text-rose" /> Gift Shop
            </h2>
            <div className="space-y-2">
              {Object.values(registry.items).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  disabled={world.player.gold < item.priceGold}
                  onClick={() => giveGiftItem(item.id)}
                  className="tap-target flex w-full items-center justify-between gap-2 rounded-lg border border-amber-lantern/12 bg-hearth/55 px-3 py-2 text-left transition hover:border-amber-lantern/40 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-ink">{item.name}</p>
                    <p className="truncate text-[10px] text-ink-muted">{item.description}</p>
                  </div>
                  <span className="shrink-0 tabular-nums text-xs font-semibold text-amber-glow">
                    {item.priceGold}g
                  </span>
                </button>
              ))}
            </div>
          </section>

          <section className="hearth-card space-y-2.5 rounded-xl p-3.5">
            <h2 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-ink-muted">
              <Home className="h-3.5 w-3.5 text-sage" /> Sanctuary Upgrades
            </h2>
            <div className="space-y-2">
              {FACILITIES.map((f) => {
                const tier = world.sanctuaryUpgrades[f.id] ?? 0;
                const cost = registry.tuning.upgradeCosts[tier];
                return (
                  <div
                    key={f.id}
                    className="flex items-center justify-between gap-2 rounded-lg bg-hearth/55 px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-ink">
                        {f.label}{" "}
                        <span className="text-amber-glow">T{tier}/3</span>
                      </p>
                      <p className="text-[10px] text-ink-muted">{f.perk}</p>
                    </div>
                    {tier < 3 && cost !== undefined ? (
                      <button
                        type="button"
                        disabled={world.player.gold < cost}
                        onClick={() => buyFacilityUpgrade(f.id)}
                        className="tap-target shrink-0 rounded-md border border-amber-lantern/30 bg-elevated px-2.5 py-1 text-[11px] font-semibold tabular-nums text-ink hover:border-amber-lantern disabled:opacity-45"
                      >
                        {cost}g
                      </button>
                    ) : (
                      <span className="text-[10px] font-semibold text-sage">MAX</span>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* MENTOR & STAFF TAB */}
      {activeInspectorTab === "mentor" && (
        <div className="space-y-4">
          <section className="hearth-card space-y-2.5 rounded-xl p-3.5">
            <h2 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-ink-muted">
              <Users className="h-3.5 w-3.5 text-amber-lantern" /> Lead Assistant
            </h2>
            <select
              disabled={!canSwapAssistant}
              value={run.activeAssistantId ?? ""}
              onChange={(e) => changeAssistant(e.target.value || null)}
              className="tap-target w-full rounded-lg border border-amber-lantern/20 bg-hearth px-3 py-2 text-xs text-ink disabled:opacity-60"
            >
              <option value="">None (Solo Mentor)</option>
              {availableAssistants.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.label}
                </option>
              ))}
            </select>
            {!canSwapAssistant && (
              <p className="text-[10px] text-ink-muted">
                Assistant swaps unlock every Monday morning before starting the week.
              </p>
            )}
            {assistant && (
              <p className="text-xs text-ink-secondary">
                {assistant.name} ({assistant.source.replace("_", " ")}) · Perks:{" "}
                {assistant.perks.map((p) => registry.perks[p]?.name ?? p).join(", ") || "None"}
              </p>
            )}
          </section>

          <section className="hearth-card space-y-2 rounded-xl p-3.5">
            <h2 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-ink-muted">
              <UserCheck className="h-3.5 w-3.5 text-teal" /> {world.player.name}
            </h2>
            <div className="grid grid-cols-2 gap-2 text-xs tabular-nums">
              <div className="rounded bg-hearth/60 px-2.5 py-1.5">
                Mentorship: <strong className="text-ink">{Math.round(world.player.mentorship)}</strong>
              </div>
              <div className="rounded bg-hearth/60 px-2.5 py-1.5">
                Skill Points: <strong className="text-amber-glow">{world.player.skillPoints} SP</strong>
              </div>
            </div>
          </section>

          <section className="hearth-card space-y-2 rounded-xl p-3.5">
            <h2 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-ink-muted">
              <Award className="h-3.5 w-3.5 text-amber-lantern" /> Trainer Perks
            </h2>
            <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
              {Object.values(registry.perks).map((perk) => {
                const owned = world.player.perks.includes(perk.id);
                return (
                  <div
                    key={perk.id}
                    className={`flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 ${
                      owned ? "bg-sage/12" : "bg-hearth/55"
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-ink">{perk.name}</p>
                      <p className="text-[10px] leading-snug text-ink-muted">
                        {perk.description}
                      </p>
                    </div>
                    {owned ? (
                      <span className="shrink-0 text-[10px] font-semibold text-sage">Owned</span>
                    ) : (
                      <button
                        type="button"
                        disabled={world.player.skillPoints < perk.costSp}
                        onClick={() => unlockTrainerPerk(perk.id)}
                        className="tap-target shrink-0 rounded bg-elevated px-2 py-1 text-[10px] font-semibold tabular-nums text-amber-glow disabled:opacity-40"
                      >
                        {perk.costSp} SP
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
