import type {
  ActivityDef,
  BaseAttributeId,
  ConditionId,
  ContentRegistry,
  HookRunner,
  Predicate,
  PredicateComparison,
  ResolvedAssistant,
  SceneConditionHookReturn,
  WorldState,
} from "./types.js";
import { nextRng } from "./rng.js";

export interface PredicateEvalContext {
  world: WorldState;
  registry: ContentRegistry;
  assistant: ResolvedAssistant | null;
  hooks?: HookRunner;
  ownerPackId?: string;
}

function compareNumber(value: number, cmp: PredicateComparison): boolean {
  if (cmp.gte !== undefined && !(value >= cmp.gte)) return false;
  if (cmp.lte !== undefined && !(value <= cmp.lte)) return false;
  if (cmp.gt !== undefined && !(value > cmp.gt)) return false;
  if (cmp.lt !== undefined && !(value < cmp.lt)) return false;
  if (cmp.eq !== undefined && !(value === cmp.eq)) return false;
  return true;
}

function getActorStat(
  actor: "trainee" | "player",
  statId: string,
  world: WorldState,
): number {
  if (actor === "player") {
    const attrVal = (world.player.attributes as Record<string, number>)[statId];
    if (attrVal !== undefined) return attrVal;
    return world.player.skills[statId] ?? 0;
  }
  const trainee = world.run?.trainee;
  if (!trainee) return 0;
  const attrVal = (trainee.attributes as Record<string, number>)[statId];
  if (attrVal !== undefined) return attrVal;
  return trainee.skills[statId] ?? 0;
}

export function evaluatePredicate(
  predicate: Predicate | undefined,
  ctx: PredicateEvalContext,
): boolean {
  if (!predicate) return true;

  const { world, assistant, hooks } = ctx;
  const trainee = world.run?.trainee;

  if (predicate.allOf) {
    if (!predicate.allOf.every((p) => evaluatePredicate(p, ctx))) return false;
  }
  if (predicate.anyOf) {
    if (!predicate.anyOf.some((p) => evaluatePredicate(p, ctx))) return false;
  }
  if (predicate.not) {
    if (evaluatePredicate(predicate.not, ctx)) return false;
  }

  if (predicate.playerPerk !== undefined) {
    if (!world.player.perks.includes(predicate.playerPerk)) return false;
  }
  if (predicate.assistantPerk !== undefined) {
    if (!assistant || !assistant.perks.includes(predicate.assistantPerk)) {
      return false;
    }
  }
  if (predicate.origin !== undefined) {
    if (world.player.originId !== predicate.origin) return false;
  }
  if (predicate.questCompleted !== undefined) {
    if (!world.completedQuests.includes(predicate.questCompleted)) return false;
  }
  if (predicate.flag !== undefined) {
    if (!world.flags.includes(predicate.flag)) return false;
  }
  if (predicate.notFlag !== undefined) {
    if (world.flags.includes(predicate.notFlag)) return false;
  }

  if (predicate.stat) {
    const actor = predicate.stat.actor ?? "trainee";
    const val = getActorStat(actor, predicate.stat.id, world);
    if (!compareNumber(val, predicate.stat)) return false;
  }
  if (predicate.totalStatsGte !== undefined) {
    if (!trainee) return false;
    let total = 0;
    for (const v of Object.values(trainee.attributes)) total += v;
    for (const v of Object.values(trainee.skills)) total += v;
    if (total < predicate.totalStatsGte) return false;
  }
  if (predicate.relationship) {
    if (!trainee) return false;
    const val = trainee.relationships[predicate.relationship.axis] ?? 0;
    if (!compareNumber(val, predicate.relationship)) return false;
  }
  if (predicate.condition) {
    if (!trainee) return false;
    const val = trainee.conditions[predicate.condition.id as ConditionId] ?? 0;
    if (!compareNumber(val, predicate.condition)) return false;
  }
  if (predicate.customStat) {
    if (!trainee) return false;
    const val = trainee.customStats[predicate.customStat.id] ?? 0;
    if (!compareNumber(val, predicate.customStat)) return false;
  }

  if (predicate.renownGte !== undefined) {
    if (world.player.renown < predicate.renownGte) return false;
  }
  if (predicate.goldGte !== undefined) {
    if (world.player.gold < predicate.goldGte) return false;
  }
  if (predicate.dayGte !== undefined) {
    if (world.absoluteDay < predicate.dayGte) return false;
  }
  if (predicate.dayLte !== undefined) {
    if (world.absoluteDay > predicate.dayLte) return false;
  }
  if (predicate.hasItem !== undefined) {
    if ((world.inventory[predicate.hasItem] ?? 0) <= 0) return false;
  }
  if (predicate.anatomyTag !== undefined) {
    if (!world.player.anatomyTags.includes(predicate.anatomyTag)) return false;
  }
  if (predicate.upgradeTierGte) {
    const tier = world.sanctuaryUpgrades[predicate.upgradeTierGte.facility] ?? 0;
    if (tier < predicate.upgradeTierGte.tier) return false;
  }
  if (predicate.script !== undefined) {
    if (!hooks) return false;
    const packId =
      ctx.ownerPackId ??
      (trainee ? ctx.registry.characters[trainee.characterId]?.packId : undefined) ??
      "core";
    const res = hooks.runHook<SceneConditionHookReturn>(
      packId,
      predicate.script,
      buildHookSnapshot(world, assistant),
      () => {
        if (!world.run) return 0.5;
        const r = nextRng(world.run.rngState);
        world.run.rngState = r.nextState;
        return r.value;
      },
    );
    if (!res.ok || !res.value?.pass) return false;
  }

  return true;
}

