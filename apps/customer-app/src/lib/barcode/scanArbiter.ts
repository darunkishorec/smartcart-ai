/**
 * ScanArbiter — dedupe + re-arm state machine for continuous decoding.
 *
 * ZXing fires a decode callback per video frame. A held barcode must fire
 * `onCode` exactly once; the same code is suppressed while it stays in
 * view, and scanning re-arms only after the code has been absent for
 * `rearmMs`. A candidate code must be seen on at least `minFrames`
 * consecutive callbacks spanning `confirmMs` before it is accepted, which
 * rejects single-frame misreads.
 *
 * Pure logic with an injectable clock — fully unit-testable.
 */

export interface ScanArbiterOptions {
  /** How long a code must be absent before the same code can fire again. */
  rearmMs?: number;
  /** Minimum time a candidate must persist before acceptance. */
  confirmMs?: number;
  /** Minimum consecutive sightings required for acceptance. */
  minFrames?: number;
  /** Clock injection for tests. */
  now?: () => number;
}

interface Held {
  code: string;
  lastSeen: number;
}

interface Pending {
  code: string;
  firstSeen: number;
  lastSeen: number;
  frames: number;
}

export class ScanArbiter {
  private readonly rearmMs: number;
  private readonly confirmMs: number;
  private readonly minFrames: number;
  private readonly now: () => number;

  private held: Held | null = null;
  private pending: Pending | null = null;

  constructor(opts: ScanArbiterOptions = {}) {
    this.rearmMs = opts.rearmMs ?? 900;
    this.confirmMs = opts.confirmMs ?? 60;
    this.minFrames = opts.minFrames ?? 2;
    this.now = opts.now ?? (() => Date.now());
  }

  /**
   * Feed one decode result (`null` = nothing decoded this frame).
   * Returns the barcode to accept, or `null`.
   */
  ingest(decoded: string | null): string | null {
    const t = this.now();
    const code = decoded?.trim() || null;

    if (!code) {
      // No code in view — start the re-arm countdown for the held code.
      if (this.held && t - this.held.lastSeen >= this.rearmMs) {
        this.held = null;
      }
      this.pending = null;
      return null;
    }

    // Same code still in view → suppress repeats, refresh last-seen.
    if (this.held?.code === code) {
      this.held.lastSeen = t;
      this.pending = null;
      return null;
    }

    // A different code while one is held: the held code's absence clock is
    // driven by `lastSeen`, which stops updating the moment it leaves view,
    // so re-arm happens naturally after rearmMs of null/other decodes.
    if (this.pending?.code === code) {
      this.pending.lastSeen = t;
      this.pending.frames += 1;
    } else {
      this.pending = { code, firstSeen: t, lastSeen: t, frames: 1 };
    }

    const p = this.pending;
    const confirmed =
      p.frames >= this.minFrames && t - p.firstSeen >= this.confirmMs;

    // If the previously held code has been gone long enough, it no longer
    // blocks a *different* code from being accepted.
    const heldExpired =
      !this.held || t - this.held.lastSeen >= this.rearmMs;

    if (confirmed && (this.held?.code !== code) && heldExpired) {
      this.held = { code, lastSeen: t };
      this.pending = null;
      return code;
    }

    return null;
  }

  /** Currently held code, if any (diagnostics/tests). */
  get current(): string | null {
    return this.held?.code ?? null;
  }

  reset(): void {
    this.held = null;
    this.pending = null;
  }
}
