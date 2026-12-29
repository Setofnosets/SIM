import type {
  ChronicleState,
  ContentRegistry,
  PackRef,
  SaveEnvelope,
  WorldState,
} from "../engine/types.js";
import type { StoredPackRecord } from "./adapter.js";

export interface PortableSaveBundle {
  format: "hearth-and-horizon-save";
  bundleVersion: 1;
  envelope: SaveEnvelope;
  chronicle?: ChronicleState;
}

function slugify(name: string): string {
  const cleaned = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return cleaned || "sanctuary";
}

export function exportPortableSave(
  envelope: SaveEnvelope,
  chronicle?: ChronicleState,
): { filename: string; json: string } {
  const bundle: PortableSaveBundle = {
    format: "hearth-and-horizon-save",
    bundleVersion: 1,
    envelope: JSON.parse(JSON.stringify(envelope)) as SaveEnvelope,
    ...(chronicle
      ? { chronicle: JSON.parse(JSON.stringify(chronicle)) as ChronicleState }
      : {}),
  };

  const slug = slugify(envelope.world.player.sanctuaryName);
  const filename = `${slug}_Y${envelope.world.yearPC}_D${envelope.world.absoluteDay}.simsave.json`;
  return {
    filename,
    json: JSON.stringify(bundle, null, 2),
  };
}

function validateEnvelopeShape(candidate: unknown): SaveEnvelope {
  if (!candidate || typeof candidate !== "object") {
    throw new Error("Save file does not contain a valid JSON object.");
  }
  const env = candidate as Partial<SaveEnvelope>;
  if (env.schemaVersion !== 1) {
    throw new Error(
      `Unsupported save schema version: ${String(env.schemaVersion ?? "missing")}.`,
    );
  }
  if (!env.world || typeof env.world !== "object" || !env.world.player) {
    throw new Error("Save file is missing world/player state.");
  }
  if (typeof env.world.absoluteDay !== "number" || !Number.isFinite(env.world.absoluteDay)) {
    throw new Error("Save file has invalid world.absoluteDay.");
  }
  return {
    schemaVersion: 1,
    appVersion: typeof env.appVersion === "string" ? env.appVersion : "0.1.0",
    savedAtIso:
      typeof env.savedAtIso === "string" ? env.savedAtIso : new Date().toISOString(),
    slotId: typeof env.slotId === "string" ? env.slotId : "manual_1",
    label: typeof env.label === "string" ? env.label : "Imported Save",
    requiredPacks: Array.isArray(env.requiredPacks)
      ? env.requiredPacks.map((p) => ({ ...p }))
      : [],
    world: JSON.parse(JSON.stringify(env.world)) as WorldState,
  };
}

/**
 * Parses either a full PortableSaveBundle or a raw Milestone 1 SaveEnvelope JSON,
 * running schema validation and forward-migration hooks cleanly.
 */
export function parseAndMigratePortableSave(rawJson: string): {
  envelope: SaveEnvelope;
  chronicle?: ChronicleState;
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch (err) {
    throw new Error(
      `Save file is not valid JSON: ${err instanceof Error ? err.message : String(err)}`,
    );
  }

  if (!parsed || typeof parsed !== "object") {
    throw new Error("Save file must be a JSON object.");
  }

  const record = parsed as Record<string, unknown>;
  if (record.format === "hearth-and-horizon-save") {
    if (record.bundleVersion !== 1) {
      throw new Error(
        `Unsupported portable bundle version: ${String(record.bundleVersion)}.`,
      );
    }
    const envelope = validateEnvelopeShape(record.envelope);
    const chronicle =
      record.chronicle &&
      typeof record.chronicle === "object" &&
      (record.chronicle as ChronicleState).schemaVersion === 1
        ? (JSON.parse(JSON.stringify(record.chronicle)) as ChronicleState)
        : undefined;
    return { envelope, chronicle };
  }

  // Backward compatible raw SaveEnvelope
  return { envelope: validateEnvelopeShape(parsed) };
}

export interface SaveCompatibilityReport {
  compatible: boolean;
  missingPacks: PackRef[];
  disabledPacks: Array<{ required: PackRef; stored: StoredPackRecord }>;
  versionMismatches: Array<{ required: PackRef; active: PackRef }>;
  activeTraineeMissing: boolean;
  activeTraineeId?: string;
}

