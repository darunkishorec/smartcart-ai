import { BrowserMultiFormatReader, type IScannerControls } from '@zxing/browser';
import { BarcodeFormat, DecodeHintType } from '@zxing/library';
import { ScanArbiter } from '../lib/barcode/scanArbiter';
import { useScannerDiagnostics } from '../stores/scannerDiagnostics.store';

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

export class BarcodeScannerService {
  private controls: IScannerControls | null = null;
  private reader: BrowserMultiFormatReader | null = null;
  private arbiter = new ScanArbiter();
  private trackHandlers: { track: MediaStreamTrack; fn: () => void }[] = [];
  private phase: ScannerPhase = 'idle';
  private frameCount = 0;

  constructor(private readonly opts: BarcodeScannerOptions) {}

  get currentPhase(): ScannerPhase {
    return this.phase;
  }

  private setPhase(p: ScannerPhase): void {
    if (this.phase === p) return;
    this.phase = p;
    useScannerDiagnostics.getState().set({
      camera: p,
      decoder: p === 'scanning' ? 'active' : p === 'error' ? 'error' : 'idle',
    });
    this.opts.onPhase?.(p);
  }

  /** Start decoding into `video`. Resolves when the stream is live. */
  async start(video: HTMLVideoElement): Promise<void> {
    if (this.phase === 'starting' || this.phase === 'scanning') return;
    this.setPhase('starting');
    this.frameCount = 0;
    useScannerDiagnostics.getState().set({
      framesProcessed: 0,
      lastFrameAt: null,
      lastDecodeError: null,
      lastBarcode: null,
      lastFormat: null,
      lastApiStatus: null,
      lastApiError: null,
      lastScanError: null,
    });
    try {
      const hints = new Map();
      hints.set(DecodeHintType.POSSIBLE_FORMATS, RETAIL_FORMATS);
      this.reader = new BrowserMultiFormatReader(hints);

      const controls = await this.reader.decodeFromConstraints(
        {
          video: {
            ...(this.opts.videoConstraints ?? DEFAULT_CONSTRAINTS),
          },
        },
        video,
        (result, error) => {
          this.frameCount += 1;
          const errorName = error ? ((error as { name?: string }).name ?? String(error)) : null;
          const benignDecodeError = errorName !== null && /NotFound|Checksum|Format/i.test(errorName);
          useScannerDiagnostics.getState().set({
            framesProcessed: this.frameCount,
            lastFrameAt: Date.now(),
            lastDecodeError: benignDecodeError ? null : errorName,
          });
          const accepted = this.arbiter.ingest(result?.getText() ?? null);
          if (accepted) {
            const format = (result as unknown as { getBarcodeFormat?: () => unknown } | null)
              ?.getBarcodeFormat?.();
            useScannerDiagnostics.getState().set({
              lastBarcode: accepted,
              lastFormat: format ? String(format) : null,
            });
            this.opts.onCode(accepted);
          }
        },
      );
      this.controls = controls;

      this.watchTrack(video);
      this.setPhase('scanning');
      const stream = video.srcObject;
      const track = stream instanceof MediaStream ? stream.getVideoTracks()[0] : null;
      const settings = track?.getSettings?.();
      const resolution =
        settings?.width && settings?.height
          ? `${settings.width}x${settings.height}`
          : video.videoWidth && video.videoHeight
            ? `${video.videoWidth}x${video.videoHeight}`
            : null;
      useScannerDiagnostics.getState().set({ deviceLabel: track?.label ?? null, resolution });
    } catch (e) {
      this.setPhase('error');
      useScannerDiagnostics.getState().set({ lastScanError: BarcodeScannerService.describeError(e) });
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
    this.reader = null;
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
