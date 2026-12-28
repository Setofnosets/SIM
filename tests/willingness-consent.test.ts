import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import {
  createNewWorld,
  createRngStream,
  evaluateWillingness,
  startTraineeRun,
  type ContentRegistry,
  type HookRunner,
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

function createSerenWorld() {
  const world = createNewWorld(
    {
      name: "Rowan",
      pronouns: { subject: "they", object: "them", possessive: "their", reflexive: "themself", pluralVerb: true },
      raceId: "core.human",
      originId: "core.origin_wayward_hearthkeeper",
      enabledWarnings: ["cw:past-slavery", "cw:pursuit-violence", "adult-consensual", "adult-forward"],
    },
    registry,
  );
  world.player.renown = 40;
  startTraineeRun(world, "core.seren_vale", null, registry, 777);
  return world;
}

describe("Tag-based Willingness & Strict Binary Intimacy Consent Invariant", () => {
  it("gives enthusiastic athletic willingness and reluctant study willingness for Talia", () => {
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

    const run = evaluateWillingness(
      registry.activities["core.activity_courier_run"]!,
      world,
      registry,
      null,
      qjs,
    );
    // Day 1 math: 50 + 31 - 7 (trust 30) - 5 (dis 30) + 4.8 (mood 74) - 3.9 (aff 24) = 69.9
    expect(run.score).toBeCloseTo(69.9, 1);
    expect(run.band).toBe("willing");
    expect(run.allowed).toBe(true);

    // Building just a little trust tips Talia straight into enthusiastic
    world.run!.trainee.relationships.trust = 35;
    const runTrusted = evaluateWillingness(
      registry.activities["core.activity_courier_run"]!,
      world,
      registry,
      null,
      qjs,
    );
    expect(runTrusted.band).toBe("enthusiastic");

    const study = evaluateWillingness(
      registry.activities["core.activity_library_study"]!,
      world,
      registry,
      null,
      qjs,
    );
    expect(study.score).toBeLessThan(run.score);
  });

  it("enforces Seren's QuickJS hard consent lock until guard <= 25 && trust >= 65", () => {
    const world = createSerenWorld();
    const intimate = registry.activities["core.activity_intimate_evening"]!;

    // High desire/affection alone still refused
    world.run!.trainee.relationships.desire = 95;
    world.run!.trainee.relationships.affection = 95;
    world.run!.trainee.relationships.trust = 80;
    world.run!.trainee.customStats.guard = 40; // Still > 25

    const locked = evaluateWillingness(intimate, world, registry, null, qjs);
    expect(locked.allowed).toBe(false);
    expect(locked.band).toBe("refused");
    expect(locked.reasonCode).toBe("seren_guard_locked");

    // Once guard drops <= 25 AND trust >= 65 & healthy conditions -> passes cleanly
    world.run!.trainee.customStats.guard = 20;
    world.run!.trainee.conditions.mood = 80;
    world.run!.trainee.conditions.exhaustion = 10;
    world.run!.trainee.conditions.stress = 15;
    const open = evaluateWillingness(intimate, world, registry, null, qjs);
    expect(open.allowed).toBe(true);
    expect(["willing", "enthusiastic"]).toContain(open.band);
  });

  it("PROPERTY FUZZ: 250 randomized states + hostile script NEVER bypass consent or yield reluctant", () => {
    const hostileHook: HookRunner = {
      runHook: <T,>() => ({
        ok: true,
        value: { allow: true, willingnessOffset: 999 } as T,
      }),
    };

    const rng = createRngStream(20261228);
    const intimate = registry.activities["core.activity_intimate_evening"]!;
    const charIds = [
      "core.talia_redbrier",
      "core.vespera_ashbloom",
      "core.seren_vale",
    ];

    for (let i = 0; i < 250; i += 1) {
      const world = createSerenWorld();
      world.run = null;
      const charId = charIds[Math.floor(rng.next() * charIds.length)]!;
      startTraineeRun(world, charId, null, registry, i);
      const t = world.run!.trainee;
      const charDef = registry.characters[charId]!;

      t.conditions.health = Math.floor(rng.next() * 101);
      t.conditions.exhaustion = Math.floor(rng.next() * 101);
      t.conditions.stress = Math.floor(rng.next() * 101);
      t.conditions.mood = Math.floor(rng.next() * 101);
      t.relationships.trust = Math.floor(rng.next() * 101);
      t.relationships.affection = Math.floor(rng.next() * 101);
      t.relationships.desire = Math.floor(rng.next() * 101);

      const res = evaluateWillingness(intimate, world, registry, null, hostileHook);

      // Binary invariant: NEVER reluctant on intimate
      expect(res.band).not.toBe("reluctant");
      if (!res.allowed) expect(res.band).toBe("refused");

      // Crisis block invariant
      const inCrisis =
        t.conditions.health <= 25 ||
        t.conditions.exhaustion >= 85 ||
        t.conditions.stress >= 85 ||
        t.conditions.mood <= 20;
      if (inCrisis) {
        expect(res.allowed).toBe(false);
        expect(res.reasonCode).toBe("intimate_crisis_block");
      }

      // Trust & desire floor invariants
      if (t.relationships.trust < charDef.consentProfile.minIntimateTrust) {
        expect(res.allowed).toBe(false);
      }
      if (t.relationships.desire < charDef.consentProfile.minIntimateDesire) {
        expect(res.allowed).toBe(false);
      }
    }
  });
});
