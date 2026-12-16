import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { BottomNav } from './BottomNav';
import { CartPanel } from './CartPanel';
import { ToastViewport } from '../ToastViewport';
import { useUiStore } from '../../stores/ui.store';
import { useSessionStore } from '../../stores/session.store';
import { ActivationPage } from '../../pages/ActivationPage';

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

  // Trolley activation gate — every shopping flow requires a session.
  if (!session) {
    return <ActivationPage />;
  }

  return (
    <div className="flex h-dvh overflow-hidden bg-background">
      <Sidebar />

      <div className="flex min-w-0 flex-1 flex-col">
        <Header />
        <main className="scrollbar-thin flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-5xl px-4 pb-28 pt-6 sm:px-6 lg:pb-10 lg:pt-8">
            <Outlet />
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
