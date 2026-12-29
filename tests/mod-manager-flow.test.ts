import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import {
  createEmptyChronicle,
  createNewWorld,
  createSaveEnvelope,
  startTraineeRun,
  type ContentRegistry,
} from "../src/engine/index.js";
import {
  buildContentRegistry,
  createSampleRunecraftSimpack,
  loadPackFromZip,
  SAMPLE_RUNECRAFT_PACK_ID,
  type LoadedPack,
} from "../src/modding/index.js";
import { loadPackFromDirectory } from "../src/modding/nodeLoader.js";
import {
  applySafeFallbackToWorld,
  inspectSavePackCompatibility,
  MemoryStorageAdapter,
  type StoredPackRecord,
} from "../src/storage/index.js";

let corePack: LoadedPack;
let coreRegistry: ContentRegistry;

beforeAll(async () => {
  corePack = await loadPackFromDirectory(path.resolve("packs/core"), "builtin");
  coreRegistry = buildContentRegistry([corePack]).registry;
});

describe("Mod Manager & Sample Expansion Pack Flow", () => {
  it("round-trips createSampleRunecraftSimpack via loadPackFromZip and merges to 14 skills", async () => {
    const zipBytes = createSampleRunecraftSimpack();
    const modPack = await loadPackFromZip(zipBytes, "imported");

    expect(modPack.manifest.id).toBe(SAMPLE_RUNECRAFT_PACK_ID);
    expect(modPack.diagnostics.filter((d) => d.severity === "error")).toEqual([]);
    expect(modPack.skills.length).toBe(1);
    expect(modPack.perks.length).toBe(1);
    expect(modPack.activities.length).toBe(1);
    expect(modPack.items.length).toBe(1);

    const { registry, diagnostics } = buildContentRegistry([corePack, modPack]);
    expect(diagnostics.filter((d) => d.severity === "error")).toEqual([]);
    expect(Object.keys(registry.skills).length).toBe(14);
    expect(registry.skills["sample_runecraft.runecraft"]?.name).toBe("Runecraft");
    expect(registry.perks["perk.runecraft_scribe"]?.name).toBe("Runecraft Scribe");
    expect(
      registry.activities["sample_runecraft.activity_rune_engraving"]?.name,
    ).toBe("Runestone Engraving");
    expect(registry.items["sample_runecraft.item_hearth_charm"]?.name).toBe(
      "Etched Hearth Charm",
    );
  });

  it("persists, disables, flags missing-mod compatibility, and removes packs cleanly", async () => {
    const storage = new MemoryStorageAdapter();
    await storage.init();

    const zipBytes = createSampleRunecraftSimpack();
    const modPack = await loadPackFromZip(zipBytes, "imported");

    const record: StoredPackRecord = {
      id: modPack.manifest.id,
      name: modPack.manifest.name,
      version: modPack.manifest.version,
      author: modPack.manifest.author,
      description: modPack.manifest.description ?? "",
      license: modPack.manifest.license ?? "",
      sha256: modPack.sha256,
      packType: modPack.manifest.packType,
      enabled: true,
      loadOrder: 100,
      contentWarnings: [...modPack.manifest.contentWarnings],
      overrides: [...modPack.manifest.overrides],
      zipBytes,
      installedAtIso: "2026-12-28T10:00:00.000Z",
      acknowledgedWarnings: [...modPack.manifest.contentWarnings],
    };

    await storage.storePack(record);

    // Rebuild registry with enabled stored packs
    const rebuild = async () => {
      const stored = await storage.listStoredPacks();
      const loaded: LoadedPack[] = [corePack];
      for (const rec of stored) {
        if (rec.enabled) {
          loaded.push(await loadPackFromZip(rec.zipBytes, "imported"));
        }
      }
      return {
        stored,
        ...buildContentRegistry(loaded),
      };
    };

    const enabledState = await rebuild();
    expect(Object.keys(enabledState.registry.skills).length).toBe(14);

    // Save a run created while the mod is active with a mod activity scheduled
    const world = createNewWorld(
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
      },
      enabledState.registry,
    );
    startTraineeRun(world, "core.talia_redbrier", "core.asst_bram", enabledState.registry, 42);
    world.run!.schedule.days[0] = {
      dayBlocks: [
        {
          activityId: "sample_runecraft.activity_rune_engraving",
          supervision: "player",
        },
        {
          activityId: "core.activity_courier_run",
          supervision: "player",
        },
      ],
      nightBlocks: [],
    };
    const envelope = createSaveEnvelope(
      world,
      enabledState.registry.packRefs,
      "manual_1",
      "Runecraft Run",
    );
    await storage.writeSave(envelope, "manual");
    await storage.writeChronicle(createEmptyChronicle());

    // Disable pack -> should cleanly unload back to 13 skills
    await storage.updatePackMeta(SAMPLE_RUNECRAFT_PACK_ID, { enabled: false });
    const disabledState = await rebuild();
    expect(Object.keys(disabledState.registry.skills).length).toBe(13);
    expect(disabledState.registry.skills["sample_runecraft.runecraft"]).toBeUndefined();

    // Compatibility check detects disabled pack
    const compat = inspectSavePackCompatibility(
      envelope,
      disabledState.registry.packRefs,
      disabledState.stored,
      disabledState.registry,
    );
    expect(compat.compatible).toBe(false);
    expect(compat.disabledPacks.length).toBe(1);
    expect(compat.disabledPacks[0]!.required.id).toBe(SAMPLE_RUNECRAFT_PACK_ID);

    // Safe fallback strips the missing Runestone Engraving block but keeps courier run
    const fallback = applySafeFallbackToWorld(envelope.world, disabledState.registry);
    expect(fallback.world.run?.schedule.days[0]?.dayBlocks.length).toBe(1);
    expect(fallback.world.run?.schedule.days[0]?.dayBlocks[0]?.activityId).toBe(
      "core.activity_courier_run",
    );
    expect(fallback.warnings.some((w) => w.includes("Removed 1 scheduled block"))).toBe(true);

    // Remove pack completely -> compatibility now lists it as missing
    await storage.removePack(SAMPLE_RUNECRAFT_PACK_ID);
    const removedState = await rebuild();
    expect(removedState.stored.length).toBe(0);
    expect(Object.keys(removedState.registry.skills).length).toBe(13);

    const compatMissing = inspectSavePackCompatibility(
      envelope,
      removedState.registry.packRefs,
      removedState.stored,
      removedState.registry,
    );
    expect(compatMissing.compatible).toBe(false);
    expect(compatMissing.missingPacks.map((p) => p.id)).toContain(SAMPLE_RUNECRAFT_PACK_ID);
    expect(coreRegistry.packRefs.length).toBe(1);
  });
});
