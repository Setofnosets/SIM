import type {
  ActivityDef,
  CharacterDef,
  ContentRegistry,
  HookRunner,
  ResolvedAssistant,
  WillingnessBand,
  WillingnessHookReturn,
  WorldState,
} from "./types.js";
import { buildHookSnapshot } from "./predicates.js";
import { nextRng } from "./rng.js";
import { clamp, round2 } from "./stats.js";

export interface WillingnessBreakdown {
  tagAffinity: number;
  trustTerm: number;
  disciplineTerm: number;
  moodTerm: number;
  affectionTerm: number;
  desireTerm: number;
  conditionPenalty: number;
  customHookOffset: number;
}

export interface WillingnessResult {
  band: WillingnessBand;
  score: number;
  allowed: boolean;
  isIntimate: boolean;
  reasonCode?: string;
  line?: string;
  breakdown: WillingnessBreakdown;
}

export function evaluateWillingness(
  activity: ActivityDef,
  world: WorldState,
  registry: ContentRegistry,
  assistant: ResolvedAssistant | null,
  hooks?: HookRunner,
): WillingnessResult {
  const trainee = world.run?.trainee;
  if (!trainee) {
    return {
      band: "refused",
      score: 0,
      allowed: false,
      isIntimate: activity.tags.includes("intimate"),
      reasonCode: "no_active_trainee",
      line: "No active trainee is currently at the Hearth.",
      breakdown: {
        tagAffinity: 0,
        trustTerm: 0,
        disciplineTerm: 0,
        moodTerm: 0,
        affectionTerm: 0,
        desireTerm: 0,
        conditionPenalty: 0,
        customHookOffset: 0,
      },
    };
  }

  const charDef: CharacterDef | undefined = registry.characters[trainee.characterId];
  const isIntimate = activity.tags.includes("intimate");
  const ignoresFatigue =
    activity.tags.includes("rest") || activity.tags.includes("bonding");

  const tagAffinity =
    activity.tags.length === 0
      ? 0
      : activity.tags.reduce(
          (sum, tag) => sum + (charDef?.tagAffinities[tag] ?? 0),
          0,
        ) / activity.tags.length;

  const trustTerm = (trainee.relationships.trust - 50) * 0.35;
  const disciplineTerm = (trainee.attributes.dis - 50) * 0.25;
  const moodTerm = (trainee.conditions.mood - 50) * 0.2;
  const affectionTerm = (trainee.relationships.affection - 50) * 0.15;
  const desireTerm = isIntimate ? (trainee.relationships.desire - 40) * 0.3 : 0;

  let conditionPenalty = 0;
  if (!ignoresFatigue) {
    if (trainee.conditions.stress >= 80) conditionPenalty -= 15;
    if (trainee.conditions.exhaustion >= 80) conditionPenalty -= 20;
  }

  let hookAllow: boolean | undefined;
  let hookOffset = 0;
  let hookReasonCode: string | undefined;
  let hookLine: string | undefined;

  const hookRef =
    charDef?.consentProfile.willingnessHook ?? charDef?.hooks?.onActivityWillingness;

  if (hooks && hookRef && charDef) {
    const res = hooks.runHook<WillingnessHookReturn>(
      charDef.packId,
      hookRef,
      buildHookSnapshot(world, assistant, {
        activity: {
          id: activity.id,
          name: activity.name,
          category: activity.category,
          tags: [...activity.tags],
          hours: activity.hours,
        },
      }),
      () => {
        if (!world.run) return 0.5;
        const r = nextRng(world.run.rngState);
        world.run.rngState = r.nextState;
        return r.value;
      },
    );
    if (res.ok && res.value) {
      hookAllow = res.value.allow;
      if (
        res.value.willingnessOffset !== undefined &&
        Number.isFinite(res.value.willingnessOffset)
      ) {
        hookOffset = res.value.willingnessOffset;
      }
      hookReasonCode = res.value.reasonCode;
      hookLine = res.value.line;
    }
  }

  const rawScore =
    50 +
    tagAffinity +
    trustTerm +
    disciplineTerm +
    moodTerm +
    affectionTerm +
    desireTerm +
    conditionPenalty +
    hookOffset;

  const score = round2(clamp(0, 100, rawScore));
  const breakdown: WillingnessBreakdown = {
    tagAffinity: round2(tagAffinity),
    trustTerm: round2(trustTerm),
    disciplineTerm: round2(disciplineTerm),
    moodTerm: round2(moodTerm),
    affectionTerm: round2(affectionTerm),
    desireTerm: round2(desireTerm),
    conditionPenalty,
    customHookOffset: round2(hookOffset),
  };

  // =========================================================================
  // HARD ENGINE INVARIANT: Binary Consent Check for `intimate`-tagged actions
  // NEVER returns "reluctant". Crisis blocks, minimum Trust/Desire gates, and
  // hook denials CANNOT be overridden by script `allow: true` or offsets.
  // =========================================================================
  if (isIntimate) {
    const { health, exhaustion, stress, mood } = trainee.conditions;
    if (health <= 25 || exhaustion >= 85 || stress >= 85 || mood <= 20) {
      return {
        band: "refused",
        score,
        allowed: false,
        isIntimate: true,
        reasonCode: "intimate_crisis_block",
        line: `${charDef?.shortName ?? "They"} shake${charDef?.pronouns.pluralVerb ? "" : "s"} their head softly. "Not tonight—I'm worn out right now. Let's just rest."`,
        breakdown,
      };
    }

    const minTrust =
      activity.minTrust ??
      charDef?.consentProfile.minIntimateTrust ??
      registry.tuning.defaultMinIntimateTrust;
    if (trainee.relationships.trust < minTrust) {
      return {
        band: "refused",
        score,
        allowed: false,
        isIntimate: true,
        reasonCode: "intimate_low_trust",
        line:
          hookAllow === false && hookLine
            ? hookLine
            : `${charDef?.shortName ?? "They"} step${charDef?.pronouns.pluralVerb ? "" : "s"} back kindly. "I'd like to know and trust you better before anything like that."`,
        breakdown,
      };
    }

    const minDesire =
      activity.minDesire ??
      charDef?.consentProfile.minIntimateDesire ??
      registry.tuning.defaultMinIntimateDesire;
    if (trainee.relationships.desire < minDesire) {
      return {
        band: "refused",
        score,
        allowed: false,
        isIntimate: true,
        reasonCode: "intimate_low_desire",
        line:
          hookAllow === false && hookLine
            ? hookLine
            : `${charDef?.shortName ?? "They"} offer${charDef?.pronouns.pluralVerb ? "" : "s"} a warm smile. "I care about you, though I'm just not in that mood right now."`,
        breakdown,
      };
    }

    if (hookAllow === false) {
      return {
        band: "refused",
        score,
        allowed: false,
        isIntimate: true,
        reasonCode: hookReasonCode ?? "intimate_character_boundary",
        line:
          hookLine ??
          `${charDef?.shortName ?? "They"} gently ask for a little more time before taking that step.`,
        breakdown,
      };
    }

    if (score >= 70) {
      return {
        band: "enthusiastic",
        score,
        allowed: true,
        isIntimate: true,
        line: hookLine,
        breakdown,
      };
    }
    if (score >= 50) {
      return {
        band: "willing",
        score,
        allowed: true,
        isIntimate: true,
        line: hookLine,
        breakdown,
      };
    }
    return {
      band: "refused",
      score,
      allowed: false,
      isIntimate: true,
      reasonCode: "intimate_below_willingness_floor",
      line: `${charDef?.shortName ?? "They"} decline${charDef?.pronouns.pluralVerb ? "" : "s"} warmly. "Let's keep things relaxed tonight instead."`,
      breakdown,
    };
  }

  // Non-intimate checks
  if (trainee.conditions.mood <= 15 && activity.tags.includes("risky")) {
    return {
      band: "refused",
      score,
      allowed: false,
      isIntimate: false,
      reasonCode: "low_mood_risky_block",
      line: `${charDef?.shortName ?? "They"} look${charDef?.pronouns.pluralVerb ? "" : "s"} too low-spirited to take on something risky today.`,
      breakdown,
    };
  }

  if (hookAllow === false) {
    return {
      band: "refused",
      score,
      allowed: false,
      isIntimate: false,
      reasonCode: hookReasonCode ?? "character_refused",
      line:
        hookLine ??
        `${charDef?.shortName ?? "They"} would rather skip ${activity.name} right now.`,
      breakdown,
    };
  }

  if (score >= 70) {
    return {
      band: "enthusiastic",
      score,
      allowed: true,
      isIntimate: false,
      line: hookLine,
      breakdown,
    };
  }
  if (score >= 45) {
    return {
      band: "willing",
      score,
      allowed: true,
      isIntimate: false,
      line: hookLine,
      breakdown,
    };
  }
  if (score >= 25) {
    return {
      band: "reluctant",
      score,
      allowed: true,
      isIntimate: false,
      reasonCode: hookReasonCode ?? "reluctant",
      line:
        hookLine ??
        `${charDef?.shortName ?? "They"} sigh${charDef?.pronouns.pluralVerb ? "" : "s"} slightly before agreeing to give ${activity.name} a try.`,
      breakdown,
    };
  }

  return {
    band: "refused",
    score,
    allowed: false,
    isIntimate: false,
    reasonCode: hookReasonCode ?? "low_willingness",
    line:
      hookLine ??
      `${charDef?.shortName ?? "They"} shake${charDef?.pronouns.pluralVerb ? "" : "s"} their head. "I really don't have it in me for ${activity.name} today—could we do something else?"`,
    breakdown,
  };
}
