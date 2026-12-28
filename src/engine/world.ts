import {
  BASE_ATTRIBUTE_IDS,
  CORE_SKILL_IDS,
  type BaseAttributeId,
  type BlockAssignment,
  type ContentRegistry,
  type DayPlan,
  type PackRef,
  type PlayerState,
  type PronounSet,
  type SaveEnvelope,
  type ScheduleTemplate,
  type SkillId,
  type TraineeState,
  type WeeklySchedule,
  type WorldState,
} from "./types.js";
import { resolveAssistant } from "./predicates.js";
import { evaluateWillingness } from "./willingness.js";

export interface PlayerCreationInput {
  name: string;
  sanctuaryName?: string;
  pronouns: PronounSet;
  anatomyTags?: string[];
  raceId: string;
  originId: string;
  traits?: string[];
  enabledWarnings?: string[];
  showExactOdds?: boolean;
  pauseEveryNight?: boolean;
}

export function createEmptyDayPlan(): DayPlan {
  return { dayBlocks: [], nightBlocks: [] };
}

export function createEmptyWeeklySchedule(): WeeklySchedule {
  return {
    days: [
      createEmptyDayPlan(),
      createEmptyDayPlan(),
      createEmptyDayPlan(),
      createEmptyDayPlan(),
      createEmptyDayPlan(),
      createEmptyDayPlan(),
      createEmptyDayPlan(),
    ],
  };
}

export function createNewWorld(
  input: PlayerCreationInput,
  registry: ContentRegistry,
  seed = 1337,
): WorldState {
  const race = registry.races[input.raceId];
  if (!race) throw new Error(`Unknown raceId: ${input.raceId}`);
  const origin = registry.origins[input.originId];
  if (!origin) throw new Error(`Unknown originId: ${input.originId}`);

  const attributes: Record<BaseAttributeId, number> = {
    str: 15,
    agi: 15,
    vit: 15,
    int: 15,
    arc: 15,
    cha: 15,
    dis: 15,
  };
  for (const attr of BASE_ATTRIBUTE_IDS) {
    attributes[attr] += race.attributeOffsets[attr] ?? 0;
    attributes[attr] += origin.statOffsets[attr] ?? 0;
  }

  const skills: Record<string, number> = {};
  for (const s of CORE_SKILL_IDS) skills[s] = 10;
  for (const s of Object.keys(registry.skills)) {
    if (skills[s] === undefined) skills[s] = 10;
  }
  for (const [k, offset] of Object.entries(origin.statOffsets)) {
    if (!BASE_ATTRIBUTE_IDS.includes(k as BaseAttributeId)) {
      skills[k] = (skills[k] ?? 10) + offset;
    }
  }

  const traitIds = input.traits ?? [];
  let bonusSp = 0;
  for (const tId of traitIds) {
    const trait = registry.traits[tId];
    if (trait?.skillPointBonus) bonusSp += trait.skillPointBonus;
  }

  const player: PlayerState = {
    name: input.name.trim() || "Mentor",
    sanctuaryName: input.sanctuaryName?.trim() || "The Wayfarer's Hearth",
    pronouns: { ...input.pronouns },
    anatomyTags: [...(input.anatomyTags ?? [])],
    raceId: input.raceId,
    originId: input.originId,
    traits: [...traitIds],
    attributes,
    skills,
    perks: [...origin.startingPerks],
    renown: origin.startingRenown,
    gold: origin.startingGold,
    skillPoints: bonusSp,
    mentorship: 10,
  };

  void seed; // Seed is stored per run inside startTraineeRun
  return {
    absoluteDay: 1,
    yearPC: registry.tuning.startYearPC,
    player,
    sanctuaryUpgrades: {
      training_yard: 0,
      library: 0,
      workshop: 0,
      guest_quarters: 0,
      bathhouse: 0,
      parlor: 0,
      kitchen: 0,
    },
    flags: [],
    completedQuests: [],
    inventory: {},
    savedTemplates: [],
    npcs: {},
    tightPurse: false,
    contentSettings: {
      enabledWarnings: input.enabledWarnings ?? [
        "adult-consensual",
        "adult-forward",
        "mild-prejudice",
      ],
      showExactOdds: input.showExactOdds ?? true,
      pauseEveryNight: input.pauseEveryNight ?? false,
    },
    run: null,
  };
}

