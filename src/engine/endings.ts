import type {
  CharacterDef,
  ChronicleState,
  ContentRegistry,
  EndingDef,
  EndingEvaluateHookReturn,
  EndingTriggerKind,
  GraduationHookReturn,
  HookRunner,
  PersistedNpcRecord,
  WorldState,
} from "./types.js";
import {
  buildHookSnapshot,
  evaluatePredicate,
  resolveAssistant,
} from "./predicates.js";
import { computeGraduationRewards } from "./economy.js";
import { nextRng } from "./rng.js";

export function canManuallyGraduate(
  world: WorldState,
  registry: ContentRegistry,
): { allowed: boolean; reason?: string } {
  const run = world.run;
  if (!run) return { allowed: false, reason: "No active trainee run." };
  const charDef = registry.characters[run.trainee.characterId];
  if (!charDef) return { allowed: false, reason: "Character definition missing." };

  const daysInRun = world.absoluteDay - run.startDay + 1;
  if (daysInRun < charDef.graduation.minDay) {
    return {
      allowed: false,
      reason: `Minimum training baseline not met (${daysInRun}/${charDef.graduation.minDay} days).`,
    };
  }
  if (
    charDef.graduation.requireFlag &&
    !world.flags.includes(charDef.graduation.requireFlag)
  ) {
    return {
      allowed: false,
      reason: `Required story milestone incomplete (${charDef.graduation.requireFlag}).`,
    };
  }
  return { allowed: true };
}

export function evaluateEnding(
  world: WorldState,
  triggerKind: EndingTriggerKind,
  registry: ContentRegistry,
  hooks?: HookRunner,
): EndingDef {
  const run = world.run;
  const trainee = run?.trainee;
  const charDef: CharacterDef | undefined = trainee
    ? registry.characters[trainee.characterId]
    : undefined;
  const assistant = resolveAssistant(
    world,
    registry,
    run?.activeAssistantId ?? null,
  );

  // Collect candidate endings (character-specific + global matching group)
  const candidates: EndingDef[] = [];
  for (const ending of Object.values(registry.endings)) {
    if (ending.characterOnly && ending.characterOnly !== charDef?.id) {
      continue;
    }
    if (
      charDef &&
      ending.characterOnly === undefined &&
      Object.values(registry.characters).some((c) =>
        c.endings.includes(ending.id),
      ) &&
      !charDef.endings.includes(ending.id)
    ) {
      // Belongs exclusively to a different character's endings list
      continue;
    }
    if (triggerKind === "crisis") {
      if (ending.endingGroup === "graduation") continue;
    } else {
      if (ending.endingGroup === "crisis_only") continue;
    }
    candidates.push(ending);
  }

  let blockedIds = new Set<string>();
  let unlockedIds = new Set<string>();
  let bonusFlags: string[] = [];

  if (hooks && charDef?.hooks?.onEndingEvaluate && run) {
    const res = hooks.runHook<EndingEvaluateHookReturn>(
      charDef.packId,
      charDef.hooks.onEndingEvaluate,
      buildHookSnapshot(world, assistant, { triggerKind }),
      () => {
        const r = nextRng(run.rngState);
        run.rngState = r.nextState;
        return r.value;
      },
    );
    if (res.ok && res.value) {
      blockedIds = new Set(res.value.blockEndingIds ?? []);
      unlockedIds = new Set(res.value.unlockEndingIds ?? []);
      bonusFlags = res.value.bonusFlags ?? [];
    }
  }

  // Temporarily project bonus flags for evaluation without mutating world
  const evalWorld: WorldState =
    bonusFlags.length > 0
      ? { ...world, flags: [...new Set([...world.flags, ...bonusFlags])] }
      : world;

  candidates.sort((a, b) => {
    if (b.priority !== a.priority) return b.priority - a.priority;
    const tb = (b.specificTieBreakWeight ?? 0) - (a.specificTieBreakWeight ?? 0);
    if (tb !== 0) return tb;
    return a.id.localeCompare(b.id);
  });

  for (const ending of candidates) {
    if (blockedIds.has(ending.id)) continue;
    if (unlockedIds.has(ending.id)) return ending;
    if (
      evaluatePredicate(ending.conditions, {
        world: evalWorld,
        registry,
        assistant,
        hooks,
        ownerPackId: registry.entityOwnerPack[ending.id] ?? charDef?.packId,
      })
    ) {
      return ending;
    }
  }

  // Guaranteed safe fallback (priority 0)
  const fallback = registry.endings["core.ending_quiet_fresh_start"];
  if (fallback) return fallback;
  const zeroPriority = Object.values(registry.endings).find(
    (e) => e.priority === 0,
  );
  if (zeroPriority) return zeroPriority;
  return {
    id: "core.ending_quiet_fresh_start",
    title: "A Quiet Fresh Start",
    priority: 0,
    endingGroup: "any",
    tier: "neutral",
    conditions: {},
    scene: "core.scene_ending_quiet_fresh_start",
    postRun: { npcStatus: "visiting", romanceActive: false },
  };
}

