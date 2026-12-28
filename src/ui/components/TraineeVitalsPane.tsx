import { Heart, Shield, Sparkles } from "lucide-react";
import { useGameStore } from "../../store/gameStore.js";
import { resolvePortraitSrc } from "../../visuals/assetCache.js";

function MeterBar({
  label,
  value,
  max = 100,
  colorClass,
  invertHint,
  tagLabel,
}: {
  label: string;
  value: number;
  max?: number;
  colorClass?: string;
  customHex?: string;
  invertHint?: boolean;
  tagLabel?: string;
}) {
  const pct = Math.max(0, Math.min(100, (value / Math.max(1, max)) * 100));
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-ink-secondary">
          {label}
          {tagLabel ? (
            <span className="ml-1.5 rounded bg-elevated px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-amber-glow">
              {tagLabel}
            </span>
          ) : null}
        </span>
        <span className="tabular-nums font-semibold text-ink">
          {Math.round(value)}
          <span className="text-ink-muted">/{max}</span>
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-hearth/90">
        <div
          className={`h-full rounded-full transition-all duration-300 ${colorClass ?? ""}`}
          style={{
            width: `${pct}%`,
            ...(invertHint && pct >= 75 ? { filter: "saturate(1.2) brightness(1.08)" } : {}),
          }}
        />
      </div>
    </div>
  );
}

function deriveExpression(
  sceneExpression: string | undefined,
  exhaustion: number,
  stress: number,
  mood: number,
): string {
  if (sceneExpression) return sceneExpression;
  if (exhaustion >= 80) return "tired";
  if (stress >= 80) return "tense";
  if (mood >= 75) return "smiling";
  if (mood <= 30) return "sad";
  return "neutral";
}

export function TraineeVitalsPane({ compact = false }: { compact?: boolean }) {
  const world = useGameStore((s) => s.world);
  const registry = useGameStore((s) => s.registry);
  const packAssets = useGameStore((s) => s.packAssets);
  const activeSceneFrame = useGameStore((s) => s.activeSceneFrame);

  if (!world?.run || !registry) return null;
  const trainee = world.run.trainee;
  const charDef = registry.characters[trainee.characterId];
  if (!charDef) return null;

  const expression = deriveExpression(
    activeSceneFrame?.portrait,
    trainee.conditions.exhaustion,
    trainee.conditions.stress,
    trainee.conditions.mood,
  );
  const portraitSrc = resolvePortraitSrc(charDef, expression, packAssets ?? undefined);

  if (compact) {
    return (
      <div className="flex items-center gap-3">
        <img
          src={portraitSrc}
          alt={`${charDef.name} (${expression})`}
          className="h-12 w-12 shrink-0 rounded-xl border border-amber-lantern/25 object-cover object-top"
        />
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <span className="truncate font-display text-base font-semibold text-ink">
              {charDef.shortName}
            </span>
            <span className="tabular-nums text-[11px] font-medium text-ink-muted">
              {expression}
            </span>
          </div>
          <div className="mt-1 flex flex-wrap gap-x-2.5 gap-y-0.5 tabular-nums text-[11px] text-ink-secondary">
            <span>HP <strong className="text-sage">{Math.round(trainee.conditions.health)}</strong></span>
            <span>EX <strong className={trainee.conditions.exhaustion >= 80 ? "text-rose" : "text-ochre"}>{Math.round(trainee.conditions.exhaustion)}</strong></span>
            <span>ST <strong className={trainee.conditions.stress >= 80 ? "text-rose" : "text-teal"}>{Math.round(trainee.conditions.stress)}</strong></span>
            <span>MO <strong className="text-amber-glow">{Math.round(trainee.conditions.mood)}</strong></span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <aside className="flex flex-col gap-4 p-4">
      <div className="overflow-hidden rounded-2xl border border-amber-lantern/18 bg-hearth">
        <div className="relative aspect-[3/4] w-full overflow-hidden">
          <img
            src={portraitSrc}
            alt={`${charDef.name} (${expression})`}
            className="h-full w-full object-cover object-top transition-opacity duration-300"
          />
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-hearth via-hearth/75 to-transparent px-4 pb-3 pt-10">
            <p className="font-display text-xl font-semibold leading-tight text-ink">
              {charDef.name}
            </p>
            <p className="mt-0.5 text-xs capitalize tracking-wide text-ink-secondary">
              {charDef.species.replace(/-/g, " ")} · {expression}
            </p>
          </div>
        </div>
      </div>

      {/* Condition Meters */}
      <section className="hearth-card space-y-2.5 rounded-xl p-3.5">
        <h2 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-ink-muted">
          <Shield className="h-3.5 w-3.5 text-sage" /> Condition
        </h2>
        <MeterBar label="Health" value={trainee.conditions.health} colorClass="bg-sage" />
        <MeterBar
          label="Exhaustion"
          value={trainee.conditions.exhaustion}
          colorClass={trainee.conditions.exhaustion >= 80 ? "bg-rose" : "bg-ochre"}
          invertHint
        />
        <MeterBar
          label="Stress"
          value={trainee.conditions.stress}
          colorClass={trainee.conditions.stress >= 80 ? "bg-rose" : "bg-teal"}
          invertHint
        />
        <MeterBar label="Mood" value={trainee.conditions.mood} colorClass="bg-amber-lantern" />
      </section>

      {/* Relationship Axes */}
      <section className="hearth-card space-y-2.5 rounded-xl p-3.5">
        <h2 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-ink-muted">
          <Heart className="h-3.5 w-3.5 text-rose" /> Bond
        </h2>
        <MeterBar label="Trust" value={trainee.relationships.trust} colorClass="bg-teal" />
        <MeterBar label="Affection" value={trainee.relationships.affection} colorClass="bg-amber-glow" />
        <MeterBar label="Desire" value={trainee.relationships.desire} colorClass="bg-rose" />
      </section>

      {/* Custom Character Stats */}
      {charDef.customStats.length > 0 && (
        <section className="hearth-card space-y-2.5 rounded-xl p-3.5">
          <h2 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-ink-muted">
            <Sparkles className="h-3.5 w-3.5 text-amber-lantern" /> Personal Meters
          </h2>
          {charDef.customStats.map((cs) => {
            const val = trainee.customStats[cs.id] ?? cs.initial;
            const hitThreshold = cs.thresholds
              ?.filter((t) => (cs.invertBarMeaning ? val >= t.at : val >= t.at))
              .sort((a, b) => b.at - a.at)[0];
            const pct = Math.max(
              0,
              Math.min(100, ((val - cs.min) / Math.max(1, cs.max - cs.min)) * 100),
            );
            return (
              <div key={cs.id} className="space-y-1" title={cs.description}>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-ink-secondary">
                    {cs.label}
                    {hitThreshold && (
                      <span className="ml-1.5 rounded bg-elevated px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-amber-glow">
                        {hitThreshold.label}
                      </span>
                    )}
                  </span>
                  <span className="tabular-nums font-semibold text-ink">
                    {Math.round(val)}
                    <span className="text-ink-muted">/{cs.max}</span>
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-hearth/90">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{ width: `${pct}%`, backgroundColor: cs.displayColor }}
                  />
                </div>
                <p className="text-[11px] leading-snug text-ink-muted">{cs.description}</p>
              </div>
            );
          })}
        </section>
      )}
    </aside>
  );
}
