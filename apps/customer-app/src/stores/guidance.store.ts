import type { Product, Vec2 } from '@smartcart/types';
import {
  buildGrid,
  findPath,
  productShelfIndex,
  shelfAnchor,
  type LayoutGrid,
} from '@smartcart/layout-engine';
import { DEMO_LAYOUT } from '../data/storeMapLayout';
import { cartSimulation } from '../services/cartSimulationService';
import { useSessionStore } from './session.store';
import { MOCK_TROLLEY } from '../lib/constants';
import type { CartLiveStatus } from '../types/storeMap';

/**
 * Customer trolley guidance — the shopper's own trolley navigating to a
 * chosen product shelf.
 *
 * SIMULATED: position/route are computed locally with the shared
 * layout-engine (same grid + A* the management twin uses). Phase 04/05
 * replaces the kinematic tick with the shared simulation / backend
 * position stream; the UI contract below stays.
 */

const TICK_MS = 100;
const SNAPSHOT_EVERY = 4; // ~4 Hz UI publishes; viewport reads live state per-frame
const SPEED_MPS = 1.15;
const ARRIVE_RADIUS_M = 1.0;

export interface GuidanceDestination {
  productId: string | null; // null for POI destinations (checkout etc.)
  name: string;
  detail?: string; // brand · price etc.
  aisleId: string | null;
  aisleName: string | null;
  shelfLabel: string | null;
  anchor: Vec2;
}

export type GuidanceStatus = 'idle' | 'guiding' | 'arrived';
export type GuidanceDir = 'straight' | 'left' | 'right' | 'arrived';

export interface GuidanceSnapshot {
  status: GuidanceStatus;
  destination: GuidanceDestination | null;
  /** Remaining path to destination (world waypoints). */
  route: Vec2[] | null;
  remainingM: number;
  totalM: number;
  progressPct: number;
  instruction: { dir: GuidanceDir; text: string } | null;
}

/** Mutable per-frame state read by the 3D viewport (no React renders). */
export const trolleyLive = {
  position: { x: 32, y: 40 } as Vec2,
  heading: -Math.PI / 2,
};

interface Engine {
  grid: LayoutGrid;
  shelfIndex: Map<string, string[]>;
  route: Vec2[] | null;
  /** Cumulative distance at each route vertex. */
  cum: number[];
  totalM: number;
  traveledM: number;
  status: GuidanceStatus;
  destination: GuidanceDestination | null;
}

function pathLengths(route: Vec2[]): { cum: number[]; total: number } {
  const cum = [0];
  let total = 0;
  for (let i = 1; i < route.length; i++) {
    total += Math.hypot(route[i].x - route[i - 1].x, route[i].y - route[i - 1].y);
    cum.push(total);
  }
  return { cum, total };
}

/** Point + heading at distance `d` along the route. */
function pointAt(route: Vec2[], cum: number[], d: number): { pos: Vec2; heading: number } {
  const clamped = Math.max(0, Math.min(d, cum[cum.length - 1]));
  let i = 1;
  while (i < cum.length - 1 && cum[i] < clamped) i++;
  const segLen = cum[i] - cum[i - 1] || 1;
  const t = (clamped - cum[i - 1]) / segLen;
  const a = route[i - 1];
  const b = route[i];
  return {
    pos: { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t },
    heading: Math.atan2(b.y - a.y, b.x - a.x),
  };
}

/** Remaining route as a polyline starting at the trolley's exact position. */
function remainingRoute(engine: Engine): Vec2[] | null {
  if (!engine.route) return null;
  const { pos } = pointAt(engine.route, engine.cum, engine.traveledM);
  const idx = engine.route.findIndex((_, i) => engine.cum[i] > engine.traveledM);
  const rest = idx > 0 ? engine.route.slice(idx) : engine.route.slice(1);
  return [pos, ...rest];
}

function computeInstruction(engine: Engine): GuidanceSnapshot['instruction'] {
  if (!engine.route || engine.status !== 'guiding') return null;
  const remaining = engine.totalM - engine.traveledM;
  if (remaining <= ARRIVE_RADIUS_M + 0.4) {
    return { dir: 'arrived', text: 'You have arrived' };
  }
  const { heading } = pointAt(engine.route, engine.cum, engine.traveledM);
  // Look ~4 m ahead for the upcoming turn.
  const ahead = pointAt(engine.route, engine.cum, Math.min(engine.traveledM + 4, engine.totalM));
  const aheadHeading = ahead.heading;
  let diff = aheadHeading - heading;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const deg = (diff * 180) / Math.PI;
  if (Math.abs(deg) < 25) return { dir: 'straight', text: 'Continue straight' };
  if (deg > 0) return { dir: 'left', text: 'Turn left ahead' };
  return { dir: 'right', text: 'Turn right ahead' };
}

class GuidanceEngine {
  readonly grid = buildGrid(DEMO_LAYOUT);
  readonly shelfIndex = productShelfIndex(DEMO_LAYOUT);
  route: Vec2[] | null = null;
  cum: number[] = [0];
  totalM = 0;
  traveledM = 0;
  status: GuidanceStatus = 'idle';
  destination: GuidanceDestination | null = null;

  private listeners = new Set<() => void>();
  private snap: GuidanceSnapshot;
  private tickCount = 0;

