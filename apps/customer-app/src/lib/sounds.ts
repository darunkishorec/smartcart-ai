/**
 * Tiny WebAudio sound effects — no asset files, best-effort.
 * Context is created lazily inside a user-gesture call stack so
 * autoplay policies are satisfied; failures are swallowed.
 */

let ctx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  try {
    if (!ctx) {
      const AudioCtx =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

interface Tone {
  freq: number;
  at: number; // seconds offset from now
  dur: number;
  type?: OscillatorType;
  peak?: number;
}

function playTones(tones: Tone[], master = 0.3): void {
  const ac = getCtx();
  if (!ac) return;
  try {
    const t0 = ac.currentTime;
    for (const t of tones) {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = t.type ?? 'sine';
      osc.frequency.setValueAtTime(t.freq, t0 + t.at);
      gain.gain.setValueAtTime(0.0001, t0 + t.at);
      gain.gain.exponentialRampToValueAtTime(t.peak ?? master, t0 + t.at + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + t.at + t.dur);
      osc.connect(gain).connect(ac.destination);
      osc.start(t0 + t.at);
      osc.stop(t0 + t.at + t.dur + 0.05);
    }
  } catch {
    // Audio is best-effort — never break the UI over a sound.
  }
}

/** Product added to cart — short rising two-note chime. */
export function playCartAdd(): void {
  playTones([
    { freq: 660, at: 0, dur: 0.09, type: 'triangle', peak: 0.24 },
    { freq: 990, at: 0.07, dur: 0.14, type: 'triangle', peak: 0.22 },
  ]);
}

/** Product removed / quantity reduced — soft low tick. */
export function playCartRemove(): void {
  playTones([{ freq: 320, at: 0, dur: 0.12, type: 'sine', peak: 0.2 }]);
}
