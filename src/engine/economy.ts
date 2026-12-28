import type {
  ActivityDef,
  ContentRegistry,
  EndingDef,
  EndingTier,
  ResolvedAssistant,
  TraineeState,
  WillingnessBand,
  WorldState,
} from "./types.js";
import { applyDeltas, clamp, getActorStatValue } from "./stats.js";

const ENDING_TIER_MULTIPLIER: Record<EndingTier, number> = {
  unique_best: 1.5,
  unique_good: 1.25,
  specialized: 1.15,
  generic_good: 1.0,
  neutral: 0.75,
  bad_ending: 0.35,
};

export function computeJobPayout(
  activity: ActivityDef,
  trainee: TraineeState,
  world: WorldState,
  willingnessBand: WillingnessBand,
  registry: ContentRegistry,
  actorIsPlayer = false,
): number {
  if (activity.goldReward <= 0) return 0;
  const actor = actorIsPlayer ? world.player : trainee;
  const primarySkill = activity.primaryJobStat?.skill
    ? getActorStatValue(actor, activity.primaryJobStat.skill)
    : 0;
  const primaryAttr = activity.primaryJobStat?.attribute
    ? actor.attributes[activity.primaryJobStat.attribute] ?? 0
    : 0;

  const renownMult = 1 + Math.min(0.5, world.player.renown * 0.004);
  const workshopTier = clamp(0, 3, world.sanctuaryUpgrades.workshop ?? 0);
  const workshopMult =
    workshopTier > 0 && activity.tags.includes("craft")
      ? 1 + 0.08 * workshopTier
      : 1.0;
  const willingMult =
    !actorIsPlayer && willingnessBand === "enthusiastic" ? 1.08 : 1.0;

  let perkJobMult = 1.0;
  for (const perkId of world.player.perks) {
    const m = registry.perks[perkId]?.jobPayMultiplier;
    if (m !== undefined) perkJobMult *= m;
  }

  return Math.round(
    activity.goldReward *
      (1 + primarySkill / 120 + primaryAttr / 240) *
      renownMult *
      workshopMult *
      willingMult *
      perkJobMult,
  );
}

export function computeWeeklyExpenses(
  world: WorldState,
  assistant: ResolvedAssistant | null,
  registry: ContentRegistry,
): { upkeepGold: number; assistantWageGold: number; totalGold: number } {
  const kitchenTier = clamp(0, 3, world.sanctuaryUpgrades.kitchen ?? 0);
  const upkeepGold =
    registry.tuning.kitchenUpkeepByTier[kitchenTier] ??
    registry.tuning.baseWeeklyUpkeepGold;
  const assistantWageGold = assistant ? assistant.weeklyWageGold : 0;
  return {
    upkeepGold,
    assistantWageGold,
    totalGold: upkeepGold + assistantWageGold,
  };
}

export interface SundayEconomyResult {
  upkeepPaid: number;
  wagePaid: number;
  enteredTightPurse: boolean;
  exitedTightPurse: boolean;
  pausedAssistantId: string | null;
}

export function applySundayEconomyWrapUp(
  world: WorldState,
  assistant: ResolvedAssistant | null,
  registry: ContentRegistry,
): SundayEconomyResult {
  const { upkeepGold, assistantWageGold, totalGold } = computeWeeklyExpenses(
    world,
    assistant,
    registry,
  );
  const wasTight = world.tightPurse;
  let upkeepPaid = 0;
  let wagePaid = 0;
  let pausedAssistantId: string | null = null;

  if (world.player.gold >= totalGold) {
    world.player.gold -= totalGold;
    upkeepPaid = upkeepGold;
    wagePaid = assistantWageGold;
    world.tightPurse = false;
  } else if (world.player.gold >= upkeepGold) {
    world.player.gold -= upkeepGold;
    upkeepPaid = upkeepGold;
    // Pause paid assistant gracefully when unable to pay wage
    if (assistant && assistant.weeklyWageGold > 0 && world.run) {
      pausedAssistantId = assistant.id;
      world.run.activeAssistantId = null;
    }
    world.tightPurse = world.player.gold === 0;
  } else {
    upkeepPaid = world.player.gold;
    world.player.gold = 0;
    if (assistant && assistant.weeklyWageGold > 0 && world.run) {
      pausedAssistantId = assistant.id;
      world.run.activeAssistantId = null;
    }
    world.tightPurse = true;
  }

  return {
    upkeepPaid,
    wagePaid,
    enteredTightPurse: !wasTight && world.tightPurse,
    exitedTightPurse: wasTight && !world.tightPurse,
    pausedAssistantId,
  };
}

