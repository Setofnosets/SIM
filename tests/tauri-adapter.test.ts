import { afterEach, describe, expect, it } from "vitest";
import {
  createEmptyChronicle,
  createNewWorld,
  createSaveEnvelope,
} from "../src/engine/index.js";
import {
  buildContentRegistry,
  createSampleRunecraftSimpack,
  loadPackFromZip,
  packFilesToZip,
} from "../src/modding/index.js";
import { loadPackFromDirectory } from "../src/modding/nodeLoader.js";
import {
  base64ToUint8,
  uint8ToBase64,
} from "../src/native/tauriBridge.js";
import {
  createDefaultStorageAdapter,
  TauriFsAdapter,
  type StoredPackRecord,
} from "../src/storage/index.js";
import path from "node:path";

const enc = (s: string) => new TextEncoder().encode(s);

function createMockInvoker() {
  const saves = new Map<string, { slotId: string; kind: string; envelope: unknown }>();
  let chronicle: unknown = null;
  const packs = new Map<string, Record<string, unknown>>();
  let folderMods: Array<{
    folderName: string;
    files: Array<{ path: string; dataBase64: string }>;
    registryMeta: Record<string, Record<string, unknown>>;
  }> = [];

  const invoke = async <T>(
    cmd: string,
    args?: Record<string, unknown>,
  ): Promise<T> => {
    switch (cmd) {
      case "storage_init":
        return undefined as T;
      case "storage_list_saves":
        return [...saves.values()] as T;
      case "storage_read_save": {
        const slotId = String(args?.slotId);
        return (saves.get(slotId)?.envelope ?? null) as T;
      }
      case "storage_write_save": {
        const slotId = String(args?.slotId);
        saves.set(slotId, {
          slotId,
          kind: String(args?.kind),
          envelope: args?.envelope,
        });
        return undefined as T;
      }
      case "storage_delete_save": {
        saves.delete(String(args?.slotId));
        return undefined as T;
      }
      case "storage_read_chronicle":
        return chronicle as T;
      case "storage_write_chronicle":
        chronicle = args?.chronicle;
        return undefined as T;
      case "storage_list_stored_packs":
        return [...packs.values()] as T;
      case "storage_store_pack": {
        const payload = args?.payload as Record<string, unknown>;
        packs.set(String(payload.id), { ...payload });
        return undefined as T;
      }
      case "storage_update_pack_meta": {
        const id = String(args?.id);
        const patch = (args?.patch ?? {}) as Record<string, unknown>;
        const existing = packs.get(id) ?? {
          id,
          enabled: true,
          loadOrder: 100,
          acknowledgedWarnings: [],
        };
        packs.set(id, { ...existing, ...patch });
        return undefined as T;
      }
      case "storage_remove_pack":
        packs.delete(String(args?.id));
        return undefined as T;
      case "storage_list_folder_mods": {
        const metaObj: Record<string, Record<string, unknown>> = {};
        for (const [k, v] of packs.entries()) {
          metaObj[k] = { ...v };
        }
        return folderMods.map((fm) => ({
          ...fm,
          registryMeta: metaObj,
        })) as T;
      }
      case "storage_get_mods_dir":
        return "/mock/app_data/mods" as T;
      default:
        throw new Error(`Unexpected mock Tauri command: ${cmd}`);
    }
  };

  return {
    invoke,
    setFolderMods: (next: typeof folderMods) => {
      folderMods = next;
    },
  };
}

afterEach(() => {
  delete (globalThis as Record<string, unknown>).window;
});