export function canRecruitCharacter(
  characterId: string,
  world: WorldState,
  registry: ContentRegistry,
): { allowed: boolean; reasons: string[] } {
  const charDef = registry.characters[characterId];
  if (!charDef) return { allowed: false, reasons: ["Character not found."] };
  const reasons: string[] = [];

  if (world.player.renown < charDef.unlock.minRenown) {
    reasons.push(
      `Requires Renown ${charDef.unlock.minRenown} (current: ${world.player.renown}).`,
    );
  }
  for (const warn of charDef.unlock.requiresWarningAck) {
    if (!world.contentSettings.enabledWarnings.includes(warn)) {
      reasons.push(`Requires content warning acknowledgement: ${warn}`);
    }
  }
  return { allowed: reasons.length === 0, reasons };
}

export function startTraineeRun(
  world: WorldState,
  characterId: string,
  assistantId: string | null,
  registry: ContentRegistry,
  seed = 1337,
): WorldState {
  if (world.run) {
    throw new Error("A trainee run is already active.");
  }
  const check = canRecruitCharacter(characterId, world, registry);
  if (!check.allowed) {
    throw new Error(`Cannot recruit ${characterId}: ${check.reasons.join(" ")}`);
  }
  const charDef = registry.characters[characterId];
  if (!charDef) throw new Error(`Unknown characterId: ${characterId}`);

  if (assistantId !== null && !resolveAssistant(world, registry, assistantId)) {
    throw new Error(`Unknown or unavailable assistantId: ${assistantId}`);
  }

  const attributes: Record<BaseAttributeId, number> = {
    ...charDef.startingStats.attributes,
  };
  const skills = Object.fromEntries(
    CORE_SKILL_IDS.map((s) => [s, charDef.startingStats.skills[s] ?? 0]),
  ) as Record<SkillId, number>;
  for (const s of Object.keys(registry.skills)) {
    skills[s] = charDef.startingStats.skills[s] ?? skills[s] ?? 0;
  }
  for (const [k, v] of Object.entries(charDef.startingStats.skills)) {
    skills[k] = v;
  }

  const customStats: Record<string, number> = {};
  for (const cs of charDef.customStats) {
    customStats[cs.id] = cs.initial;
  }

  const trainee: TraineeState = {
    characterId,
    attributes,
    startingAttributes: { ...attributes },
    skills,
    startingSkills: { ...skills } as Record<SkillId, number>,
    conditions: { ...charDef.startingStats.conditions },
    relationships: { ...charDef.startingStats.relationships },
    customStats,
    bonusCaps: {},
    completedMilestones: [],
    consecutiveHighStressDays: 0,
    refusalsThisWeek: {},
    dailyIntimateRefusalBonusUsed: false,
    warnedConditionsThisWeek: {},
  };

  world.run = {
    trainee,
    startDay: world.absoluteDay,
    activeAssistantId: assistantId,
    schedule: createEmptyWeeklySchedule(),
    cursor: {
      dayOfWeek: 0,
      phase: "day",
      blockIndex: 0,
      hoursElapsedInPhase: 0,
      nightPausedHandled: false,
    },
    pendingSceneQueue: charDef.introSceneId ? [charDef.introSceneId] : [],
    activeScene: null,
    pauseReason: null,
    rngState: seed >>> 0,
    log: [
      {
        day: world.absoluteDay,
        phase: "system",
        category: "milestone",
        message: `${charDef.name} arrived at ${world.player.sanctuaryName}.`,
      },
    ],
  };

  return world;
}

export function spendTrainerPerk(
  world: WorldState,
  perkId: string,
  registry: ContentRegistry,
): { ok: boolean; reason?: string } {
  const perk = registry.perks[perkId];
  if (!perk) return { ok: false, reason: `Unknown perk: ${perkId}` };
  if (world.player.perks.includes(perkId)) {
    return { ok: false, reason: "Perk already unlocked." };
  }
  for (const req of perk.requiresPerks) {
    if (!world.player.perks.includes(req)) {
      return { ok: false, reason: `Requires prerequisite perk: ${req}` };
    }
  }
  if (world.player.skillPoints < perk.costSp) {
    return {
      ok: false,
      reason: `Need ${perk.costSp} SP (have ${world.player.skillPoints}).`,
    };
  }
  world.player.skillPoints -= perk.costSp;
  world.player.perks.push(perkId);
  return { ok: true };
}

export function saveScheduleTemplate(
  world: WorldState,
  template: ScheduleTemplate,
): void {
  const clone: ScheduleTemplate = JSON.parse(JSON.stringify(template));
  const idx = world.savedTemplates.findIndex((t) => t.id === clone.id);
  if (idx >= 0) {
    world.savedTemplates[idx] = clone;
  } else {
    world.savedTemplates.push(clone);
  }
}