export interface GraduationCommitResult {
  ending: EndingDef;
  rewardGold: number;
  rewardSkillPts: number;
  rewardRenown: number;
  npcRecord: PersistedNpcRecord;
  logMessages: string[];
}

export function createEmptyChronicle(): ChronicleState {
  return {
    schemaVersion: 1,
    unlockedEndings: {},
    unlockedCgs: [],
    totalRunsCompleted: 0,
  };
}

export function commitGraduation(
  world: WorldState,
  ending: EndingDef,
  registry: ContentRegistry,
  hooks?: HookRunner,
  chronicle?: ChronicleState,
  nowIso = "2026-12-28T06:00:00.000Z",
): GraduationCommitResult {
  const run = world.run;
  if (!run) {
    throw new Error("Cannot commit graduation without an active run.");
  }
  const trainee = run.trainee;
  const charDef = registry.characters[trainee.characterId];
  const assistant = resolveAssistant(world, registry, run.activeAssistantId);
  const { rewardGold, rewardSkillPts, rewardRenown } = computeGraduationRewards(
    trainee,
    ending,
  );

  world.player.gold += rewardGold;
  world.player.skillPoints += rewardSkillPts;
  world.player.renown = Math.min(999, world.player.renown + rewardRenown);
  if (world.player.gold > 0) world.tightPurse = false;

  const logMessages: string[] = [];
  let extraMeta: Record<string, unknown> | undefined;

  if (hooks && charDef?.hooks?.onGraduation) {
    const res = hooks.runHook<GraduationHookReturn>(
      charDef.packId,
      charDef.hooks.onGraduation,
      buildHookSnapshot(world, assistant, { endingId: ending.id }),
      () => {
        const r = nextRng(run.rngState);
        run.rngState = r.nextState;
        return r.value;
      },
    );
    if (res.ok && res.value) {
      if (res.value.extraFlags) {
        for (const f of res.value.extraFlags) {
          if (!world.flags.includes(f)) world.flags.push(f);
        }
      }
      if (res.value.npcMeta) extraMeta = res.value.npcMeta;
      if (res.value.logMessages) logMessages.push(...res.value.logMessages);
    }
  }

  // Wage discount for past trainees based on ending/relationship
  let weeklyWageGold = 15;
  if (ending.postRun.wageOverrideGold !== undefined) {
    weeklyWageGold = ending.postRun.wageOverrideGold;
  } else if (
    ending.postRun.romanceActive ||
    ending.id.includes("assistant") ||
    ending.id.includes("partner") ||
    ending.id.includes("love")
  ) {
    weeklyWageGold = 0;
  } else if (trainee.relationships.trust >= 70) {
    weeklyWageGold = 8;
  }

  const npcRecord: PersistedNpcRecord = {
    characterId: trainee.characterId,
    name: charDef?.name ?? trainee.characterId,
    species: charDef?.species ?? "unknown",
    endingId: ending.id,
    endingTier: ending.tier,
    finalAttributes: { ...trainee.attributes },
    finalSkills: { ...trainee.skills },
    relationships: { ...trainee.relationships },
    perks: [],
    postRunStatus: ending.postRun.npcStatus,
    romanceActive: ending.postRun.romanceActive,
    romancePreference: charDef?.romancePreference ?? "monogamous",
    weeklyWageGold,
    ...(extraMeta ? { meta: extraMeta } : {}),
  };

  world.npcs[trainee.characterId] = npcRecord;

  if (chronicle) {
    chronicle.unlockedEndings[ending.id] = {
      characterId: trainee.characterId,
      endingId: ending.id,
      title: ending.title,
      tier: ending.tier,
      unlockedAtIso: nowIso,
      runDayCount: Math.max(1, world.absoluteDay - run.startDay + 1),
      flags: [...world.flags],
    };
    if (
      ending.postRun.unlockPortrait &&
      !chronicle.unlockedCgs.includes(ending.postRun.unlockPortrait)
    ) {
      chronicle.unlockedCgs.push(ending.postRun.unlockPortrait);
    }
    chronicle.totalRunsCompleted += 1;
  }

  world.run = null;
  return {
    ending,
    rewardGold,
    rewardSkillPts,
    rewardRenown,
    npcRecord,
    logMessages,
  };
}
