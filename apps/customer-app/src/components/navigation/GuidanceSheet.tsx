import { useSyncExternalStore } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  ChevronRight,
  Clock3,
  MapPin,
  Navigation,
  OctagonX,
  ShoppingBag,
  Store,
} from 'lucide-react';
import { Button } from '@smartcart/ui';
import { guidance } from '../../stores/guidance.store';
import { cartTotals, useCartStore } from '../../stores/cart.store';
import { useProducts } from '../../hooks/useCatalog';
import { formatPrice } from '../../lib/constants';
import { useToastStore } from '../../stores/toast.store';
import type { Product } from '@smartcart/types';

/**
 * Bottom guidance sheet for the immersive trolley navigation view.
 * Shows the current instruction, destination, progress and the shopper's
 * cart list (tap an item to re-route to its shelf).
 */
export function GuidanceSheet() {
  const snap = useSyncExternalStore(guidance.subscribe, guidance.getSnapshot);
  const items = useCartStore((s) => s.items);
  const { data: products } = useProducts();
  const pushToast = useToastStore((s) => s.push);

  const productById = new Map(products?.map((p) => [p.id, p]) ?? []);
  const { itemCount, subtotalMinor } = cartTotals(items);

  const goCheckout = () => {
    if (!guidance.setDestinationPOI('checkout')) {
      pushToast({ kind: 'warning', title: 'Checkout location unavailable' });
    }
  };

  const rerouteTo = (product: Product) => {
    if (!guidance.setDestinationForProduct(product)) {
      pushToast({
        kind: 'warning',
        title: 'No shelf location',
        description: `${product.name} isn't mapped to a shelf yet.`,
      });
    }
  };

  const arrivedProduct: Product | undefined =
    snap.status === 'arrived' && snap.destination?.productId
      ? productById.get(snap.destination.productId)
      : undefined;

  // ETA at trolley cruise speed (guidance.store TROLLEY_SPEED = 1.15 m/s).
  const etaMin =
    snap.status === 'guiding' ? Math.max(1, Math.ceil(snap.remainingM / 69)) : null;

  const addArrived = () => {
    if (!arrivedProduct) return;
    const added = useCartStore.getState().addProduct(arrivedProduct, 1);
    pushToast(
      added > 0
        ? { kind: 'success', title: `Added ${arrivedProduct.name}` }
        : { kind: 'warning', title: 'Out of stock', description: arrivedProduct.name },
    );
  };

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex justify-center px-3 pb-3 sm:px-6 sm:pb-5">
      <motion.div
        initial={{ y: 24, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.3, ease: 'easeOut' }}
        className="pointer-events-auto w-full max-w-2xl"
      >
        <div className="rounded-3xl border border-border bg-surface/90 shadow-overlay backdrop-blur-xl">
          {/* ---- status / instruction header ---- */}
          <div className="flex items-center gap-3 border-b border-border/70 px-4 py-3 sm:px-5 sm:py-3.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-primary-soft sm:h-10 sm:w-10">
              {snap.status === 'arrived' ? (
                <CheckCircle2 className="h-5 w-5 text-success" />
              ) : snap.status === 'guiding' ? (
                <Navigation className="h-5 w-5 text-primary" />
              ) : (
                <MapPin className="h-5 w-5 text-muted" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              {snap.status === 'idle' && (
                <>
                  <p className="text-sm font-semibold">Ready to navigate</p>
                  <p className="truncate text-xs text-muted">
                    Open any product and tap “Navigate”, or pick a quick stop below.
                  </p>
                </>
              )}
              {snap.status === 'guiding' && snap.instruction && (
                <>
                  <p className="flex items-center gap-1.5 text-sm font-semibold">
                    <DirIcon dir={snap.instruction.dir} />
                    {snap.instruction.text}
                  </p>
                  <p className="truncate text-xs text-muted">
                    {snap.destination?.name}
                    {snap.destination?.aisleName ? ` · ${snap.destination.aisleName}` : ''}
                    {snap.destination?.shelfLabel ? ` · Shelf ${snap.destination.shelfLabel}` : ''}
                  </p>
                </>
              )}
              {snap.status === 'arrived' && (
                <>
                  <p className="text-sm font-semibold">You've arrived</p>
                  <p className="truncate text-xs text-muted">
                    {snap.destination?.name}
                    {snap.destination?.aisleName ? ` · ${snap.destination.aisleName}` : ''}
                  </p>
                </>
              )}
            </div>
            {(snap.status === 'guiding' || snap.status === 'arrived') && (
              <div className="shrink-0 text-right">
                <p className="text-lg font-bold tabular-nums text-primary">
                  {snap.status === 'arrived' ? '0' : `${Math.round(snap.remainingM)}m`}
                </p>
                <p className="text-[10px] font-medium uppercase tracking-wide text-muted">
                  {snap.status === 'arrived' ? 'arrived' : 'remaining'}
                </p>
                {etaMin !== null && (
                  <p className="mt-0.5 flex items-center justify-end gap-1 text-[10px] font-semibold text-muted">
                    <Clock3 className="h-3 w-3" />
                    ≈{etaMin} min
                  </p>
                )}
              </div>
            )}
          </div>

          {/* ---- progress + trip meta ---- */}
          {snap.status === 'guiding' && (
            <div className="px-4 pt-3 sm:px-5">
              <div className="h-1.5 overflow-hidden rounded-full bg-border">
                <div
                  className="h-full rounded-full bg-primary transition-all duration-300"
                  style={{ width: `${snap.progressPct}%` }}
                />
              </div>
              <div className="mt-1.5 flex items-center gap-2 text-[11px] text-muted">
                <span className="inline-flex items-center gap-1">
                  <Navigation className="h-3 w-3 text-primary" />
                  En route
                </span>
                {snap.destination?.aisleName && (
                  <>
                    <span className="text-border">·</span>
                    <span className="truncate">
                      Next: <span className="font-medium text-foreground">{snap.destination.aisleName}</span>
                    </span>
                  </>
                )}
              </div>
            </div>
          )}

          {/* ---- arrived actions ---- */}
          {snap.status === 'arrived' && arrivedProduct && (
            <div className="flex items-center gap-3 px-4 py-3 sm:px-5">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{arrivedProduct.name}</p>
                <p className="text-xs text-muted">
                  {formatPrice(arrivedProduct.priceMinor)}
                  {arrivedProduct.brand ? ` · ${arrivedProduct.brand}` : ''}
                </p>
              </div>
              <Button size="sm" onClick={addArrived} disabled={!arrivedProduct.inStock}>
                Add to cart
              </Button>
              <Button size="sm" variant="outline" onClick={() => guidance.clear()}>
                Done
              </Button>
            </div>
          )}
          {snap.status === 'arrived' && !arrivedProduct && (
            <div className="flex items-center justify-between px-4 py-3 sm:px-5">
              <p className="text-sm text-muted">Destination reached.</p>
              <Button size="sm" variant="outline" onClick={() => guidance.clear()}>
                Done
              </Button>
            </div>
          )}

          {/* ---- guiding controls ---- */}
          {snap.status === 'guiding' && (
            <div className="flex items-center gap-2 px-4 py-3 sm:px-5">
              <Button
                size="sm"
                variant="outline"
                onClick={() => guidance.setDestinationPOI('checkout')}
              >
                <Store className="h-3.5 w-3.5" /> Checkout instead
              </Button>
              <Button size="sm" variant="ghost" onClick={() => guidance.clear()}>
                <OctagonX className="h-3.5 w-3.5" /> Stop
              </Button>
            </div>
          )}

          {/* ---- idle quick actions ---- */}
          {snap.status === 'idle' && (
            <div className="flex flex-wrap items-center gap-2 px-4 py-3 sm:px-5">
              <Button size="sm" variant="outline" onClick={goCheckout}>
                <Store className="h-3.5 w-3.5" /> Go to Self Checkout
              </Button>
              <Link to="/shop" className="ml-auto">
                <Button size="sm" variant="ghost">
                  Browse catalog <ChevronRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            </div>
          )}

          {/* ---- cart strip ---- */}
          <div className="border-t border-border/70 px-4 py-2.5 sm:px-5">
            <div className="mb-1.5 flex items-center justify-between">
              <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted">
                <ShoppingBag className="h-3.5 w-3.5" />
                In your cart · {itemCount} · {formatPrice(subtotalMinor)}
              </p>
              <Link to="/checkout" className="text-[11px] font-medium text-primary hover:underline">
                Checkout
              </Link>
            </div>
            {items.length === 0 ? (
              <p className="text-xs text-muted-subtle">
                Nothing picked yet — tap “Navigate” on any product to find its shelf.
              </p>
            ) : (
              <div className="scrollbar-thin -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5">
                {items.map((item) => {
                  const p = productById.get(item.productId);
                  if (!p) return null;
                  return (
                    <button
                      key={item.productId}
                      onClick={() => rerouteTo(p)}
                      title={`Navigate to ${p.name}`}
                      className="flex shrink-0 items-center gap-1.5 rounded-full border border-border bg-surface px-2.5 py-1 text-[11px] font-medium text-foreground transition-colors hover:border-primary hover:text-primary"
                    >
                      <span className="tabular-nums text-muted">{item.quantity}×</span>
                      <span className="max-w-[9rem] truncate">{p.name}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
}

function DirIcon({ dir }: { dir: 'straight' | 'left' | 'right' | 'arrived' }) {
  const cls = 'h-4 w-4 shrink-0 text-primary';
  switch (dir) {
    case 'left':
      return <ArrowLeft className={cls} />;
    case 'right':
      return <ArrowRight className={cls} />;
    case 'arrived':
      return <ArrowDown className={cls} />;
    default:
      return <ArrowUp className={cls} />;
  }
}

