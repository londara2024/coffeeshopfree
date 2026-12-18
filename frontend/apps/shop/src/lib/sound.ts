/**
 * Short chime for new orders, generated with the Web Audio API (no audio file).
 * Browsers only allow audio after a user gesture, so `unlockAudio()` is called from
 * the first click/keypress, and `playBeep()` reports whether it could actually play.
 */
type AudioCtor = typeof AudioContext;

let ctx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (ctx) return ctx;
  const Ctor: AudioCtor | undefined =
    window.AudioContext ?? (window as unknown as { webkitAudioContext?: AudioCtor }).webkitAudioContext;
  if (!Ctor) return null;
  try {
    ctx = new Ctor();
  } catch {
    ctx = null;
  }
  return ctx;
}

/** Create/resume the audio context. Call from a user gesture. */
export async function unlockAudio(): Promise<boolean> {
  const c = getCtx();
  if (!c) return false;
  if (c.state === "suspended") {
    try {
      await c.resume();
    } catch {
      return false;
    }
  }
  return c.state === "running";
}

/** Two-tone chime. Resolves false when the browser blocked playback. */
export async function playBeep(): Promise<boolean> {
  const c = getCtx();
  if (!c) return false;
  if (c.state !== "running") {
    try {
      // Without a prior user gesture this stays suspended (autoplay policy).
      await Promise.race([c.resume(), new Promise((r) => setTimeout(r, 300))]);
    } catch {
      return false;
    }
    // `state` is mutated by resume(); re-read it without TS narrowing.
    if ((c.state as AudioContextState) !== "running") return false;
  }
  const now = c.currentTime;
  const tones: [number, number][] = [
    [880, 0],
    [1318.5, 0.16],
  ];
  for (const [freq, offset] of tones) {
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, now + offset);
    gain.gain.exponentialRampToValueAtTime(0.35, now + offset + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.32);
    osc.connect(gain).connect(c.destination);
    osc.start(now + offset);
    osc.stop(now + offset + 0.35);
  }
  return true;
}
