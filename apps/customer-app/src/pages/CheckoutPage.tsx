import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { ArrowLeft, Lock, ShoppingBag } from 'lucide-react';
import { Badge, Button, Card } from '@smartcart/ui';
import { catalogService } from '../services/catalog.service';
import { cartTotals, useCartStore } from '../stores/cart.store';
import { useSessionStore } from '../stores/session.store';
import { formatPrice } from '../lib/constants';
import { ProductVisual } from '../components/ProductVisual';

export function CheckoutPage() {
  const items = useCartStore((s) => s.items);
  const session = useSessionStore((s) => s.session);
  const { data: products } = useQuery({
    queryKey: ['products'],
    queryFn: () => catalogService.listProducts(),
    staleTime: 60_000,
  });

  const productById = new Map(products?.map((p) => [p.id, p]) ?? []);
  const lines = items.flatMap((item) => {
    const product = productById.get(item.productId);
    return product ? [{ item, product }] : [];
  });
  const { itemCount, subtotalMinor } = cartTotals(items);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="mx-auto max-w-2xl space-y-6"
    >
      <header>
        <Link
          to="/shop"
          className="mb-3 inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" /> Continue shopping
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight">Review & Checkout</h1>
        {session && (
          <p className="mt-1 text-sm text-muted">
            Trolley {session.trolleyId} · Session {session.id.slice(0, 8)}
          </p>
        )}
      </header>

      {lines.length === 0 ? (
        <Card className="flex flex-col items-center gap-3 p-10 text-center">
          <ShoppingBag className="h-10 w-10 text-muted-subtle" strokeWidth={1.4} />
          <div>
            <p className="font-medium">Nothing to check out yet</p>
            <p className="mt-1 text-sm text-muted">
              Scan or browse products to build your cart.
            </p>
          </div>
          <Link to="/shop">
            <Button variant="outline">Browse catalog</Button>
          </Link>
        </Card>
      ) : (
        <>
          {/* Items */}
          <Card className="divide-y divide-border">
            {lines.map(({ item, product }) => (
              <div key={item.productId} className="flex items-center gap-4 p-4">
                <ProductVisual product={product} className="h-14 w-14 shrink-0 rounded-xl" iconClassName="h-6 w-6" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{product.name}</p>
                  <p className="text-xs text-muted">
                    {formatPrice(product.priceMinor)} × {item.quantity}
                  </p>
                </div>
                <span className="text-sm font-semibold tabular-nums">
                  {formatPrice(product.priceMinor * item.quantity)}
                </span>
              </div>
            ))}
          </Card>

          {/* Totals */}
          <Card className="space-y-3 p-5">
            <div className="flex justify-between text-sm">
              <span className="text-muted">{itemCount} items</span>
              <span className="tabular-nums">{formatPrice(subtotalMinor)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted">Taxes & fees</span>
              <span className="text-xs text-muted">Calculated at payment</span>
            </div>
            <div className="flex justify-between border-t border-border pt-3">
              <span className="font-semibold">Estimated total</span>
              <span className="text-lg font-semibold tabular-nums">
                {formatPrice(subtotalMinor)}
              </span>
            </div>
          </Card>

          {/* Payment — Phase 06 */}
          <Card className="border-dashed p-5">
            <div className="flex items-start gap-3">
              <Lock className="mt-0.5 h-5 w-5 shrink-0 text-muted" strokeWidth={1.6} />
              <div>
                <p className="text-sm font-semibold">Secure digital payment</p>
                <p className="mt-1 text-xs leading-relaxed text-muted">
                  Payment processing, order creation and your QR exit pass are
                  handled by the checkout module — currently in development.
                  Your cart is saved on this trolley.
                </p>
                <Button className="mt-4 w-full sm:w-auto" disabled>
                  Payment unavailable — coming soon
                </Button>
              </div>
            </div>
          </Card>

          <Badge variant="secondary" className="mx-auto block w-fit">
            Prices re-validated against store data at payment time
          </Badge>
        </>
      )}
    </motion.div>
  );
}