describe("Tauri 2 Native Bridge & TauriFsAdapter", () => {
  it("round-trips binary .simpack archives through chunked base64 helpers", () => {
    const zip = createSampleRunecraftSimpack();
    const b64 = uint8ToBase64(zip);
    const decoded = base64ToUint8(b64);
    expect(Array.from(decoded)).toEqual(Array.from(zip));
  });

  it("performs full save, chronicle, and pack archive CRUD through injectable invoker", async () => {
    const mock = createMockInvoker();
    const adapter = new TauriFsAdapter(mock.invoke);
    await adapter.init();
    expect(adapter.adapterKind).toBe("tauri_fs");
    expect(await adapter.getModsDirectoryPath()).toBe("/mock/app_data/mods");

    const core = await loadPackFromDirectory(path.resolve("packs/core"), "builtin");
    const registry = buildContentRegistry([core]).registry;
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
      registry,
    );

    const env = createSaveEnvelope(world, registry.packRefs, "manual_1", "Desktop Save");
    await adapter.writeSave(env, "manual");
    expect((await adapter.listSaves()).map((s) => s.slotId)).toEqual(["manual_1"]);
    expect((await adapter.readSave("manual_1"))?.label).toBe("Desktop Save");
    await adapter.deleteSave("manual_1");
    expect(await adapter.readSave("manual_1")).toBeNull();

    const chronicle = createEmptyChronicle();
    chronicle.totalRunsCompleted = 2;
    await adapter.writeChronicle(chronicle);
    expect((await adapter.readChronicle())?.totalRunsCompleted).toBe(2);

    const zipBytes = createSampleRunecraftSimpack();
    const modPack = await loadPackFromZip(zipBytes, "imported");
    const rec: StoredPackRecord = {
      id: modPack.manifest.id,
      name: modPack.manifest.name,
      version: modPack.manifest.version,
      author: modPack.manifest.author,
      description: modPack.manifest.description,
      license: modPack.manifest.license,
      sha256: modPack.sha256,
      packType: modPack.manifest.packType,
      enabled: true,
      loadOrder: 1,
      contentWarnings: [...modPack.manifest.contentWarnings],
      overrides: [...modPack.manifest.overrides],
      zipBytes,
      installedAtIso: "2026-12-28T15:00:00.000Z",
      acknowledgedWarnings: [...modPack.manifest.contentWarnings],
    };
    await adapter.storePack(rec);
    const listed = await adapter.listStoredPacks();
    expect(listed.length).toBe(1);
    expect(listed[0]?.storageKind).toBe("archive");
    expect(Array.from(listed[0]!.zipBytes)).toEqual(Array.from(zipBytes));

    await adapter.updatePackMeta(rec.id, { enabled: false });
    expect((await adapter.listStoredPacks())[0]?.enabled).toBe(false);

    await adapter.removePack(rec.id);
    expect(await adapter.listStoredPacks()).toEqual([]);
  });

  it("loads unpacked SFW folder mods enabled by default and gates unacked cw:/* folder mods", async () => {
    const mock = createMockInvoker();
    const adapter = new TauriFsAdapter(mock.invoke);

    const sfwManifest = `id: local_sfw
name: "Local SFW Pack"
version: "1.0.0"
author: "Author"
description: "SFW test"
packType: global
license: "MIT"
dependencies: [{ id: core, version: ">=1.0.0" }]
overrides: []
contentWarnings: ["slice-of-life"]
contentRating: "sfw"
entryPoints: {}
`;
    const cwManifest = `id: local_cw
name: "Local CW Pack"
version: "1.0.0"
author: "Author"
description: "Needs ack"
packType: global
license: "MIT"
dependencies: [{ id: core, version: ">=1.0.0" }]
overrides: []
contentWarnings: ["cw:past-slavery"]
contentRating: "adult"
entryPoints: {}
`;

    mock.setFolderMods([
      {
        folderName: "local_sfw",
        files: [{ path: "manifest.yaml", dataBase64: uint8ToBase64(enc(sfwManifest)) }],
        registryMeta: {},
      },
      {
        folderName: "local_cw",
        files: [{ path: "manifest.yaml", dataBase64: uint8ToBase64(enc(cwManifest)) }],
        registryMeta: {},
      },
    ]);

    const first = await adapter.listStoredPacks();
    const sfw = first.find((p) => p.id === "local_sfw");
    const cw = first.find((p) => p.id === "local_cw");
    expect(sfw?.storageKind).toBe("folder");
    expect(sfw?.folderName).toBe("local_sfw");
    expect(sfw?.enabled).toBe(true);
    expect(cw?.storageKind).toBe("folder");
    expect(cw?.enabled).toBe(false);

    // Ensure zipped bytes from folder mod remain loadable
    const reloadedSfw = await loadPackFromZip(
      packFilesToZip(new Map([["manifest.yaml", enc(sfwManifest)]])),
      "imported",
    );
    expect(reloadedSfw.manifest.id).toBe("local_sfw");
  });

  it("selects TauriFsAdapter when __TAURI_INTERNALS__ exists and MemoryStorageAdapter in Node", () => {
    expect(createDefaultStorageAdapter().constructor.name).toBe("MemoryStorageAdapter");
    (globalThis as Record<string, unknown>).window = { __TAURI_INTERNALS__: {} };
    expect(createDefaultStorageAdapter().adapterKind).toBe("tauri_fs");
  });
});
