import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { loadPackFromFileMap, type LoadedPack } from "./loader.js";

export async function readDirectoryToFileMap(
  dirPath: string,
): Promise<Map<string, Uint8Array>> {
  const absRoot = path.resolve(dirPath);
  const out = new Map<string, Uint8Array>();

  const walk = async (curDir: string) => {
    const entries = await readdir(curDir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(curDir, entry.name);
      if (entry.isDirectory()) {
        await walk(fullPath);
      } else if (entry.isFile()) {
        const rel = path.relative(absRoot, fullPath).replace(/\\/g, "/");
        const buf = await readFile(fullPath);
        out.set(rel, new Uint8Array(buf));
      }
    }
  };

  await walk(absRoot);
  return out;
}

export async function loadPackFromDirectory(
  dirPath: string,
  source: "builtin" | "imported" = "builtin",
): Promise<LoadedPack> {
  const fileMap = await readDirectoryToFileMap(dirPath);
  return loadPackFromFileMap(fileMap, source);
}
