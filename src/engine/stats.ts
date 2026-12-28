import {
  BASE_ATTRIBUTE_IDS,
  FACILITY_CAP_GROUPS,
  type BaseAttributeId,
  type CharacterDef,
  type ConditionId,
  type ContentRegistry,
  type PlayerState,
  type RelationshipAxis,
  type ResolvedAssistant,
  type StateDeltas,
  type SupervisionMode,
  type TraineeState,
  type WillingnessBand,
  type WorldState,
} from "./types.js";
import { isBaseAttributeId } from "./predicates.js";

export function clamp(min: number, max: number, value: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function getActorStatValue(
  stats: { attributes: Record<BaseAttributeId, number>; skills: Record<string, number> },
  statId: string,
): number {
  if (isBaseAttributeId(statId)) {
    return stats.attributes[statId] ?? 0;
  }
  return stats.skills[statId] ?? 0;
}

function getPlayerCapBonus(
  player: PlayerState,
  statId: string,
  registry: ContentRegistry,
): number {
  let perkBonus = 0;
  for (const perkId of player.perks) {
    const perk = registry.perks[perkId];
    if (perk?.capBonuses?.[statId]) {
      perkBonus += perk.capBonuses[statId];
    }
  }
  return perkBonus + Math.floor(getActorStatValue(player, statId) * 0.15);
}

function getAssistantCapBonus(
  assistant: ResolvedAssistant | null,
  statId: string,
  registry: ContentRegistry,
): number {
  if (!assistant) return 0;
  let perkBonus = 0;
  for (const perkId of assistant.perks) {
    const perk = registry.perks[perkId];
    if (perk?.capBonuses?.[statId]) {
      perkBonus += perk.capBonuses[statId];
    }
  }
  return perkBonus + Math.floor((assistant.stats[statId] ?? 0) * 0.10);
}

function getSanctuaryCapBonus(
  sanctuaryUpgrades: Record<string, number>,
  statId: string,
): number {
  let bonus = 0;
  for (const [facility, stats] of Object.entries(FACILITY_CAP_GROUPS)) {
    if (stats.includes(statId)) {
      const tier = clamp(0, 3, sanctuaryUpgrades[facility] ?? 0);
      bonus += tier * 10;
    }
  }
  return bonus;
}

export function computeEffectiveCap(
  trainee: TraineeState,
  character: CharacterDef,
  statId: string,
  world: WorldState,
  assistant: ResolvedAssistant | null,
  registry: ContentRegistry,
): number {
  const baseCap =
    character.baseCaps[statId] ??
    registry.skills[statId]?.defaultCap ??
    character.baseCaps.default ??
    registry.tuning.defaultBaseCap;

  const total =
    baseCap +
    getPlayerCapBonus(world.player, statId, registry) +
    getAssistantCapBonus(assistant, statId, registry) +
    getSanctuaryCapBonus(world.sanctuaryUpgrades, statId) +
    (trainee.bonusCaps[statId] ?? 0);

  return Math.min(registry.tuning.hardMaxCap, Math.max(0, total));
}

export function getSupervisionMultiplier(
  supervision: SupervisionMode,
  activityTags: string[],
  statId: string,
  player: PlayerState,
  assistant: ResolvedAssistant | null,
  registry: ContentRegistry,
): number {
  if (supervision === "player") {
    return 1.15 + player.mentorship / 500;
  }
  if (supervision === "assistant") {
    if (!assistant) return 0.75;
    const skillVal = assistant.stats[statId] ?? 0;
    let perkBonus = 0;
    for (const perkId of assistant.perks) {
      const perk = registry.perks[perkId];
      if (!perk?.tagGainMultipliers) continue;
      for (const tag of activityTags) {
        if (perk.tagGainMultipliers[tag]) {
          perkBonus = Math.max(perkBonus, perk.tagGainMultipliers[tag] - 1);
        }
      }
    }
    const affinityBonus = clamp(0, 0.25, skillVal / 360 + perkBonus);
    return 1.05 + affinityBonus;
  }
  // Unsupervised / Solo
  const simpleTags = ["rest", "domestic", "work"];
  const isSimple = activityTags.every((t) => simpleTags.includes(t));
  return isSimple ? 1.0 : 0.75;
}

export function getWillingnessMultiplier(band: WillingnessBand): number {
  switch (band) {
    case "enthusiastic":
      return 1.15;
    case "willing":
      return 1.0;
    case "reluctant":
      return 0.75;
    case "refused":
      return 0.0;
  }
}

export function getMoodMultiplier(mood: number): number {
  if (mood >= 70) return 1.1;
  if (mood >= 40) return 1.0;
  if (mood >= 25) return 0.85;
  return 0.75;
}

export function getConditionMultiplier(
  conditions: Record<ConditionId, number>,
  activityTags: string[],
): number {
  const exhFactor =
    conditions.exhaustion < 60
      ? 1.0
      : conditions.exhaustion < 80
        ? 0.9
        : 0.7;
  const stressFactor =
    conditions.stress < 60 ? 1.0 : conditions.stress < 80 ? 0.9 : 0.75;
  const isPhysical =
    activityTags.includes("physical") ||
    activityTags.includes("martial") ||
    activityTags.includes("survival");
  const healthFactor = !isPhysical
    ? 1.0
    : conditions.health >= 50
      ? 1.0
      : conditions.health >= 26
        ? 0.9
        : 0.65;
  return exhFactor * stressFactor * healthFactor;
}

export function getParentSynergyMultiplier(
  statId: string,
  trainee: TraineeState,
  registry: ContentRegistry,
): number {
  if (isBaseAttributeId(statId)) return 1.0;
  const skillDef = registry.skills[statId];
  if (!skillDef) return 1.0;
  const parents = [
    ...skillDef.parentAttributes.primary,
    ...(skillDef.parentAttributes.secondary ?? []),
  ];
  if (parents.length === 0) return 1.0;
  const avgParent =
    parents.reduce((acc, p) => acc + (trainee.attributes[p] ?? 0), 0) /
    parents.length;
  return clamp(0.8, 1.45, 0.8 + avgParent / 180);
}

export function getCapDiminishingMultiplier(
  currentValue: number,
  effectiveCap: number,
): number {
  if (effectiveCap <= 0) return 0;
  const ratio = currentValue / effectiveCap;
  if (ratio < 0.8) return 1.0;
  if (ratio < 0.95) return 0.65;
  if (ratio < 1.0) return 0.35;
  return 0.0;
}

export function getTraitAndPerkMultiplier(
  player: PlayerState,
  activityTags: string[],
  registry: ContentRegistry,
): number {
  let mult = 1.0;
  for (const perkId of player.perks) {
    const perk = registry.perks[perkId];
    if (!perk?.tagGainMultipliers) continue;
    for (const tag of activityTags) {
      const m = perk.tagGainMultipliers[tag];
      if (m !== undefined) mult *= m;
    }
  }
  for (const traitId of player.traits) {
    const trait = registry.traits[traitId];
    if (!trait?.tagGainMultipliers) continue;
    for (const tag of activityTags) {
      const m = trait.tagGainMultipliers[tag];
      if (m !== undefined) mult *= m;
    }
  }
  return mult;
}

export interface StatGainContext {
  trainee: TraineeState;
  character: CharacterDef;
  world: WorldState;
  assistant: ResolvedAssistant | null;
  registry: ContentRegistry;
  supervision: SupervisionMode;
  willingnessBand: WillingnessBand;
  activityTags: string[];
}

export function computeActivityStatGain(
  baseDelta: number,
  statId: string,
  ctx: StatGainContext,
): number {
  if (baseDelta <= 0) return baseDelta;
  const currentValue = getActorStatValue(ctx.trainee, statId);
  const cap = computeEffectiveCap(
    ctx.trainee,
    ctx.character,
    statId,
    ctx.world,
    ctx.assistant,
    ctx.registry,
  );
  const gain =
    baseDelta *
    getSupervisionMultiplier(
      ctx.supervision,
      ctx.activityTags,
      statId,
      ctx.world.player,
      ctx.assistant,
      ctx.registry,
    ) *
    getWillingnessMultiplier(ctx.willingnessBand) *
    getMoodMultiplier(ctx.trainee.conditions.mood) *
    getConditionMultiplier(ctx.trainee.conditions, ctx.activityTags) *
    getParentSynergyMultiplier(statId, ctx.trainee, ctx.registry) *
    getTraitAndPerkMultiplier(ctx.world.player, ctx.activityTags, ctx.registry) *
    getCapDiminishingMultiplier(currentValue, cap);

  return round2(Math.min(Math.max(0, cap - currentValue), gain));
}

export function applyPlayerCoachingGrowth(
  player: PlayerState,
  trainee: TraineeState,
  rawDeltas: StateDeltas,
  hours: number,
  registry: ContentRegistry,
): void {
  player.mentorship = round2(clamp(0, 100, player.mentorship + 0.15 * hours));
  const hardMax = registry.tuning.hardMaxCap;

  if (rawDeltas.attributes) {
    for (const [k, delta] of Object.entries(rawDeltas.attributes)) {
      const attr = k as BaseAttributeId;
      if (!delta || delta <= 0) continue;
      if (player.attributes[attr] < trainee.attributes[attr] + 30) {
        player.attributes[attr] = round2(
          clamp(0, hardMax, player.attributes[attr] + delta * 0.25),
        );
      }
    }
  }
  if (rawDeltas.skills) {
    for (const [skill, delta] of Object.entries(rawDeltas.skills)) {
      if (!delta || delta <= 0) continue;
      const cur = player.skills[skill] ?? 0;
      const tVal = trainee.skills[skill] ?? 0;
      if (cur < tVal + 30) {
        player.skills[skill] = round2(clamp(0, hardMax, cur + delta * 0.25));
      }
    }
  }
}

export function applyDeltas(
  world: WorldState,
  deltas: Partial<StateDeltas> | undefined,
  registry: ContentRegistry,
  assistant: ResolvedAssistant | null = null,
  target: "trainee" | "player" = "trainee",
): void {
  if (!deltas) return;

  if (deltas.gold !== undefined && Number.isFinite(deltas.gold)) {
    world.player.gold = Math.max(0, Math.round(world.player.gold + deltas.gold));
  }
  if (deltas.renown !== undefined && Number.isFinite(deltas.renown)) {
    world.player.renown = clamp(
      0,
      999,
      Math.round(world.player.renown + deltas.renown),
    );
  }
  if (deltas.skillPoints !== undefined && Number.isFinite(deltas.skillPoints)) {
    world.player.skillPoints = Math.max(
      0,
      Math.round(world.player.skillPoints + deltas.skillPoints),
    );
  }
  if (deltas.mentorship !== undefined && Number.isFinite(deltas.mentorship)) {
    world.player.mentorship = round2(
      clamp(0, 100, world.player.mentorship + deltas.mentorship),
    );
  }
  if (deltas.flags?.set) {
    for (const flag of deltas.flags.set) {
      if (!world.flags.includes(flag)) world.flags.push(flag);
    }
  }
  if (deltas.flags?.clear) {
    world.flags = world.flags.filter((f) => !deltas.flags?.clear?.includes(f));
  }
  if (deltas.completedQuests) {
    for (const q of deltas.completedQuests) {
      if (!world.completedQuests.includes(q)) world.completedQuests.push(q);
    }
  }
  if (deltas.items) {
    for (const [itemId, qty] of Object.entries(deltas.items)) {
      if (!Number.isFinite(qty)) continue;
      world.inventory[itemId] = Math.max(
        0,
        (world.inventory[itemId] ?? 0) + Math.round(qty),
      );
    }
  }

  if (target === "player") {
    const hardMax = registry.tuning.hardMaxCap;
    if (deltas.attributes) {
      for (const attr of BASE_ATTRIBUTE_IDS) {
        const d = deltas.attributes[attr];
        if (d !== undefined && Number.isFinite(d)) {
          world.player.attributes[attr] = round2(
            clamp(0, hardMax, world.player.attributes[attr] + d),
          );
        }
      }
    }
    if (deltas.skills) {
      for (const [skill, d] of Object.entries(deltas.skills)) {
        if (d !== undefined && Number.isFinite(d)) {
          world.player.skills[skill] = round2(
            clamp(0, hardMax, (world.player.skills[skill] ?? 0) + d),
          );
        }
      }
    }
    return;
  }

  const trainee = world.run?.trainee;
  if (!trainee) return;
  const charDef = registry.characters[trainee.characterId];
  if (!charDef) return;

  if (deltas.bonusCaps) {
    for (const [statId, bonus] of Object.entries(deltas.bonusCaps)) {
      if (Number.isFinite(bonus)) {
        trainee.bonusCaps[statId] = (trainee.bonusCaps[statId] ?? 0) + bonus;
      }
    }
  }
  if (deltas.attributes) {
    for (const attr of BASE_ATTRIBUTE_IDS) {
      const d = deltas.attributes[attr];
      if (d !== undefined && Number.isFinite(d)) {
        const cap = computeEffectiveCap(
          trainee,
          charDef,
          attr,
          world,
          assistant,
          registry,
        );
        trainee.attributes[attr] = round2(
          clamp(0, cap, trainee.attributes[attr] + d),
        );
      }
    }
  }
  if (deltas.skills) {
    for (const [skill, d] of Object.entries(deltas.skills)) {
      if (d !== undefined && Number.isFinite(d)) {
        const cap = computeEffectiveCap(
          trainee,
          charDef,
          skill,
          world,
          assistant,
          registry,
        );
        trainee.skills[skill] = round2(
          clamp(0, cap, (trainee.skills[skill] ?? 0) + d),
        );
      }
    }
  }
  if (deltas.conditions) {
    for (const cond of ["health", "exhaustion", "stress", "mood"] as ConditionId[]) {
      const d = deltas.conditions[cond];
      if (d !== undefined && Number.isFinite(d)) {
        trainee.conditions[cond] = round2(
          clamp(0, 100, trainee.conditions[cond] + d),
        );
      }
    }
  }
  if (deltas.relationships) {
    for (const axis of ["trust", "affection", "desire"] as RelationshipAxis[]) {
      const d = deltas.relationships[axis];
      if (d !== undefined && Number.isFinite(d)) {
        trainee.relationships[axis] = round2(
          clamp(0, 100, trainee.relationships[axis] + d),
        );
      }
    }
  }
  if (deltas.customStats) {
    for (const [statId, d] of Object.entries(deltas.customStats)) {
      if (!Number.isFinite(d)) continue;
      const def = charDef.customStats.find((s) => s.id === statId);
      if (!def) continue;
      const cur = trainee.customStats[statId] ?? def.initial;
      trainee.customStats[statId] = round2(clamp(def.min, def.max, cur + d));
    }
  }
  if (deltas.milestones) {
    for (const m of deltas.milestones) {
      if (!trainee.completedMilestones.includes(m)) {
        trainee.completedMilestones.push(m);
      }
      if (!world.flags.includes(m)) {
        world.flags.push(m);
      }
    }
  }
}