export function inspectSavePackCompatibility(
  envelope: SaveEnvelope,
  activePackRefs: PackRef[],
  installedPacks: StoredPackRecord[],
  registry: ContentRegistry,
): SaveCompatibilityReport {
  const activeById = new Map(activePackRefs.map((p) => [p.id, p]));
  const storedById = new Map(installedPacks.map((p) => [p.id, p]));

  const missingPacks: PackRef[] = [];
  const disabledPacks: Array<{ required: PackRef; stored: StoredPackRecord }> = [];
  const versionMismatches: Array<{ required: PackRef; active: PackRef }> = [];

  for (const req of envelope.requiredPacks) {
    const active = activeById.get(req.id);
    if (active) {
      if (active.version !== req.version || (req.sha256 && active.sha256 !== req.sha256)) {
        versionMismatches.push({ required: req, active });
      }
      continue;
    }
    const stored = storedById.get(req.id);
    if (stored && !stored.enabled) {
      disabledPacks.push({ required: req, stored });
    } else {
      missingPacks.push(req);
    }
  }

  const activeTraineeId = envelope.world.run?.trainee.characterId;
  const activeTraineeMissing = Boolean(
    activeTraineeId && !registry.characters[activeTraineeId],
  );

  return {
    compatible:
      missingPacks.length === 0 &&
      disabledPacks.length === 0 &&
      versionMismatches.length === 0 &&
      !activeTraineeMissing,
    missingPacks,
    disabledPacks,
    versionMismatches,
    activeTraineeMissing,
    activeTraineeId,
  };
}

/**
 * Safely strips references to missing pack entities so a save referencing an
 * uninstalled or disabled mod can still open without crashing. Inactive NPC
 * records are preserved so re-enabling the pack later restores them.
 */
export function applySafeFallbackToWorld(
  sourceWorld: WorldState,
  registry: ContentRegistry,
): { world: WorldState; warnings: string[] } {
  const world = JSON.parse(JSON.stringify(sourceWorld)) as WorldState;
  const warnings: string[] = [];

  if (world.run) {
    const charId = world.run.trainee.characterId;
    if (!registry.characters[charId]) {
      warnings.push(
        `Active trainee '${charId}' is missing from enabled packs. Returned safely to the Sanctuary Hub (mentor progress, gold, renown, upgrades, and inactive NPCs were preserved).`,
      );
      world.run = null;
      return { world, warnings };
    }

    const asstId = world.run.activeAssistantId;
    if (
      asstId &&
      !registry.assistants[asstId] &&
      world.npcs[asstId]?.postRunStatus !== "assistant_available"
    ) {
      warnings.push(
        `Lead Assistant '${asstId}' is unavailable and was unassigned.`,
      );
      world.run.activeAssistantId = null;
    }

    // Strip missing scheduled activity blocks cleanly
    let removedBlocks = 0;
    for (const day of world.run.schedule.days) {
      const beforeDay = day.dayBlocks.length;
      day.dayBlocks = day.dayBlocks.filter((b) => Boolean(registry.activities[b.activityId]));
      removedBlocks += beforeDay - day.dayBlocks.length;

      const beforeNight = day.nightBlocks.length;
      day.nightBlocks = day.nightBlocks.filter((b) =>
        Boolean(registry.activities[b.activityId]),
      );
      removedBlocks += beforeNight - day.nightBlocks.length;

      for (const b of [...day.dayBlocks, ...day.nightBlocks]) {
        if (b.playerSelfActivityId && !registry.activities[b.playerSelfActivityId]) {
          b.playerSelfActivityId = undefined;
        }
      }
    }
    if (removedBlocks > 0) {
      warnings.push(
        `Removed ${removedBlocks} scheduled block(s) referencing missing activities.`,
      );
    }

    // Drop missing queued/active scenes safely
    const beforeQueue = world.run.pendingSceneQueue.length;
    world.run.pendingSceneQueue = world.run.pendingSceneQueue.filter((id) =>
      Boolean(registry.scenes[id]),
    );
    if (world.run.pendingSceneQueue.length < beforeQueue) {
      warnings.push("Skipped queued scene(s) from missing packs.");
    }

    if (world.run.activeScene && !registry.scenes[world.run.activeScene.sceneId]) {
      warnings.push(
        `Closed active scene '${world.run.activeScene.sceneId}' from missing pack.`,
      );
      world.run.activeScene = null;
      if (world.run.pauseReason?.kind === "scene") {
        world.run.pauseReason = null;
      }
    }

    if (
      world.run.pauseReason?.kind === "refusal" &&
      !registry.activities[world.run.pauseReason.activityId]
    ) {
      world.run.pauseReason = null;
    }
    if (
      world.run.pauseReason?.kind === "scene" &&
      !registry.scenes[world.run.pauseReason.sceneId]
    ) {
      world.run.pauseReason = null;
    }
  }

  return { world, warnings };
}

export function downloadTextFile(
  filename: string,
  content: string,
  mime = "application/json",
): void {
  if (typeof document === "undefined") return;
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadBinaryFile(
  filename: string,
  bytes: Uint8Array,
  mime = "application/zip",
): void {
  if (typeof document === "undefined") return;
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
