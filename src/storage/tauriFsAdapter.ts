import type { ChronicleState, SaveEnvelope } from "../engine/types.js";
import { loadPackFromFileMap, packFilesToZip } from "../modding/loader.js";
import {
  base64ToUint8,
  invokeTauri,
  uint8ToBase64,
} from "../native/tauriBridge.js";
import {
  extractSaveSlotMeta,
  type SaveSlotKind,
  type SaveSlotMeta,
  type StorageAdapter,
  type StoredPackRecord,
} from "./adapter.js";

export type TauriInvoker = <T>(
  cmd: string,
  args?: Record<string, unknown>,
) => Promise<T>;

interface RustStoredSaveRow {
  slotId: string;
  kind: SaveSlotKind;
  envelope: SaveEnvelope;
}

interface RustStoredPackMeta {
  id: string;
  name: string;
  version: string;
  author: string;
  description: string;
  license: string;
  sha256: string;
  packType: "core" | "global" | "character" | "hybrid";
  enabled: boolean;
  loadOrder: number;
  contentWarnings: string[];
  overrides: string[];
  installedAtIso: string;
  acknowledgedWarnings: string[];
}

interface RustStoredPackPayload extends RustStoredPackMeta {
  zipBase64: string;
}

interface RustUnpackedFolderModPayload {
  folderName: string;
  files: Array<{ path: string; dataBase64: string }>;
  registryMeta: Record<string, RustStoredPackMeta>;
}

function requiresConsentAck(warnings: string[]): boolean {
  return warnings.some((w) => w.startsWith("cw:") || w.startsWith("adult-"));
}

/**
 * Native Tauri 2 filesystem StorageAdapter backed by Rust commands under
 * app_data_dir/{saves,mods,chronicle.json}. Supports injectable invoker for Vitest.
 */
export class TauriFsAdapter implements StorageAdapter {
  readonly adapterKind = "tauri_fs" as const;
  private readonly invoker: TauriInvoker;

  constructor(invoker: TauriInvoker = invokeTauri) {
    this.invoker = invoker;
  }

  async init(): Promise<void> {
    await this.invoker<void>("storage_init");
  }

  async listSaves(): Promise<SaveSlotMeta[]> {
    const rows = await this.invoker<RustStoredSaveRow[]>("storage_list_saves");
    return rows
      .map((row) => extractSaveSlotMeta(row.envelope, row.kind))
      .sort((a, b) => b.savedAtIso.localeCompare(a.savedAtIso));
  }

  async readSave(slotId: string): Promise<SaveEnvelope | null> {
    const envelope = await this.invoker<SaveEnvelope | null>("storage_read_save", {
      slotId,
    });
    return envelope ? (JSON.parse(JSON.stringify(envelope)) as SaveEnvelope) : null;
  }

  async writeSave(envelope: SaveEnvelope, kind: SaveSlotKind): Promise<void> {
    await this.invoker<void>("storage_write_save", {
      slotId: envelope.slotId,
      kind,
      envelope: JSON.parse(JSON.stringify(envelope)) as SaveEnvelope,
    });
  }

  async deleteSave(slotId: string): Promise<void> {
    await this.invoker<void>("storage_delete_save", { slotId });
  }

  async readChronicle(): Promise<ChronicleState | null> {
    const chronicle = await this.invoker<ChronicleState | null>(
      "storage_read_chronicle",
    );
    return chronicle
      ? (JSON.parse(JSON.stringify(chronicle)) as ChronicleState)
      : null;
  }

  async writeChronicle(chronicle: ChronicleState): Promise<void> {
    await this.invoker<void>("storage_write_chronicle", {
      chronicle: JSON.parse(JSON.stringify(chronicle)) as ChronicleState,
    });
  }