export function applyScheduleTemplate(
  world: WorldState,
  templateId: string,
  registry: ContentRegistry,
  targetDayIndex?: number,
): { applied: boolean; flaggedSlots: Array<{ day: number; phase: string; activityId: string; reason: string }> } {
  const run = world.run;
  if (!run) return { applied: false, flaggedSlots: [] };
  const tpl = world.savedTemplates.find((t) => t.id === templateId);
  if (!tpl) return { applied: false, flaggedSlots: [] };

  const assistant = resolveAssistant(world, registry, run.activeAssistantId);
  const flaggedSlots: Array<{
    day: number;
    phase: string;
    activityId: string;
    reason: string;
  }> = [];

  const checkBlocks = (
    dayIdx: number,
    phase: "day" | "night",
    blocks: BlockAssignment[],
  ): BlockAssignment[] =>
    blocks.map((b) => {
      const act = registry.activities[b.activityId];
      if (!act) {
        flaggedSlots.push({
          day: dayIdx,
          phase,
          activityId: b.activityId,
          reason: "Activity not found in registry.",
        });
      } else {
        const w = evaluateWillingness(act, world, registry, assistant);
        if (!w.allowed) {
          flaggedSlots.push({
            day: dayIdx,
            phase,
            activityId: b.activityId,
            reason: w.reasonCode ?? "refused",
          });
        }
      }
      return { ...b };
    });

  if (tpl.scope === "week" && tpl.days) {
    for (let i = 0; i < 7; i += 1) {
      const src = tpl.days[i];
      if (!src) continue;
      run.schedule.days[i] = {
        dayBlocks: checkBlocks(i, "day", src.dayBlocks),
        nightBlocks: checkBlocks(i, "night", src.nightBlocks),
      };
    }
  } else if (tpl.scope === "day" && tpl.dayBlocks) {
    const idx = targetDayIndex ?? 0;
    const day = run.schedule.days[idx];
    if (day) {
      day.dayBlocks = checkBlocks(idx, "day", tpl.dayBlocks);
    }
  } else if (tpl.scope === "night" && tpl.nightBlocks) {
    const idx = targetDayIndex ?? 0;
    const day = run.schedule.days[idx];
    if (day) {
      day.nightBlocks = checkBlocks(idx, "night", tpl.nightBlocks);
    }
  }

  return { applied: true, flaggedSlots };
}

export function createSaveEnvelope(
  world: WorldState,
  requiredPacks: PackRef[],
  slotId = "manual_1",
  label = "Save Slot",
  appVersion = "0.1.0",
  savedAtIso = new Date().toISOString(),
): SaveEnvelope {
  return {
    schemaVersion: 1,
    appVersion,
    savedAtIso,
    slotId,
    label,
    requiredPacks: requiredPacks.map((p) => ({ ...p })),
    world: JSON.parse(JSON.stringify(world)) as WorldState,
  };
}

export function restoreSaveEnvelope(rawJson: string): SaveEnvelope {
  const parsed = JSON.parse(rawJson) as SaveEnvelope;
  if (parsed.schemaVersion !== 1 || !parsed.world || !parsed.world.player) {
    throw new Error("Invalid or unsupported SaveEnvelope format.");
  }
  return parsed;
}

export function swapActiveAssistant(
  world: WorldState,
  assistantId: string | null,
  registry: ContentRegistry,
): { ok: boolean; reason?: string } {
  const run = world.run;
  if (!run) {
    return { ok: false, reason: "No active trainee run." };
  }
  const canSwap =
    run.cursor.dayOfWeek === 0 &&
    run.cursor.phase === "day" &&
    run.cursor.blockIndex === 0 &&
    run.cursor.hoursElapsedInPhase === 0;
  if (!canSwap) {
    return {
      ok: false,
      reason: "Lead Assistant can only be changed on Monday morning before starting the week.",
    };
  }
  if (assistantId !== null) {
    const resolved = resolveAssistant(world, registry, assistantId);
    if (!resolved) {
      return { ok: false, reason: `Assistant '${assistantId}' is unavailable.` };
    }
    run.log.push({
      day: world.absoluteDay,
      phase: "system",
      category: "milestone",
      message: `Assigned ${resolved.name} as Lead Assistant.`,
    });
  } else {
    run.log.push({
      day: world.absoluteDay,
      phase: "system",
      category: "milestone",
      message: "Stepped down Lead Assistant for this week.",
    });
  }
  run.activeAssistantId = assistantId;
  return { ok: true };
}

