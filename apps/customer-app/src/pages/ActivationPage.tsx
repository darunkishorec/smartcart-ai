import { useState } from 'react';
import { motion } from 'framer-motion';
import { ScanBarcode, ShoppingCart } from 'lucide-react';
import { Button, Input } from '@smartcart/ui';
import { useSessionStore } from '../stores/session.store';
import { STORE_INFO } from '../lib/constants';

/**
 * Trolley activation gate — shown until a shopping session exists.
 * Simulated locally until the backend session API (Phase 05) and real
 * trolley identification hardware are integrated.
 */
export function ActivationPage() {
  const activate = useSessionStore((s) => s.activate);
  const [trolleyId, setTrolleyId] = useState('A-102');
  const [activating, setActivating] = useState(false);

  const handleActivate = () => {
    setActivating(true);
    // Brief simulated handshake — mirrors a real activation round-trip.
    setTimeout(() => activate(trolleyId), 500);
  };

  return (
    <div className="flex min-h-dvh items-center justify-center bg-background p-6">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: 'easeOut' }}
        className="w-full max-w-sm"
      >
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-raised">
            <ShoppingCart className="h-8 w-8" strokeWidth={1.8} />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">SmartCart AI</h1>
          <p className="mt-1 text-sm text-muted">{STORE_INFO.name}</p>
        </div>

        <div className="rounded-3xl border border-border bg-surface p-6 shadow-card">
          <div className="mb-5 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-soft">
              <ScanBarcode className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h2 className="text-sm font-semibold">Activate your trolley</h2>
              <p className="text-xs text-muted">Start a cashierless shopping session</p>
            </div>
          </div>

          <label className="mb-1.5 block text-xs font-medium text-muted">
            Trolley identifier
          </label>
          <Input
            value={trolleyId}
            onChange={(e) => setTrolleyId(e.target.value.toUpperCase())}
            placeholder="e.g. A-102"
            className="mb-4 text-center font-mono text-lg tracking-widest"
            aria-label="Trolley identifier"
          />

          <Button className="w-full" size="lg" onClick={handleActivate} disabled={activating}>
            {activating ? 'Activating…' : 'Start Shopping'}
          </Button>

          <p className="mt-4 text-center text-[11px] leading-relaxed text-muted-subtle">
            Sessions are device-activated in this prototype. Trolley pairing
            hardware arrives with the physical deployment.
          </p>
        </div>
      </motion.div>
    </div>
  );
}
