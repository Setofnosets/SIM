import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import {
  canManuallyGraduate,
  commitGraduation,
  createEmptyChronicle,
  createNewWorld,
  createSaveEnvelope,
  evaluateEnding,
  isActivityUnlocked,
  resolveAssistant,
  resolveRefusal,
  restoreSaveEnvelope,
  startTraineeRun,
  stepSchedule,
  validateDayPlan,
  type ContentRegistry,
  type DayPlan,
} from "../src/engine/index.js";
import { buildContentRegistry, QuickJSHost } from "../src/modding/index.js";
import { loadPackFromDirectory } from "../src/modding/nodeLoader.js";

let registry: ContentRegistry;
let qjs: QuickJSHost;

beforeAll(async () => {
  const core = await loadPackFromDirectory(path.resolve("packs/core"), "builtin");
  registry = buildContentRegistry([core]).registry;
  qjs = await QuickJSHost.create();
  qjs.registerPackScripts(core.manifest.id, core.scripts);
});

describe("Scheduler, Multi-Source Unlocks, Refusals, Economy & Persistent World", () => {
  it("enforces multi-source anyOf unlocks (Player perk OR Assistant perk OR Quest)", () => {
    const world = createNewWorld(
      {
        name: "Rowan",
        pronouns: { subject: "they", object: "them", possessive: "their", reflexive: "themself", pluralVerb: true },
        raceId: "core.human",
        originId: "core.origin_retired_silver", // no arcane_tutor
      },
      registry,
    );
    const audit = registry.activities["core.activity_collegium_audit"]!;
    expect(isActivityUnlocked(audit, world, registry, null)).toBe(false);

    // Unlock via completed quest
    world.completedQuests.push("core.quest_collegium_pass");
    expect(isActivityUnlocked(audit, world, registry, null)).toBe(true);

    // Or via Player perk
    world.completedQuests = [];
    world.player.perks.push("perk.arcane_tutor");
    expect(isActivityUnlocked(audit, world, registry, null)).toBe(true);

    // Or via Assistant perk
    world.player.perks = [];
    const fakeAsst = {
      id: "test",
      name: "Tutor",
      species: "elf",
      weeklyWageGold: 20,
      perks: ["perk.arcane_tutor"],
      stats: {},
      source: "specialist" as const,
    };
    expect(isActivityUnlocked(audit, world, registry, fakeAsst)).toBe(true);
  });

  it("validates hour budgets and weekend eligibility cleanly", () => {
    const tooLong: DayPlan = {
      dayBlocks: [
        { activityId: "core.activity_emerald_expedition", supervision: "player" },
        { activityId: "core.activity_emerald_expedition", supervision: "player" },
      ],
      nightBlocks: [],
    };
    expect(validateDayPlan(tooLong, 0, registry).valid).toBe(false);

    const weekdayOnlyOnSat: DayPlan = {
      dayBlocks: [
        { activityId: "core.activity_collegium_audit", supervision: "player" },
      ],
      nightBlocks: [],
    };
    expect(validateDayPlan(weekdayOnlyOnSat, 5, registry).valid).toBe(false);
    expect(validateDayPlan(weekdayOnlyOnSat, 0, registry).valid).toBe(true);
  });

  it("pauses on Night when pauseEveryNight is enabled and preserves exact mid-day save cursor", () => {
    const world = createNewWorld(
      {
        name: "Rowan",
        pronouns: { subject: "they", object: "them", possessive: "their", reflexive: "themself", pluralVerb: true },
        raceId: "core.human",
        originId: "core.origin_retired_silver",
        pauseEveryNight: true,
      },
      registry,
    );
    startTraineeRun(world, "core.talia_redbrier", "core.asst_bram", registry, 555);
    // Flush intro scene
    world.run!.pendingSceneQueue = [];
    world.run!.schedule.days[0] = {
      dayBlocks: [
        { activityId: "core.activity_courier_run", supervision: "player" },
      ],
      nightBlocks: [
        { activityId: "core.activity_evening_talk", supervision: "player" },
      ],
    };

    const p1 = stepSchedule(world, "day", registry, qjs);
    expect(p1?.kind).toBe("night_pause");
    expect(world.run!.cursor.phase).toBe("night");

    // Round-trip save/restore right at night pause
    const raw = JSON.stringify(createSaveEnvelope(world, registry.packRefs));
    const restored = restoreSaveEnvelope(raw).world;
    expect(restored.run!.cursor).toEqual(world.run!.cursor);
    expect(restored.run!.rngState).toBe(world.run!.rngState);

    const p2 = stepSchedule(restored, "day", registry, qjs);
    expect(p2).toBeNull();
    expect(restored.absoluteDay).toBe(2);
  });

  it("grants Trust and drops Seren's Emotional Guard when respecting an intimate refusal", () => {
    const world = createNewWorld(
      {
        name: "Rowan",
        pronouns: { subject: "they", object: "them", possessive: "their", reflexive: "themself", pluralVerb: true },
        raceId: "core.human",
        originId: "core.origin_retired_silver",
        enabledWarnings: ["cw:past-slavery", "cw:pursuit-violence", "adult-consensual"],
      },
      registry,
    );
    world.player.renown = 40;
    startTraineeRun(world, "core.seren_vale", null, registry, 88);
    world.run!.pendingSceneQueue = [];
    world.run!.schedule.days[0] = {
      dayBlocks: [],
      nightBlocks: [
        { activityId: "core.activity_intimate_evening", supervision: "player" },
      ],
    };
    const trustBefore = world.run!.trainee.relationships.trust;
    const guardBefore = world.run!.trainee.customStats.guard!;

    const pause = stepSchedule(world, "day", registry, qjs);
    expect(pause?.kind).toBe("refusal");

    resolveRefusal(world, { kind: "swap_rest" }, registry, qjs);
    expect(world.run!.trainee.relationships.trust).toBe(trustBefore + 2);
    expect(world.run!.trainee.customStats.guard).toBe(guardBefore - 2);
  });

  it("enters Tight Purse gracefully instead of game-over when gold runs dry on Sunday", () => {
    const world = createNewWorld(
      {
        name: "Rowan",
        pronouns: { subject: "they", object: "them", possessive: "their", reflexive: "themself", pluralVerb: true },
        raceId: "core.human",
        originId: "core.origin_retired_silver",
      },
      registry,
    );
    world.player.gold = 5;
    startTraineeRun(world, "core.talia_redbrier", "core.asst_bram", registry, 11);
    world.run!.pendingSceneQueue = [];

    const pause = stepSchedule(world, "week", registry, qjs);
    expect(pause?.kind).toBe("week_end");
    expect(world.player.gold).toBe(0);
    expect(world.tightPurse).toBe(true);
    expect(world.run!.activeAssistantId).toBeNull();
  });

  it("evaluates prioritized endings, commits persistent NPC assistant, and records Chronicle", () => {
    const world = createNewWorld(
      {
        name: "Rowan",
        pronouns: { subject: "they", object: "them", possessive: "their", reflexive: "themself", pluralVerb: true },
        raceId: "core.human",
        originId: "core.origin_retired_silver",
      },
      registry,
    );
    const chronicle = createEmptyChronicle();
    startTraineeRun(world, "core.talia_redbrier", "core.asst_bram", registry, 12);

    // Day 1 -> manual graduation blocked
    expect(canManuallyGraduate(world, registry).allowed).toBe(false);

    // Advance to day 50 and complete trial milestone
    world.absoluteDay = 50;
    world.flags.push("talia.silver_trial_passed");
    world.run!.trainee.completedMilestones.push("talia.silver_trial_passed");
    world.run!.trainee.skills.survival = 70;
    world.run!.trainee.attributes.agi = 62;
    world.run!.trainee.relationships.trust = 80;
    world.run!.trainee.relationships.affection = 80;

    expect(canManuallyGraduate(world, registry).allowed).toBe(true);
    // Unique priority 120 (Pathfinder) beats 115 (Partner) and generic endings
    const ending = evaluateEnding(world, "graduation", registry, qjs);
    expect(ending.id).toBe("core.talia_pathfinder_legend");

    const commit = commitGraduation(world, ending, registry, qjs, chronicle);
    expect(world.run).toBeNull();
    expect(commit.rewardGold).toBeGreaterThan(200);
    expect(chronicle.totalRunsCompleted).toBe(1);
    expect(chronicle.unlockedEndings["core.talia_pathfinder_legend"]).toBeDefined();

    // Past trainee is immediately hireable as Lead Assistant for Run 2!
    const asst = resolveAssistant(world, registry, "core.talia_redbrier");
    expect(asst?.source).toBe("past_trainee");
    expect(asst?.stats.survival).toBe(70);
  });
});
