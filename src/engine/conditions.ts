import type {
  ConditionId,
  ContentRegistry,
  TraineeState,
} from "./types.js";
import { clamp, round2 } from "./stats.js";

export function applyFreeLightRest(trainee: TraineeState, hours: number): void {
  if (hours <= 0) return;
  trainee.conditions.exhaustion = round2(
    clamp(0, 100, trainee.conditions.exhaustion - 2 * hours),
  );
  trainee.conditions.stress = round2(
    clamp(0, 100, trainee.conditions.stress - 1 * hours),
  );
  trainee.conditions.mood = round2(
    clamp(0, 100, trainee.conditions.mood + 0.5 * hours),
  );
}

export interface OvernightSleepResult {
  exhaustionRecovery: number;
  stressRecovery: number;
  healthRecovery: number;
  moodDrift: number;
  pushedLateApplied: boolean;
}

export function applyOvernightSleep(
  trainee: TraineeState,
  guestQuartersTier: number,
  pantryTier: number,
  tightPurse: boolean,
  pushedLate = false,
  hasNightOwlTrait = false,
): OvernightSleepResult {
  const gqTier = clamp(0, 3, guestQuartersTier);
  const pTier = clamp(0, 3, pantryTier);

  const exhaustionRecovery = Math.round(34 * (1 + 0.2 * gqTier));
  const stressRecovery = Math.round(10 * (1 + 0.1 * gqTier));
  const healthRecovery = Math.round(6 * (1 + 0.25 * gqTier));

  if (pushedLate) {
    const mult = hasNightOwlTrait ? 0.5 : 1.0;
    trainee.conditions.exhaustion = round2(
      clamp(0, 100, trainee.conditions.exhaustion + 20 * mult),
    );
    trainee.conditions.stress = round2(
      clamp(0, 100, trainee.conditions.stress + 10 * mult),
    );
    trainee.conditions.mood = round2(
      clamp(0, 100, trainee.conditions.mood - 6 * mult),
    );
  } else {
    trainee.conditions.exhaustion = round2(
      clamp(0, 100, trainee.conditions.exhaustion - exhaustionRecovery),
    );
    trainee.conditions.stress = round2(
      clamp(0, 100, trainee.conditions.stress - stressRecovery),
    );
    trainee.conditions.health = round2(
      clamp(0, 100, trainee.conditions.health + healthRecovery),
    );
  }

  // Stress >= 60-79 adds gentle daily mood friction
  if (trainee.conditions.stress >= 60 && trainee.conditions.stress < 80) {
    trainee.conditions.mood = round2(
      clamp(0, 100, trainee.conditions.mood - 1),
    );
  }

  // Mood equilibrium drift (midnight): 2 points toward target
  const targetMood = tightPurse ? 40 : 55 + 5 * pTier;
  let moodDrift = 0;
  if (trainee.conditions.mood < targetMood) {
    moodDrift = Math.min(2, targetMood - trainee.conditions.mood);
  } else if (trainee.conditions.mood > targetMood) {
    moodDrift = -Math.min(2, trainee.conditions.mood - targetMood);
  }
  trainee.conditions.mood = round2(
    clamp(0, 100, trainee.conditions.mood + moodDrift),
  );

  // Tight Purse simple stew penalty (-2 mood/day)
  if (tightPurse) {
    trainee.conditions.mood = round2(
      clamp(0, 100, trainee.conditions.mood - 2),
    );
  }

  // Reset daily consent-refusal bonus flag
  trainee.dailyIntimateRefusalBonusUsed = false;

  // Track consecutive high-stress days (>= 95)
  if (trainee.conditions.stress >= 95) {
    trainee.consecutiveHighStressDays += 1;
  } else {
    trainee.consecutiveHighStressDays = 0;
  }

  return {
    exhaustionRecovery: pushedLate ? 0 : exhaustionRecovery,
    stressRecovery: pushedLate ? 0 : stressRecovery,
    healthRecovery: pushedLate ? 0 : healthRecovery,
    moodDrift,
    pushedLateApplied: pushedLate,
  };
}

export type ConditionCheckResult =
  | { kind: "none" }
  | { kind: "warning"; condition: ConditionId; value: number }
  | { kind: "crisis"; crisisType: "collapse" | "burnout" | "medical" };

export function checkConditionThresholds(
  trainee: TraineeState,
  registry: ContentRegistry,
  checkBurnout = true,
): ConditionCheckResult {
  const t = registry.tuning;
  if (trainee.conditions.health <= t.healthEmergencyThreshold) {
    return { kind: "crisis", crisisType: "medical" };
  }
  if (trainee.conditions.exhaustion >= t.exhaustionCollapseThreshold) {
    return { kind: "crisis", crisisType: "collapse" };
  }
  if (
    checkBurnout &&
    trainee.conditions.stress >= t.stressBurnoutThreshold &&
    trainee.consecutiveHighStressDays >= 2
  ) {
    return { kind: "crisis", crisisType: "burnout" };
  }

  if (
    trainee.conditions.exhaustion >= t.exhaustionWarningThreshold &&
    !trainee.warnedConditionsThisWeek.exhaustion
  ) {
    trainee.warnedConditionsThisWeek.exhaustion = true;
    return {
      kind: "warning",
      condition: "exhaustion",
      value: trainee.conditions.exhaustion,
    };
  }
  if (
    trainee.conditions.stress >= t.stressWarningThreshold &&
    !trainee.warnedConditionsThisWeek.stress
  ) {
    trainee.warnedConditionsThisWeek.stress = true;
    return {
      kind: "warning",
      condition: "stress",
      value: trainee.conditions.stress,
    };
  }
  if (
    trainee.conditions.health <= t.healthWarningThreshold &&
    !trainee.warnedConditionsThisWeek.health
  ) {
    trainee.warnedConditionsThisWeek.health = true;
    return {
      kind: "warning",
      condition: "health",
      value: trainee.conditions.health,
    };
  }

  return { kind: "none" };
}
