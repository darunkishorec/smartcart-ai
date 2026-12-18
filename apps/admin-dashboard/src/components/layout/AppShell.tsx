import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Loader2, X } from 'lucide-react';
import { NAV_GROUPS } from '../../lib/nav';
import { useAuthStore } from '../../stores/auth.store';
import { Header } from './Header';
import { ToastViewport } from '../ToastViewport';
import { LoginPage } from '../../pages/LoginPage';
import { cn } from '@smartcart/ui';

export function AppShell() {
  const user = useAuthStore((s) => s.user);
  const authStatus = useAuthStore((s) => s.status);
  const restore = useAuthStore((s) => s.restore);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const location = useLocation();

  // Close mobile nav on route change.
  useEffect(() => setMobileNavOpen(false), [location.pathname]);

  // Re-validate a persisted session against the backend once per launch.
  useEffect(() => {
    void restore();
  }, [restore]);

  if (authStatus !== 'ready') {
    return (
      <div className="flex h-dvh flex-col items-center justify-center gap-3 bg-background">
        <Loader2 className="h-6 w-6 animate-spin text-muted" />
        <p className="text-sm text-muted">Verifying session…</p>
      </div>
    );
  }

  if (!user) return <LoginPage />;

  return (
    <div className="flex h-dvh overflow-hidden bg-background">
      {/* Desktop sidebar */}
      <aside className="hidden w-60 shrink-0 flex-col border-r border-border bg-surface lg:flex">
        <SidebarContent />
      </aside>

      {/* Mobile nav drawer */}
      <AnimatePresence>
        {mobileNavOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <motion.button
              aria-label="Close menu"
              className="absolute inset-0 bg-foreground/30"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileNavOpen(false)}
            />
            <motion.aside
              className="absolute inset-y-0 left-0 flex w-64 flex-col border-r border-border bg-surface"
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
            >
              <div className="flex h-16 items-center justify-between border-b border-border px-5">
                <Brand />
                <button
                  onClick={() => setMobileNavOpen(false)}
                  className="rounded-lg p-1.5 text-muted hover:bg-muted-surface"
                  aria-label="Close menu"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <SidebarContent />
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      <div className="flex min-w-0 flex-1 flex-col">
        <Header onMenuClick={() => setMobileNavOpen(true)} />
        <main className="scrollbar-thin flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
            <Outlet />
          </div>
        </main>
      </div>
      <ToastViewport />
    </div>
  );
}

function Brand() {
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
        <svg viewBox="0 0 32 32" className="h-4 w-4" fill="none" aria-hidden>
          <rect x="7" y="7" width="8" height="8" rx="2" fill="currentColor" />
          <rect x="17" y="7" width="8" height="8" rx="2" fill="currentColor" opacity=".6" />
          <rect x="7" y="17" width="8" height="8" rx="2" fill="currentColor" opacity=".6" />
          <rect x="17" y="17" width="8" height="8" rx="2" fill="currentColor" />
        </svg>
      </div>
      <div className="leading-tight">
        <p className="text-sm font-semibold">SmartCart AI</p>
        <p className="text-[11px] text-muted">Admin Console</p>
      </div>
    </div>
  );
}

function SidebarContent() {
  return (
    <>
      <div className="hidden h-16 items-center border-b border-border px-5 lg:flex">
        <Brand />
      </div>
      <nav className="flex-1 space-y-5 overflow-y-auto p-3">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-muted-subtle">
              {group.label}
            </p>
            <div className="space-y-0.5">
              {group.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    cn(
                      'flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors duration-fast',
                      isActive
                        ? 'bg-primary-soft text-primary'
                        : 'text-muted hover:bg-muted-surface hover:text-foreground',
                    )
                  }
                >
                  <item.icon className="h-[18px] w-[18px] shrink-0" strokeWidth={1.8} />
                  {item.label}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>
      <div className="border-t border-border p-3">
        <EnvironmentBadge />
      </div>
    </>
  );
}

function EnvironmentBadge() {
  return (
    <div className="rounded-xl bg-muted-surface px-3 py-2.5">
      <p className="text-[11px] font-medium text-muted">Environment</p>
      <p className="mt-0.5 flex items-center gap-1.5 text-xs font-semibold">
        <span className="h-1.5 w-1.5 rounded-full bg-success" />
        Live backend
      </p>
    </div>
  );
}