export function buildHookSnapshot(
  world: WorldState,
  assistant: ResolvedAssistant | null,
  extra?: Record<string, unknown>,
): Record<string, unknown> {
  return {
    absoluteDay: world.absoluteDay,
    yearPC: world.yearPC,
    flags: [...world.flags],
    completedQuests: [...world.completedQuests],
    tightPurse: world.tightPurse,
    player: {
      name: world.player.name,
      raceId: world.player.raceId,
      originId: world.player.originId,
      perks: [...world.player.perks],
      anatomyTags: [...world.player.anatomyTags],
      renown: world.player.renown,
      gold: world.player.gold,
      mentorship: world.player.mentorship,
      attributes: { ...world.player.attributes },
      skills: { ...world.player.skills },
    },
    trainee: world.run
      ? {
          characterId: world.run.trainee.characterId,
          attributes: { ...world.run.trainee.attributes },
          skills: { ...world.run.trainee.skills },
          conditions: { ...world.run.trainee.conditions },
          relationships: { ...world.run.trainee.relationships },
          customStats: { ...world.run.trainee.customStats },
          completedMilestones: [...world.run.trainee.completedMilestones],
        }
      : null,
    assistant: assistant
      ? {
          id: assistant.id,
          name: assistant.name,
          perks: [...assistant.perks],
          stats: { ...assistant.stats },
        }
      : null,
    ...extra,
  };
}

export function resolveAssistant(
  world: WorldState,
  registry: ContentRegistry,
  assistantId: string | null,
): ResolvedAssistant | null {
  if (!assistantId) return null;
  const spec = registry.assistants[assistantId];
  if (spec) {
    return {
      id: spec.id,
      name: spec.name,
      species: spec.species,
      weeklyWageGold: spec.weeklyWageGold,
      perks: [...spec.perks],
      stats: { ...spec.stats },
      source: "specialist",
    };
  }
  const npc = world.npcs[assistantId];
  if (npc && npc.postRunStatus === "assistant_available") {
    const mergedStats: Record<string, number> = {
      ...npc.finalAttributes,
      ...npc.finalSkills,
    };
    return {
      id: npc.characterId,
      name: npc.name,
      species: npc.species,
      weeklyWageGold: npc.weeklyWageGold,
      perks: [...npc.perks],
      stats: mergedStats,
      source: "past_trainee",
      romanceActive: npc.romanceActive,
    };
  }
  return null;
}

export function isActivityUnlocked(
  activity: ActivityDef,
  world: WorldState,
  registry: ContentRegistry,
  assistant: ResolvedAssistant | null,
  hooks?: HookRunner,
): boolean {
  if (activity.luxury && world.tightPurse) return false;
  return evaluatePredicate(activity.requires, {
    world,
    registry,
    assistant,
    hooks,
    ownerPackId: registry.entityOwnerPack[activity.id],
  });
}

export function isBaseAttributeId(
  id: string,
): id is BaseAttributeId {
  return (
    id === "str" ||
    id === "agi" ||
    id === "vit" ||
    id === "int" ||
    id === "arc" ||
    id === "cha" ||
    id === "dis"
  );
}
