import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import {
  applyDeltas,
  applyPlayerCoachingGrowth,
  computeActivityStatGain,
  computeEffectiveCap,
  createNewWorld,
  getCapDiminishingMultiplier,
  getParentSynergyMultiplier,
  resolveAssistant,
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

function setupWorld(assistantId: string | null = "core.asst_bram") {
  const world = createNewWorld(
    {
      name: "Rowan",
      pronouns: { subject: "they", object: "them", possessive: "their", reflexive: "themself", pluralVerb: true },
      raceId: "core.human",
      originId: "core.origin_retired_silver",
    },
    registry,
  );
  startTraineeRun(world, "core.talia_redbrier", assistantId, registry, 100);
  return world;
}

describe("Stat caps and growth equations", () => {
  it("computes dynamic cap from baseCap + player + assistant + sanctuary + bonus", () => {
    const world = setupWorld("core.asst_bram");
    const trainee = world.run!.trainee;
    const talia = registry.characters["core.talia_redbrier"]!;
    const bram = resolveAssistant(world, registry, "core.asst_bram");

    const base = computeEffectiveCap(trainee, talia, "martial", world, bram, registry);
    expect(base).toBeGreaterThan(100);

    world.sanctuaryUpgrades.training_yard = 2; // +20
    const upgraded = computeEffectiveCap(trainee, talia, "martial", world, bram, registry);
    expect(upgraded).toBe(Math.min(registry.tuning.hardMaxCap, base + 20));
  });

  it("applies diminishing returns bands and hard cap clamping", () => {
    expect(getCapDiminishingMultiplier(50, 100)).toBe(1.0);
    expect(getCapDiminishingMultiplier(85, 100)).toBe(0.65);
    expect(getCapDiminishingMultiplier(97, 100)).toBe(0.35);
    expect(getCapDiminishingMultiplier(100, 100)).toBe(0.0);

    const world = setupWorld(null);
    const trainee = world.run!.trainee;
    const talia = registry.characters["core.talia_redbrier"]!;
    const cap = computeEffectiveCap(trainee, talia, "str", world, null, registry);

    applyDeltas(world, { attributes: { str: 500 } }, registry, null);
    expect(trainee.attributes.str).toBe(cap);
  });

  it("applies parent-attribute synergy only to derived skills", () => {
    const world = setupWorld(null);
    const trainee = world.run!.trainee;
    expect(getParentSynergyMultiplier("agi", trainee, registry)).toBe(1.0);

    const low = getParentSynergyMultiplier("spellcraft", trainee, registry);
    trainee.attributes.arc = 90;
    trainee.attributes.int = 90;
    const high = getParentSynergyMultiplier("spellcraft", trainee, registry);
    expect(high).toBeGreaterThan(low);
  });

  it("scales activity gains by supervision, willingness, mood, and condition", () => {
    const world = setupWorld("core.asst_bram");
    const trainee = world.run!.trainee;
    const talia = registry.characters["core.talia_redbrier"]!;
    const bram = resolveAssistant(world, registry, "core.asst_bram");

    const baseCtx = {
      trainee,
      character: talia,
      world,
      assistant: bram,
      registry,
      supervision: "player" as const,
      willingnessBand: "enthusiastic" as const,
      activityTags: ["physical", "martial"],
    };
    const best = computeActivityStatGain(4, "martial", baseCtx);
    const solo = computeActivityStatGain(4, "martial", {
      ...baseCtx,
      supervision: "unsupervised",
      willingnessBand: "reluctant",
    });
    expect(best).toBeGreaterThan(solo);
  });

  it("grants Player mentorship XP and 25% coaching skill gain when not 30+ ahead", () => {
    const world = setupWorld(null);
    const trainee = world.run!.trainee;
    const m0 = world.player.mentorship;
    const s0 = world.player.skills.survival ?? 0;

    applyPlayerCoachingGrowth(
      world.player,
      trainee,
      { skills: { survival: 4 } },
      4,
      registry,
    );
    expect(world.player.mentorship).toBeCloseTo(m0 + 0.6, 2);
    expect(world.player.skills.survival).toBeCloseTo(s0 + 1, 2);
  });
});