  constructor() {
    // Spawn at the main entrance, facing into the store.
    const entrance = DEMO_LAYOUT.pointsOfInterest.find((p) => p.kind === 'entrance');
    if (entrance) {
      trolleyLive.position = { ...entrance.position };
      trolleyLive.heading = -Math.PI / 2;
    }
    this.snap = this.buildSnapshot();
    window.setInterval(() => this.tick(TICK_MS), TICK_MS);
  }

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };

  getSnapshot = () => this.snap;

  private publish() {
    this.snap = this.buildSnapshot();
    this.listeners.forEach((fn) => fn());
  }

  private buildSnapshot(): GuidanceSnapshot {
    return {
      status: this.status,
      destination: this.destination,
      route: remainingRoute(this),
      remainingM: Math.max(0, this.totalM - this.traveledM),
      totalM: this.totalM,
      progressPct:
        this.totalM > 0 ? Math.round((this.traveledM / this.totalM) * 100) : 0,
      instruction: computeInstruction(this),
    };
  }

  // -- destinations ---------------------------------------------------------

  /** Route the trolley to the shelf holding `product`. False if unlocated. */
  setDestinationForProduct(product: Product): boolean {
    const shelfIds = this.shelfIndex.get(product.id);
    if (!shelfIds?.length) return false;

    // Prefer the first shelf that resolves to a walkable anchor.
    let anchor: Vec2 | null = null;
    let shelfLabel: string | null = null;
    let aisleName: string | null = null;
    let aisleId: string | null = null;
    for (const sid of shelfIds) {
      const a = shelfAnchor(DEMO_LAYOUT, sid);
      if (!a) continue;
      const shelf = DEMO_LAYOUT.shelves.find((s) => s.id === sid);
      const aisle = DEMO_LAYOUT.aisles.find((x) => x.id === shelf?.aisleId);
      anchor = a;
      shelfLabel = shelf?.label ?? null;
      aisleName = aisle?.name ?? null;
      aisleId = aisle?.id ?? null;
      break;
    }
    if (!anchor) return false;

    return this.startRoute({
      productId: product.id,
      name: product.name,
      detail: [product.brand, formatMinor(product.priceMinor)].filter(Boolean).join(' · '),
      aisleId,
      aisleName,
      shelfLabel,
      anchor,
    });
  }

  /** Route to a named point of interest (checkout, exit…). */
  setDestinationPOI(kind: 'checkout' | 'exit' | 'entrance'): boolean {
    const poi = DEMO_LAYOUT.pointsOfInterest.find((p) => p.kind === kind);
    if (!poi) return false;
    const names: Record<string, string> = {
      checkout: 'Self Checkout',
      exit: 'Exit Gates',
      entrance: 'Main Entrance',
    };
    return this.startRoute({
      productId: null,
      name: names[kind] ?? poi.name,
      aisleId: null,
      aisleName: null,
      shelfLabel: null,
      anchor: { ...poi.position },
    });
  }

  private startRoute(destination: GuidanceDestination): boolean {
    const path = findPath(this.grid, trolleyLive.position, destination.anchor);
    if (!path || path.length < 2) return false;

    // Snap the trolley onto the walkable route start.
    trolleyLive.position = { ...path[0] };
    const { cum, total } = pathLengths(path);
    this.route = path;
    this.cum = cum;
    this.totalM = total;
    this.traveledM = 0;
    this.destination = destination;
    this.status = 'guiding';
    this.publish();
    return true;
  }

  clear() {
    this.route = null;
    this.cum = [0];
    this.totalM = 0;
    this.traveledM = 0;
    this.destination = null;
    this.status = 'idle';
    this.publish();
  }

  // -- kinematics -------------------------------------------------------------

  private tick(dtMs: number) {
    this.tickCount++;
    if (this.status === 'guiding' && this.route) {
      const step = (SPEED_MPS * dtMs) / 1000;
      const next = Math.min(this.traveledM + step, this.totalM);
      const at = pointAt(this.route, this.cum, next);
      trolleyLive.position = at.pos;
      trolleyLive.heading = at.heading;
      this.traveledM = next;
      if (this.totalM - this.traveledM <= ARRIVE_RADIUS_M) {
        this.status = 'arrived';
        trolleyLive.position = { ...this.route[this.route.length - 1] };
      }
    }
    if (this.tickCount % SNAPSHOT_EVERY === 0) this.publish();
  }
}

function formatMinor(minor: number): string {
  return `₹${(minor / 100).toFixed(minor % 100 === 0 ? 0 : 2)}`;
}

export const guidance = new GuidanceEngine();

// -- digital-twin binding ---------------------------------------------------
// The customer's own trolley is registered as an external cart in the
// shared simulation, so /map (management twin) shows it live alongside
// the simulated fleet — same id space, snapshots and selection.

const STATUS_MAP: Record<GuidanceStatus, CartLiveStatus> = {
  guiding: 'moving',
  arrived: 'shopping',
  idle: 'paused',
};

const trolleyId =
  useSessionStore.getState().session?.trolleyId ?? MOCK_TROLLEY.id;

cartSimulation.attachExternalCart({
  id: `YOU-${trolleyId}`,
  customerId: 'You',
  color: '#2563eb',
  sample: () => ({
    position: { ...trolleyLive.position },
    heading: trolleyLive.heading,
    status: STATUS_MAP[guidance.status],
    activity:
      guidance.status === 'guiding'
        ? `Guided route → ${guidance.destination?.name ?? 'destination'}`
        : guidance.status === 'arrived'
          ? 'At destination'
          : 'In store',
    locationLabel: guidance.destination?.aisleName ?? 'Store',
    aisleId: guidance.destination?.aisleId ?? null,
  }),
});
