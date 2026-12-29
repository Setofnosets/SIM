import type { ChronicleState, SaveEnvelope } from "../engine/types.js";
import {
  extractSaveSlotMeta,
  type SaveSlotKind,
  type SaveSlotMeta,
  type StorageAdapter,
  type StoredPackRecord,
} from "./adapter.js";
import { MemoryStorageAdapter } from "./memoryAdapter.js";
import { TauriFsAdapter } from "./tauriFsAdapter.js";
import { isTauriRuntime } from "../native/tauriBridge.js";

const DB_NAME = "hearth_and_horizon_v1";
const DB_VERSION = 1;
const STORE_SAVES = "saves";
const STORE_CHRONICLE = "chronicle";
const STORE_PACKS = "packs";

interface StoredSaveRow {
  slotId: string;
  kind: SaveSlotKind;
  envelope: SaveEnvelope;
}

interface StoredChronicleRow {
  key: string;
  chronicle: ChronicleState;
}

function reqToPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("IndexedDB request failed."));
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("IndexedDB transaction failed."));
    tx.onabort = () => reject(tx.error ?? new Error("IndexedDB transaction aborted."));
  });
}

/**
 * Browser / PWA IndexedDB StorageAdapter storing save slots, account-wide
 * Chronicle state, and imported .zip/.simpack binary archives offline.
 */
export class WebIndexedDBAdapter implements StorageAdapter {
  private db: IDBDatabase | null = null;

  async init(): Promise<void> {
    if (this.db) return;
    if (typeof indexedDB === "undefined") {
      throw new Error("IndexedDB is unavailable in this environment.");
    }

    this.db = await new Promise<IDBDatabase>((resolve, reject) => {
      const openReq = indexedDB.open(DB_NAME, DB_VERSION);
      openReq.onupgradeneeded = () => {
        const db = openReq.result;
        if (!db.objectStoreNames.contains(STORE_SAVES)) {
          db.createObjectStore(STORE_SAVES, { keyPath: "slotId" });
        }
        if (!db.objectStoreNames.contains(STORE_CHRONICLE)) {
          db.createObjectStore(STORE_CHRONICLE, { keyPath: "key" });
        }
        if (!db.objectStoreNames.contains(STORE_PACKS)) {
          db.createObjectStore(STORE_PACKS, { keyPath: "id" });
        }
      };
      openReq.onsuccess = () => resolve(openReq.result);
      openReq.onerror = () =>
        reject(openReq.error ?? new Error("Failed to open IndexedDB."));
    });

    // Request durable storage best-effort (never fail init if denied)
    if (typeof navigator !== "undefined" && navigator.storage?.persist) {
      void navigator.storage.persist().catch(() => {});
    }
  }

  private getDb(): IDBDatabase {
    if (!this.db) {
      throw new Error("WebIndexedDBAdapter.init() must be called first.");
    }
    return this.db;
  }

  async listSaves(): Promise<SaveSlotMeta[]> {
    const db = this.getDb();
    const tx = db.transaction(STORE_SAVES, "readonly");
    const rows = await reqToPromise(
      tx.objectStore(STORE_SAVES).getAll() as IDBRequest<StoredSaveRow[]>,
    );
    await txDone(tx);
    return rows
      .map((row) => extractSaveSlotMeta(row.envelope, row.kind))
      .sort((a, b) => b.savedAtIso.localeCompare(a.savedAtIso));
  }

  async readSave(slotId: string): Promise<SaveEnvelope | null> {
    const db = this.getDb();
    const tx = db.transaction(STORE_SAVES, "readonly");
    const row = await reqToPromise(
      tx.objectStore(STORE_SAVES).get(slotId) as IDBRequest<
        StoredSaveRow | undefined
      >,
    );
    await txDone(tx);
    return row ? (JSON.parse(JSON.stringify(row.envelope)) as SaveEnvelope) : null;
  }

