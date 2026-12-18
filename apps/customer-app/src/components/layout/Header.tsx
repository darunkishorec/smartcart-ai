import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { LogOut, ShoppingCart, UserRound } from 'lucide-react';
import { Badge, Button } from '@smartcart/ui';
import { MOCK_TROLLEY, STORE_INFO } from '../../lib/constants';
import { useUiStore } from '../../stores/ui.store';
import { useSessionStore } from '../../stores/session.store';
import { useCustomerStore } from '../../stores/customer.store';
import { cartTotals, useCartStore } from '../../stores/cart.store';
import { endShopping } from '../../services/onboarding.service';

export function Header() {
  const setCartDrawerOpen = useUiStore((s) => s.setCartDrawerOpen);
  const session = useSessionStore((s) => s.session);
  const mode = useSessionStore((s) => s.mode);
  const customer = useCustomerStore((s) => s.customer);
  const cartItems = useCartStore((s) => s.items);
  const { itemCount } = cartTotals(cartItems);
  const trolleyId = session?.trolleyId ?? MOCK_TROLLEY.id;
  const firstName = customer?.name.split(' ')[0];

  // Two-tap confirm for ending the session (clears the cart).
  const [armed, setArmed] = useState(false);
  const armTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (armTimer.current) clearTimeout(armTimer.current); }, []);

  const handleEnd = () => {
    if (!armed) {
      setArmed(true);
      armTimer.current = setTimeout(() => setArmed(false), 3000);
      return;
    }
    if (armTimer.current) clearTimeout(armTimer.current);
    setArmed(false);
    void endShopping();
  };

  return (
    <header className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-border bg-surface px-4 sm:px-6">
      {/* Mobile brand */}
      <Link to="/" className="flex items-center gap-2.5 lg:hidden">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
          <ShoppingCart className="h-4 w-4" />
        </div>
        <span className="text-sm font-semibold">SmartCart</span>
      </Link>

      {/* Store + session context (desktop shows fuller label) */}
      <div className="hidden items-center gap-3 lg:flex">
        <div>
          <p className="text-sm font-semibold leading-tight">{STORE_INFO.name}</p>
          <p className="text-xs text-muted">{STORE_INFO.branch}</p>
        </div>
        <Badge variant={mode === 'live' ? 'success' : 'warning'} className="gap-1.5">
          <span className={`h-1.5 w-1.5 rounded-full ${mode === 'live' ? 'bg-success' : 'bg-warning'}`} />
          Trolley {trolleyId} · {mode === 'live' ? 'Active' : 'Offline'}
        </Badge>
        {firstName && (
          <span className="flex items-center gap-1.5 text-xs font-medium text-muted">
            <UserRound className="h-3.5 w-3.5" />
            {firstName}
          </span>
        )}
      </div>

      <div className="flex items-center gap-2">
        {/* End shopping — two-tap confirm */}
        <Button
          variant={armed ? 'danger' : 'ghost'}
          size="sm"
          onClick={handleEnd}
          title={armed ? 'Tap again to end session and clear cart' : 'End shopping session'}
        >
          <LogOut className="h-4 w-4" />
          <span className="hidden sm:inline">{armed ? 'Confirm end' : 'End'}</span>
        </Button>

        {/* Cart access on narrow screens */}
        <Button
          variant="outline"
          size="icon"
          className="relative lg:hidden"
          onClick={() => setCartDrawerOpen(true)}
          aria-label="Open cart"
        >
          <ShoppingCart className="h-5 w-5" />
          <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">
            {itemCount}
          </span>
        </Button>
      </div>
    </header>
  );
}
