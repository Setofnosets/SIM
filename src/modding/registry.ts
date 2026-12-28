import type {
  ContentRegistry,
  PackRef,
  TuningConfig,
  ValidationDiagnostic,
} from "../engine/types.js";
import type { LoadedPack } from "./loader.js";
import { TuningSchema, validateRegistryIntegrity } from "./schemas.js";

export const DEFAULT_TUNING: TuningConfig = TuningSchema.parse({}) as TuningConfig;

function sortPacksTopologically(packs: LoadedPack[]): {
  sorted: LoadedPack[];
  diagnostics: ValidationDiagnostic[];
} {
  const diagnostics: ValidationDiagnostic[] = [];
  const byId = new Map<string, LoadedPack>();
  for (const p of packs) {
    byId.set(p.manifest.id, p);
  }

  // Group order: core -> global/hybrid -> character
  const typeRank = (t: LoadedPack["manifest"]["packType"]): number => {
    if (t === "core") return 0;
    if (t === "global" || t === "hybrid") return 1;
    return 2;
  };

  const orderedInput = [...packs].sort(
    (a, b) => typeRank(a.manifest.packType) - typeRank(b.manifest.packType),
  );

  const visited = new Set<string>();
  const visiting = new Set<string>();
  const sorted: LoadedPack[] = [];

  const visit = (pack: LoadedPack) => {
    const id = pack.manifest.id;
    if (visited.has(id)) return;
    if (visiting.has(id)) {
      diagnostics.push({
        severity: "error",
        packId: id,
        path: "dependencies",
        message: `Circular pack dependency detected involving '${id}'.`,
      });
      return;
    }
    visiting.add(id);
    for (const dep of pack.manifest.dependencies) {
      const target = byId.get(dep.id);
      if (!target) {
        diagnostics.push({
          severity: "error",
          packId: id,
          path: "dependencies",
          message: `Missing required dependency '${dep.id}' (${dep.version}).`,
        });
      } else {
        visit(target);
      }
    }
    visiting.delete(id);
    visited.add(id);
    sorted.push(pack);
  };

  for (const p of orderedInput) {
    visit(p);
  }

  return { sorted, diagnostics };
}

export function buildContentRegistry(packs: LoadedPack[]): {
  registry: ContentRegistry;
  diagnostics: ValidationDiagnostic[];
  packScripts: Record<string, Set<string>>;
} {
  const diagnostics: ValidationDiagnostic[] = [];
  for (const p of packs) {
    diagnostics.push(...p.diagnostics);
  }

  const { sorted, diagnostics: sortDiagnostics } = sortPacksTopologically(packs);
  diagnostics.push(...sortDiagnostics);

  const registry: ContentRegistry = {
    tuning: { ...DEFAULT_TUNING },
    skills: {},
    races: {},
    origins: {},
    traits: {},
    perks: {},
    activities: {},
    items: {},
    assistants: {},
    characters: {},
    endings: {},
    scenes: {},
    packRefs: [],
    entityOwnerPack: {},
  };

  const packScripts: Record<string, Set<string>> = {};

  const insertWithOverrideCheck = <T extends { id: string }>(
    bucket: Record<string, T>,
    item: T,
    pack: LoadedPack,
    kind: string,
  ) => {
    if (bucket[item.id]) {
      const declared = pack.manifest.overrides.includes(item.id);
      if (!declared) {
        diagnostics.push({
          severity: "error",
          packId: pack.manifest.id,
          path: `${kind}.${item.id}`,
          message: `ID '${item.id}' already exists (owned by '${registry.entityOwnerPack[item.id]}') and is not declared in manifest.overrides.`,
        });
        return;
      }
      diagnostics.push({
        severity: "warning",
        packId: pack.manifest.id,
        path: `${kind}.${item.id}`,
        message: `Pack '${pack.manifest.id}' overrides '${item.id}' (was owned by '${registry.entityOwnerPack[item.id]}').`,
      });
    }
    bucket[item.id] = item;
    registry.entityOwnerPack[item.id] = pack.manifest.id;
  };

  for (const pack of sorted) {
    const ref: PackRef = {
      id: pack.manifest.id,
      version: pack.manifest.version,
      sha256: pack.sha256,
      enabled: true,
      source: pack.source,
      contentWarnings: [...pack.manifest.contentWarnings],
    };
    registry.packRefs.push(ref);
    packScripts[pack.manifest.id] = new Set(pack.scripts.keys());

    if (pack.tuning) {
      registry.tuning = { ...registry.tuning, ...pack.tuning };
    }
    for (const s of pack.skills) insertWithOverrideCheck(registry.skills, s, pack, "skills");
    for (const r of pack.races) insertWithOverrideCheck(registry.races, r, pack, "races");
    for (const o of pack.origins) insertWithOverrideCheck(registry.origins, o, pack, "origins");
    for (const t of pack.traits) insertWithOverrideCheck(registry.traits, t, pack, "traits");
    for (const p of pack.perks) insertWithOverrideCheck(registry.perks, p, pack, "perks");
    for (const a of pack.activities)
      insertWithOverrideCheck(registry.activities, a, pack, "activities");
    for (const i of pack.items) insertWithOverrideCheck(registry.items, i, pack, "items");
    for (const a of pack.assistants)
      insertWithOverrideCheck(registry.assistants, a, pack, "assistants");
    for (const c of pack.characters)
      insertWithOverrideCheck(registry.characters, c, pack, "characters");
    for (const e of pack.endings) insertWithOverrideCheck(registry.endings, e, pack, "endings");
    for (const sc of pack.scenes) insertWithOverrideCheck(registry.scenes, sc, pack, "scenes");
  }

  const integrity = validateRegistryIntegrity(registry, packScripts);
  diagnostics.push(...integrity.errors, ...integrity.warnings);

  return { registry, diagnostics, packScripts };
}
