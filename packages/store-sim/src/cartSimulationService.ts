import type { StoreLayout, Vec2 } from '@smartcart/types';
import { aisleSpan, buildGrid, findPath, worldToCell, type LayoutGrid } from '@smartcart/layout-engine';
import { DEMO_LAYOUT } from './storeMapLayout';
import { randomItinerary, rng, stopAnchor, type RouteStop } from './cartRoutes';
import type {
  CartEvent,
  CartLiveStatus,
  CartSnapshot,
  MapStats,
} from './storeMap';

/**
 * Cart simulation engine — frontend-only digital-twin simulation.
 *
 * Architecture:
 *  - Mutable SimCart objects advance on a 100 ms tick (dt-based, pausable).
 *  - The R3F scene reads positions directly each animation frame — no React
 *    re-render per frame.
 *  - A snapshot (cart summaries + stats + events) is published ~4×/s for
 *    HUD components via useSyncExternalStore.
 *
 * Phase 05+ replacement seam: swap spawn/update sources for
 * GET /api/store/carts/active + WS position stream; rendering & HUD stay.
 */

const TICK_MS = 100;
const SNAPSHOT_EVERY = 4; // publish every 4th tick ≈ 250 ms
const MAX_CARTS = 12;
const TARGET_MIN = 8;
const TARGET_SPAN = 4; // desired active carts fluctuate 8–12
const CART_COLORS: Record<CartLiveStatus, string> = {
  entering: '#0ea5e9',
  moving: '#22c55e',
  shopping: '#2563eb',
  paused: '#f59e0b',
  checkout: '#8b5cf6',
  exiting: '#64748b',
  done: '#94a3b8',
};

export const CART_STATUS_COLORS = CART_COLORS;

/** Live pose reported by an externally-driven cart (e.g. the customer's
 *  own guided trolley). Sampled every tick; the cart never plans legs. */
export interface ExternalCartSource {
  position: Vec2;
  heading: number;
  status: CartLiveStatus;
  activity: string;
  locationLabel: string;
  aisleId: string | null;
}

interface SimCart {
  id: string;
  customerId: string;
  color: string;
  speed: number; // m/s
  position: Vec2;
  heading: number; // radians, atan2(dy, dx) in world x/y
  itinerary: RouteStop[];
  /** Index into itinerary of the stop the cart is currently traveling to. */
  targetIdx: number;
  stopsCompleted: number;
  leg: Vec2[] | null;
  /** Full planned route (all remaining+past stops flattened) for highlights. */
  fullRoute: Vec2[];
  legLengths: number[];
  /** Cumulative distance at the start of each segment. */
  legOffsets: number[];
  legTotal: number;
  legTraveled: number;
  dwellRemainMs: number; // >0 while dwelling
  dwellKind: 'section' | 'checkout' | 'pause' | null;
  dwellStop: RouteStop | null;
  status: CartLiveStatus;
  activity: string;
  locationLabel: string;
  aisleId: string | null;
  productsScanned: number;
  cartValueMinor: number;
  enteredAt: number;
  trail: Vec2[];
  trailDist: number;
  finishedAt: number | null;
  /** When set, this cart mirrors an external pose source each tick. */
  external?: () => ExternalCartSource;
}

export interface SimSnapshot {
  carts: CartSnapshot[];
  live: Map<string, SimCart>; // internal — scene reads this
  stats: MapStats;
  events: CartEvent[];
  paused: boolean;
  capacity: number;
}

const SECTION_ACTIVITIES: Record<string, string[]> = {
  'sec-produce': ['Selecting apples', 'Browsing seasonal fruit', 'Comparing vegetables', 'Picking fresh herbs'],
  'sec-dairy': ['Grabbing milk & eggs', 'Checking cheese labels', 'Selecting yogurt', 'Browsing butter'],
  'sec-bakery': ['Picking fresh bread', 'Choosing pastries', 'Browsing sourdough'],
  'sec-beverages': ['Selecting cold drinks', 'Browsing juices', 'Comparing coffees'],
  'sec-snacks': ['Browsing snack aisle', 'Comparing chip flavors', 'Picking biscuits'],
  'sec-household': ['Comparing detergents', 'Browsing cleaning supplies', 'Selecting paper goods'],
  'sec-personal': ['Comparing skincare', 'Selecting shampoo', 'Browsing personal care'],
  'sec-frozen': ['Browsing frozen meals', 'Checking ice cream', 'Selecting frozen veggies'],
  'sec-meat': ['Selecting fresh cuts', 'Comparing seafood', 'Browsing marinated meats'],
};