export function purchaseSanctuaryUpgrade(
  world: WorldState,
  facilityId: string,
  registry: ContentRegistry,
): { ok: boolean; newTier?: number; costGold?: number; reason?: string } {
  const currentTier = world.sanctuaryUpgrades[facilityId] ?? 0;
  if (currentTier >= 3) {
    return { ok: false, reason: "Facility is already at Tier 3." };
  }
  const costGold = registry.tuning.upgradeCosts[currentTier];
  if (costGold === undefined) {
    return { ok: false, reason: "No upgrade tier defined." };
  }
  if (world.player.gold < costGold) {
    return { ok: false, reason: `Insufficient gold (need ${costGold}g).` };
  }
  world.player.gold -= costGold;
  const newTier = currentTier + 1;
  world.sanctuaryUpgrades[facilityId] = newTier;
  if (world.player.gold > 0) world.tightPurse = false;
  return { ok: true, newTier, costGold };
}

export function computeGraduationRewards(
  trainee: TraineeState,
  ending: EndingDef,
): {
  totalGrowthScore: number;
  rewardGold: number;
  rewardSkillPts: number;
  rewardRenown: number;
} {
  let totalGrowthScore = 0;
  for (const [attr, finalVal] of Object.entries(trainee.attributes)) {
    const startVal =
      trainee.startingAttributes[attr as keyof typeof trainee.startingAttributes] ?? 0;
    totalGrowthScore += Math.max(0, finalVal - startVal);
  }
  for (const [skill, finalVal] of Object.entries(trainee.skills)) {
    const startVal = trainee.startingSkills[skill] ?? 0;
    totalGrowthScore += Math.max(0, finalVal - startVal);
  }

  const tierMult = ENDING_TIER_MULTIPLIER[ending.tier] ?? 1.0;
  const milestoneBonus = trainee.completedMilestones.length;

  const rewardGold = Math.round(
    (120 + totalGrowthScore * 1.4 + milestoneBonus * 80) * tierMult,
  );
  const rewardSkillPts = Math.max(
    1,
    Math.round((2 + totalGrowthScore / 140 + milestoneBonus * 0.75) * tierMult),
  );
  const rewardRenown = Math.max(
    2,
    Math.round(
      (8 + milestoneBonus * 4 + (ending.tier === "bad_ending" ? -4 : 0)) *
        tierMult,
    ),
  );

  return {
    totalGrowthScore: Math.round(totalGrowthScore * 100) / 100,
    rewardGold,
    rewardSkillPts,
    rewardRenown,
  };
}

export function buyAndUseItem(
  world: WorldState,
  itemId: string,
  registry: ContentRegistry,
  assistant: ResolvedAssistant | null,
): { ok: boolean; reason?: string } {
  const item = registry.items[itemId];
  if (!item) return { ok: false, reason: `Unknown item: ${itemId}` };
  if (!world.run) return { ok: false, reason: "No active trainee to receive item." };
  if (world.player.gold < item.priceGold) {
    return { ok: false, reason: `Insufficient gold (need ${item.priceGold}g).` };
  }
  world.player.gold -= item.priceGold;
  applyDeltas(world, item.effects, registry, assistant, "trainee");
  world.run.log.push({
    day: world.absoluteDay,
    phase: world.run.cursor.phase,
    category: "economy",
    message: `Gave ${item.name} (-${item.priceGold}g).`,
  });
  return { ok: true };
}

