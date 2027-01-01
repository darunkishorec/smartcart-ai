/**
 * Store Map live-tracking types.
 *
 * Everything in this module is SIMULATED frontend data until the backend
 * lands (Phase 05+). The shapes mirror the future API contracts:
 *   GET /api/store/carts/active, GET /api/store/carts/{id},
 *   GET /api/store/map/layout, WS cart-position stream.
 */

export type CartLiveStatus =
  | 'entering'
  | 'moving'
  | 'shopping'
  | 'paused'
  | 'checkout'
  | 'exiting'
  | 'done';

export type CartStatusFilter = 'all' | 'shopping' | 'moving' | 'checkout';

export interface CartEvent {
  id: string;
  /** epoch ms */
  at: number;
  cartId: string;
  text: string;
  kind: 'spawn' | 'arrive' | 'checkout' | 'exit' | 'info';
}

export interface MapStats {
  activeCarts: number;
  customersShopping: number;
  busyAisles: number;
  /** 0–100 */
  occupancyPct: number;
  avgShoppingMinutes: number;
  /** Carts that reached self-checkout this session. */
  checkoutCount: number;
  /** Carts that completed a full trip (entered → exited). */
  completedCount: number;
}

/** UI-facing snapshot of a simulated cart (published ~4×/s). */
export interface CartSnapshot {
  id: string;
  customerId: string;
  status: CartLiveStatus;
  /** Human label of where the cart currently is. */
  locationLabel: string;
  aisleId: string | null;
  activity: string;
  progressPct: number;
  productsScanned: number;
  cartValueMinor: number;
  /** Planned next stop label, null when leaving. */
  nextDestination: string | null;
  enteredAt: number;
  shoppingMinutes: number;
  /** Planned journey stages for the tracking timeline. */
  journey: { label: string; kind: string; state: 'done' | 'current' | 'upcoming' }[];
}

export interface StoreSectionInfo {
  aisleId: string;
  name: string;
  productCount: number;
  cartsHere: number;
}
