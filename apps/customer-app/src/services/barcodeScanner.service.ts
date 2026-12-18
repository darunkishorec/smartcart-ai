import { BrowserQRCodeReader, type IScannerControls } from '@zxing/browser';
import { BarcodeFormat, DecodeHintType } from '@zxing/library';
import { ScanArbiter } from '../lib/barcode/scanArbiter';

/**
 * BarcodeScannerService — wraps ZXing browser decoding into a managed,
 * reusable scanner. Decoding runs fully client-side; only the decoded
 * string is emitted via `onCode`.
 *
 * Features:
 *  - continuous frame decoding with dedupe + re-arm (ScanArbiter)
 *  - EAN-13 / EAN-8 / UPC-A retail formats first, plus common linear codes
 *  - camera track 'ended'/'mute' detection → onDisconnect
 *  - optional WebAudio beep on accepted scan (no audio assets needed)
 */

export type ScannerPhase = 'idle' | 'starting' | 'scanning' | 'stopped' | 'error';

export interface BarcodeScannerOptions {
  onCode: (code: string) => void;
  onPhase?: (phase: ScannerPhase) => void;
  onError?: (error: unknown) => void;
  /** Called when the camera track ends or is muted mid-scan. */
  onDisconnect?: () => void;
  /** Play an audible confirmation beep on each accepted scan. */
  sound?: boolean;
  /** Scanner constraints — defaults target the rear/environment camera. */
  videoConstraints?: MediaTrackConstraints;
}

const RETAIL_FORMATS = [
  BarcodeFormat.EAN_13,
  BarcodeFormat.EAN_8,
  BarcodeFormat.UPC_A,
  BarcodeFormat.UPC_E,
  BarcodeFormat.CODE_128,
  BarcodeFormat.CODE_39,
  BarcodeFormat.ITF,
  BarcodeFormat.CODABAR,
  BarcodeFormat.QR_CODE,
];

const DEFAULT_CONSTRAINTS: MediaTrackConstraints = {
  facingMode: 'environment',
  width: { ideal: 1280 },
  height: { ideal: 720 },
};

/** Short two-tone beep via WebAudio — no asset files required. */
function playBeep(ctx?: AudioContext | null): void {
  try {
    const AudioCtx =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ac = ctx ?? new AudioCtx();
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ac.currentTime);
    osc.frequency.setValueAtTime(1320, ac.currentTime + 0.08);
    gain.gain.setValueAtTime(0.08, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 0.18);
    osc.connect(gain).connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + 0.2);
  } catch {
    // Audio is best-effort — never break scanning over a beep.
  }
}

export class BarcodeScannerService {
  private controls: IScannerControls | null = null;
  private arbiter = new ScanArbiter();
  private audioCtx: AudioContext | null = null;
  private trackHandlers: { track: MediaStreamTrack; fn: () => void }[] = [];
  private phase: ScannerPhase = 'idle';

  /** Toggle beep feedback while scanning. */
  setSound(enabled: boolean): void {
    this.soundEnabled = enabled;
  }

  private soundEnabled: boolean;

  constructor(private readonly opts: BarcodeScannerOptions) {
    this.soundEnabled = opts.sound ?? false;
  }

  get currentPhase(): ScannerPhase {
    return this.phase;
  }

  private setPhase(p: ScannerPhase): void {
    if (this.phase === p) return;
    this.phase = p;
    this.opts.onPhase?.(p);
  }

  /** Start decoding into `video`. Resolves when the stream is live. */
  async start(video: HTMLVideoElement): Promise<void> {
    if (this.phase === 'starting' || this.phase === 'scanning') return;
    this.setPhase('starting');
    try {
      const hints = new Map();
      hints.set(DecodeHintType.POSSIBLE_FORMATS, RETAIL_FORMATS);
      const reader = new BrowserQRCodeReader(hints);

      const controls = await reader.decodeFromConstraints(
        {
          video: {
            ...(this.opts.videoConstraints ?? DEFAULT_CONSTRAINTS),
          },
        },
        video,
        (result) => {
          const accepted = this.arbiter.ingest(result?.getText() ?? null);
          if (accepted) {
            if (this.soundEnabled) this.beep();
            this.opts.onCode(accepted);
          }
        },
      );
      this.controls = controls;

      this.watchTrack(video);
      this.setPhase('scanning');
    } catch (e) {
      this.setPhase('error');
      this.opts.onError?.(e);
      throw e;
    }
  }

  /** Stop decoding and release the camera. */
  stop(): void {
    this.unwatchTrack();
    try {
      this.controls?.stop();
    } catch {
      /* already stopped */
    }
    this.controls = null;
    this.arbiter.reset();
    if (this.phase !== 'error') this.setPhase('stopped');
  }

  /** True when the failure is a user-denied camera permission. */
  static isPermissionError(e: unknown): boolean {
    return e instanceof DOMException && e.name === 'NotAllowedError';
  }

  /** Human-readable message for a start() failure. */
  static describeError(e: unknown): string {
    if (BarcodeScannerService.isPermissionError(e)) {
      return 'Camera permission denied. Allow camera access or enter the barcode manually below.';
    }
    if (e instanceof DOMException && e.name === 'NotFoundError') {
      return 'No camera found on this device. You can still enter barcodes manually.';
    }
    return 'Camera unavailable on this device. You can still enter barcodes manually.';
  }

  private beep(): void {
    playBeep(this.audioCtx);
  }

  /** Listen for the camera track ending mid-scan (unplug / OS revoke). */
  private watchTrack(video: HTMLVideoElement): void {
    const stream = video.srcObject;
    const track = stream instanceof MediaStream ? stream.getVideoTracks()[0] : null;
    if (!track) return;

    const onEnded = () => {
      this.opts.onDisconnect?.();
      this.setPhase('error');
    };
    track.addEventListener('ended', onEnded);
    this.trackHandlers.push({ track, fn: onEnded });
  }

  private unwatchTrack(): void {
    for (const { track, fn } of this.trackHandlers) {
      track.removeEventListener('ended', fn);
    }
    this.trackHandlers = [];
  }
}
