const STORAGE_KEY = 'smartcart-sound-enabled';

let enabled: boolean | null = null;
let audioCtx: AudioContext | null = null;
let lastScanSuccessAt = 0;
let lastRemovalAt = 0;
let scanAudio: HTMLAudioElement | null = null;

function readEnabled(): boolean {
  if (enabled !== null) return enabled;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    enabled = raw === null ? true : raw === '1';
  } catch {
    enabled = true;
  }
  return enabled;
}

export function getSoundEnabled(): boolean {
  return readEnabled();
}

export function setSoundEnabled(value: boolean): void {
  enabled = value;
  try {
    localStorage.setItem(STORAGE_KEY, value ? '1' : '0');
  } catch {
    /* storage blocked — preference just won't persist */
  }
  if (value) unlockAudio();
}

function audioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!audioCtx) audioCtx = new AudioCtx();
  if (audioCtx.state === 'suspended') void audioCtx.resume().catch(() => {});
  return audioCtx;
}

function getScanAudio(): HTMLAudioElement | null {
  if (typeof window === 'undefined') return null;
  if (!scanAudio) {
    scanAudio = new Audio('/sounds/barcode-scan-success.wav');
    scanAudio.preload = 'auto';
  }
  return scanAudio;
}

export function unlockAudio(): void {
  try {
    getScanAudio()?.load();
    const ac = audioContext();
    if (ac && ac.state === 'suspended') void ac.resume().catch(() => {});
  } catch {
    /* audio is best-effort */
  }
}

export function initSoundService(): void {
  if (typeof window === 'undefined') return;
  const unlock = () => unlockAudio();
  window.addEventListener('pointerdown', unlock, { once: true });
  window.addEventListener('keydown', unlock, { once: true });
}

function tone(
  ac: AudioContext,
  freqStart: number,
  freqEnd: number,
  duration: number,
  delay: number,
  peak: number,
): void {
  const t = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freqStart, t);
  osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), t + duration);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(peak, t + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  osc.connect(gain).connect(ac.destination);
  osc.start(t);
  osc.stop(t + duration + 0.03);
}

function throttled(kind: 'scan' | 'remove', minGapMs: number): boolean {
  const now = performance.now();
  const last = kind === 'scan' ? lastScanSuccessAt : lastRemovalAt;
  if (now - last < minGapMs) return true;
  if (kind === 'scan') lastScanSuccessAt = now;
  else lastRemovalAt = now;
  return false;
}

/** Short positive two-note confirmation for a successfully added product. */
export function playScanSuccess(): void {
  if (!readEnabled() || throttled('scan', 120)) return;
  try {
    const audio = getScanAudio();
    if (!audio) return;
    audio.currentTime = 0;
    if (!audio.paused) audio.pause();
    void audio.play().catch(() => {});
  } catch {
    /* sound must never interrupt cart operations */
  }
}

/** Subtle descending tone for product removal / quantity decrease. */
export function playProductRemoval(): void {
  if (!readEnabled() || throttled('remove', 120)) return;
  try {
    const ac = audioContext();
    if (!ac) return;
    tone(ac, 520, 392, 0.12, 0, 0.04);
    tone(ac, 392, 294, 0.12, 0.1, 0.035);
  } catch {
    /* sound must never interrupt cart operations */
  }
}
