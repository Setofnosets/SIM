export interface OpenedNativeFile {
  filename: string;
  kind: "pack" | "save";
  dataBase64: string;
}

export function isTauriRuntime(): boolean {
  return (
    typeof window !== "undefined" &&
    "__TAURI_INTERNALS__" in (window as unknown as Record<string, unknown>)
  );
}

export async function invokeTauri<T>(
  cmd: string,
  args?: Record<string, unknown>,
): Promise<T> {
  const { invoke } = await import("@tauri-apps/api/core");
  return invoke<T>(cmd, args);
}

export async function listenTauriEvent<T>(
  event: string,
  handler: (payload: T) => void,
): Promise<() => void> {
  if (!isTauriRuntime()) {
    return () => {};
  }
  const { listen } = await import("@tauri-apps/api/event");
  const unlisten = await listen<T>(event, (ev) => handler(ev.payload));
  return unlisten;
}

/**
 * Chunked Uint8Array -> Base64 encoder safe for large .simpack archives in both
 * browser runtimes and Node.js without call-stack overflow.
 */
export function uint8ToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== "undefined" && typeof btoa === "undefined") {
    return Buffer.from(bytes).toString("base64");
  }
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

/**
 * Base64 -> Uint8Array decoder safe across browser runtimes and Node.js.
 */
export function base64ToUint8(b64: string): Uint8Array {
  if (typeof Buffer !== "undefined" && typeof atob === "undefined") {
    const buf = Buffer.from(b64, "base64");
    const out = new Uint8Array(buf.byteLength);
    out.set(buf);
    return out;
  }
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export async function nativeExportTextFile(
  filename: string,
  content: string,
): Promise<string | null> {
  const bytes = new TextEncoder().encode(content);
  return invokeTauri<string | null>("native_export_file", {
    filename,
    dataBase64: uint8ToBase64(bytes),
  });
}

export async function nativeExportBinaryFile(
  filename: string,
  bytes: Uint8Array,
): Promise<string | null> {
  return invokeTauri<string | null>("native_export_file", {
    filename,
    dataBase64: uint8ToBase64(bytes),
  });
}

export async function openNativeModsDirectory(): Promise<string | null> {
  if (!isTauriRuntime()) return null;
  return invokeTauri<string>("native_open_mods_dir");
}

export async function consumePendingOpenedFiles(): Promise<OpenedNativeFile[]> {
  if (!isTauriRuntime()) return [];
  return invokeTauri<OpenedNativeFile[]>("consume_pending_opened_files");
}
