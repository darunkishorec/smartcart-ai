import { NavLink } from 'react-router-dom';
import { NAV_ITEMS } from '../../lib/nav';
import { MOCK_TROLLEY, STORE_INFO, formatPrice } from '../../lib/constants';
import { cartTotals, useCartStore } from '../../stores/cart.store';
import { useSessionStore } from '../../stores/session.store';
import { cn } from '@smartcart/ui';

/** Desktop sidebar — hidden below lg, replaced by BottomNav. */
export function Sidebar() {
  const items = useCartStore((s) => s.items);
  const session = useSessionStore((s) => s.session);
  const trolleyId = session?.trolleyId ?? MOCK_TROLLEY.id;
  const { itemCount, subtotalMinor } = cartTotals(items);
  return (
    <aside className="hidden w-[15rem] shrink-0 flex-col border-r border-border bg-surface lg:flex">
      {/* Brand */}
      <div className="flex h-16 items-center gap-3 border-b border-border px-5">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <circle cx="9" cy="20" r="1.5" />
            <circle cx="17" cy="20" r="1.5" />
            <path d="M3 4h2l2.4 11.2a1.5 1.5 0 0 0 1.5 1.2h7.7a1.5 1.5 0 0 0 1.5-1.2L20 8H6" />
          </svg>
        </div>
        <div className="leading-tight">
          <p className="text-sm font-semibold tracking-tight">SmartCart AI</p>
          <p className="text-xs text-muted">{STORE_INFO.name}</p>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 space-y-1 overflow-y-auto p-3">
        {NAV_ITEMS.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors duration-fast',
                isActive
                  ? 'bg-primary-soft text-primary'
                  : 'text-muted hover:bg-muted-surface hover:text-foreground',
              )
            }
          >
            <item.icon className="h-5 w-5 shrink-0" strokeWidth={1.8} />
            {item.label}
          </NavLink>
        ))}
      </nav>

      {/* Session footer */}
      <div className="border-t border-border p-4">
        <div className="rounded-xl bg-muted-surface p-3">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-muted">Active session</p>
            <span className="flex items-center gap-1.5 text-[10px] font-semibold text-success">
              <span className="h-1.5 w-1.5 rounded-full bg-success" />
              LIVE
            </span>
          </div>
          <p className="mt-0.5 text-sm font-semibold">Trolley {trolleyId}</p>
          <p className="mt-0.5 text-xs text-muted">
            {itemCount} item{itemCount === 1 ? '' : 's'} · {formatPrice(subtotalMinor)}
          </p>
        </div>
      </div>
    </aside>
  );
}
