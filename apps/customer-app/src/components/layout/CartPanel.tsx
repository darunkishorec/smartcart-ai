import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ShoppingCart, Trash2, X } from 'lucide-react';
import { Badge, Button } from '@smartcart/ui';
import { useProducts } from '../../hooks/useCatalog';
import { cartTotals, useCartStore } from '../../stores/cart.store';
import { formatPrice } from '../../lib/constants';
import { ProductVisual } from '../ProductVisual';
import { QuantityStepper } from '../QuantityStepper';

interface CartPanelProps {
  /** When provided, renders a close affordance (drawer usage). */
  onClose?: () => void;
}

/**
 * Persistent shopping cart — live item list, quantities, totals.
 * Items merge by product (no duplicate rows); quantities clamp to stock.
 */
export function CartPanel({ onClose }: CartPanelProps) {
  const items = useCartStore((s) => s.items);
  const setQuantity = useCartStore((s) => s.setQuantity);
  const removeProduct = useCartStore((s) => s.removeProduct);
  const { data: products } = useProducts();

  const productById = new Map(products?.map((p) => [p.id, p]) ?? []);
  const lines = items.flatMap((item) => {
    const product = productById.get(item.productId);
    return product ? [{ item, product }] : [];
  });
  const { itemCount, subtotalMinor } = cartTotals(items);

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-border px-5">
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
        {lines.length === 0 ? (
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
            <Link to="/shop" onClick={onClose}>
              <Button variant="outline" size="sm">Browse catalog</Button>
            </Link>
          </motion.div>
        ) : (
          <ul className="divide-y divide-border">
            {lines.map(({ item, product }) => (
              <li key={item.productId} className="flex gap-3 p-4">
                <Link to={`/product/${product.id}`} className="shrink-0" onClick={onClose}>
                  <ProductVisual
                    product={product}
                    className="h-14 w-14 rounded-xl"
                    iconClassName="h-6 w-6"
                  />
                </Link>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      to={`/product/${product.id}`}
                      onClick={onClose}
                      className="line-clamp-2 text-sm font-medium leading-snug hover:text-primary"
                    >
                      {product.name}
                    </Link>
                    <button
                      onClick={() => removeProduct(item.productId)}
                      className="rounded-lg p-1 text-muted-subtle transition-colors hover:bg-danger-soft hover:text-danger"
                      aria-label={`Remove ${product.name}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="mt-1.5 flex items-center justify-between gap-2">
                    <span className="text-xs tabular-nums text-muted">
                      {formatPrice(product.priceMinor)}
                    </span>
                    <QuantityStepper
                      size="sm"
                      value={item.quantity}
                      min={1}
                      max={Math.min(product.stockCount ?? 99, 99)}
                      onChange={(q) => setQuantity(item.productId, q)}
                    />
                  </div>
                  <p className="mt-1 text-right text-sm font-semibold tabular-nums">
                    {formatPrice(product.priceMinor * item.quantity)}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Footer */}
      <div className="shrink-0 border-t border-border bg-surface p-4">
        <div className="mb-1 flex items-center justify-between text-sm">
          <span className="text-muted">Subtotal · {itemCount} item{itemCount === 1 ? '' : 's'}</span>
          <span className="font-semibold tabular-nums">{formatPrice(subtotalMinor)}</span>
        </div>
        <div className="mb-3 flex items-center justify-between text-xs text-muted">
          <span>Taxes included in prices</span>
          <span className="tabular-nums">{formatPrice(subtotalMinor)}</span>
        </div>
        <div className="mb-3 flex items-center justify-between border-t border-border pt-3">
          <span className="text-sm font-semibold">Estimated total</span>
          <span className="text-base font-bold tabular-nums">{formatPrice(subtotalMinor)}</span>
        </div>
        <Link to="/checkout" onClick={onClose} className="block">
          <Button className="w-full" size="lg" disabled={lines.length === 0}>
            Proceed to Checkout
          </Button>
        </Link>
        <p className="mt-2 text-center text-[11px] text-muted-subtle">
          Secure checkout · QR exit pass after payment
        </p>
      </div>
    </div>
  );
}
