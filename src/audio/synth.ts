export type SoundCueId =
  | "page_turn"
  | "coin_chime"
  | "door_knock_soft"
  | "tea_pour"
  | "sword_clack"
  | "success_bell"
  | "gentle_fail"
  | "level_up"
  | "hearth_crackle"
  | "ui_click";

let audioCtx: AudioContext | null = null;
let muted = false;
let volume = 0.45;

function ensureContext(): AudioContext | null {
  if (typeof window === "undefined" || muted) return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) {
    audioCtx = new Ctor();
  }
  if (audioCtx.state === "suspended") {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function tone(
  ctx: AudioContext,
  freq: number,
  duration: number,
  type: OscillatorType,
  gainPeak: number,
  startOffset = 0,
  endFreq?: number,
): void {
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
  }
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(gainPeak * volume, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playCue(cue: string): void {
  const ctx = ensureContext();
  if (!ctx) return;

  try {
    switch (cue as SoundCueId) {
      case "coin_chime":
        tone(ctx, 1046, 0.14, "triangle", 0.25, 0);
        tone(ctx, 1397, 0.22, "sine", 0.2, 0.07);
        break;
      case "success_bell":
        tone(ctx, 523.25, 0.35, "sine", 0.25, 0);
        tone(ctx, 659.25, 0.4, "sine", 0.22, 0.09);
        tone(ctx, 783.99, 0.55, "triangle", 0.2, 0.18);
        break;
      case "gentle_fail":
        tone(ctx, 329.63, 0.26, "sine", 0.18, 0, 261.63);
        tone(ctx, 246.94, 0.35, "sine", 0.15, 0.16, 220);
        break;
      case "door_knock_soft":
        tone(ctx, 150, 0.08, "triangle", 0.32, 0, 95);
        tone(ctx, 145, 0.08, "triangle", 0.28, 0.18, 92);
        break;
      case "sword_clack":
        tone(ctx, 720, 0.09, "square", 0.12, 0, 320);
        tone(ctx, 980, 0.07, "triangle", 0.14, 0.03, 520);
        break;
      case "tea_pour":
        tone(ctx, 420, 0.28, "sine", 0.08, 0, 580);
        break;
      case "level_up":
        tone(ctx, 440, 0.2, "triangle", 0.2, 0);
        tone(ctx, 554.37, 0.2, "triangle", 0.2, 0.09);
        tone(ctx, 659.25, 0.25, "triangle", 0.2, 0.18);
        tone(ctx, 880, 0.45, "sine", 0.24, 0.27);
        break;
      case "page_turn":
        tone(ctx, 280, 0.1, "sine", 0.07, 0, 420);
        break;
      case "hearth_crackle":
        tone(ctx, 120, 0.06, "triangle", 0.1, 0, 70);
        break;
      case "ui_click":
      default:
        tone(ctx, 520, 0.055, "sine", 0.08, 0, 390);
        break;
    }
  } catch {
    // Audio playback should never interrupt gameplay
  }
}

export function setAudioMuted(nextMuted: boolean): void {
  muted = nextMuted;
}

export function setAudioVolume(nextVol: number): void {
  volume = Math.max(0, Math.min(1, nextVol));
}

export function getAudioState(): { muted: boolean; volume: number } {
  return { muted, volume };
}
