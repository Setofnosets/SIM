import type { ChronicleState } from "../engine/types.js";

/**
 * Merges two account-wide Chronicle states without ever losing unlocked endings
 * or CGs when importing portable saves between PC and Android.
 */
export function mergeChronicles(
  base: ChronicleState,
  incoming?: ChronicleState | null,
): ChronicleState {
  if (!incoming) {
    return {
      schemaVersion: 1,
      unlockedEndings: { ...base.unlockedEndings },
      unlockedCgs: [...base.unlockedCgs],
      totalRunsCompleted: base.totalRunsCompleted,
    };
  }

  const unlockedEndings = { ...base.unlockedEndings };
  for (const [endingId, entry] of Object.entries(incoming.unlockedEndings)) {
    const existing = unlockedEndings[endingId];
    if (!existing) {
      unlockedEndings[endingId] = { ...entry, flags: [...entry.flags] };
    } else if (entry.unlockedAtIso < existing.unlockedAtIso) {
      unlockedEndings[endingId] = { ...entry, flags: [...entry.flags] };
    }
  }

  const unlockedCgs = Array.from(
    new Set([...base.unlockedCgs, ...incoming.unlockedCgs]),
  );

  return {
    schemaVersion: 1,
    unlockedEndings,
    unlockedCgs,
    totalRunsCompleted: Math.max(
      base.totalRunsCompleted,
      incoming.totalRunsCompleted,
    ),
  };
}
