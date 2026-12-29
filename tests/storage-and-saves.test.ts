import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import {
  advanceScene,
  createEmptyChronicle,
  createNewWorld,
  createSaveEnvelope,
  resumeScenePresentation,
  startScene,
  startTraineeRun,
  type ContentRegistry,
} from "../src/engine/index.js";
import {
  buildContentRegistry,
  QuickJSHost,
  renderTemplate,
} from "../src/modding/index.js";
import { loadPackFromDirectory } from "../src/modding/nodeLoader.js";
import {
  applySafeFallbackToWorld,
  exportPortableSave,
  inspectSavePackCompatibility,
  MemoryStorageAdapter,
  mergeChronicles,
  parseAndMigratePortableSave,
  type StoredPackRecord,
} from "../src/storage/index.js";

let registry: ContentRegistry;
let qjs: QuickJSHost;

function makeTestWorld(enabledWarnings: string[] = []) {
  return createNewWorld(
    {
      name: "Rowan",
      pronouns: {
        subject: "they",
        object: "them",
        possessive: "their",
        reflexive: "themself",
        pluralVerb: true,
      },
      raceId: "core.human",
      originId: "core.origin_retired_silver",
      sanctuaryName: "Lanternford Hearth",
      enabledWarnings,
    },
    registry,
  );
}

beforeAll(async () => {
  const core = await loadPackFromDirectory(path.resolve("packs/core"), "builtin");
  registry = buildContentRegistry([core]).registry;
  qjs = await QuickJSHost.create();
  qjs.registerPackScripts(core.manifest.id, core.scripts);
});

