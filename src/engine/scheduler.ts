import type {
  ActivityCompleteHookReturn,
  ActivityDef,
  BaseAttributeId,
  BlockAssignment,
  ContentRegistry,
  CustomStatTickHookReturn,
  DayPlan,
  HookRunner,
  PauseReason,
  ResolvedAssistant,
  StateDeltas,
  WeekStartHookReturn,
  WorldState,
} from "./types.js";
import { getCalendarDate } from "./calendar.js";
import {
  applyFreeLightRest,
  applyOvernightSleep,
  checkConditionThresholds,
} from "./conditions.js";
import { applySundayEconomyWrapUp, computeJobPayout } from "./economy.js";
import { canManuallyGraduate, evaluateEnding } from "./endings.js";
import {
  buildHookSnapshot,
  isActivityUnlocked,
  resolveAssistant,
} from "./predicates.js";
import { nextRng } from "./rng.js";
import {
  applyDeltas,
  applyPlayerCoachingGrowth,
  clamp,
  computeActivityStatGain,
  round2,
} from "./stats.js";
import { evaluateWillingness } from "./willingness.js";

export interface ScheduleValidationError {
  phase: "day" | "night";
  blockIndex: number;
  activityId: string;
  message: string;
}

export function validateDayPlan(
  dayPlan: DayPlan,
  weekdayIndex: number,
  registry: ContentRegistry,
): { valid: boolean; errors: ScheduleValidationError[] } {
  const errors: ScheduleValidationError[] = [];
  const isWeekend = weekdayIndex >= 5;

  const checkPhase = (phase: "day" | "night", blocks: BlockAssignment[]) => {
    const budget =
      phase === "day" ? registry.tuning.dayHours : registry.tuning.nightHours;
    let totalHours = 0;
    blocks.forEach((b, i) => {
      const act = registry.activities[b.activityId];
      if (!act) {
        errors.push({
          phase,
          blockIndex: i,
          activityId: b.activityId,
          message: `Unknown activity: ${b.activityId}`,
        });
        return;
      }
      if (!act.slotEligibility.includes(phase)) {
        errors.push({
          phase,
          blockIndex: i,
          activityId: b.activityId,
          message: `${act.name} is not eligible for ${phase} blocks.`,
        });
      }
      if (isWeekend && !act.allowWeekends) {
        errors.push({
          phase,
          blockIndex: i,
          activityId: b.activityId,
          message: `${act.name} is not available on weekends.`,
        });
      }
      totalHours += act.hours;
    });
    if (totalHours > budget) {
      errors.push({
        phase,
        blockIndex: -1,
        activityId: "",
        message: `${phase} schedule uses ${totalHours}h (max ${budget}h).`,
      });
    }
  };

  checkPhase("day", dayPlan.dayBlocks);
  checkPhase("night", dayPlan.nightBlocks);
  return { valid: errors.length === 0, errors };
}

