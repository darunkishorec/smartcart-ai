import { useCallback, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, Keyboard, Sparkles, Volume2, VolumeX } from 'lucide-react';
import { Button, Input } from '@smartcart/ui';
import { BarcodeScanner } from '../components/scanner/BarcodeScanner';
import { scanBarcode } from '../services/scanner.service';
import { pushAddItem } from '../services/sessionSync.service';
import { getSoundEnabled, playScanSuccess, setSoundEnabled } from '../services/sound.service';
import { useCartStore } from '../stores/cart.store';
import { useToastStore } from '../stores/toast.store';
import { useScannerDiagnostics } from '../stores/scannerDiagnostics.store';
import { formatPrice } from '../lib/constants';

/** Debounce identical manual entries (camera path dedupes in ScanArbiter). */
const MANUAL_RESUBMIT_MS = 1500;

export function ScanPage() {
  const lastManualRef = useRef<{ code: string; at: number } | null>(null);

  const [manualCode, setManualCode] = useState('');
  const [manualBusy, setManualBusy] = useState(false);
  const [lastFound, setLastFound] = useState<string | null>(null);
  const [sound, setSound] = useState(() => getSoundEnabled());
  const [scanFlash, setScanFlash] = useState<{ id: number; name: string } | null>(null);
  const flashTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const addProduct = useCartStore((s) => s.addProduct);
  const pushToast = useToastStore((s) => s.push);
  const diag = useScannerDiagnostics();

  const handleCode = useCallback(
    async (rawCode: string) => {
      const code = rawCode.trim();
      if (!code) return;

      const result = await scanBarcode(code);
      const product = result.product;
      if (!product) {
        pushToast({
          kind: 'error',
          title: result.status === 'INVALID_BARCODE' ? 'Invalid barcode' : 'Product not recognized',
          description:
            result.status === 'INVALID_BARCODE'
              ? `Barcode ${code} is not a supported retail format`
              : `No catalog match for ${code}`,
        });
        return;
      }
      const added = addProduct(product, 1, false);
      if (added <= 0) {
        pushToast({
          kind: 'warning',
          title: 'Out of stock',
          description: product.name,
        });
      } else {
        const synced = await pushAddItem(product.id, added);
        if (synced) playScanSuccess();
        setLastFound(product.name);
        const id = Date.now();
        setScanFlash({ id, name: product.name });
        if (flashTimer.current) clearTimeout(flashTimer.current);
        flashTimer.current = setTimeout(() => setScanFlash(null), 1800);
        pushToast({
          kind: 'success',
          title: `Scanned: ${product.name}`,
          description: `+${added} · ${formatPrice(product.priceMinor * added)}`,
        });
      }
    },
    [addProduct, pushToast],
  );

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = manualCode.trim();
    if (!code || manualBusy) return;

    const now = Date.now();
    if (
      lastManualRef.current?.code === code &&
      now - lastManualRef.current.at < MANUAL_RESUBMIT_MS
    ) {
      return;
    }
    lastManualRef.current = { code, at: now };

    setManualBusy(true);
    await handleCode(code);
    setManualCode('');
    setManualBusy(false);
  };

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Scan Products</h1>
        <p className="mt-1 text-sm text-muted">
          Point the camera at a product barcode. Items are matched against the
          live catalog and added to your cart instantly.
        </p>
      </header>

      {/* Scan confirmation flash */}
      <AnimatePresence>
        {scanFlash && (
          <motion.div
            key={scanFlash.id}
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="pointer-events-none fixed left-1/2 top-24 z-50 -translate-x-1/2"
          >
            <div className="flex items-center gap-2 rounded-full bg-success px-4 py-2 text-sm font-medium text-white shadow-overlay">
              <CheckCircle2 className="h-4 w-4" />
              {scanFlash.name} added to cart
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <BarcodeScanner
        autoStart
        onCode={(code) => void handleCode(code)}
        toolbar={
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              const next = !sound;
              setSoundEnabled(next);
              setSound(next);
            }}
            aria-pressed={sound}
            title={sound ? 'Mute sounds' : 'Enable sounds'}
          >
            {sound ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            {sound ? 'Sound on' : 'Sound off'}
          </Button>
        }
      />

      {lastFound && (
        <p className="text-center text-xs text-muted">
          Last scanned: <span className="font-medium text-foreground">{lastFound}</span>
        </p>
      )}

      <div className="rounded-2xl border border-border bg-surface p-4 text-xs">
        <div className="mb-2 font-medium text-foreground">Scanner diagnostics</div>
        <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-muted sm:grid-cols-3">
          <span>Camera: <b className="text-foreground">{diag.camera}</b></span>
          <span>Device: <b className="text-foreground">{diag.deviceLabel ?? '—'}</b></span>
          <span>Resolution: <b className="text-foreground">{diag.resolution ?? '—'}</b></span>
          <span>Decoder: <b className="text-foreground">{diag.decoder}</b></span>
          <span>Frames: <b className="text-foreground">{diag.framesProcessed}</b></span>
          <span>Last frame: <b className="text-foreground">{diag.lastFrameAt ? new Date(diag.lastFrameAt).toLocaleTimeString() : '—'}</b></span>
          <span>Decode error: <b className="text-foreground">{diag.lastDecodeError ?? '—'}</b></span>
          <span>Last barcode: <b className="text-foreground">{diag.lastBarcode ?? '—'}</b></span>
          <span>Format: <b className="text-foreground">{diag.lastFormat ?? '—'}</b></span>
          <span>API: <b className="text-foreground">{diag.lastApiStatus ?? '—'}</b></span>
          <span>Session: <b className="text-foreground">
            {diag.sessionMode === 'live' && diag.sessionId
              ? `live · ${diag.sessionId.slice(0, 8)}`
              : diag.sessionMode}
          </b></span>
          <span>Session error: <b className="text-foreground">{diag.sessionError ?? '—'}</b></span>
          <span>WebSocket: <b className="text-foreground">{diag.wsStatus}</b></span>
        </div>
        {diag.lastScanError && <p className="mt-2 text-red-600">{diag.lastScanError}</p>}
        {diag.lastApiError && <p className="mt-1 text-red-600">{diag.lastApiError}</p>}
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