describe("Storage Adapter, Saves, Portable Sync & Safe Fallback", () => {
  it("supports manual, auto_weekly, and auto_event slots with CRUD and newest-first listing", async () => {
    const storage = new MemoryStorageAdapter();
    await storage.init();

    const world = makeTestWorld();
    startTraineeRun(world, "core.talia_redbrier", "core.asst_bram", registry, 10);

    const envManual = createSaveEnvelope(
      world,
      registry.packRefs,
      "manual_1",
      "Manual Slot 1",
      "0.1.0",
      "2026-12-28T09:00:00.000Z",
    );

    world.absoluteDay = 8;
    const envWeekly = createSaveEnvelope(
      world,
      registry.packRefs,
      "auto_weekly",
      "Week 1 Auto",
      "0.1.0",
      "2026-12-28T10:00:00.000Z",
    );

    world.absoluteDay = 10;
    const envEvent = createSaveEnvelope(
      world,
      registry.packRefs,
      "auto_event",
      "Scene Auto",
      "0.1.0",
      "2026-12-28T11:00:00.000Z",
    );

    await storage.writeSave(envManual, "manual");
    await storage.writeSave(envWeekly, "auto_weekly");
    await storage.writeSave(envEvent, "auto_event");

    const list = await storage.listSaves();
    expect(list.map((s) => s.slotId)).toEqual([
      "auto_event",
      "auto_weekly",
      "manual_1",
    ]);
    expect(list[0]?.kind).toBe("auto_event");
    expect(list[1]?.kind).toBe("auto_weekly");
    expect(list[1]?.day).toBe(8);

    const loaded = await storage.readSave("manual_1");
    expect(loaded?.world.absoluteDay).toBe(1);
    expect(loaded?.label).toBe("Manual Slot 1");

    await storage.deleteSave("auto_event");
    expect(await storage.readSave("auto_event")).toBeNull();
    expect((await storage.listSaves()).length).toBe(2);
  });

  it("persists and merges Chronicle records without losing unlocked endings or CGs", async () => {
    const storage = new MemoryStorageAdapter();
    await storage.init();

    const base = createEmptyChronicle();
    base.unlockedEndings["core.ending_a"] = {
      characterId: "core.talia_redbrier",
      endingId: "core.ending_a",
      title: "Ending A",
      tier: "unique_best",
      unlockedAtIso: "2026-12-20T12:00:00.000Z",
      runDayCount: 50,
      flags: ["first"],
    };
    base.unlockedCgs.push("cg_a");
    base.totalRunsCompleted = 2;

    await storage.writeChronicle(base);
    const saved = await storage.readChronicle();
    expect(saved?.totalRunsCompleted).toBe(2);

    const incoming = createEmptyChronicle();
    incoming.unlockedEndings["core.ending_a"] = {
      characterId: "core.talia_redbrier",
      endingId: "core.ending_a",
      title: "Ending A",
      tier: "unique_best",
      unlockedAtIso: "2026-12-18T12:00:00.000Z", // earlier unlock date wins
      runDayCount: 48,
      flags: ["earlier"],
    };
    incoming.unlockedEndings["core.ending_b"] = {
      characterId: "core.vespera_ashbloom",
      endingId: "core.ending_b",
      title: "Ending B",
      tier: "unique_good",
      unlockedAtIso: "2026-12-25T12:00:00.000Z",
      runDayCount: 42,
      flags: [],
    };
    incoming.unlockedCgs.push("cg_a", "cg_b");
    incoming.totalRunsCompleted = 1;

    const merged = mergeChronicles(saved!, incoming);
    expect(Object.keys(merged.unlockedEndings).sort()).toEqual([
      "core.ending_a",
      "core.ending_b",
    ]);
    expect(merged.unlockedEndings["core.ending_a"]?.unlockedAtIso).toBe(
      "2026-12-18T12:00:00.000Z",
    );
    expect(merged.unlockedCgs.sort()).toEqual(["cg_a", "cg_b"]);
    expect(merged.totalRunsCompleted).toBe(2);
  });

  it("round-trips PortableSaveBundle and raw Milestone 1 SaveEnvelope while rejecting corrupt JSON", () => {
    const world = makeTestWorld();
    startTraineeRun(world, "core.talia_redbrier", "core.asst_bram", registry, 7);
    const envelope = createSaveEnvelope(
      world,
      registry.packRefs,
      "manual_1",
      "Portable Test",
    );
    const chronicle = createEmptyChronicle();
    chronicle.totalRunsCompleted = 3;
    chronicle.unlockedCgs.push("cg_dawn");

    const exported = exportPortableSave(envelope, chronicle);
    expect(exported.filename).toBe("lanternford_hearth_Y22_D1.simsave.json");

    const parsedBundle = parseAndMigratePortableSave(exported.json);
    expect(parsedBundle.envelope.label).toBe("Portable Test");
    expect(parsedBundle.envelope.world.run?.trainee.characterId).toBe(
      "core.talia_redbrier",
    );
    expect(parsedBundle.chronicle?.totalRunsCompleted).toBe(3);

    // Raw Milestone 1 SaveEnvelope compatibility
    const parsedRaw = parseAndMigratePortableSave(JSON.stringify(envelope));
    expect(parsedRaw.envelope.schemaVersion).toBe(1);
    expect(parsedRaw.chronicle).toBeUndefined();

    // Corrupt & unsupported payloads
    expect(() => parseAndMigratePortableSave("{bad json")).toThrow(/not valid JSON/i);
    expect(() => parseAndMigratePortableSave("[]")).toThrow(/Unsupported save schema version/i);
    expect(() =>
      parseAndMigratePortableSave(JSON.stringify({ schemaVersion: 99, world: {} })),
    ).toThrow(/Unsupported save schema version/i);
    expect(() =>
      parseAndMigratePortableSave(
        JSON.stringify({
          format: "hearth-and-horizon-save",
          bundleVersion: 2,
          envelope,
        }),
      ),
    ).toThrow(/Unsupported portable bundle version/i);
  });

  it("reports missing, disabled, version/SHA mismatch, and missing active trainee accurately", () => {
    const world = makeTestWorld();
    startTraineeRun(world, "core.talia_redbrier", "core.asst_bram", registry, 3);
    const envelope = createSaveEnvelope(world, [
      ...registry.packRefs,
      {
        id: "missing_pack",
        version: "1.0.0",
        sha256: "aaa",
        enabled: true,
        source: "imported",
        contentWarnings: [],
      },
      {
        id: "disabled_pack",
        version: "1.0.0",
        sha256: "bbb",
        enabled: true,
        source: "imported",
        contentWarnings: [],
      },
    ]);
    envelope.requiredPacks[0] = {
      ...envelope.requiredPacks[0]!,
      version: "9.9.9",
      sha256: "oldsha",
    };

    const stored: StoredPackRecord[] = [
      {
        id: "disabled_pack",
        name: "Disabled Pack",
        version: "1.0.0",
        author: "Tester",
        description: "",
        license: "MIT",
        sha256: "bbb",
        packType: "global",
        enabled: false,
        loadOrder: 10,
        contentWarnings: [],
        overrides: [],
        zipBytes: new Uint8Array(),
        installedAtIso: "2026-12-28T00:00:00.000Z",
        acknowledgedWarnings: [],
      },
    ];

    const report = inspectSavePackCompatibility(
      envelope,
      registry.packRefs,
      stored,
      registry,
    );
    expect(report.compatible).toBe(false);
    expect(report.missingPacks.map((p) => p.id)).toEqual(["missing_pack"]);
    expect(report.disabledPacks.map((d) => d.required.id)).toEqual(["disabled_pack"]);
    expect(report.versionMismatches.map((m) => m.required.id)).toEqual(["core"]);
    expect(report.activeTraineeMissing).toBe(false);

    // Missing active trainee
    envelope.world.run!.trainee.characterId = "ghost_mod.char";
    const missingTraineeReport = inspectSavePackCompatibility(
      envelope,
      registry.packRefs,
      stored,
      registry,
    );
    expect(missingTraineeReport.activeTraineeMissing).toBe(true);
    expect(missingTraineeReport.activeTraineeId).toBe("ghost_mod.char");
  });

  it("safely falls back to Sanctuary Hub when active trainee is missing and strips stale mod refs", () => {
    const world = makeTestWorld();
    world.player.gold = 912;
    world.player.renown = 45;
    world.sanctuaryUpgrades.training_yard = 1;
    world.npcs["inactive_mod.npc"] = {
      characterId: "inactive_mod.npc",
      name: "Modded Graduate",
      species: "elf",
      endingId: "inactive_mod.end",
      endingTier: "unique_good",
      finalAttributes: { ...world.player.attributes },
      finalSkills: { ...world.player.skills },
      relationships: { affection: 60, trust: 70, desire: 20 },
      perks: [],
      postRunStatus: "assistant_available",
      romanceActive: false,
      romancePreference: "poly_friendly",
      weeklyWageGold: 25,
    };
    startTraineeRun(world, "core.talia_redbrier", "core.asst_bram", registry, 5);
    world.run!.activeAssistantId = "missing_mod.asst";
    world.run!.schedule.days[0] = {
      dayBlocks: [
        {
          activityId: "missing_mod.activity",
          supervision: "player",
        },
        {
          activityId: "core.activity_courier_run",
          supervision: "player",
          playerSelfActivityId: "missing_mod.self",
        },
      ],
      nightBlocks: [],
    };
    world.run!.pendingSceneQueue.push("missing_mod.scene");
    world.run!.activeScene = {
      sceneId: "missing_mod.active_scene",
      nodeId: "start",
      sfxCues: [],
    };
    world.run!.pauseReason = { kind: "scene", sceneId: "missing_mod.active_scene" };

    const stripped = applySafeFallbackToWorld(world, registry);
    expect(stripped.world.run).not.toBeNull();
    expect(stripped.world.run?.activeAssistantId).toBeNull();
    expect(stripped.world.run?.schedule.days[0]?.dayBlocks.length).toBe(1);
    expect(
      stripped.world.run?.schedule.days[0]?.dayBlocks[0]?.playerSelfActivityId,
    ).toBeUndefined();
    expect(stripped.world.run?.pendingSceneQueue).toEqual(["core.scene_talia_intro"]);
    expect(stripped.world.run?.activeScene).toBeNull();
    expect(stripped.world.run?.pauseReason).toBeNull();
    expect(stripped.warnings.length).toBeGreaterThanOrEqual(4);

    // Missing active trainee returns cleanly to Hub while keeping mentor progress & inactive NPCs
    world.run!.trainee.characterId = "missing_mod.trainee";
    const returned = applySafeFallbackToWorld(world, registry);
    expect(returned.world.run).toBeNull();
    expect(returned.world.player.gold).toBe(912);
    expect(returned.world.player.renown).toBe(45);
    expect(returned.world.sanctuaryUpgrades.training_yard).toBe(1);
    expect(returned.world.npcs["inactive_mod.npc"]).toBeDefined();
    expect(returned.warnings.some((w) => w.includes("Sanctuary Hub"))).toBe(true);
  });

  it("resumes mid-scene presentation losslessly without resetting nodeId", () => {
    const world = makeTestWorld(["cw:past-slavery", "cw:pursuit-violence", "adult-consensual"]);
    world.player.renown = 40;
    startTraineeRun(world, "core.seren_vale", "core.asst_lyris", registry, 77);
    const frame1 = startScene(
      world,
      "core.scene_seren_freedom_climax",
      registry,
      qjs,
      renderTemplate,
    );
    expect(frame1.kind).toBe("narrative");
    const frame2 = advanceScene(
      world,
      { kind: "continue" },
      registry,
      qjs,
      renderTemplate,
    );
    expect(frame2.kind).toBe("choice");

    // Simulate reload via JSON round-trip
    const restored = JSON.parse(JSON.stringify(world));
    const resumed = resumeScenePresentation(restored, registry, qjs, renderTemplate);
    expect(resumed).not.toBeNull();
    expect(resumed?.sceneId).toBe(frame2.sceneId);
    expect(resumed?.nodeId).toBe(frame2.nodeId);
    expect(resumed?.kind).toBe("choice");
    expect(resumed?.choices?.length).toBe(frame2.choices?.length);
  });
});
