import { useState } from "react";
import { ArrowLeft, Check, ShieldAlert, Sparkles } from "lucide-react";
import type { PronounSet } from "../../engine/types.js";
import { useGameStore } from "../../store/gameStore.js";

const PRONOUN_PRESETS: Array<{ label: string; set: PronounSet }> = [
  {
    label: "they / them",
    set: { subject: "they", object: "them", possessive: "their", reflexive: "themself", pluralVerb: true },
  },
  {
    label: "she / her",
    set: { subject: "she", object: "her", possessive: "her", reflexive: "herself", pluralVerb: false },
  },
  {
    label: "he / him",
    set: { subject: "he", object: "him", possessive: "his", reflexive: "himself", pluralVerb: false },
  },
];

const ANATOMY_TAG_OPTIONS = [
  "tall",
  "short",
  "masculine-frame",
  "feminine-frame",
  "androgynous",
  "penis",
  "vulva",
  "breasts-flat",
  "breasts-full",
  "horns",
  "tail",
  "fangs",
];

const WARNING_OPTIONS = [
  { id: "adult-consensual", label: "Consensual adult romance & intimacy" },
  { id: "adult-forward", label: "Adult-forward / flirty characters (e.g. Vess)" },
  { id: "mild-prejudice", label: "Social prejudice themes overcome in story" },
  { id: "cw:past-slavery", label: "Past slavery / captivity survival (Seren)" },
  { id: "cw:pursuit-violence", label: "Pursuit & ambush tension (Seren)" },
];