function executeActivityBlock(
  activity: ActivityDef,
  assignment: BlockAssignment,
  world: WorldState,
  registry: ContentRegistry,
  assistant: ResolvedAssistant | null,
  hooks?: HookRunner,
):
  | { ok: true }
  | { ok: false; reasonCode: string; line: string; isIntimate: boolean } {
  const run = world.run!;
  const trainee = run.trainee;
  const charDef = registry.characters[trainee.characterId]!;
  const isIntimate = activity.tags.includes("intimate");

  // Unlock gate check
  if (!isActivityUnlocked(activity, world, registry, assistant, hooks)) {
    return {
      ok: false,
      reasonCode: "activity_locked",
      line: `${activity.name} requires unmet perks, funds, or quests.`,
      isIntimate,
    };
  }

  // Gold cost check
  if (activity.goldCost > 0 && world.player.gold < activity.goldCost) {
    return {
      ok: false,
      reasonCode: "insufficient_gold",
      line: `Not enough gold for ${activity.name} (needs ${activity.goldCost}g).`,
      isIntimate,
    };
  }

  // Supervision fallback if assistant missing
  const effectiveSupervision =
    assignment.supervision === "assistant" && !assistant
      ? "unsupervised"
      : assignment.supervision;

  // Evaluate Willingness & strict consent invariant
  const will = evaluateWillingness(activity, world, registry, assistant, hooks);
  if (!will.allowed) {
    return {
      ok: false,
      reasonCode: will.reasonCode ?? "refused",
      line: will.line ?? `${charDef.shortName} declined ${activity.name}.`,
      isIntimate: will.isIntimate,
    };
  }

  if (activity.goldCost > 0) {
    world.player.gold -= activity.goldCost;
  }

  // Scaled positive attribute & skill gains
  const scaledDeltas: StateDeltas = {
    attributes: {},
    skills: {},
    conditions: activity.effects.conditions
      ? { ...activity.effects.conditions }
      : {},
    relationships: activity.effects.relationships
      ? { ...activity.effects.relationships }
      : {},
    customStats: activity.effects.customStats
      ? { ...activity.effects.customStats }
      : {},
    flags: activity.effects.flags,
    milestones: activity.effects.milestones,
    completedQuests: activity.effects.completedQuests,
    items: activity.effects.items,
  };

  const gainCtx = {
    trainee,
    character: charDef,
    world,
    assistant,
    registry,
    supervision: effectiveSupervision,
    willingnessBand: will.band,
    activityTags: activity.tags,
  };

  if (activity.effects.attributes) {
    for (const [k, raw] of Object.entries(activity.effects.attributes)) {
      if (raw === undefined) continue;
      const attr = k as BaseAttributeId;
      scaledDeltas.attributes![attr] =
        raw > 0 ? computeActivityStatGain(raw, attr, gainCtx) : raw;
    }
  }
  if (activity.effects.skills) {
    for (const [skill, raw] of Object.entries(activity.effects.skills)) {
      scaledDeltas.skills![skill] =
        raw > 0 ? computeActivityStatGain(raw, skill, gainCtx) : raw;
    }
  }

  // Enthusiastic bonus / Reluctant penalty
  if (will.band === "enthusiastic") {
    scaledDeltas.conditions!.mood = (scaledDeltas.conditions!.mood ?? 0) + 1;
  } else if (will.band === "reluctant" && !isIntimate) {
    if ((scaledDeltas.conditions!.stress ?? 0) > 0) {
      scaledDeltas.conditions!.stress = round2(
        scaledDeltas.conditions!.stress! * 1.3,
      );
    }
    const count = (trainee.refusalsThisWeek[`rel_${activity.id}`] ?? 0) + 1;
    trainee.refusalsThisWeek[`rel_${activity.id}`] = count;
    if (count === 2) {
      scaledDeltas.relationships!.trust =
        (scaledDeltas.relationships!.trust ?? 0) - 1;
    }
  }

  // Apply Player Patient Listener trait trust bonus on bonding/coaching
  if (
    scaledDeltas.relationships!.trust &&
    scaledDeltas.relationships!.trust > 0
  ) {
    for (const traitId of world.player.traits) {
      const bonus = registry.traits[traitId]?.trustGainBonus;
      if (bonus) scaledDeltas.relationships!.trust += bonus;
    }
  }

  // Rest/Bathhouse upgrade bonus for negative exhaustion/stress
  const bathTier = clamp(0, 3, world.sanctuaryUpgrades.bathhouse ?? 0);
  if (
    bathTier >= 2 &&
    activity.tags.includes("rest") &&
    (scaledDeltas.conditions!.stress ?? 0) < 0
  ) {
    scaledDeltas.conditions!.stress = round2(
      scaledDeltas.conditions!.stress! * (1 + 0.15 * bathTier),
    );
  }

  applyDeltas(world, scaledDeltas, registry, assistant, "trainee");

  // Job payout
  let earnedGold = 0;
  if (activity.goldReward > 0) {
    earnedGold = computeJobPayout(
      activity,
      trainee,
      world,
      will.band,
      registry,
      false,
    );
    world.player.gold += earnedGold;
    if (world.player.gold > 0) world.tightPurse = false;
  }

  // Dual-track Player coaching or self-action
  if (effectiveSupervision === "player") {
    applyPlayerCoachingGrowth(
      world.player,
      trainee,
      activity.effects,
      activity.hours,
      registry,
    );
  } else if (assignment.playerSelfActivityId) {
    const selfAct = registry.activities[assignment.playerSelfActivityId];
    if (selfAct && isActivityUnlocked(selfAct, world, registry, assistant, hooks)) {
      applyDeltas(world, selfAct.effects, registry, assistant, "player");
      if (selfAct.goldReward > 0) {
        const selfPay = computeJobPayout(
          selfAct,
          trainee,
          world,
          "willing",
          registry,
          true,
        );
        world.player.gold += selfPay;
        if (world.player.gold > 0) world.tightPurse = false;
      }
      if (selfAct.triggerSceneId) {
        run.pendingSceneQueue.push(selfAct.triggerSceneId);
      }
    }
  }

  if (activity.triggerSceneId) {
    run.pendingSceneQueue.push(activity.triggerSceneId);
  }

  // Hook: onActivityComplete
  if (hooks && charDef.hooks?.onActivityComplete) {
    const res = hooks.runHook<ActivityCompleteHookReturn>(
      charDef.packId,
      charDef.hooks.onActivityComplete,
      buildHookSnapshot(world, assistant, {
        activity: {
          id: activity.id,
          name: activity.name,
          tags: [...activity.tags],
          hours: activity.hours,
        },
        outcome: will.band,
      }),
      () => {
        const r = nextRng(run.rngState);
        run.rngState = r.nextState;
        return r.value;
      },
    );
    if (res.ok && res.value) {
      if (res.value.deltas) {
        applyDeltas(world, res.value.deltas, registry, assistant, "trainee");
      }
      if (res.value.queueSceneIds) {
        run.pendingSceneQueue.push(...res.value.queueSceneIds);
      }
      if (res.value.logMessages) {
        for (const msg of res.value.logMessages) {
          run.log.push({
            day: world.absoluteDay,
            phase: run.cursor.phase,
            category: "hook",
            message: msg,
          });
        }
      }
    }
  }

  run.log.push({
    day: world.absoluteDay,
    phase: run.cursor.phase,
    category: "activity",
    activityId: activity.id,
    message: `${activity.name} (${activity.hours}h, ${effectiveSupervision}, ${will.band})${earnedGold > 0 ? ` +${earnedGold}g` : ""}`,
  });

  return { ok: true };
}