  async writeSave(envelope: SaveEnvelope, kind: SaveSlotKind): Promise<void> {
    const db = this.getDb();
    const row: StoredSaveRow = {
      slotId: envelope.slotId,
      kind,
      envelope: JSON.parse(JSON.stringify(envelope)) as SaveEnvelope,
    };
    const tx = db.transaction(STORE_SAVES, "readwrite");
    tx.objectStore(STORE_SAVES).put(row);
    await txDone(tx);
  }

  async deleteSave(slotId: string): Promise<void> {
    const db = this.getDb();
    const tx = db.transaction(STORE_SAVES, "readwrite");
    tx.objectStore(STORE_SAVES).delete(slotId);
    await txDone(tx);
  }

  async readChronicle(): Promise<ChronicleState | null> {
    const db = this.getDb();
    const tx = db.transaction(STORE_CHRONICLE, "readonly");
    const row = await reqToPromise(
      tx.objectStore(STORE_CHRONICLE).get("global") as IDBRequest<
        StoredChronicleRow | undefined
      >,
    );
    await txDone(tx);
    return row ? (JSON.parse(JSON.stringify(row.chronicle)) as ChronicleState) : null;
  }

  async writeChronicle(chronicle: ChronicleState): Promise<void> {
    const db = this.getDb();
    const tx = db.transaction(STORE_CHRONICLE, "readwrite");
    tx.objectStore(STORE_CHRONICLE).put({
      key: "global",
      chronicle: JSON.parse(JSON.stringify(chronicle)) as ChronicleState,
    } satisfies StoredChronicleRow);
    await txDone(tx);
  }

  async listStoredPacks(): Promise<StoredPackRecord[]> {
    const db = this.getDb();
    const tx = db.transaction(STORE_PACKS, "readonly");
    const rows = await reqToPromise(
      tx.objectStore(STORE_PACKS).getAll() as IDBRequest<StoredPackRecord[]>,
    );
    await txDone(tx);
    return rows
      .map((rec) => {
        const copy = new Uint8Array(rec.zipBytes.byteLength);
        copy.set(rec.zipBytes);
        return { ...rec, zipBytes: copy };
      })
      .sort((a, b) => a.loadOrder - b.loadOrder || a.id.localeCompare(b.id));
  }

  async storePack(record: StoredPackRecord): Promise<void> {
    const db = this.getDb();
    const copy = new Uint8Array(record.zipBytes.byteLength);
    copy.set(record.zipBytes);
    const tx = db.transaction(STORE_PACKS, "readwrite");
    tx.objectStore(STORE_PACKS).put({ ...record, zipBytes: copy });
    await txDone(tx);
  }

  async updatePackMeta(
    id: string,
    patch: Partial<
      Pick<StoredPackRecord, "enabled" | "loadOrder" | "acknowledgedWarnings">
    >,
  ): Promise<void> {
    const db = this.getDb();
    const tx = db.transaction(STORE_PACKS, "readwrite");
    const store = tx.objectStore(STORE_PACKS);
    const existing = await reqToPromise(
      store.get(id) as IDBRequest<StoredPackRecord | undefined>,
    );
    if (existing) {
      const updated: StoredPackRecord = {
        ...existing,
        ...(patch.enabled !== undefined ? { enabled: patch.enabled } : {}),
        ...(patch.loadOrder !== undefined ? { loadOrder: patch.loadOrder } : {}),
        ...(patch.acknowledgedWarnings !== undefined
          ? { acknowledgedWarnings: [...patch.acknowledgedWarnings] }
          : {}),
      };
      store.put(updated);
    }
    await txDone(tx);
  }

  async removePack(id: string): Promise<void> {
    const db = this.getDb();
    const tx = db.transaction(STORE_PACKS, "readwrite");
    tx.objectStore(STORE_PACKS).delete(id);
    await txDone(tx);
  }
}

export function createDefaultStorageAdapter(): StorageAdapter {
  if (isTauriRuntime()) {
    return new TauriFsAdapter();
  }
  if (typeof indexedDB !== "undefined") {
    return new WebIndexedDBAdapter();
  }
  return new MemoryStorageAdapter();
}
