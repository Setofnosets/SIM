import type {
  BaseAttributeId,
  ContentRegistry,
  ResolvedAssistant,
  SkillCheckOutcome,
  SkillCheckSpec,
  WorldState,
} from "./types.js";
import { nextRng } from "./rng.js";
import { clamp, getActorStatValue, round2 } from "./stats.js";

export type OddsLabel =
  | "Near Certain"
  | "Favored"
  | "Even Odds"
  | "Risky"
  | "Long Shot";

export interface SkillCheckOdds {
  actorScore: number;
  difficulty: number;
  successProb: number;
  critProb: number;
  partialProb: number;
  oddsLabel: OddsLabel;
}

export interface SkillCheckResolution {
  outcome: SkillCheckOutcome;
  roll: number;
  odds: SkillCheckOdds;
  nextRngState: number;
}

export function getOddsLabel(successProb: number): OddsLabel {
  if (successProb >= 0.85) return "Near Certain";
  if (successProb >= 0.68) return "Favored";
  if (successProb >= 0.48) return "Even Odds";
  if (successProb >= 0.28) return "Risky";
  return "Long Shot";
}

export function computeSkillCheckOdds(
  check: SkillCheckSpec,
  world: WorldState,
  registry: ContentRegistry,
  assistant: ResolvedAssistant | null,
): SkillCheckOdds {
  const actor =
    check.actor === "player" ? world.player : world.run?.trainee;

  let actorScore = 0;
  let assistantRawSum = 0;

  if (actor) {
    for (const [k, weight] of Object.entries(check.attributes)) {
      if (weight === undefined) continue;
      const attr = k as BaseAttributeId;
      actorScore += (actor.attributes[attr] ?? 0) * weight;
      if (check.assistantHelps && assistant) {
        assistantRawSum += (assistant.stats[attr] ?? 0) * weight;
      }
    }
    for (const [skillId, weight] of Object.entries(check.skills)) {
      actorScore += getActorStatValue(actor, skillId) * weight;
      if (check.assistantHelps && assistant) {
        assistantRawSum += (assistant.stats[skillId] ?? 0) * weight;
      }
    }
  }

  let itemBonus = 0;
  if (
    check.itemBonusId &&
    check.itemBonusValue &&
    (world.inventory[check.itemBonusId] ?? 0) > 0
  ) {
    itemBonus = check.itemBonusValue;
  }

  const assistantBonus = check.assistantHelps && assistant ? assistantRawSum * 0.25 : 0;

  let conditionModifier = 0;
  if (check.actor === "trainee" && world.run) {
    const cond = world.run.trainee.conditions;
    if (cond.mood >= 75) conditionModifier += 5;
    if (cond.exhaustion >= 75) conditionModifier -= 10;
    if (cond.stress >= 75) conditionModifier -= 10;
  }

  actorScore = round2(
    actorScore + itemBonus + assistantBonus + conditionModifier,
  );

  const k = registry.tuning.skillCheckSteepness;
  const rawProb = 1 / (1 + Math.exp(-k * (actorScore - check.difficulty)));
  const successProb = clamp(0.05, 0.95, rawProb);
  const critProb = clamp(0.0, 0.35, successProb * 0.22);
  const partialProb = check.allowPartial ? (1 - successProb) * 0.4 : 0.0;

  return {
    actorScore,
    difficulty: check.difficulty,
    successProb,
    critProb,
    partialProb,
    oddsLabel: getOddsLabel(successProb),
  };
}

export function resolveSkillCheck(
  check: SkillCheckSpec,
  world: WorldState,
  registry: ContentRegistry,
  assistant: ResolvedAssistant | null,
  rngState: number,
): SkillCheckResolution {
  const odds = computeSkillCheckOdds(check, world, registry, assistant);
  const { value: roll, nextState: nextRngState } = nextRng(rngState);

  let outcome: SkillCheckOutcome;
  if (roll < odds.critProb) {
    outcome = "critical_success";
  } else if (roll < odds.successProb) {
    outcome = "success";
  } else if (roll < odds.successProb + odds.partialProb) {
    outcome = "partial";
  } else {
    outcome = "failure";
  }

  return { outcome, roll, odds, nextRngState };
}
