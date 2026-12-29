import type {
  ChronicleState,
  ContentRegistry,
  PackRef,
  SaveEnvelope,
} from "../engine/types.js";

export type SaveSlotKind = "manual" | "auto_weekly" | "auto_event";

export interface SaveSlotMeta {
  slotId: string;
  label: string;
  kind: SaveSlotKind;
  savedAtIso: string;
  day: number;
  yearPC: number;
  sanctuaryName: string;
  mentorName: string;
  activeTraineeName?: string;
  requiredPacks: PackRef[];
  appVersion: string;
}

export interface StoredPackRecord {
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
  zipBytes: Uint8Array;
  installedAtIso: string;
  acknowledgedWarnings: string[];
  storageKind?: "archive" | "folder";
  folderName?: string;
}

export interface StorageAdapter {
  readonly adapterKind?: "memory" | "indexeddb" | "tauri_fs";
  init(): Promise<void>;
  listSaves(): Promise<SaveSlotMeta[]>;
  readSave(slotId: string): Promise<SaveEnvelope | null>;
  writeSave(envelope: SaveEnvelope, kind: SaveSlotKind): Promise<void>;
  deleteSave(slotId: string): Promise<void>;
  readChronicle(): Promise<ChronicleState | null>;
  writeChronicle(chronicle: ChronicleState): Promise<void>;
  listStoredPacks(): Promise<StoredPackRecord[]>;
  storePack(record: StoredPackRecord): Promise<void>;
  updatePackMeta(
    id: string,
    patch: Partial<
      Pick<StoredPackRecord, "enabled" | "loadOrder" | "acknowledgedWarnings">
    >,
  ): Promise<void>;
  removePack(id: string): Promise<void>;
  getModsDirectoryPath?(): Promise<string | null>;
}

export function extractSaveSlotMeta(
  envelope: SaveEnvelope,
  kind: SaveSlotKind,
  registry?: ContentRegistry,
): SaveSlotMeta {
  const activeId = envelope.world.run?.trainee.characterId;
  const activeTraineeName = activeId
    ? (registry?.characters[activeId]?.name ?? activeId)
    : undefined;

  return {
    slotId: envelope.slotId,
    label: envelope.label,
    kind,
    savedAtIso: envelope.savedAtIso,
    day: envelope.world.absoluteDay,
    yearPC: envelope.world.yearPC,
    sanctuaryName: envelope.world.player.sanctuaryName,
    mentorName: envelope.world.player.name,
    activeTraineeName,
    requiredPacks: envelope.requiredPacks.map((p) => ({ ...p })),
    appVersion: envelope.appVersion,
  };
}
