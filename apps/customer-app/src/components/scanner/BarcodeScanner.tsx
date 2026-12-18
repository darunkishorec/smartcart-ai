import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import { Camera, CameraOff, ScanBarcode, ScanLine } from 'lucide-react';
import { Button } from '@smartcart/ui';
import {
  BarcodeScannerService,
  type ScannerPhase,
} from '../../services/barcodeScanner.service';

/**
 * BarcodeScanner — reusable webcam barcode scanner viewfinder.
 *
 * Wraps BarcodeScannerService (ZXing, fully client-side decoding). Renders
 * the video preview, scan reticle, phase overlays and start/stop controls.
 * Decoded codes are emitted via `onCode`; lookup/cart logic stays in the
 * parent.
 */
export interface BarcodeScannerProps {
  onCode: (code: string) => void;
  /** Automatically start the camera when the scanner mounts. Default false. */
  autoStart?: boolean;
  /** Camera constraint overrides (e.g. facingMode). */
  videoConstraints?: MediaTrackConstraints;
  className?: string;
  /** Extra controls rendered alongside Start/Stop (e.g. sound toggle). */
  toolbar?: ReactNode;
}

export function BarcodeScanner({
  onCode,
  autoStart = false,
  videoConstraints,
  className,
  toolbar,
}: BarcodeScannerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const serviceRef = useRef<BarcodeScannerService | null>(null);
  const onCodeRef = useRef(onCode);
  onCodeRef.current = onCode;

  const [phase, setPhase] = useState<ScannerPhase>('idle');
  const [error, setError] = useState<string | null>(null);
  const [disconnectMsg, setDisconnectMsg] = useState<string | null>(null);

  const stop = useCallback(() => {
    serviceRef.current?.stop();
    serviceRef.current = null;
    setPhase('stopped');
  }, []);

  useEffect(() => stop, [stop]);

  const start = useCallback(async () => {
    const video = videoRef.current;
    if (!video) return;
    setError(null);
    setDisconnectMsg(null);

    const service = new BarcodeScannerService({
      videoConstraints,
      onCode: (code) => onCodeRef.current(code),
      onPhase: (p) => {
        setPhase(p);
        if (p === 'scanning') setDisconnectMsg(null);
      },
      onError: (e) => setError(BarcodeScannerService.describeError(e)),
      onDisconnect: () =>
        setDisconnectMsg('Camera disconnected. Restart scanning to continue.'),
    });
    serviceRef.current = service;

    try {
      await service.start(video);
    } catch {
      // onError already surfaced the message; phase is 'error'.
    }
  }, [videoConstraints]);

  const autoStartedRef = useRef(false);
  useEffect(() => {
    if (autoStart && !autoStartedRef.current && phase === 'idle') {
      autoStartedRef.current = true;
      void start();
    }
  }, [autoStart, phase, start]);

  const scanning = phase === 'scanning' || phase === 'starting';

  return (
    <div className={className}>
      {/* Viewfinder */}
      <div className="relative aspect-video overflow-hidden rounded-3xl border border-border bg-foreground">
        <video
          ref={videoRef}
          className="h-full w-full object-cover"
          muted
          playsInline
        />

        {phase !== 'scanning' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-foreground/80 p-6 text-center text-white">
            {phase === 'starting' ? (
              <>
                <ScanLine className="h-10 w-10 animate-pulse text-primary-soft" />
                <p className="text-sm">Starting camera…</p>
              </>
            ) : phase === 'error' ? (
              <>
                <CameraOff className="h-10 w-10 text-white/70" strokeWidth={1.5} />
                <p className="max-w-xs text-sm text-white/80">
                  {disconnectMsg ?? error ?? 'Camera unavailable.'}
                </p>
              </>
            ) : (
              <>
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/10">
                  <ScanBarcode className="h-8 w-8" strokeWidth={1.5} />
                </div>
                <p className="max-w-xs text-sm text-white/70">
                  Point the camera at a product barcode. Items are matched
                  against the live catalog and added to your cart instantly.
                </p>
              </>
            )}
          </div>
        )}

        {phase === 'scanning' && (
          <>
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="relative h-40 w-72">
                <span className="absolute left-0 top-0 h-8 w-8 rounded-tl-2xl border-l-4 border-t-4 border-primary" />
                <span className="absolute right-0 top-0 h-8 w-8 rounded-tr-2xl border-r-4 border-t-4 border-primary" />
                <span className="absolute bottom-0 left-0 h-8 w-8 rounded-bl-2xl border-b-4 border-l-4 border-primary" />
                <span className="absolute bottom-0 right-0 h-8 w-8 rounded-br-2xl border-b-4 border-r-4 border-primary" />
                <motion.div
                  className="absolute inset-x-4 h-0.5 bg-primary/80 shadow-[0_0_12px_rgba(5,150,105,0.8)]"
                  animate={{ top: ['15%', '85%', '15%'] }}
                  transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
                />
              </div>
            </div>
            <div className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-black/50 px-3 py-1 text-xs text-white backdrop-blur">
              Scanning for barcodes…
            </div>
          </>
        )}
      </div>

      {/* Controls */}
      <div className="mt-3 flex flex-wrap items-center justify-center gap-3">
        {scanning ? (
          <Button variant="outline" onClick={stop}>
            <CameraOff className="h-4 w-4" /> Stop Camera
          </Button>
        ) : (
          <Button onClick={start}>
            <Camera className="h-4 w-4" />{' '}
            {phase === 'error' ? 'Retry Camera' : 'Start Camera'}
          </Button>
        )}
        {toolbar}
      </div>
    </div>
  );
}
