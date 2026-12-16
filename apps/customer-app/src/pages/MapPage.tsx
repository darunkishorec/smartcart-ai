import { lazy, Suspense, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { MapPin, Navigation, PackageSearch, Plus, Search, X } from 'lucide-react';
import { Badge, Button, Card, Input, Skeleton } from '@smartcart/ui';
import type { Product, Vec2 } from '@smartcart/types';
import {
  buildGrid,
  findPath,
  nearestWalkable,
  productShelfIndex,
  shelfAnchor,
} from '@smartcart/layout-engine';
import { layoutService } from '../services/layout.service';
import { useProducts } from '../hooks/useCatalog';
import { useCartStore } from '../stores/cart.store';
import { useToastStore } from '../stores/toast.store';
import { formatPrice } from '../lib/constants';
import { ProductVisual } from '../components/ProductVisual';

// Three.js scene is heavy — lazy chunk loaded only on this route.
const StoreScene = lazy(() =>
  import('../components/map/StoreScene').then((m) => ({ default: m.StoreScene })),
);

interface Destination {
  product: Product;
  shelfId: string;
  route: Vec2[] | null;
  distanceM: number;
}

export function MapPage() {
  const { data: layout, isLoading } = useQuery({
    queryKey: ['store-layout'],
    queryFn: () => layoutService.publishedLayout(),
  });
  const { data: products } = useProducts();

  const [query, setQuery] = useState('');
  const [showResults, setShowResults] = useState(false);
  const [trolleyPos, setTrolleyPos] = useState<Vec2 | null>(null);
  const [destination, setDestination] = useState<Destination | null>(null);
  const [selectedShelfId, setSelectedShelfId] = useState<string | null>(null);

  const addProduct = useCartStore((s) => s.addProduct);
  const pushToast = useToastStore((s) => s.push);

  const grid = useMemo(() => (layout ? buildGrid(layout) : null), [layout]);
  const shelfIndex = useMemo(() => (layout ? productShelfIndex(layout) : null), [layout]);

  // Default trolley position: entrance POI (simulated positioning).
  const effectiveTrolley = trolleyPos ?? layout?.pointsOfInterest.find((p) => p.kind === 'entrance')?.position ?? { x: 30, y: 36 };

  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || !products) return [];
    return products
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.brand ?? '').toLowerCase().includes(q) ||
          (p.sku ?? '').toLowerCase().includes(q),
      )
      .slice(0, 8);
  }, [query, products]);

  const handleFloorClick = (p: Vec2) => {
    if (!grid) return;
    const snapped = nearestWalkable(grid, p);
    setTrolleyPos({ x: (snapped.x + 0.5) * grid.res, y: (snapped.y + 0.5) * grid.res });
    setDestination(null);
  };

  const navigateTo = (product: Product) => {
    if (!layout || !shelfIndex || !grid) return;
    const shelfIds = shelfIndex.get(product.id) ??
      (product.defaultShelfId ? [product.defaultShelfId] : []);
    const shelfId = shelfIds[0];
    if (!shelfId) {
      pushToast({ kind: 'warning', title: 'Not on shelf map', description: product.name });
      return;
    }
    const anchor = shelfAnchor(layout, shelfId);
    if (!anchor) return;
    const route = findPath(grid, effectiveTrolley, anchor);
    const distanceM = route ? polylineLength(route) : 0;
    setDestination({ product, shelfId, route, distanceM });
    setSelectedShelfId(shelfId);
    setShowResults(false);
    setQuery('');
  };

  const highlightedShelves = useMemo(() => {
    if (!destination || !shelfIndex) return new Set<string>();
    return new Set(shelfIndex.get(destination.product.id) ?? [destination.shelfId]);
  }, [destination, shelfIndex]);

  const shelfProducts = useMemo(() => {
    if (!selectedShelfId || !layout || !products) return [];
    const shelf = layout.shelves.find((s) => s.id === selectedShelfId);
    if (!shelf) return [];
    return shelf.productIds
      .map((pid) => products.find((p) => p.id === pid))
      .filter((p): p is Product => !!p);
  }, [selectedShelfId, layout, products]);

  const selectedShelf = layout?.shelves.find((s) => s.id === selectedShelfId);
  const selectedAisle = selectedShelf
    ? layout?.aisles.find((a) => a.id === selectedShelf.aisleId)
    : null;

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-[560px] rounded-3xl" />
      </div>
    );
  }

  if (!layout) {
    return (
      <div className="flex h-[60vh] flex-col items-center justify-center gap-3 text-center">
        <MapPin className="h-10 w-10 text-muted-subtle" />
        <p className="text-sm font-medium">No published store layout</p>
        <p className="text-xs text-muted">An admin must publish a layout before navigation is available.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Store Map</h1>
          <p className="mt-1 text-sm text-muted">
            {layout.name} · tap the floor to move your trolley (simulated)
          </p>
        </div>
        <Badge variant="info">v{layout.version} · live</Badge>
      </header>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
        <Input
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setShowResults(true);
          }}
          onFocus={() => setShowResults(true)}
          placeholder="Find a product in the store…"
          className="h-12 pl-11 text-base"
        />
        {showResults && searchResults.length > 0 && (
          <Card className="absolute inset-x-0 top-14 z-20 max-h-80 overflow-y-auto p-1.5 shadow-overlay">
            {searchResults.map((p) => {
              const onMap = shelfIndex?.has(p.id);
              return (
                <button
                  key={p.id}
                  onClick={() => navigateTo(p)}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-muted-surface"
                >
                  <ProductVisual product={p} className="h-9 w-9 shrink-0 rounded-lg" iconClassName="h-4 w-4" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{p.name}</p>
                    <p className="text-xs text-muted">{formatPrice(p.priceMinor)}</p>
                  </div>
                  {onMap ? (
                    <Navigation className="h-4 w-4 shrink-0 text-primary" />
                  ) : (
                    <PackageSearch className="h-4 w-4 shrink-0 text-muted-subtle" />
                  )}
                </button>
              );
            })}
          </Card>
        )}
        {showResults && query.trim() && searchResults.length === 0 && (
          <Card className="absolute inset-x-0 top-14 z-20 p-4 text-center text-sm text-muted shadow-overlay">
            No products match "{query}"
          </Card>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        {/* 3D viewport */}
        <div className="relative h-[540px] overflow-hidden rounded-3xl border border-border bg-background shadow-card lg:h-[600px]">
          <Suspense
            fallback={
              <div className="flex h-full items-center justify-center">
                <Skeleton className="h-full w-full rounded-none" />
              </div>
            }
          >
            <StoreScene
              layout={layout}
              trolleyPos={effectiveTrolley}
              route={destination?.route ?? null}
              selectedShelfId={selectedShelfId}
              highlightedShelfIds={highlightedShelves}
              onFloorClick={handleFloorClick}
              onShelfClick={setSelectedShelfId}
            />
          </Suspense>
          {/* Overlay hints */}
          <div className="pointer-events-none absolute bottom-3 left-3 flex gap-2">
            <span className="rounded-full bg-surface/90 px-3 py-1 text-[11px] font-medium text-muted shadow-card backdrop-blur">
              Drag to orbit · Scroll to zoom
            </span>
            {destination && (
              <span className="rounded-full bg-primary px-3 py-1 text-[11px] font-semibold text-primary-foreground shadow-card">
                Route: {destination.distanceM.toFixed(0)}m
              </span>
            )}
          </div>
        </div>

        {/* Side panel */}
        <div className="space-y-4">
          {destination ? (
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
              <Card className="border-primary/40 p-4">
                <div className="mb-3 flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-primary">Destination</p>
                    <p className="mt-0.5 text-sm font-semibold leading-snug">{destination.product.name}</p>
                  </div>
                  <button onClick={() => setDestination(null)} className="rounded-lg p-1 text-muted hover:bg-muted-surface" aria-label="Clear route">
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <dl className="space-y-1.5 text-xs">
                  <div className="flex justify-between">
                    <dt className="text-muted">Location</dt>
                    <dd className="font-medium">{selectedAisle?.name ?? '—'} · {selectedShelf?.label ?? destination.shelfId}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-muted">Distance</dt>
                    <dd className="font-medium tabular-nums">{destination.distanceM.toFixed(0)} m</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-muted">Price</dt>
                    <dd className="font-medium tabular-nums">{formatPrice(destination.product.priceMinor)}</dd>
                  </div>
                </dl>
                {!destination.product.inStock && (
                  <p className="mt-2 text-[11px] font-medium text-warning">Currently out of stock</p>
                )}
              </Card>
            </motion.div>
          ) : (
            <Card className="p-4">
              <p className="text-sm font-semibold">How to navigate</p>
              <ol className="mt-2 space-y-1.5 text-xs leading-relaxed text-muted">
                <li>1. Search for a product above.</li>
                <li>2. The store highlights its shelf and draws your route.</li>
                <li>3. Tap the floor to simulate moving your trolley.</li>
                <li>4. Tap any shelf to inspect what's on it.</li>
              </ol>
            </Card>
          )}

          {/* Shelf inspector */}
          {selectedShelf && (
            <Card className="p-4">
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold">{selectedShelf.label ?? selectedShelf.id}</p>
                  <p className="text-xs text-muted">{selectedAisle?.name}</p>
                </div>
                <Badge variant="secondary">{shelfProducts.length} items</Badge>
              </div>
              {shelfProducts.length === 0 ? (
                <p className="text-xs text-muted">No products assigned to this shelf.</p>
              ) : (
                <ul className="max-h-56 space-y-1.5 overflow-y-auto">
                  {shelfProducts.map((p) => (
                    <li key={p.id} className="flex items-center gap-2.5 rounded-lg px-1.5 py-1.5">
                      <ProductVisual product={p} className="h-8 w-8 shrink-0 rounded-md" iconClassName="h-4 w-4" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-medium">{p.name}</p>
                        <p className="text-[11px] tabular-nums text-muted">{formatPrice(p.priceMinor)}</p>
                      </div>
                      <Button
                        size="icon"
                        className="h-8 w-8 shrink-0 rounded-lg"
                        disabled={!p.inStock}
                        onClick={() => {
                          const added = addProduct(p, 1);
                          pushToast(
                            added > 0
                              ? { kind: 'success', title: `Added ${p.name}` }
                              : { kind: 'warning', title: 'Out of stock', description: p.name },
                          );
                        }}
                        aria-label={`Add ${p.name}`}
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

function polylineLength(points: Vec2[]): number {
  let d = 0;
  for (let i = 1; i < points.length; i++) {
    d += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  }
  return d;
}
