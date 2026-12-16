import type { StoreLayout, Vec2 } from '@smartcart/types';
import { aisleSpan, shelfAnchor } from '@smartcart/layout-engine';
import { SHOPPING_SECTIONS } from './storeMapLayout';

/**
 * Cart route planning — turns high-level shopping intents into concrete
 * world-space stop anchors. Actual aisle paths are computed at runtime by
 * the layout engine's A* (findPath) so carts always walk corridors.
 */

export type RouteStopKind = 'section' | 'checkout' | 'exit';

export interface RouteStop {
  kind: RouteStopKind;
  /** aisleId for sections, poiId for checkout/exit. */
  refId: string;
  label: string;
}

/** Deterministic-ish PRNG (mulberry32) so simulations are stable per seed. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randomItinerary(rand: () => number): RouteStop[] {
  const count = 3 + Math.floor(rand() * 3); // 3–5 sections
  const pool = [...SHOPPING_SECTIONS];
  const picks: string[] = [];
  for (let i = 0; i < count && pool.length; i++) {
    picks.push(pool.splice(Math.floor(rand() * pool.length), 1)[0]);
  }
  const stops: RouteStop[] = picks.map((id) => ({
    kind: 'section',
    refId: id,
    label: sectionLabel(id),
  }));
  stops.push({ kind: 'checkout', refId: 'poi-checkout', label: 'Self Checkout' });
  stops.push({ kind: 'exit', refId: 'poi-exit', label: 'Exit Gates' });
  return stops;
}

const SECTION_LABELS: Record<string, string> = {
  'sec-produce': 'Fruits & Vegetables',
  'sec-dairy': 'Dairy Products',
  'sec-bakery': 'Bakery',
  'sec-beverages': 'Beverages',
  'sec-snacks': 'Snacks',
  'sec-household': 'Household Essentials',
  'sec-personal': 'Personal Care',
  'sec-frozen': 'Frozen Foods',
  'sec-meat': 'Meat & Seafood',
};

export function sectionLabel(aisleId: string): string {
  return SECTION_LABELS[aisleId] ?? aisleId;
}

/** World-space point a cart dwells at for a given stop. */
export function stopAnchor(layout: StoreLayout, stop: RouteStop): Vec2 | null {
  if (stop.kind === 'section') {
    const aisle = layout.aisles.find((a) => a.id === stop.refId);
    if (!aisle) return null;
    // Prefer a real shelf face on the aisle; fall back to aisle midpoint.
    const shelf = layout.shelves.find((s) => s.aisleId === aisle.id);
    if (shelf) {
      const anchor = shelfAnchor(layout, shelf.id);
      if (anchor) return anchor;
    }
    const span = aisleSpan(aisle);
    return { x: (span.from.x + span.to.x) / 2, y: (span.from.y + span.to.y) / 2 };
  }
  const poi = layout.pointsOfInterest.find((p) => p.id === stop.refId);
  return poi ? { ...poi.position } : null;
}