export function resolveRefusal(
  world: WorldState,
  resolution: { kind: "swap_rest" } | { kind: "replace"; activityId: string },
  registry: ContentRegistry,
  hooks?: HookRunner,
): void {
  const run = world.run;
  if (!run || run.pauseReason?.kind !== "refusal") return;
  const refusedActivity = registry.activities[run.pauseReason.activityId];
  const charDef = registry.characters[run.trainee.characterId];
  const assistant = resolveAssistant(world, registry, run.activeAssistantId);

  // Respecting an intimate refusal earns gentle Trust once/day + triggers hook
  if (refusedActivity?.tags.includes("intimate")) {
    if (!run.trainee.dailyIntimateRefusalBonusUsed) {
      const bonus = charDef?.consentProfile.respectRefusalTrustBonus ?? 1;
      applyDeltas(
        world,
        { relationships: { trust: bonus } },
        registry,
        assistant,
        "trainee",
      );
      run.trainee.dailyIntimateRefusalBonusUsed = true;
    }
    if (hooks && charDef?.hooks?.onActivityComplete) {
      const res = hooks.runHook<ActivityCompleteHookReturn>(
        charDef.packId,
        charDef.hooks.onActivityComplete,
        buildHookSnapshot(world, assistant, {
          activity: {
            id: refusedActivity.id,
            name: refusedActivity.name,
            tags: [...refusedActivity.tags],
            hours: refusedActivity.hours,
          },
          outcome: "refused",
        }),
        () => {
          const r = nextRng(run.rngState);
          run.rngState = r.nextState;
          return r.value;
        },
      );
      if (res.ok && res.value?.deltas) {
        applyDeltas(world, res.value.deltas, registry, assistant, "trainee");
      }
    }
  }

  const dayPlan = run.schedule.days[run.cursor.dayOfWeek];
  const blocks =
    run.cursor.phase === "day" ? dayPlan?.dayBlocks : dayPlan?.nightBlocks;
  if (blocks && blocks[run.cursor.blockIndex]) {
    if (resolution.kind === "swap_rest") {
      // Replace with Free Light Rest duration by removing the refused block
      blocks.splice(run.cursor.blockIndex, 1);
    } else {
      blocks[run.cursor.blockIndex] = {
        ...blocks[run.cursor.blockIndex]!,
        activityId: resolution.activityId,
      };
    }
  }
  run.pauseReason = null;
}

