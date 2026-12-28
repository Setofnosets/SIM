import { unzipSync, zipSync } from "fflate";
import yaml from "js-yaml";
import type {
  ActivityDef,
  AssistantDef,
  CharacterDef,
  EndingDef,
  ItemDef,
  ManifestDef,
  OriginDef,
  PerkDef,
  RaceDef,
  SceneGraphDef,
  SkillDef,
  TraitDef,
  TuningConfig,
  ValidationDiagnostic,
} from "../engine/types.js";
import {
  ActivityDefSchema,
  AssistantDefSchema,
  CharacterDefSchema,
  EndingDefSchema,
  ItemDefSchema,
  ManifestSchema,
  OriginDefSchema,
  PerkDefSchema,
  RaceDefSchema,
  SceneGraphSchema,
  SkillDefSchema,
  TraitDefSchema,
  TuningPartialSchema,
} from "./schemas.js";

export interface LoadedPack {
  manifest: ManifestDef;
  source: "builtin" | "imported";
  sha256: string;
  tuning?: Partial<TuningConfig>;
  skills: SkillDef[];
  races: RaceDef[];
  origins: OriginDef[];
  traits: TraitDef[];
  perks: PerkDef[];
  activities: ActivityDef[];
  items: ItemDef[];
  assistants: AssistantDef[];
  characters: CharacterDef[];
  endings: EndingDef[];
  scenes: SceneGraphDef[];
  scripts: Map<string, string>;
  assets: Map<string, Uint8Array>;
  diagnostics: ValidationDiagnostic[];
}

const textDecoder = new TextDecoder("utf-8");

