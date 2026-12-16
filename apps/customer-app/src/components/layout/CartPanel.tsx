import { motion } from 'framer-motion';
import { ShoppingCart, X } from 'lucide-react';
import { Badge, Button } from '@smartcart/ui';
import { formatPrice } from '../../lib/constants';

interface CartPanelProps {
  /** When provided, renders a close affordance (drawer usage). */
  onClose?: () => void;
}

/**
 * Persistent shopping cart panel.
 *
 * Phase 01: structural shell with honest empty state. Cart data,
 * quantities and totals are wired to the session store in Phase 02.
 */
export function CartPanel({ onClose }: CartPanelProps) {
  const itemCount = 0;
  const subtotalMinor = 0;

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className="flex h-16 items-center justify-between border-b border-border px-5">
        <div className="flex items-center gap-2">
          <ShoppingCart className="h-5 w-5 text-primary" strokeWidth={1.8} />
          <h2 className="text-sm font-semibold">Your Cart</h2>
          <Badge variant="secondary">{itemCount}</Badge>
        </div>
        {onClose && (
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close cart">
            <X className="h-5 w-5" />
          </Button>
        )}
      </div>

      {/* Items */}
      <div className="scrollbar-thin flex-1 overflow-y-auto">
        {itemCount === 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
            className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center"
          >
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary-soft">
              <ShoppingCart className="h-7 w-7 text-primary" strokeWidth={1.6} />
            </div>
            <div>
              <p className="text-sm font-semibold">Your cart is empty</p>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                Scan a barcode or browse the catalog to start adding items.
              </p>
            </div>
          </motion.div>
        ) : null}
      </div>

      {/* Footer */}
      <div className="border-t border-border p-4">
        <div className="mb-3 flex items-center justify-between text-sm">
          <span className="text-muted">Subtotal</span>
          <span className="font-semibold tabular-nums">{formatPrice(subtotalMinor)}</span>
        </div>
        <Button className="w-full" size="lg" disabled={itemCount === 0}>
          Proceed to Checkout
        </Button>
        <p className="mt-2 text-center text-[11px] text-muted-subtle">
          Secure checkout · QR exit pass after payment
        </p>
      </div>
    </div>
  );
}
