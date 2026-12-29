import type { ChronicleState, SaveEnvelope } from "../engine/types.js";
import {
  extractSaveSlotMeta,
  type SaveSlotKind,
  type SaveSlotMeta,
  type StorageAdapter,
  type StoredPackRecord,
} from "./adapter.js";

function cloneJson<T>(val: T): T {
  return JSON.parse(JSON.stringify(val)) as T;
}

function clonePackRecord(rec: StoredPackRecord): StoredPackRecord {
  const bytes = new Uint8Array(rec.zipBytes.byteLength);
  bytes.set(rec.zipBytes);
  return {
    ...rec,
    contentWarnings: [...rec.contentWarnings],
    overrides: [...rec.overrides],
    acknowledgedWarnings: [...rec.acknowledgedWarnings],
    zipBytes: bytes,
  };
}

/**
 * Deterministic in-memory StorageAdapter for unit tests and non-IndexedDB runtimes.
 */
export class MemoryStorageAdapter implements StorageAdapter {
  private readonly saves = new Map<
    string,
    { envelope: SaveEnvelope; kind: SaveSlotKind }
  >();
  private chronicle: ChronicleState | null = null;
  private readonly packs = new Map<string, StoredPackRecord>();

  async init(): Promise<void> {
    // Nothing to open
  }

  async listSaves(): Promise<SaveSlotMeta[]> {
    const out: SaveSlotMeta[] = [];
    for (const { envelope, kind } of this.saves.values()) {
      out.push(extractSaveSlotMeta(cloneJson(envelope), kind));
    }
    return out.sort((a, b) => b.savedAtIso.localeCompare(a.savedAtIso));
  }

  async readSave(slotId: string): Promise<SaveEnvelope | null> {
    const entry = this.saves.get(slotId);
    return entry ? cloneJson(entry.envelope) : null;
  }

  async writeSave(envelope: SaveEnvelope, kind: SaveSlotKind): Promise<void> {
    this.saves.set(envelope.slotId, {
      envelope: cloneJson(envelope),
      kind,
    });
  }

  async deleteSave(slotId: string): Promise<void> {
    this.saves.delete(slotId);
  }

  async readChronicle(): Promise<ChronicleState | null> {
    return this.chronicle ? cloneJson(this.chronicle) : null;
  }

  async writeChronicle(chronicle: ChronicleState): Promise<void> {
    this.chronicle = cloneJson(chronicle);
  }

  async listStoredPacks(): Promise<StoredPackRecord[]> {
    return [...this.packs.values()]
      .map(clonePackRecord)
      .sort((a, b) => a.loadOrder - b.loadOrder || a.id.localeCompare(b.id));
  }

  async storePack(record: StoredPackRecord): Promise<void> {
    this.packs.set(record.id, clonePackRecord(record));
  }

  async updatePackMeta(
    id: string,
    patch: Partial<
      Pick<StoredPackRecord, "enabled" | "loadOrder" | "acknowledgedWarnings">
    >,
  ): Promise<void> {
    const existing = this.packs.get(id);
    if (!existing) return;
    this.packs.set(id, {
      ...clonePackRecord(existing),
      ...(patch.enabled !== undefined ? { enabled: patch.enabled } : {}),
      ...(patch.loadOrder !== undefined ? { loadOrder: patch.loadOrder } : {}),
      ...(patch.acknowledgedWarnings !== undefined
        ? { acknowledgedWarnings: [...patch.acknowledgedWarnings] }
        : {}),
    });
  }

  async removePack(id: string): Promise<void> {
    this.packs.delete(id);
  }
}