export function stepSchedule(
  world: WorldState,
  mode: "day" | "week" | "resume",
  registry: ContentRegistry,
  hooks?: HookRunner,
): PauseReason | null {
  const run = world.run;
  if (!run) throw new Error("No active trainee run.");
  if (run.activeScene) {
    return run.pauseReason ?? { kind: "scene", sceneId: run.activeScene.sceneId };
  }
  if (run.pauseReason?.kind === "refusal") {
    return run.pauseReason;
  }

  // Clear resumable informational pauses
  if (
    run.pauseReason?.kind === "night_pause" ||
    run.pauseReason?.kind === "condition_warning" ||
    run.pauseReason?.kind === "week_end" ||
    run.pauseReason?.kind === "graduation_ready" ||
    run.pauseReason?.kind === "milestone"
  ) {
    run.pauseReason = null;
  }

  const startDay = run.cursor.dayOfWeek;
  let guard = 0;

  while (guard < 256) {
    guard += 1;
    const charDef = registry.characters[run.trainee.characterId];
    const assistant = resolveAssistant(world, registry, run.activeAssistantId);

    // Flush queued story scenes first
    if (run.pendingSceneQueue.length > 0) {
      const nextSceneId = run.pendingSceneQueue.shift()!;
      const pause: PauseReason = { kind: "scene", sceneId: nextSceneId };
      run.pauseReason = pause;
      return pause;
    }

    // Fire Monday onWeekStart hook once per Monday
    if (
      run.cursor.dayOfWeek === 0 &&
      run.cursor.phase === "day" &&
      run.cursor.blockIndex === 0 &&
      run.cursor.hoursElapsedInPhase === 0 &&
      run.weekStartHookRanForDay !== world.absoluteDay
    ) {
      run.weekStartHookRanForDay = world.absoluteDay;
      if (hooks && charDef?.hooks?.onWeekStart) {
        const res = hooks.runHook<WeekStartHookReturn>(
          charDef.packId,
          charDef.hooks.onWeekStart,
          buildHookSnapshot(world, assistant),
          () => {
            const r = nextRng(run.rngState);
            run.rngState = r.nextState;
            return r.value;
          },
        );
        if (res.ok && res.value) {
          if (res.value.deltas) {
            applyDeltas(world, res.value.deltas, registry, assistant, "trainee");
          }
          if (res.value.queueSceneIds) {
            run.pendingSceneQueue.push(...res.value.queueSceneIds);
          }
          if (res.value.logMessages) {
            for (const msg of res.value.logMessages) {
              run.log.push({
                day: world.absoluteDay,
                phase: "day",
                category: "hook",
                message: msg,
              });
            }
          }
          if (run.pendingSceneQueue.length > 0) {
            const pause: PauseReason = {
              kind: "scene",
              sceneId: run.pendingSceneQueue.shift()!,
            };
            run.pauseReason = pause;
            return pause;
          }
        }
      }
    }

    const dayPlan = run.schedule.days[run.cursor.dayOfWeek]!;

    if (run.cursor.phase === "day" || run.cursor.phase === "night") {
      const blocks =
        run.cursor.phase === "day" ? dayPlan.dayBlocks : dayPlan.nightBlocks;
      const phaseBudget =
        run.cursor.phase === "day"
          ? registry.tuning.dayHours
          : registry.tuning.nightHours;

      // Optional Interactive Night Pause before running night blocks
      if (
        run.cursor.phase === "night" &&
        run.cursor.blockIndex === 0 &&
        !run.cursor.nightPausedHandled &&
        world.contentSettings.pauseEveryNight
      ) {
        run.cursor.nightPausedHandled = true;
        const pause: PauseReason = { kind: "night_pause" };
        run.pauseReason = pause;
        return pause;
      }

      if (run.cursor.blockIndex < blocks.length) {
        const assignment = blocks[run.cursor.blockIndex]!;
        const act = registry.activities[assignment.activityId];
        if (!act) {
          const pause: PauseReason = {
            kind: "refusal",
            activityId: assignment.activityId,
            reasonCode: "missing_activity",
            line: `Activity '${assignment.activityId}' is unavailable.`,
          };
          run.pauseReason = pause;
          return pause;
        }

        const result = executeActivityBlock(
          act,
          assignment,
          world,
          registry,
          assistant,
          hooks,
        );

        if (!result.ok) {
          const pause: PauseReason = {
            kind: "refusal",
            activityId: act.id,
            reasonCode: result.reasonCode,
            line: result.line,
          };
          run.pauseReason = pause;
          return pause;
        }

        run.cursor.blockIndex += 1;
        run.cursor.hoursElapsedInPhase += act.hours;

        // Check condition warnings / crisis immediately after activity
        const condCheck = checkConditionThresholds(
          run.trainee,
          registry,
          false,
        );
        if (condCheck.kind === "crisis") {
          const pause: PauseReason = {
            kind: "crisis",
            crisisType: condCheck.crisisType,
          };
          if (condCheck.crisisType === "collapse") {
            applyDeltas(
              world,
              {
                gold: -Math.min(world.player.gold, 25),
                conditions: { health: -10, mood: -15 },
                relationships: { trust: -4 },
              },
              registry,
              assistant,
            );
            run.trainee.conditions.exhaustion = 35;
          } else if (condCheck.crisisType === "medical") {
            applyDeltas(
              world,
              { gold: -Math.min(world.player.gold, 40) },
              registry,
              assistant,
            );
            run.trainee.conditions.health = 55;
          }
          run.pauseReason = pause;
          return pause;
        }
        if (condCheck.kind === "warning") {
          const pause: PauseReason = {
            kind: "condition_warning",
            condition: condCheck.condition,
            value: condCheck.value,
          };
          run.pauseReason = pause;
          return pause;
        }
        continue;
      }

      // Phase blocks finished: apply Free Light Rest for leftover hours
      const remainingHours = Math.max(0, phaseBudget - run.cursor.hoursElapsedInPhase);
      if (remainingHours > 0) {
        applyFreeLightRest(run.trainee, remainingHours);
      }

      if (run.cursor.phase === "day") {
        run.cursor.phase = "night";
        run.cursor.blockIndex = 0;
        run.cursor.hoursElapsedInPhase = 0;
        run.cursor.nightPausedHandled = false;
      } else {
        run.cursor.phase = "sleep";
        run.cursor.blockIndex = 0;
        run.cursor.hoursElapsedInPhase = 0;
      }
      continue;
    }

    if (run.cursor.phase === "sleep") {
      const hasNightOwl = world.player.traits.includes("core.trait_night_owl");
      applyOvernightSleep(
        run.trainee,
        world.sanctuaryUpgrades.guest_quarters ?? 0,
        world.sanctuaryUpgrades.kitchen ?? 0,
        world.tightPurse,
        false,
        hasNightOwl,
      );

      // End-of-day custom stat tick hook
      if (hooks && charDef?.hooks?.onCustomStatTick) {
        const res = hooks.runHook<CustomStatTickHookReturn>(
          charDef.packId,
          charDef.hooks.onCustomStatTick,
          buildHookSnapshot(world, assistant, {
            dayBlocksExecuted: dayPlan.dayBlocks.map((b) => b.activityId),
            nightBlocksExecuted: dayPlan.nightBlocks.map((b) => b.activityId),
          }),
          () => {
            const r = nextRng(run.rngState);
            run.rngState = r.nextState;
            return r.value;
          },
        );
        if (res.ok && res.value) {
          if (res.value.customStatDeltas) {
            applyDeltas(
              world,
              { customStats: res.value.customStatDeltas },
              registry,
              assistant,
            );
          }
          if (res.value.queueSceneIds) {
            run.pendingSceneQueue.push(...res.value.queueSceneIds);
          }
          if (res.value.warnings) {
            for (const w of res.value.warnings) {
              run.log.push({
                day: world.absoluteDay,
                phase: "sleep",
                category: "hook",
                message: w,
              });
            }
          }
        }
      }

      // Check burnout crisis after consecutive high-stress counter update
      const burnoutCheck = checkConditionThresholds(run.trainee, registry, true);
      if (burnoutCheck.kind === "crisis") {
        const pause: PauseReason = {
          kind: "crisis",
          crisisType: burnoutCheck.crisisType,
        };
        run.pauseReason = pause;
        return pause;
      }

      // Advance calendar date
      world.absoluteDay += 1;
      world.yearPC = getCalendarDate(
        world.absoluteDay,
        registry.tuning.startYearPC,
      ).yearPC;

      if (run.cursor.dayOfWeek < 6) {
        run.cursor.dayOfWeek += 1;
        run.cursor.phase = "day";
        run.cursor.blockIndex = 0;
        run.cursor.hoursElapsedInPhase = 0;
        run.cursor.nightPausedHandled = false;

        if (mode === "day" && run.cursor.dayOfWeek !== startDay) {
          return null;
        }
        continue;
      }

      // Sunday finished -> wrap up week
      run.cursor.phase = "wrap_up";
      continue;
    }

    if (run.cursor.phase === "wrap_up") {
      const econ = applySundayEconomyWrapUp(world, assistant, registry);
      run.log.push({
        day: world.absoluteDay - 1,
        phase: "wrap_up",
        category: "economy",
        message: `Sunday wrap-up: upkeep ${econ.upkeepPaid}g, assistant wage ${econ.wagePaid}g${econ.enteredTightPurse ? " [Entered Tight Purse]" : ""}${econ.pausedAssistantId ? ` [Paused ${econ.pausedAssistantId}]` : ""}`,
      });

      // Reset weekly trackers & cursor to Monday
      run.trainee.refusalsThisWeek = {};
      run.trainee.warnedConditionsThisWeek = {};
      run.cursor = {
        dayOfWeek: 0,
        phase: "day",
        blockIndex: 0,
        hoursElapsedInPhase: 0,
        nightPausedHandled: false,
      };

      // Check hard deadline
      const daysInRun = world.absoluteDay - run.startDay;
      if (
        charDef?.graduation.hardDeadlineDay !== undefined &&
        daysInRun >= charDef.graduation.hardDeadlineDay
      ) {
        const ending = evaluateEnding(world, "deadline", registry, hooks);
        run.graduationTriggered = {
          endingId: ending.id,
          triggerKind: "deadline",
        };
        const pause: PauseReason = { kind: "graduation_ready" };
        run.pauseReason = pause;
        return pause;
      }

      // Check manual graduation notification milestone (once)
      if (
        canManuallyGraduate(world, registry).allowed &&
        !world.flags.includes(`grad_notified.${run.trainee.characterId}`)
      ) {
        world.flags.push(`grad_notified.${run.trainee.characterId}`);
      }

      const pause: PauseReason = { kind: "week_end" };
      run.pauseReason = pause;
      return pause;
    }
  }

  return run.pauseReason;
}
