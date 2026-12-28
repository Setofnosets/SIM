import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import {
  computeSkillCheckOdds,
  createNewWorld,
  getOddsLabel,
  resolveSkillCheck,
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

describe("Interactive Narrative Skill Checks", () => {
  it("clamps logistic odds to [0.05, 0.95] and maps UI labels accurately", () => {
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

    const easy = computeSkillCheckOdds(
      { actor: "trainee", attributes: { agi: 1 }, skills: { survival: 1 }, difficulty: 0, allowPartial: true },
      world,
      registry,
      null,
    );
    expect(easy.successProb).toBe(0.95);
    expect(easy.oddsLabel).toBe("Near Certain");

    const impossible = computeSkillCheckOdds(
      { actor: "trainee", attributes: { arc: 1 }, skills: {}, difficulty: 500, allowPartial: true },
      world,
      registry,
      null,
    );
    expect(impossible.successProb).toBe(0.05);
    expect(impossible.oddsLabel).toBe("Long Shot");

    expect(getOddsLabel(0.75)).toBe("Favored");
    expect(getOddsLabel(0.55)).toBe("Even Odds");
    expect(getOddsLabel(0.35)).toBe("Risky");
  });

  it("resolves deterministically from seed and supports partial outcomes", () => {
    const world = createNewWorld(
      {
        name: "Rowan",
        pronouns: { subject: "they", object: "them", possessive: "their", reflexive: "themself", pluralVerb: true },
        raceId: "core.human",
        originId: "core.origin_retired_silver",
      },
      registry,
    );
    startTraineeRun(world, "core.talia_redbrier", null, registry, 55);
    const spec = {
      actor: "trainee" as const,
      attributes: { agi: 0.5 },
      skills: { survival: 0.8 },
      difficulty: 55,
      allowPartial: true,
    };
    const r1 = resolveSkillCheck(spec, world, registry, null, 98765);
    const r2 = resolveSkillCheck(spec, world, registry, null, 98765);
    expect(r1).toEqual(r2);
    expect(["critical_success", "success", "partial", "failure"]).toContain(r1.outcome);
  });
});
