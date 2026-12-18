import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUpCircle, Loader2, ShoppingCart, X } from 'lucide-react';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { BottomNav } from './BottomNav';
import { CartPanel } from './CartPanel';
import { ToastViewport } from '../ToastViewport';
import { useUiStore } from '../../stores/ui.store';
import { useSessionStore } from '../../stores/session.store';
import { useSessionBootStore } from '../../stores/sessionBoot.store';
import { WelcomePage } from '../../pages/WelcomePage';
import { bootstrapSession } from '../../services/onboarding.service';
import { ensureBackendSession } from '../../services/sessionSync.service';
import { startDeviceHeartbeat } from '../../services/deviceHeartbeat.service';
import { useDeviceUpdateStore } from '../../stores/deviceUpdate.store';

/** Shown while the persisted session is being validated against the backend. */
function SessionBootSplash() {
  return (
    <div className="flex h-dvh flex-col items-center justify-center gap-4 bg-background">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
        <ShoppingCart className="h-7 w-7" strokeWidth={1.8} />
      </div>
      <Loader2 className="h-5 w-5 animate-spin text-muted" />
      <p className="text-sm text-muted">Restoring your shopping session…</p>
    </div>
  );
}

/**
 * Customer app shell.
 *
 * Layout contract (1280x800 landscape target):
 *  - Left: persistent icon+label sidebar (collapses to bottom nav < lg)
 *  - Center: routed content
 *  - Right: persistent cart panel on >= lg, overlay drawer below lg
 */
export function AppShell() {
  const cartDrawerOpen = useUiStore((s) => s.cartDrawerOpen);
  const setCartDrawerOpen = useUiStore((s) => s.setCartDrawerOpen);
  const session = useSessionStore((s) => s.session);
  const bootStatus = useSessionBootStore((s) => s.status);
  const updateOffer = useDeviceUpdateStore((s) => s.update);
  const updateDismissed = useDeviceUpdateStore((s) => s.dismissed);
  const dismissUpdate = useDeviceUpdateStore((s) => s.dismiss);
  const location = useLocation();

  // Boot gate: validate any persisted session against the backend once per
  // launch before any shopping route renders.
  useEffect(() => {
    void bootstrapSession();
  }, []);

  // Kick off backend session + cart hydration once a trolley is active.
  // Fails soft to local-only mode when the backend is unreachable.
  useEffect(() => {
    if (bootStatus === 'ready' && session) void ensureBackendSession();
  }, [bootStatus, session?.id]);

  // Device heartbeat — reports app version + picks up update offers (Phase 05).
  useEffect(() => {
    if (bootStatus === 'ready' && session) startDeviceHeartbeat();
  }, [bootStatus, session?.id]);

  if (bootStatus === 'pending') {
    return <SessionBootSplash />;
  }

  // Onboarding gate — every shopping flow requires an active session.
  if (!session) {
    return <WelcomePage />;
  }

  return (
    <div className="flex h-dvh overflow-hidden bg-background">
      <Sidebar />

      <div className="flex min-w-0 flex-1 flex-col">
        <Header />
        {updateOffer && !updateDismissed && (
          <div className="flex items-center gap-3 border-b border-info/30 bg-info-soft px-4 py-2.5 sm:px-6">
            <ArrowUpCircle className="h-4 w-4 shrink-0 text-info" />
            <p className="min-w-0 flex-1 truncate text-xs font-medium text-foreground">
              Update available — v{updateOffer.version}
              {updateOffer.releaseNotes ? ` · ${updateOffer.releaseNotes}` : ''}
            </p>
            <button
              aria-label="Dismiss update notice"
              onClick={dismissUpdate}
              className="rounded-lg p-1 text-muted hover:bg-foreground/5"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
        <main className="scrollbar-thin flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-5xl px-4 pb-28 pt-6 sm:px-6 lg:pb-10 lg:pt-8">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={location.pathname}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18, ease: 'easeOut' }}
              >
                <Outlet />
              </motion.div>
            </AnimatePresence>
          </div>
        </main>
      </div>

      {/* Persistent cart — desktop */}
      <aside className="hidden w-[21rem] shrink-0 border-l border-border bg-surface lg:block">
        <CartPanel />
      </aside>

      {/* Cart drawer — mobile / narrow */}
      {cartDrawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            aria-label="Close cart"
            className="absolute inset-0 bg-foreground/30"
            onClick={() => setCartDrawerOpen(false)}
          />
          <div className="absolute inset-y-0 right-0 flex w-[min(24rem,90vw)] flex-col border-l border-border bg-surface shadow-overlay">
            <CartPanel onClose={() => setCartDrawerOpen(false)} />
          </div>
        </div>
      )}

      <BottomNav />
      <ToastViewport />
    </div>
  );
}
