import { useState } from "react";
import { Award, BookMarked, Coins, FolderOpen, Home, Package, ShieldAlert, Star, Users } from "lucide-react";
import { canRecruitCharacter } from "../../engine/index.js";
import { useGameStore } from "../../store/gameStore.js";
import { resolvePortraitSrc } from "../../visuals/assetCache.js";

export function SanctuaryHub() {
  const world = useGameStore((s) => s.world);
  const registry = useGameStore((s) => s.registry);
  const chronicle = useGameStore((s) => s.chronicle);
  const packAssets = useGameStore((s) => s.packAssets);
  const noticeBanner = useGameStore((s) => s.noticeBanner);
  const recruitTrainee = useGameStore((s) => s.recruitTrainee);
  const acknowledgeContentWarnings = useGameStore((s) => s.acknowledgeContentWarnings);
  const unlockTrainerPerk = useGameStore((s) => s.unlockTrainerPerk);
  const buyFacilityUpgrade = useGameStore((s) => s.buyFacilityUpgrade);
  const setSaveModalOpen = useGameStore((s) => s.setSaveModalOpen);
  const setModModalOpen = useGameStore((s) => s.setModModalOpen);

  const [tab, setTab] = useState<"recruit" | "perks" | "upgrades" | "chronicle">("recruit");
  const [selectedAssistantId, setSelectedAssistantId] = useState<string>("core.asst_bram");

  if (!world || !registry) return null;

  const assistants = [
    ...Object.values(registry.assistants).map((a) => ({
      id: a.id,
      name: a.name,
      sub: `Specialist · ${a.weeklyWageGold}g/wk`,
    })),
    ...Object.values(world.npcs)
      .filter((n) => n.postRunStatus === "assistant_available")
      .map((n) => ({
        id: n.characterId,
        name: n.name,
        sub: `Past Trainee · ${n.weeklyWageGold}g/wk${n.romanceActive ? " · Partner" : ""}`,
      })),
  ];

  return (
    <main className="mx-auto min-h-screen max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      <header className="hearth-surface flex flex-col gap-4 rounded-2xl p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-amber-glow">
            Lanternford · Year {world.yearPC} PC
          </p>
          <h1 className="font-display text-3xl font-semibold text-ink">
            {world.player.sanctuaryName}
          </h1>
          <p className="text-sm text-ink-secondary">Mentor: {world.player.name}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 tabular-nums text-sm">
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-hearth px-3.5 py-2 text-amber-glow">
            <Coins className="h-4 w-4" /> {world.player.gold}g
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-hearth px-3.5 py-2 text-ink">
            <Star className="h-4 w-4 text-teal" /> Renown {world.player.renown}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-hearth px-3.5 py-2 text-sage">
            <Award className="h-4 w-4" /> {world.player.skillPoints} SP
          </span>
          <button
            type="button"
            onClick={() => setSaveModalOpen(true)}
            className="tap-target inline-flex items-center gap-1.5 rounded-lg border border-amber-lantern/25 bg-elevated px-3 py-2 text-xs font-semibold text-ink hover:border-amber-lantern"
          >
            <FolderOpen className="h-3.5 w-3.5 text-amber-lantern" /> Saves
          </button>
          <button
            type="button"
            onClick={() => setModModalOpen(true)}
            className="tap-target inline-flex items-center gap-1.5 rounded-lg border border-amber-lantern/25 bg-elevated px-3 py-2 text-xs font-semibold text-ink hover:border-amber-lantern"
          >
            <Package className="h-3.5 w-3.5 text-teal" /> Mods
          </button>
        </div>
      </header>

      {noticeBanner && (
        <div className="rounded-xl border border-amber-lantern/25 bg-card px-4 py-3 text-sm text-ink-secondary">
          {noticeBanner.text}
        </div>
      )}

      <nav className="flex flex-wrap gap-2">
        {(
          [
            { id: "recruit", label: "Welcome a Trainee", icon: Users },
            { id: "perks", label: "Trainer Perks", icon: Award },
            { id: "upgrades", label: "Sanctuary Rooms", icon: Home },
            { id: "chronicle", label: `Chronicle (${Object.keys(chronicle.unlockedEndings).length})`, icon: BookMarked },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`tap-target inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
                tab === item.id
                  ? "bg-amber-lantern text-hearth"
                  : "border border-amber-lantern/18 bg-card text-ink-secondary hover:text-ink"
              }`}
            >
              <Icon className="h-4 w-4" /> {item.label}
            </button>
          );
        })}
      </nav>

      {tab === "recruit" && (
        <div className="space-y-5">
          <div className="hearth-card flex flex-col gap-2 rounded-xl p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                Lead Assistant for Next Run
              </p>
              <p className="text-xs text-ink-secondary">
                Swappable every Monday morning once training starts.
              </p>
            </div>
            <select
              id="select-hub-assistant"
              value={selectedAssistantId}
              onChange={(e) => setSelectedAssistantId(e.target.value)}
              className="tap-target rounded-lg border border-amber-lantern/25 bg-hearth px-3.5 py-2 text-sm text-ink"
            >
              <option value="">None (Solo Mentor)</option>
              {assistants.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({a.sub})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            {Object.values(registry.characters).map((ch) => {
              const gate = canRecruitCharacter(ch.id, world, registry);
              const missingWarnings = ch.unlock.requiresWarningAck.filter(
                (w) => !world.contentSettings.enabledWarnings.includes(w),
              );
              return (
                <article
                  key={ch.id}
                  className="hearth-surface flex flex-col overflow-hidden rounded-2xl"
                >
                  <div className="aspect-[4/3] w-full overflow-hidden bg-hearth">
                    <img
                      src={resolvePortraitSrc(ch, "neutral", packAssets ?? undefined)}
                      alt={ch.name}
                      className="h-full w-full object-cover object-top"
                    />
                  </div>
                  <div className="flex flex-1 flex-col gap-3 p-5">
                    <div>
                      <div className="flex items-baseline justify-between gap-2">
                        <h2 className="font-display text-xl font-semibold text-ink">
                          {ch.name}
                        </h2>
                        <span className="text-[11px] capitalize text-ink-muted">
                          {ch.species.replace("-", " ")}
                        </span>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                        {ch.tagline}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {ch.contentWarnings.map((w) => (
                        <span
                          key={w}
                          className={`rounded px-2 py-0.5 text-[10px] font-medium ${
                            w.startsWith("cw:")
                              ? "bg-rose/20 text-rose"
                              : "bg-hearth text-ink-muted"
                          }`}
                        >
                          {w}
                        </span>
                      ))}
                    </div>
                    {ch.customStats.length > 0 && (
                      <p className="text-[11px] text-amber-glow/85">
                        Unique: {ch.customStats.map((s) => s.label).join(", ")}
                      </p>
                    )}

                    <div className="mt-auto space-y-2 pt-2">
                      {!gate.allowed && (
                        <div className="space-y-1 rounded-lg bg-hearth/70 p-2.5 text-[11px] text-ink-secondary">
                          {gate.reasons.map((r) => (
                            <p key={r} className="flex items-start gap-1.5">
                              <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ochre" />
                              {r}
                            </p>
                          ))}
                          {missingWarnings.length > 0 && (
                            <button
                              type="button"
                              onClick={() => acknowledgeContentWarnings(missingWarnings)}
                              className="mt-1.5 w-full rounded bg-elevated px-2.5 py-1.5 text-[11px] font-semibold text-amber-glow hover:bg-card"
                            >
                              Acknowledge Content Warnings
                            </button>
                          )}
                        </div>
                      )}
                      <button
                        id={`btn-recruit-${ch.id}`}
                        type="button"
                        disabled={!gate.allowed}
                        onClick={() =>
                          recruitTrainee(ch.id, selectedAssistantId || null)
                        }
                        className="tap-target w-full rounded-xl bg-amber-lantern px-4 py-2.5 text-sm font-semibold text-hearth transition hover:bg-amber-glow disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        Welcome {ch.shortName}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {tab === "perks" && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Object.values(registry.perks).map((perk) => {
            const owned = world.player.perks.includes(perk.id);
            return (
              <div
                key={perk.id}
                className="hearth-surface flex flex-col justify-between gap-3 rounded-xl p-4"
              >
                <div>
                  <span className="text-[10px] font-semibold uppercase tracking-widest text-ink-muted">
                    {perk.branch.replace("_", " & ")}
                  </span>
                  <h3 className="font-display text-lg font-semibold text-ink">
                    {perk.name}
                  </h3>
                  <p className="mt-1 text-xs text-ink-secondary">{perk.description}</p>
                </div>
                {owned ? (
                  <span className="text-xs font-semibold text-sage">Unlocked</span>
                ) : (
                  <button
                    type="button"
                    disabled={world.player.skillPoints < perk.costSp}
                    onClick={() => unlockTrainerPerk(perk.id)}
                    className="tap-target rounded-lg bg-amber-lantern px-3.5 py-2 text-xs font-semibold text-hearth disabled:opacity-40"
                  >
                    Unlock ({perk.costSp} SP)
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {tab === "upgrades" && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {[
            { id: "training_yard", label: "Training Yard", desc: "Raises str, agi, vit, and martial caps (+10/tier)." },
            { id: "library", label: "Ley-Lit Library", desc: "Raises int, arc, and scholarship caps (+10/tier)." },
            { id: "workshop", label: "Alchemy Workshop", desc: "Raises alchemy, crafting, and healing caps (+10/tier)." },
            { id: "guest_quarters", label: "Guest Quarters", desc: "Boosts overnight exhaustion & health recovery." },
            { id: "bathhouse", label: "Hearth Bathhouse", desc: "Deepens stress relief during rests and soaks." },
            { id: "parlor", label: "Parlor & Garden Stage", desc: "Raises cha, etiquette, and performance caps (+10/tier)." },
            { id: "kitchen", label: "Kitchen & Pantry", desc: "Lowers weekly upkeep and warms mood equilibrium." },
          ].map((f) => {
            const tier = world.sanctuaryUpgrades[f.id] ?? 0;
            const cost = registry.tuning.upgradeCosts[tier];
            return (
              <div
                key={f.id}
                className="hearth-surface flex items-center justify-between gap-4 rounded-xl p-4"
              >
                <div>
                  <h3 className="font-display text-lg font-semibold text-ink">
                    {f.label} <span className="text-sm text-amber-glow">Tier {tier}/3</span>
                  </h3>
                  <p className="text-xs text-ink-secondary">{f.desc}</p>
                </div>
                {tier < 3 && cost !== undefined ? (
                  <button
                    type="button"
                    disabled={world.player.gold < cost}
                    onClick={() => buyFacilityUpgrade(f.id)}
                    className="tap-target shrink-0 rounded-lg bg-amber-lantern px-4 py-2 text-xs font-semibold tabular-nums text-hearth disabled:opacity-40"
                  >
                    Upgrade ({cost}g)
                  </button>
                ) : (
                  <span className="text-xs font-semibold text-sage">Max Tier</span>
                )}
              </div>
            );
          })}
        </div>
      )}

      {tab === "chronicle" && (
        <div className="hearth-surface space-y-4 rounded-2xl p-6">
          <h2 className="font-display text-2xl font-semibold text-ink">
            Chronicle &amp; Lanternford Neighbors
          </h2>
          <p className="text-sm text-ink-secondary">
            Runs completed: <strong className="text-ink">{chronicle.totalRunsCompleted}</strong>
          </p>
          {Object.values(world.npcs).length === 0 ? (
            <p className="text-sm text-ink-muted">
              No graduated trainees yet. Once you finish a run, they settle into Lanternford here.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {Object.values(world.npcs).map((npc) => (
                <div key={npc.characterId} className="hearth-card rounded-xl p-4">
                  <div className="flex justify-between">
                    <strong className="font-display text-lg text-ink">{npc.name}</strong>
                    <span className="text-xs text-amber-glow">
                      {npc.romanceActive ? "Partner" : npc.postRunStatus.replace("_", " ")}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-ink-secondary">
                    Ending: {registry.endings[npc.endingId]?.title ?? npc.endingId}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </main>
  );
}