export function PlayerCreation() {
  const registry = useGameStore((s) => s.registry);
  const createMentor = useGameStore((s) => s.createMentor);
  const setScreen = useGameStore((s) => s.setScreen);

  const [name, setName] = useState("Rowan");
  const [sanctuaryName, setSanctuaryName] = useState("The Wayfarer's Hearth");
  const [pronouns, setPronouns] = useState<PronounSet>(PRONOUN_PRESETS[0]!.set);
  const [anatomyTags, setAnatomyTags] = useState<string[]>(["tall"]);
  const [raceId, setRaceId] = useState("core.human");
  const [originId, setOriginId] = useState("core.origin_retired_silver");
  const [traits, setTraits] = useState<string[]>(["core.trait_patient_listener"]);
  const [enabledWarnings, setEnabledWarnings] = useState<string[]>([
    "adult-consensual",
    "adult-forward",
    "mild-prejudice",
  ]);
  const [pauseEveryNight, setPauseEveryNight] = useState(false);

  if (!registry) return null;

  const races = Object.values(registry.races);
  const origins = Object.values(registry.origins);
  const traitList = Object.values(registry.traits);
  const selectedOrigin = registry.origins[originId];
  const selectedRace = registry.races[raceId];

  const toggleItem = (
    list: string[],
    id: string,
    setter: (v: string[]) => void,
    max?: number,
  ) => {
    if (list.includes(id)) {
      setter(list.filter((x) => x !== id));
    } else if (!max || list.length < max) {
      setter([...list, id]);
    }
  };

  return (
    <main className="mx-auto min-h-screen max-w-6xl px-4 py-8 sm:px-6">
      <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <button
            type="button"
            onClick={() => setScreen("title")}
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-amber-glow"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Title
          </button>
          <h1 className="font-display text-3xl font-semibold text-ink sm:text-4xl">
            Mentor &amp; Sanctuary Setup
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Identity, origin perks, and presentation tags feed straight into scene templates and checks.
          </p>
        </div>
      </header>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          {/* Identity & Pronouns */}
          <section className="hearth-surface space-y-5 rounded-2xl p-5 sm:p-6">
            <h2 className="font-display text-xl font-semibold text-ink">Identity</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  Mentor Name
                </span>
                <input
                  id="input-mentor-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="tap-target w-full rounded-lg border border-amber-lantern/20 bg-hearth px-3.5 py-2.5 text-sm text-ink focus:border-amber-lantern focus:outline-none"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  Sanctuary Name
                </span>
                <input
                  id="input-sanctuary-name"
                  type="text"
                  value={sanctuaryName}
                  onChange={(e) => setSanctuaryName(e.target.value)}
                  className="tap-target w-full rounded-lg border border-amber-lantern/20 bg-hearth px-3.5 py-2.5 text-sm text-ink focus:border-amber-lantern focus:outline-none"
                />
              </label>
            </div>

            <div className="space-y-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                Pronouns
              </span>
              <div className="flex flex-wrap gap-2">
                {PRONOUN_PRESETS.map((p) => {
                  const active = pronouns.subject === p.set.subject && pronouns.object === p.set.object;
                  return (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => setPronouns(p.set)}
                      className={`tap-target rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                        active
                          ? "bg-amber-lantern text-hearth"
                          : "border border-amber-lantern/20 bg-card text-ink-secondary hover:text-ink"
                      }`}
                    >
                      {p.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                Optional Anatomy &amp; Presentation Tags
              </span>
              <div className="flex flex-wrap gap-2">
                {ANATOMY_TAG_OPTIONS.map((tag) => {
                  const active = anatomyTags.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => toggleItem(anatomyTags, tag, setAnatomyTags)}
                      className={`rounded-md px-2.5 py-1.5 text-xs transition ${
                        active
                          ? "bg-amber-lantern/20 text-amber-glow border border-amber-lantern/50"
                          : "border border-amber-lantern/15 bg-hearth/60 text-ink-muted hover:text-ink-secondary"
                      }`}
                    >
                      {tag}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Race */}
          <section className="hearth-surface space-y-4 rounded-2xl p-5 sm:p-6">
            <h2 className="font-display text-xl font-semibold text-ink">Race</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {races.map((r) => {
                const active = r.id === raceId;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setRaceId(r.id)}
                    className={`rounded-xl p-3.5 text-left transition ${
                      active
                        ? "border border-amber-lantern bg-elevated"
                        : "border border-amber-lantern/12 bg-card hover:border-amber-lantern/35"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-display text-base font-semibold text-ink">{r.name}</span>
                      {active && <Check className="h-4 w-4 text-amber-lantern" />}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-ink-secondary">{r.description}</p>
                    <p className="mt-2 text-[11px] font-medium text-amber-glow/85">
                      {Object.entries(r.attributeOffsets)
                        .map(([k, v]) => `+${v} ${k.toUpperCase()}`)
                        .join(" · ")}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Origin Background */}
          <section className="hearth-surface space-y-4 rounded-2xl p-5 sm:p-6">
            <h2 className="font-display text-xl font-semibold text-ink">Origin Background</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {origins.map((o) => {
                const active = o.id === originId;
                return (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => setOriginId(o.id)}
                    className={`rounded-xl p-4 text-left transition ${
                      active
                        ? "border border-amber-lantern bg-elevated"
                        : "border border-amber-lantern/12 bg-card hover:border-amber-lantern/35"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-display text-base font-semibold text-ink">{o.name}</span>
                      <span className="tabular-nums text-xs font-semibold text-amber-glow">
                        {o.startingGold}g · R{o.startingRenown}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-ink-secondary">{o.description}</p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {o.startingPerks.map((p) => (
                        <span
                          key={p}
                          className="rounded bg-hearth px-2 py-0.5 text-[10px] font-medium text-ink-muted"
                        >
                          {registry.perks[p]?.name ?? p}
                        </span>
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Traits & Content Filters */}
          <section className="hearth-surface space-y-5 rounded-2xl p-5 sm:p-6">
            <div className="space-y-3">
              <div className="flex items-baseline justify-between">
                <h2 className="font-display text-xl font-semibold text-ink">Starting Traits</h2>
                <span className="text-xs text-ink-muted">Choose up to 2 ({traits.length}/2)</span>
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {traitList.map((t) => {
                  const active = traits.includes(t.id);
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => toggleItem(traits, t.id, setTraits, 2)}
                      className={`rounded-xl p-3 text-left transition ${
                        active
                          ? "border border-amber-lantern bg-elevated"
                          : "border border-amber-lantern/12 bg-card hover:border-amber-lantern/35"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold text-ink">{t.name}</span>
                        <span className="text-[10px] uppercase tracking-wider text-amber-glow">
                          {t.kind}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-ink-secondary">{t.description}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-3 border-t border-amber-lantern/12 pt-5">
              <h3 className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                <ShieldAlert className="h-4 w-4 text-amber-lantern" /> Content Preferences
              </h3>
              <div className="space-y-2">
                {WARNING_OPTIONS.map((w) => (
                  <label
                    key={w.id}
                    className="flex cursor-pointer items-center gap-2.5 text-sm text-ink-secondary"
                  >
                    <input
                      type="checkbox"
                      checked={enabledWarnings.includes(w.id)}
                      onChange={() => toggleItem(enabledWarnings, w.id, setEnabledWarnings)}
                      className="h-4 w-4 accent-amber-lantern"
                    />
                    <span>{w.label}</span>
                  </label>
                ))}
                <label className="mt-2 flex cursor-pointer items-center gap-2.5 border-t border-amber-lantern/10 pt-2 text-sm text-ink-secondary">
                  <input
                    type="checkbox"
                    checked={pauseEveryNight}
                    onChange={(e) => setPauseEveryNight(e.target.checked)}
                    className="h-4 w-4 accent-amber-lantern"
                  />
                  <span>Pause every night for interactive Sanctuary evenings</span>
                </label>
              </div>
            </div>
          </section>
        </div>

        {/* Sticky Summary */}
        <aside className="lg:sticky lg:top-6 lg:self-start">
          <div className="hearth-surface space-y-4 rounded-2xl p-5">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-amber-glow">
              <Sparkles className="h-3.5 w-3.5" /> Mentor Summary
            </div>
            <div>
              <p className="font-display text-2xl font-semibold text-ink">{name || "Mentor"}</p>
              <p className="text-xs text-ink-muted">
                {pronouns.subject}/{pronouns.object} · {selectedRace?.name} · {sanctuaryName}
              </p>
            </div>
            <div className="space-y-1.5 border-y border-amber-lantern/12 py-3 text-sm">
              <div className="flex justify-between">
                <span className="text-ink-secondary">Origin</span>
                <span className="font-medium text-ink">{selectedOrigin?.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-secondary">Starting Gold</span>
                <span className="tabular-nums font-semibold text-amber-glow">
                  {selectedOrigin?.startingGold}g
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-secondary">Starting Renown</span>
                <span className="tabular-nums font-semibold text-ink">
                  {selectedOrigin?.startingRenown}
                </span>
              </div>
            </div>
            <button
              id="btn-finish-creation"
              type="button"
              onClick={() =>
                createMentor({
                  name,
                  sanctuaryName,
                  pronouns,
                  anatomyTags,
                  raceId,
                  originId,
                  traits,
                  enabledWarnings,
                  pauseEveryNight,
                  showExactOdds: true,
                })
              }
              className="tap-target w-full rounded-xl bg-amber-lantern px-5 py-3 text-sm font-semibold text-hearth transition hover:bg-amber-glow"
            >
              Open the Hearth
            </button>
          </div>
        </aside>
      </div>
    </main>
  );
}
