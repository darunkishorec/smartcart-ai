import { useCallback, useEffect, useRef, useState } from 'react';
import { BrowserQRCodeReader, type IScannerControls } from '@zxing/browser';
import {
  BarcodeFormat,
  DecodeHintType,
} from '@zxing/library';
import { motion } from 'framer-motion';
import {
  Camera,
  CameraOff,
  Keyboard,
  ScanBarcode,
  ScanLine,
  Sparkles,
} from 'lucide-react';
import { Button, Input } from '@smartcart/ui';
import { catalogService } from '../services/catalog.service';
import { useCartStore } from '../stores/cart.store';
import { useToastStore } from '../stores/toast.store';
import { formatPrice } from '../lib/constants';

type ScannerState = 'idle' | 'starting' | 'scanning' | 'error';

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

/** Ignore repeat decodes of the same code within this window. */
const RESCAN_COOLDOWN_MS = 2500;

export function ScanPage() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const controlsRef = useRef<IScannerControls | null>(null);
  const readerRef = useRef<BrowserQRCodeReader | null>(null);
  const lastScanRef = useRef<{ code: string; at: number } | null>(null);

  const [state, setState] = useState<ScannerState>('idle');
  const [error, setError] = useState<string | null>(null);
  const [manualCode, setManualCode] = useState('');
  const [manualBusy, setManualBusy] = useState(false);
  const [lastFound, setLastFound] = useState<string | null>(null);

  const addProduct = useCartStore((s) => s.addProduct);
  const pushToast = useToastStore((s) => s.push);

  const stopScanner = useCallback(() => {
    controlsRef.current?.stop();
    controlsRef.current = null;
    readerRef.current = null;
    setState('idle');
  }, []);

  useEffect(() => stopScanner, [stopScanner]);

  const handleCode = useCallback(
    async (rawCode: string) => {
      const code = rawCode.trim();
      if (!code) return;

      // Debounce identical consecutive scans.
      const now = Date.now();
      if (
        lastScanRef.current?.code === code &&
        now - lastScanRef.current.at < RESCAN_COOLDOWN_MS
      ) {
        return;
      }
      lastScanRef.current = { code, at: now };

      const product = await catalogService.findByBarcode(code);
      if (!product) {
        pushToast({
          kind: 'error',
          title: 'Product not recognized',
          description: `No catalog match for ${code}`,
        });
        return;
      }
      const added = addProduct(product, 1);
      if (added <= 0) {
        pushToast({
          kind: 'warning',
          title: 'Out of stock',
          description: product.name,
        });
      } else {
        setLastFound(product.name);
        pushToast({
          kind: 'success',
          title: `Scanned: ${product.name}`,
          description: `+${added} · ${formatPrice(product.priceMinor * added)}`,
        });
      }
    },
    [addProduct, pushToast],
  );

  const startScanner = useCallback(async () => {
    if (!videoRef.current) return;
    setState('starting');
    setError(null);
    try {
      const hints = new Map();
      hints.set(DecodeHintType.POSSIBLE_FORMATS, RETAIL_FORMATS);
      const reader = new BrowserQRCodeReader(hints);
      readerRef.current = reader;
      controlsRef.current = await reader.decodeFromConstraints(
        {
          video: {
            facingMode: 'environment',
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
        },
        videoRef.current,
        (result) => {
          if (result) void handleCode(result.getText());
        },
      );
      setState('scanning');
    } catch (e) {
      setState('error');
      setError(
        e instanceof DOMException && e.name === 'NotAllowedError'
          ? 'Camera permission denied. Allow camera access or enter the barcode manually below.'
          : 'Camera unavailable on this device. You can still enter barcodes manually.',
      );
    }
  }, [handleCode]);

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = manualCode.trim();
    if (!code || manualBusy) return;
    setManualBusy(true);
    await handleCode(code);
    setManualCode('');
    setManualBusy(false);
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Scan Products</h1>
        <p className="mt-1 text-sm text-muted">
          Point the camera at a product barcode. Items are matched against the
          live catalog and added to your cart instantly.
        </p>
      </header>

      {/* Viewfinder */}
      <div className="relative aspect-video overflow-hidden rounded-3xl border border-border bg-foreground">
        <video
          ref={videoRef}
          className="h-full w-full object-cover"
          muted
          playsInline
        />

        {state !== 'scanning' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-foreground/80 p-6 text-center text-white">
            {state === 'starting' ? (
              <>
                <ScanLine className="h-10 w-10 animate-pulse text-primary-soft" />
                <p className="text-sm">Starting camera…</p>
              </>
            ) : state === 'error' ? (
              <>
                <CameraOff className="h-10 w-10 text-white/70" strokeWidth={1.5} />
                <p className="max-w-xs text-sm text-white/80">{error}</p>
              </>
            ) : (
              <>
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/10">
                  <ScanBarcode className="h-8 w-8" strokeWidth={1.5} />
                </div>
                <p className="max-w-xs text-sm text-white/70">
                  Camera scanning uses your trolley's barcode camera. Manual
                  entry works anywhere.
                </p>
              </>
            )}
          </div>
        )}

        {/* Scan reticle */}
        {state === 'scanning' && (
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
      <div className="flex flex-wrap items-center justify-center gap-3">
        {state === 'scanning' || state === 'starting' ? (
          <Button variant="outline" onClick={stopScanner}>
            <CameraOff className="h-4 w-4" /> Stop Camera
          </Button>
        ) : (
          <Button onClick={startScanner}>
            <Camera className="h-4 w-4" /> {state === 'error' ? 'Retry Camera' : 'Start Camera'}
          </Button>
        )}
        {lastFound && (
          <span className="text-xs text-muted">
            Last scanned: <span className="font-medium text-foreground">{lastFound}</span>
          </span>
        )}
      </div>

      {/* Manual entry */}
      <form
        onSubmit={handleManualSubmit}
        className="rounded-2xl border border-border bg-surface p-4"
      >
        <label className="mb-2 flex items-center gap-2 text-sm font-medium">
          <Keyboard className="h-4 w-4 text-muted" />
          Enter barcode manually
        </label>
        <div className="flex gap-2">
          <Input
            value={manualCode}
            onChange={(e) => setManualCode(e.target.value)}
            placeholder="e.g. 8901001100015"
            inputMode="numeric"
            className="font-mono"
            aria-label="Barcode number"
          />
          <Button type="submit" disabled={manualBusy || !manualCode.trim()}>
            {manualBusy ? 'Looking up…' : 'Add'}
          </Button>
        </div>
      </form>

      {/* AI recognition teaser — honest scope note */}
      <div className="flex items-start gap-3 rounded-2xl border border-dashed border-border bg-muted-surface/50 p-4">
        <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <p className="text-xs leading-relaxed text-muted">
          <span className="font-medium text-foreground">AI product recognition</span> —
          camera-based identification without barcodes arrives with the AI
          intelligence module. Barcode scanning is fully functional today.
        </p>
      </div>
    </div>
  );
}