  async listStoredPacks(): Promise<StoredPackRecord[]> {
    const [archives, folders] = await Promise.all([
      this.invoker<RustStoredPackPayload[]>("storage_list_stored_packs"),
      this.invoker<RustUnpackedFolderModPayload[]>("storage_list_folder_mods"),
    ]);

    const records: StoredPackRecord[] = [];
    const seenIds = new Set<string>();

    for (const item of archives) {
      seenIds.add(item.id);
      records.push({
        id: item.id,
        name: item.name,
        version: item.version,
        author: item.author,
        description: item.description,
        license: item.license,
        sha256: item.sha256,
        packType: item.packType,
        enabled: item.enabled,
        loadOrder: item.loadOrder,
        contentWarnings: [...item.contentWarnings],
        overrides: [...item.overrides],
        zipBytes: base64ToUint8(item.zipBase64),
        installedAtIso: item.installedAtIso,
        acknowledgedWarnings: [...item.acknowledgedWarnings],
        storageKind: "archive",
      });
    }

    for (const folder of folders) {
      try {
        const fileMap = new Map<string, Uint8Array>();
        for (const f of folder.files) {
          fileMap.set(f.path, base64ToUint8(f.dataBase64));
        }
        const parsed = await loadPackFromFileMap(fileMap, "imported");
        const id = parsed.manifest.id;
        if (id === "core" || seenIds.has(id)) {
          continue;
        }
        seenIds.add(id);

        const savedMeta = folder.registryMeta[id];
        const warnings = [...parsed.manifest.contentWarnings];
        const ackWarnings = savedMeta ? [...savedMeta.acknowledgedWarnings] : [];
        const hasUnackedSensitive =
          requiresConsentAck(warnings) &&
          !warnings
            .filter((w) => w.startsWith("cw:") || w.startsWith("adult-"))
            .every((w) => ackWarnings.includes(w));

        const enabled = hasUnackedSensitive
          ? false
          : (savedMeta?.enabled ?? true);

        const zipBytes = packFilesToZip(fileMap);
        records.push({
          id,
          name: parsed.manifest.name,
          version: parsed.manifest.version,
          author: parsed.manifest.author,
          description: parsed.manifest.description,
          license: parsed.manifest.license,
          sha256: parsed.sha256,
          packType: parsed.manifest.packType,
          enabled,
          loadOrder: savedMeta?.loadOrder ?? 100 + records.length,
          contentWarnings: warnings,
          overrides: [...parsed.manifest.overrides],
          zipBytes,
          installedAtIso: savedMeta?.installedAtIso || new Date().toISOString(),
          acknowledgedWarnings: ackWarnings,
          storageKind: "folder",
          folderName: folder.folderName,
        });
      } catch {
        // Ignore malformed folder mod during listing; players can inspect/fix it on disk
      }
    }

    return records.sort((a, b) => a.loadOrder - b.loadOrder || a.id.localeCompare(b.id));
  }

  async storePack(record: StoredPackRecord): Promise<void> {
    await this.invoker<void>("storage_store_pack", {
      payload: {
        id: record.id,
        name: record.name,
        version: record.version,
        author: record.author,
        description: record.description,
        license: record.license,
        sha256: record.sha256,
        packType: record.packType,
        enabled: record.enabled,
        loadOrder: record.loadOrder,
        contentWarnings: [...record.contentWarnings],
        overrides: [...record.overrides],
        installedAtIso: record.installedAtIso,
        acknowledgedWarnings: [...record.acknowledgedWarnings],
        zipBase64: uint8ToBase64(record.zipBytes),
      } satisfies RustStoredPackPayload,
    });
  }

  async updatePackMeta(
    id: string,
    patch: Partial<
      Pick<StoredPackRecord, "enabled" | "loadOrder" | "acknowledgedWarnings">
    >,
  ): Promise<void> {
    await this.invoker<void>("storage_update_pack_meta", {
      id,
      patch: {
        ...(patch.enabled !== undefined ? { enabled: patch.enabled } : {}),
        ...(patch.loadOrder !== undefined ? { loadOrder: patch.loadOrder } : {}),
        ...(patch.acknowledgedWarnings !== undefined
          ? { acknowledgedWarnings: [...patch.acknowledgedWarnings] }
          : {}),
      },
    });
  }

  async removePack(id: string): Promise<void> {
    await this.invoker<void>("storage_remove_pack", { id });
  }

  async getModsDirectoryPath(): Promise<string | null> {
    return this.invoker<string>("storage_get_mods_dir");
  }
}
