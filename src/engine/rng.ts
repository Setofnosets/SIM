/**
 * Deterministic Mulberry32 PRNG.
 * Pure, DOM-free, JSON-serializable state stored inside RunState.rngState.
 */
export function nextRng(state: number): { value: number; nextState: number } {
  const nextState = (state + 0x6d2b79f5) >>> 0;
  let t = Math.imul(nextState ^ (nextState >>> 15), 1 | nextState);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return { value, nextState };
}

export function createRngStream(seed: number): {
  next: () => number;
  getState: () => number;
} {
  let current = seed >>> 0;
  return {
    next: () => {
      const res = nextRng(current);
      current = res.nextState;
      return res.value;
    },
    getState: () => current,
  };
}
