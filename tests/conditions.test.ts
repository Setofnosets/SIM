import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import {
  applyFreeLightRest,
  applyOvernightSleep,
  checkConditionThresholds,
  createNewWorld,
  startTraineeRun,
  type ContentRegistry,
} from "../src/engine/index.js";
import { buildContentRegistry } from "../src/modding/index.js";
import { loadPackFromDirectory } from "../src/modding/nodeLoader.js";

let registry: ContentRegistry;

beforeAll(async () => {
  const core = await loadPackFromDirectory(path.resolve("packs/core"), "builtin");
  registry = buildContentRegistry([core]).registry;
});

function mkTrainee() {
  const world = createNewWorld(
    {
      name: "Rowan",
      pronouns: { subject: "they", object: "them", possessive: "their", reflexive: "themself", pluralVerb: true },
      raceId: "core.human",
      originId: "core.origin_retired_silver",
    },
    registry,
  );
  startTraineeRun(world, "core.talia_redbrier", null, registry, 1);
  return world.run!.trainee;
}

describe("Conditions, Sleep & Thresholds", () => {
  it("applies Free Light Rest per leftover hour", () => {
    const t = mkTrainee();
    t.conditions = { health: 90, exhaustion: 50, stress: 30, mood: 60 };
    applyFreeLightRest(t, 4);
    expect(t.conditions.exhaustion).toBe(42);
    expect(t.conditions.stress).toBe(26);
    expect(t.conditions.mood).toBe(62);
  });

  it("scales overnight sleep recovery by Guest Quarters tier", () => {
    const t0 = mkTrainee();
    t0.conditions = { health: 70, exhaustion: 60, stress: 40, mood: 50 };
    const r0 = applyOvernightSleep(t0, 0, 0, false);
    expect(r0.exhaustionRecovery).toBe(34);
    expect(r0.stressRecovery).toBe(10);
    expect(r0.healthRecovery).toBe(6);

    const t3 = mkTrainee();
    t3.conditions = { health: 70, exhaustion: 60, stress: 40, mood: 50 };
    const r3 = applyOvernightSleep(t3, 3, 2, false);
    expect(r3.exhaustionRecovery).toBe(54);
    expect(r3.stressRecovery).toBe(13);
    expect(r3.healthRecovery).toBe(11);
  });

  it("halves late-night push penalty with Night Owl trait and applies Tight Purse mood drop", () => {
    const tNormal = mkTrainee();
    tNormal.conditions = { health: 90, exhaustion: 10, stress: 10, mood: 60 };
    applyOvernightSleep(tNormal, 0, 0, false, true, false);
    expect(tNormal.conditions.exhaustion).toBe(30);

    const tOwl = mkTrainee();
    tOwl.conditions = { health: 90, exhaustion: 10, stress: 10, mood: 60 };
    applyOvernightSleep(tOwl, 0, 0, true, true, true);
    expect(tOwl.conditions.exhaustion).toBe(20);
    // Mood: 60 - 3 (night owl late) - 2 (drift toward 40) - 2 (tight purse stew) = 53
    expect(tOwl.conditions.mood).toBe(53);
  });

  it("detects warning pauses once per week, Collapse, 2-day Burnout, and Medical Emergency", () => {
    const t = mkTrainee();
    t.conditions = { health: 90, exhaustion: 82, stress: 10, mood: 60 };
    expect(checkConditionThresholds(t, registry)).toEqual({
      kind: "warning",
      condition: "exhaustion",
      value: 82,
    });
    // Already warned this week
    expect(checkConditionThresholds(t, registry)).toEqual({ kind: "none" });

    t.conditions.exhaustion = 96;
    expect(checkConditionThresholds(t, registry)).toEqual({
      kind: "crisis",
      crisisType: "collapse",
    });

    t.conditions.exhaustion = 10;
    t.conditions.stress = 96;
    t.consecutiveHighStressDays = 1;
    expect(checkConditionThresholds(t, registry).kind).not.toBe("crisis");
    t.consecutiveHighStressDays = 2;
    expect(checkConditionThresholds(t, registry)).toEqual({
      kind: "crisis",
      crisisType: "burnout",
    });

    t.conditions.health = 8;
    expect(checkConditionThresholds(t, registry)).toEqual({
      kind: "crisis",
      crisisType: "medical",
    });
  });
});
