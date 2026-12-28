import { loadPackFromFileMap, type LoadedPack } from "./loader.js";

const coreRawFiles = import.meta.glob<string>(
  "../../packs/core/**/*.{yaml,yml,json,js}",
  {
    query: "?raw",
    import: "default",
    eager: true,
  },
);

const CORE_PREFIX = "../../packs/core/";

export async function loadBuiltinCorePack(): Promise<LoadedPack> {
  const encoder = new TextEncoder();
  const fileMap = new Map<string, Uint8Array>();

  for (const [globPath, content] of Object.entries(coreRawFiles)) {
    const normalized = globPath.startsWith(CORE_PREFIX)
      ? globPath.slice(CORE_PREFIX.length)
      : globPath.replace(/^.*packs\/core\//, "");
    fileMap.set(normalized, encoder.encode(content));
  }

  return loadPackFromFileMap(fileMap, "builtin");
}