function normalizePath(p: string): string {
  return p.replace(/\\/g, "/").replace(/^\.\//, "").replace(/^\/+/, "");
}

function parseDataFile(filename: string, bytes: Uint8Array): unknown {
  const raw = textDecoder.decode(bytes);
  if (filename.toLowerCase().endsWith(".json")) {
    return JSON.parse(raw);
  }
  return yaml.load(raw, { schema: yaml.CORE_SCHEMA });
}

function asArray(parsed: unknown, wrapperKey?: string): unknown[] {
  if (Array.isArray(parsed)) return parsed;
  if (parsed && typeof parsed === "object") {
    const obj = parsed as Record<string, unknown>;
    if (wrapperKey && Array.isArray(obj[wrapperKey])) {
      return obj[wrapperKey] as unknown[];
    }
    return [parsed];
  }
  return [];
}

async function computeSha256Hex(files: Map<string, Uint8Array>): Promise<string> {
  const sortedKeys = [...files.keys()].sort();
  let totalLen = 0;
  const enc = new TextEncoder();
  const chunks: Uint8Array[] = [];
  for (const key of sortedKeys) {
    const kb = enc.encode(key + "\0");
    const vb = files.get(key)!;
    chunks.push(kb, vb);
    totalLen += kb.byteLength + vb.byteLength;
  }
  const combined = new Uint8Array(totalLen);
  let offset = 0;
  for (const c of chunks) {
    combined.set(c, offset);
    offset += c.byteLength;
  }
  if (globalThis.crypto?.subtle) {
    const digest = await globalThis.crypto.subtle.digest("SHA-256", combined);
    return [...new Uint8Array(digest)]
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  // Simple deterministic FNV-1a fallback if SubtleCrypto unavailable
  let h = 0x811c9dc5;
  for (let i = 0; i < combined.length; i += 1) {
    h ^= combined[i]!;
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

function stripSingleRootFolder(
  rawFiles: Map<string, Uint8Array>,
): Map<string, Uint8Array> {
  const keys = [...rawFiles.keys()].map(normalizePath).filter(Boolean);
  if (keys.length === 0) return rawFiles;
  const hasRootManifest = keys.some(
    (k) => k === "manifest.yaml" || k === "manifest.yml" || k === "manifest.json",
  );
  if (hasRootManifest) {
    const out = new Map<string, Uint8Array>();
    for (const [k, v] of rawFiles.entries()) {
      out.set(normalizePath(k), v);
    }
    return out;
  }
  const firstSegments = new Set(keys.map((k) => k.split("/")[0] ?? ""));
  if (firstSegments.size === 1) {
    const prefix = `${[...firstSegments][0]}/`;
    const out = new Map<string, Uint8Array>();
    for (const [k, v] of rawFiles.entries()) {
      const norm = normalizePath(k);
      if (norm.startsWith(prefix)) {
        out.set(norm.slice(prefix.length), v);
      }
    }
    return out;
  }
  return rawFiles;
}

export async function loadPackFromFileMap(
  rawFiles: Map<string, Uint8Array>,
  source: "builtin" | "imported" = "imported",
): Promise<LoadedPack> {
  const files = stripSingleRootFolder(rawFiles);
  const diagnostics: ValidationDiagnostic[] = [];

  const manifestFile = ["manifest.yaml", "manifest.yml", "manifest.json"].find(
    (name) => files.has(name),
  );
  if (!manifestFile) {
    throw new Error("Pack is missing manifest.yaml / manifest.yml / manifest.json.");
  }

  const manifestRaw = parseDataFile(manifestFile, files.get(manifestFile)!);
  const manifestRes = ManifestSchema.safeParse(manifestRaw);
  if (!manifestRes.success) {
    throw new Error(
      `Invalid manifest (${manifestFile}): ${manifestRes.error.issues
        .map((i) => `${i.path.join(".")}: ${i.message}`)
        .join("; ")}`,
    );
  }
  const manifest = manifestRes.data as ManifestDef;
  const sha256 = await computeSha256Hex(files);

  const pack: LoadedPack = {
    manifest,
    source,
    sha256,
    skills: [],
    races: [],
    origins: [],
    traits: [],
    perks: [],
    activities: [],
    items: [],
    assistants: [],
    characters: [],
    endings: [],
    scenes: [],
    scripts: new Map<string, string>(),
    assets: new Map<string, Uint8Array>(),
    diagnostics,
  };

  // Helper to load list of declarative entity files
  const loadEntityFiles = <T>(
    paths: string[] | undefined,
    wrapperKey: string,
    schema: { safeParse: (v: unknown) => { success: true; data: T } | { success: false; error: { issues: Array<{ path: (string | number)[]; message: string }> } } },
    onItem: (item: T) => void,
  ) => {
    for (const relPathRaw of paths ?? []) {
      const relPath = normalizePath(relPathRaw);
      const bytes = files.get(relPath);
      if (!bytes) {
        diagnostics.push({
          severity: "error",
          packId: manifest.id,
          file: relPath,
          message: `Referenced entryPoint file not found: '${relPath}'.`,
        });
        continue;
      }
      let parsed: unknown;
      try {
        parsed = parseDataFile(relPath, bytes);
      } catch (err) {
        diagnostics.push({
          severity: "error",
          packId: manifest.id,
          file: relPath,
          message: `Parse error: ${err instanceof Error ? err.message : String(err)}`,
        });
        continue;
      }
      const items = asArray(parsed, wrapperKey);
      items.forEach((rawItem, idx) => {
        const res = schema.safeParse(rawItem);
        if (!res.success) {
          diagnostics.push({
            severity: "error",
            packId: manifest.id,
            file: relPath,
            path: `[${idx}]`,
            message: res.error.issues
              .map((i) => `${i.path.join(".")}: ${i.message}`)
              .join("; "),
          });
          return;
        }
        onItem(res.data);
      });
    }
  };

  // Tuning
  if (manifest.entryPoints.tuning) {
    const tPath = normalizePath(manifest.entryPoints.tuning);
    const tBytes = files.get(tPath);
    if (!tBytes) {
      diagnostics.push({
        severity: "error",
        packId: manifest.id,
        file: tPath,
        message: `Tuning file not found: '${tPath}'.`,
      });
    } else {
      try {
        const tRaw = parseDataFile(tPath, tBytes);
        const tRes = TuningPartialSchema.safeParse(tRaw);
        if (!tRes.success) {
          diagnostics.push({
            severity: "error",
            packId: manifest.id,
            file: tPath,
            message: tRes.error.message,
          });
        } else {
          pack.tuning = tRes.data;
        }
      } catch (err) {
        diagnostics.push({
          severity: "error",
          packId: manifest.id,
          file: tPath,
          message: err instanceof Error ? err.message : String(err),
        });
      }
    }
  }

  loadEntityFiles(manifest.entryPoints.skills, "skills", SkillDefSchema, (s) =>
    pack.skills.push(s as SkillDef),
  );
  loadEntityFiles(manifest.entryPoints.races, "races", RaceDefSchema, (r) =>
    pack.races.push(r as RaceDef),
  );
  loadEntityFiles(manifest.entryPoints.origins, "origins", OriginDefSchema, (o) =>
    pack.origins.push(o as OriginDef),
  );
  loadEntityFiles(manifest.entryPoints.traits, "traits", TraitDefSchema, (t) =>
    pack.traits.push(t as TraitDef),
  );
  loadEntityFiles(manifest.entryPoints.perks, "perks", PerkDefSchema, (p) =>
    pack.perks.push(p as PerkDef),
  );
  loadEntityFiles(
    manifest.entryPoints.activities,
    "activities",
    ActivityDefSchema,
    (a) => pack.activities.push(a as ActivityDef),
  );
  loadEntityFiles(manifest.entryPoints.items, "items", ItemDefSchema, (i) =>
    pack.items.push(i as ItemDef),
  );
  loadEntityFiles(
    manifest.entryPoints.assistants,
    "assistants",
    AssistantDefSchema,
    (a) => pack.assistants.push(a as AssistantDef),
  );
  loadEntityFiles(
    manifest.entryPoints.characters,
    "characters",
    CharacterDefSchema,
    (c) => pack.characters.push({ ...(c as Omit<CharacterDef, "packId">), packId: manifest.id }),
  );
  loadEntityFiles(
    manifest.entryPoints.endings,
    "endings",
    EndingDefSchema,
    (e) => pack.endings.push(e as EndingDef),
  );
  loadEntityFiles(
    manifest.entryPoints.scenes,
    "scenes",
    SceneGraphSchema,
    (s) =>
      pack.scenes.push({
        ...(s as Omit<SceneGraphDef, "packId">),
        packId: manifest.id,
      }),
  );

  // Scripts
  for (const scriptPathRaw of manifest.entryPoints.scripts ?? []) {
    const sPath = normalizePath(scriptPathRaw);
    const bytes = files.get(sPath);
    if (!bytes) {
      diagnostics.push({
        severity: "error",
        packId: manifest.id,
        file: sPath,
        message: `Script file not found: '${sPath}'.`,
      });
      continue;
    }
    pack.scripts.set(sPath, textDecoder.decode(bytes));
  }

  // Assets (anything under assets/)
  for (const [k, v] of files.entries()) {
    if (k.startsWith("assets/")) {
      pack.assets.set(k, v);
    }
  }

  return pack;
}

export async function loadPackFromZip(
  zipBytes: Uint8Array,
  source: "builtin" | "imported" = "imported",
): Promise<LoadedPack> {
  const unzipped = unzipSync(zipBytes);
  const fileMap = new Map<string, Uint8Array>();
  for (const [k, v] of Object.entries(unzipped)) {
    if (k.endsWith("/")) continue;
    fileMap.set(normalizePath(k), v);
  }
  return loadPackFromFileMap(fileMap, source);
}

export function packFilesToZip(files: Map<string, Uint8Array>): Uint8Array {
  const record: Record<string, Uint8Array> = {};
  for (const [k, v] of files.entries()) {
    record[normalizePath(k)] = v;
  }
  return zipSync(record, { level: 6 });
}