class CartSimulation {
  readonly layout: StoreLayout = DEMO_LAYOUT;
  private grid: LayoutGrid;
  private carts = new Map<string, SimCart>();
  private events: CartEvent[] = [];
  private listeners = new Set<() => void>();
  private snap: SimSnapshot;
  private tickCount = 0;
  private spawnCooldownMs = 0;
  private seq = 0;
  private rand = rng(20260214);
  private finishedDurations: number[] = [];
  /** Lifetime counters — reset() zeroes them for a deterministic replay. */
  private checkoutCount = 0;
  private completedCount = 0;
  /**
   * A* path cache keyed by start/goal grid cells. The layout (and therefore
   * the grid) is fixed for the lifetime of this service, so entries never
   * go stale — no invalidation needed. Capped to bound memory.
   */
  private pathCache = new Map<string, Vec2[] | null>();
  paused = false;

  constructor() {
    this.grid = buildGrid(this.layout);
    this.snap = this.buildSnapshot();
    // Seed the store with an initial population, staggered.
    for (let i = 0; i < TARGET_MIN; i++) this.spawnCart(i * 350);
    window.setInterval(() => this.tick(TICK_MS), TICK_MS);
  }

  // -- subscription ---------------------------------------------------------

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };

  getSnapshot = () => this.snap;

  private publish() {
    this.snap = this.buildSnapshot();
    this.listeners.forEach((fn) => fn());
  }

  private buildSnapshot(): SimSnapshot {
    const now = Date.now();
    const carts: CartSnapshot[] = [...this.carts.values()].map((c) => {
      // Position-derived attribution — aisleId/locationLabel reflect where
      // the cart actually IS right now, not the stop it is traveling to.
      const aisleId = this.aisleAt(c.position);
      return {
        journey: this.journeyFor(c),
        id: c.id,
        customerId: c.customerId,
        status: c.status,
        locationLabel: this.locationLabelFor(c, aisleId),
        aisleId,
        activity: c.activity,
        progressPct: Math.round((c.stopsCompleted / Math.max(1, c.itinerary.length)) * 100),
        productsScanned: c.productsScanned,
        cartValueMinor: c.cartValueMinor,
        nextDestination: c.targetIdx < c.itinerary.length ? c.itinerary[c.targetIdx].label : null,
        enteredAt: c.enteredAt,
        shoppingMinutes: Math.max(0, Math.round(((c.finishedAt ?? now) - c.enteredAt) / 60000)),
      };
    });
    carts.sort((a, b) => a.id.localeCompare(b.id));

    const aisleSet = new Set<string>();
    let shopping = 0;
    for (const c of this.carts.values()) {
      const aid = this.aisleAt(c.position);
      // The checkout lane is a corridor, not a shopping aisle.
      if (aid && aid !== 'sec-checkout') aisleSet.add(aid);
      if (c.status === 'shopping' || c.status === 'paused') shopping++;
    }
    const stats: MapStats = {
      activeCarts: this.carts.size,
      customersShopping: shopping,
      busyAisles: aisleSet.size,
      occupancyPct: Math.round((this.carts.size / MAX_CARTS) * 100),
      avgShoppingMinutes: this.avgShoppingMinutes(),
      checkoutCount: this.checkoutCount,
      completedCount: this.completedCount,
    };

    return {
      carts,
      live: this.carts,
      stats,
      events: [...this.events],
      paused: this.paused,
      capacity: MAX_CARTS,
    };
  }

  /** Journey stages: Entrance → sections → Checkout → Exit. */
  private journeyFor(c: SimCart): CartSnapshot['journey'] {
    const currentIdx =
      c.dwellRemainMs > 0 && c.dwellStop
        ? c.itinerary.indexOf(c.dwellStop)
        : Math.min(c.targetIdx, c.itinerary.length - 1);
    const stages: CartSnapshot['journey'] = [
      { label: 'Entrance', kind: 'entrance', state: 'done' },
      ...c.itinerary.map((stop, i) => ({
        label: stop.label,
        kind: stop.kind,
        state: (i === currentIdx ? 'current' : i < currentIdx ? 'done' : 'upcoming') as
          | 'done' | 'current' | 'upcoming',
      })),
    ];
    return stages;
  }

  private avgShoppingMinutes(): number {
    const now = Date.now();
    // Prefer completed trips — averaging in-progress elapsed times biases
    // the stat upward the longer anyone shops. Fall back to active carts
    // only until the first trip completes.
    const durations = this.finishedDurations.length
      ? [...this.finishedDurations]
      : [...this.carts.values()].map((c) => now - c.enteredAt);
    if (!durations.length) return 0;
    const avg = durations.reduce((a, b) => a + b, 0) / durations.length;
    return Math.round(avg / 60000);
  }

  /** Nearest aisle centerline within reach of the cart (shelf faces sit
   *  ~2.1 m off-center, corridor walkers ~0 m — 3 m covers both). */
  private aisleAt(pos: Vec2): string | null {
    let best: string | null = null;
    let bestD = 3.0;
    for (const aisle of this.layout.aisles) {
      const span = aisleSpan(aisle);
      const dx = span.to.x - span.from.x;
      const dy = span.to.y - span.from.y;
      const len2 = dx * dx + dy * dy || 1;
      let t = ((pos.x - span.from.x) * dx + (pos.y - span.from.y) * dy) / len2;
      t = Math.max(0, Math.min(1, t));
      const d = Math.hypot(pos.x - (span.from.x + dx * t), pos.y - (span.from.y + dy * t));
      if (d < bestD) {
        bestD = d;
        best = aisle.id;
      }
    }
    return best;
  }

  /** Human "where is the cart right now" — POI first, then aisle name. */
  private locationLabelFor(c: SimCart, aisleId: string | null): string {
    for (const p of this.layout.pointsOfInterest) {
      if (Math.hypot(c.position.x - p.position.x, c.position.y - p.position.y) < 3.5) {
        return p.name;
      }
    }
    if (aisleId) {
      const aisle = this.layout.aisles.find((a) => a.id === aisleId);
      if (aisle) return aisle.name;
    }
    return 'In store';
  }

  /**
   * Register an externally-driven cart (the customer's guided trolley) so
   * it appears in the same digital twin — same id space, snapshots, HUD
   * and selection — driven by `sample` instead of the itinerary AI.
   * Returns the cart id. Idempotent per id.
   */
  attachExternalCart(opts: {
    id: string;
    customerId: string;
    color?: string;
    sample: () => ExternalCartSource;
  }): string {
    const existing = this.carts.get(opts.id);
    if (existing) {
      existing.external = opts.sample;
      return opts.id;
    }
    const entrance = this.layout.pointsOfInterest.find((p) => p.kind === 'entrance');
    const start = entrance?.position ?? { x: 0, y: 0 };
    const cart: SimCart = {
      id: opts.id,
      customerId: opts.customerId,
      color: opts.color ?? '#2563eb',
      speed: 0,
      position: { ...start },
      heading: -Math.PI / 2,
      itinerary: [],
      targetIdx: 0,
      stopsCompleted: 0,
      leg: null,
      fullRoute: [],
      legLengths: [],
      legOffsets: [],
      legTotal: 0,
      legTraveled: 0,
      dwellRemainMs: 0,
      dwellKind: null,
      dwellStop: null,
      status: 'paused',
      activity: 'In store',
      locationLabel: 'Entrance',
      aisleId: null,
      productsScanned: 0,
      cartValueMinor: 0,
      enteredAt: Date.now(),
      trail: [{ ...start }],
      trailDist: 0,
      finishedAt: null,
      external: opts.sample,
    };
    this.carts.set(opts.id, cart);
    this.publish();
    return opts.id;
  }

  // -- spawning -------------------------------------------------------------

  private spawnCart(delayMs = 0) {
    window.setTimeout(() => {
      // Respect pause — a spawn scheduled before pausing must not slip in.
      if (this.paused || this.carts.size >= MAX_CARTS) return;
      const rand = this.rand;
      const id = `SC-${String(++this.seq).padStart(3, '0')}`;
      const entrance = this.layout.pointsOfInterest.find((p) => p.kind === 'entrance');
      if (!entrance) return;

      const itinerary = randomItinerary(rand);
      const cart: SimCart = {
        id,
        customerId: `Guest-${Math.floor(rand() * 900 + 100)}`,
        color: CART_COLORS.moving,
        speed: 1.0 + rand() * 0.6,
        position: { ...entrance.position },
        heading: -Math.PI / 2,
        itinerary,
        targetIdx: 0,
        stopsCompleted: 0,
        leg: null,
        fullRoute: [],
        legLengths: [],
        legOffsets: [],
        legTotal: 0,
        legTraveled: 0,
        dwellRemainMs: 0,
        dwellKind: null,
        dwellStop: null,
        status: 'entering',
        activity: 'Entering store',
        locationLabel: 'Entrance',
        aisleId: null,
        productsScanned: 0,
        cartValueMinor: 0,
        enteredAt: Date.now() - delayMs,
        trail: [{ ...entrance.position }],
        trailDist: 0,
        finishedAt: null,
      };
      this.carts.set(id, cart);
      cart.fullRoute = this.buildFullRoute(cart);
      this.planLeg(cart);
      this.pushEvent(id, `${id} entered the store`, 'spawn');
      this.publish();
    }, delayMs);
  }

  /** Precompute the cart's entire itinerary as one world-space polyline. */
  private buildFullRoute(cart: SimCart): Vec2[] {
    const pts: Vec2[] = [{ ...cart.position }];
    let from = cart.position;
    for (const stop of cart.itinerary) {
      const anchor = stopAnchor(this.layout, stop);
      if (!anchor) continue;
      const path = this.findPathCached(from, anchor);
      if (path && path.length > 1) {
        pts.push(...path.slice(1));
        from = anchor;
      }
    }
    return pts;
  }

  /** Cached A* — many carts share the same anchors, so most lookups hit. */
  private findPathCached(from: Vec2, to: Vec2): Vec2[] | null {
    const a = worldToCell(this.grid, from);
    const b = worldToCell(this.grid, to);
    const k = `${a.x},${a.y}>${b.x},${b.y}`;
    if (!this.pathCache.has(k)) {
      if (this.pathCache.size >= 512) this.pathCache.clear();
      this.pathCache.set(k, findPath(this.grid, from, to));
    }
    return this.pathCache.get(k) ?? null;
  }

  private finishCart(cart: SimCart) {
    this.completedCount++;
    this.finishedDurations.push(Date.now() - cart.enteredAt);
    if (this.finishedDurations.length > 20) this.finishedDurations.shift();
    this.carts.delete(cart.id);
    this.pushEvent(cart.id, `${cart.id} left the store`, 'exit');
    // Occasionally a new customer enters shortly after.
    this.spawnCooldownMs = 6000 + this.rand() * 14000;
    this.spawnCart();
  }

  // -- routing ---------------------------------------------------------------

  private planLeg(cart: SimCart) {
    // Find next reachable stop.
    while (cart.targetIdx < cart.itinerary.length) {
      const stop = cart.itinerary[cart.targetIdx];
      const anchor = stopAnchor(this.layout, stop);
      if (!anchor) { cart.targetIdx++; continue; }
      const path = this.findPathCached(cart.position, anchor);
      if (!path || path.length < 2) { cart.targetIdx++; continue; }

      const legLengths: number[] = [];
      const legOffsets: number[] = [];
      let total = 0;
      for (let i = 1; i < path.length; i++) {
        legOffsets.push(total);
        const d = Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y);
        legLengths.push(d);
        total += d;
      }
      cart.leg = path;
      cart.legLengths = legLengths;
      cart.legOffsets = legOffsets;
      cart.legTotal = total;
      cart.legTraveled = 0;
      cart.status = 'moving';
      cart.dwellKind = null;
      cart.dwellStop = null;
      cart.dwellRemainMs = 0;
      cart.locationLabel = stop.label;
      cart.activity =
        stop.kind === 'section' ? `Heading to ${stop.label}`
        : stop.kind === 'checkout' ? 'Heading to checkout'
        : 'Heading to exit';
      cart.color = CART_STATUS_COLORS.moving;
      return;
    }
    // No stops left — leave.
    cart.status = 'exiting';
    cart.color = CART_STATUS_COLORS.exiting;
    cart.activity = 'Leaving store';
    cart.dwellRemainMs = 1200;
    cart.dwellKind = 'pause';
    cart.dwellStop = null;
  }

  private arriveAtStop(cart: SimCart) {
    const stop = cart.itinerary[cart.targetIdx];
    cart.stopsCompleted++;
    cart.aisleId = stop.kind === 'section' ? stop.refId : null;

    if (stop.kind === 'exit') {
      cart.targetIdx++;
      cart.status = 'exiting';
      cart.color = CART_STATUS_COLORS.exiting;
      cart.activity = 'Exiting store';
      cart.dwellRemainMs = 1500;
      cart.dwellKind = 'pause';
      cart.dwellStop = null;
      return;
    }

    // Dwell at the stop.
    cart.dwellStop = stop;
    cart.targetIdx++;
    if (stop.kind === 'section') {
      const acts = SECTION_ACTIVITIES[stop.refId] ?? [`Browsing ${stop.label}`];
      cart.activity = acts[Math.floor(this.rand() * acts.length)];
      cart.status = 'shopping';
      cart.color = CART_STATUS_COLORS.shopping;
      cart.dwellRemainMs = 6000 + this.rand() * 9000;
      cart.dwellKind = 'section';
      cart.productsScanned += 1 + Math.floor(this.rand() * 4);
      cart.cartValueMinor += Math.floor(4000 + this.rand() * 30000);
      this.pushEvent(cart.id, `${cart.id} reached ${stop.label}`, 'arrive');
    } else {
      // checkout
      this.checkoutCount++;
      cart.status = 'checkout';
      cart.color = CART_STATUS_COLORS.checkout;
      cart.activity = 'Self-checkout';
      cart.dwellRemainMs = 8000 + this.rand() * 8000;
      cart.dwellKind = 'checkout';
      this.pushEvent(cart.id, `${cart.id} reached Checkout`, 'checkout');
    }
  }

  // -- tick ------------------------------------------------------------------

  private tick(dtMs: number) {
    this.tickCount++;
    if (this.spawnCooldownMs > 0) this.spawnCooldownMs -= dtMs;

    if (!this.paused) {
      const dtSec = dtMs / 1000;
      for (const cart of [...this.carts.values()]) {
        if (cart.external) this.updateExternalCart(cart, dtMs);
        else this.updateCart(cart, dtSec, dtMs);
      }
      // Keep population topped up.
      const desired = TARGET_MIN + Math.floor(this.rand() * TARGET_SPAN);
      if (this.carts.size < desired && this.spawnCooldownMs <= 0) {
        this.spawnCart(500 + this.rand() * 2500);
        this.spawnCooldownMs = 5000;
      }
    }

    if (this.tickCount % SNAPSHOT_EVERY === 0) this.publish();
  }

  /** Mirror an externally-driven cart's reported pose each tick. */
  private updateExternalCart(cart: SimCart, dtMs: number) {
    const src = cart.external?.();
    if (!src) return;
    cart.position = { ...src.position };
    cart.heading = src.heading;
    cart.status = src.status;
    cart.color = CART_STATUS_COLORS[src.status] ?? cart.color;
    cart.activity = src.activity;
    cart.locationLabel = src.locationLabel;
    cart.aisleId = src.aisleId;
    cart.trailDist += cart.speed * (dtMs / 1000);
    if (cart.trailDist > 0.6 || cart.trail.length === 0) {
      cart.trail.push({ ...cart.position });
      cart.trailDist = 0;
      if (cart.trail.length > 26) cart.trail.shift();
    }
  }

  private updateCart(cart: SimCart, dtSec: number, dtMs: number) {
    if (cart.dwellRemainMs > 0) {
      cart.dwellRemainMs -= dtMs;
      if (cart.dwellRemainMs <= 0) {
        if (cart.dwellKind === 'pause' || cart.status === 'exiting') {
          if (cart.itinerary.length === 0 || cart.targetIdx >= cart.itinerary.length) {
            this.finishCart(cart);
            return;
          }
          this.planLeg(cart);
          return;
        }
        // Finished dwelling — maybe pause, maybe move on.
        if (cart.dwellKind === 'section' && this.rand() < 0.18) {
          cart.dwellKind = 'pause';
          cart.status = 'paused';
          cart.color = CART_STATUS_COLORS.paused;
          cart.activity = 'Paused';
          cart.dwellRemainMs = 3000 + this.rand() * 5000;
          return;
        }
        this.planLeg(cart);
      }
      return;
    }

    // Moving along leg.
    const leg = cart.leg;
    if (!leg) { this.planLeg(cart); return; }
    if (cart.legTotal <= 1e-9 || !Number.isFinite(cart.legTotal)) {
      // Degenerate leg — treat as arrived so the cart can't stall forever.
      const last = leg[leg.length - 1];
      cart.position = { ...last };
      cart.leg = null;
      this.arriveAtStop(cart);
      return;
    }

    let remaining = cart.speed * dtSec;
    // Bounded iterations: each pass either consumes `remaining` or advances
    // `legTraveled` to the next vertex, so len+slack is a safe cap.
    let guard = cart.legLengths.length * 2 + 4;
    while (remaining > 1e-9 && cart.leg && guard-- > 0) {
      const segIdx = this.segmentIndex(cart);
      if (segIdx >= cart.legLengths.length) break;

      const segStart = cart.leg[segIdx];
      const segEnd = cart.leg[segIdx + 1];
      const segLen = cart.legLengths[segIdx];
      const segDone = cart.legTraveled - cart.legOffsets[segIdx];
      const segRemain = segLen - segDone;

      if (segRemain <= 1e-9) {
        // Already at/past this vertex (FP boundary hit) — skip to the next
        // segment boundary without consuming travel distance.
        cart.legTraveled = Math.min(cart.legOffsets[segIdx] + segLen, cart.legTotal);
        if (cart.legTraveled >= cart.legTotal - 1e-9) break;
        continue;
      }

      const step = Math.min(remaining, segRemain);
      const t = segLen > 0 ? (segDone + step) / segLen : 1;
      cart.position = {
        x: segStart.x + (segEnd.x - segStart.x) * t,
        y: segStart.y + (segEnd.y - segStart.y) * t,
      };
      cart.heading = Math.atan2(segEnd.y - segStart.y, segEnd.x - segStart.x);
      cart.legTraveled += step;
      remaining -= step;
      cart.trailDist += step;

      if (cart.trailDist > 0.6 || cart.trail.length === 0) {
        cart.trail.push({ ...cart.position });
        cart.trailDist = 0;
        if (cart.trail.length > 26) cart.trail.shift();
      }

      if (cart.legTraveled >= cart.legTotal - 1e-9) {
        // Snap to final waypoint.
        const last = leg[leg.length - 1];
        cart.position = { ...last };
        cart.leg = null;
        this.arriveAtStop(cart);
        return;
      }
    }

    // Guard exhausted or loop broke early — if we've reached the end anyway,
    // complete the leg so the cart can never stall mid-route.
    if (cart.leg && cart.legTraveled >= cart.legTotal - 1e-9) {
      const last = leg[leg.length - 1];
      cart.position = { ...last };
      cart.leg = null;
      this.arriveAtStop(cart);
    }
  }

  private segmentIndex(cart: SimCart): number {
    // Strict comparison: a boundary distance belongs to the *next* segment.
    // (The old `+ 1e-6` epsilon re-selected the finished segment, producing
    // segRemain <= 0 → step <= 0 → a non-terminating while loop.)
    for (let i = 0; i < cart.legLengths.length; i++) {
      if (cart.legTraveled < cart.legOffsets[i] + cart.legLengths[i]) return i;
    }
    return cart.legLengths.length - 1;
  }

  // -- misc ------------------------------------------------------------------

  private pushEvent(cartId: string, text: string, kind: CartEvent['kind']) {
    this.events.unshift({
      id: `${Date.now()}-${cartId}-${this.events.length}`,
      at: Date.now(),
      cartId,
      text,
      kind,
    });
    if (this.events.length > 40) this.events.length = 40;
  }

  setPaused(paused: boolean) {
    this.paused = paused;
    this.publish();
  }

  /**
   * Restart the simulation: drop all AI carts and events, reseed the PRNG
   * for a deterministic replay, and respawn the opening crowd.
   * Externally-driven carts (the customer's guided trolley) survive —
   * they re-sync from their pose source on the next tick.
   */
  reset() {
    const externals = [...this.carts.values()].filter((c) => c.external);
    this.carts.clear();
    for (const c of externals) this.carts.set(c.id, c);
    this.events = [];
    this.finishedDurations = [];
    this.checkoutCount = 0;
    this.completedCount = 0;
    this.seq = 0;
    this.rand = rng(20260214);
    this.spawnCooldownMs = 0;
    this.tickCount = 0;
    for (let i = 0; i < TARGET_MIN; i++) this.spawnCart(i * 350);
    this.publish();
  }

  /** Live cart lookup for the scene (mutable, read per-frame). */
  getCart(id: string): SimCart | undefined {
    return this.carts.get(id);
  }
}

export const cartSimulation = new CartSimulation();
