import type { StoreLayout, Vec2 } from '@smartcart/types';

/**
 * Layout engine — the single source of truth for turning a StoreLayout
 * into walkable space and routes. Used identically by:
 *  - customer-app 3D map (route preview + trolley navigation)
 *  - store-editor (path preview while editing)
 *
 * Coordinate system: meters, origin at store corner (0,0), x→east,
 * y→south (matches the admin SVG schematic and 3D scene).
 */

export const GRID_RESOLUTION = 0.5; // meters per cell
const AISLE_HALF_WIDTH = 1.6; // walkable half-width around aisle centerline
const PERIMETER_WIDTH = 2.0; // walkable ring near walls

export interface LayoutGrid {
  layout: StoreLayout;
  cols: number;
  rows: number;
  res: number;
  /** 1 = walkable, 0 = blocked. Row-major, index = y*cols + x. */
  walkable: Uint8Array;
}

export function cellToWorld(grid: LayoutGrid, cx: number, cy: number): Vec2 {
  return { x: (cx + 0.5) * grid.res, y: (cy + 0.5) * grid.res };
}

export function worldToCell(grid: LayoutGrid, p: Vec2): { x: number; y: number } {
  return {
    x: Math.max(0, Math.min(grid.cols - 1, Math.floor(p.x / grid.res))),
    y: Math.max(0, Math.min(grid.rows - 1, Math.floor(p.y / grid.res))),
  };
}

function rectWalkable(grid: LayoutGrid, x0: number, y0: number, x1: number, y1: number) {
  const { cols, rows, walkable } = grid;
  for (let y = Math.max(0, y0); y <= Math.min(rows - 1, y1); y++) {
    for (let x = Math.max(0, x0); x <= Math.min(cols - 1, x1); x++) {
      walkable[y * cols + x] = 1;
    }
  }
}

/** Rasterize the layout into a walkable grid. */
export function buildGrid(layout: StoreLayout, res = GRID_RESOLUTION): LayoutGrid {
  const cols = Math.ceil(layout.dimensions.width / res);
  const rows = Math.ceil(layout.dimensions.depth / res);
  const grid: LayoutGrid = { layout, cols, rows, res, walkable: new Uint8Array(cols * rows) };

  // Perimeter ring — customers enter/exit and walk along walls.
  rectWalkable(grid, 0, 0, cols - 1, Math.ceil(PERIMETER_WIDTH / res));
  rectWalkable(grid, 0, rows - Math.ceil(PERIMETER_WIDTH / res), cols - 1, rows - 1);
  rectWalkable(grid, 0, 0, Math.ceil(PERIMETER_WIDTH / res), rows - 1);
  rectWalkable(grid, cols - Math.ceil(PERIMETER_WIDTH / res), 0, cols - 1, rows - 1);

  // Aisle corridors.
  const half = Math.ceil(AISLE_HALF_WIDTH / res);
  for (const aisle of layout.aisles) {
    if (aisle.orientation === 'horizontal') {
      const y = Math.round(aisle.offset / res);
      const x0 = Math.round(4 / res);
      const x1 = Math.round((4 + aisle.length) / res);
      rectWalkable(grid, x0, y - half, x1, y + half);
    } else {
      const x = Math.round(aisle.offset / res);
      const y0 = Math.round(4 / res);
      const y1 = Math.round((4 + aisle.length) / res);
      rectWalkable(grid, x - half, y0, x + half, y1);
    }
  }

  return grid;
}

/** Snap a world point to the nearest walkable cell (BFS ring search). */
export function nearestWalkable(grid: LayoutGrid, p: Vec2): { x: number; y: number } {
  const start = worldToCell(grid, p);
  const { cols, rows, walkable } = grid;
  const idx = (x: number, y: number) => y * cols + x;
  if (walkable[idx(start.x, start.y)]) return start;

  for (let ring = 1; ring < Math.max(cols, rows); ring++) {
    for (let dy = -ring; dy <= ring; dy++) {
      for (let dx = -ring; dx <= ring; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== ring) continue;
        const x = start.x + dx;
        const y = start.y + dy;
        if (x < 0 || y < 0 || x >= cols || y >= rows) continue;
        if (walkable[idx(x, y)]) return { x, y };
      }
    }
  }
  return start;
}

interface AStarNode {
  x: number;
  y: number;
  g: number;
  f: number;
  /** Heuristic value, kept for heap tie-breaking (prefer deeper nodes). */
  h: number;
  parent?: AStarNode;
}

/** Binary min-heap ordered by `f` (then `h` for fewer expansions). */
class MinHeap {
  private items: AStarNode[] = [];

  get size() {
    return this.items.length;
  }

  push(node: AStarNode) {
    const items = this.items;
    items.push(node);
    let i = items.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this.less(items[i], items[p])) {
        [items[i], items[p]] = [items[p], items[i]];
        i = p;
      } else break;
    }
  }

  pop(): AStarNode | undefined {
    const items = this.items;
    const top = items[0];
    const last = items.pop();
    if (items.length > 0 && last) {
      items[0] = last;
      let i = 0;
      for (;;) {
        const l = i * 2 + 1;
        const r = l + 1;
        let m = i;
        if (l < items.length && this.less(items[l], items[m])) m = l;
        if (r < items.length && this.less(items[r], items[m])) m = r;
        if (m === i) break;
        [items[i], items[m]] = [items[m], items[i]];
        i = m;
      }
    }
    return top;
  }

  private less(a: AStarNode, b: AStarNode) {
    // Lowest f first; break ties toward the deeper node (higher g) to
    // reduce expansions. Deterministic for a given start/goal.
    return a.f < b.f || (a.f === b.f && a.g > b.g);
  }
}

/** A* on the walkable grid; returns world-space waypoints or null. */
export function findPath(grid: LayoutGrid, from: Vec2, to: Vec2): Vec2[] | null {
  const start = nearestWalkable(grid, from);
  const goal = nearestWalkable(grid, to);
  const { cols, rows, walkable } = grid;
  const idx = (x: number, y: number) => y * cols + x;
  const h = (x: number, y: number) => Math.abs(x - goal.x) + Math.abs(y - goal.y);

  const open = new MinHeap();
  const closed = new Set<string>();
  /** Best known g per cell — lets the heap hold stale entries safely. */
  const gScore = new Map<string, number>();
  const key = (x: number, y: number) => `${x},${y}`;

  const startH = h(start.x, start.y);
  const startNode: AStarNode = { x: start.x, y: start.y, g: 0, f: startH, h: startH };
  open.push(startNode);
  gScore.set(key(start.x, start.y), 0);

  const dirs = [
    [1, 0], [-1, 0], [0, 1], [0, -1],
    [1, 1], [1, -1], [-1, 1], [-1, -1],
  ];

  let iterations = 0;
  const maxIter = cols * rows * 4;

  while (open.size > 0 && iterations++ < maxIter) {
    const current = open.pop()!;
    const currentKey = key(current.x, current.y);
    if (closed.has(currentKey)) continue;
    // Skip stale heap entries superseded by a cheaper route to this cell.
    const bestG = gScore.get(currentKey);
    if (bestG !== undefined && current.g > bestG) continue;
    closed.add(currentKey);

    if (current.x === goal.x && current.y === goal.y) {
      // Reconstruct cell path by walking parent links.
      const pathCells: { x: number; y: number }[] = [];
      let node: AStarNode | undefined = current;
      const guard = new Set<string>();
      while (node && guard.size < maxIter) {
        pathCells.push({ x: node.x, y: node.y });
        const k = key(node.x, node.y);
        if (guard.has(k)) break;
        guard.add(k);
        node = node.parent;
      }
      pathCells.reverse();
      return simplifyCells(pathCells).map((c) => cellToWorld(grid, c.x, c.y));
    }

    for (const [dx, dy] of dirs) {
      const nx = current.x + dx;
      const ny = current.y + dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      if (!walkable[idx(nx, ny)]) continue;
      // Prevent diagonal corner cutting.
      if (dx !== 0 && dy !== 0 && (!walkable[idx(current.x + dx, current.y)] || !walkable[idx(current.x, current.y + dy)])) continue;

      const cost = dx !== 0 && dy !== 0 ? Math.SQRT2 : 1;
      const g = current.g + cost;
      const k = key(nx, ny);
      if (closed.has(k)) continue;
      const nextG = gScore.get(k);
      if (nextG !== undefined && nextG <= g) continue;
      gScore.set(k, g);

      const hh = h(nx, ny);
      const next: AStarNode = { x: nx, y: ny, g, f: g + hh, h: hh, parent: current };
      open.push(next);
    }
  }

  return null;
}

function simplifyCells(cells: { x: number; y: number }[]): { x: number; y: number }[] {
  if (cells.length <= 2) return cells;
  const out: { x: number; y: number }[] = [cells[0]];
  for (let i = 1; i < cells.length - 1; i++) {
    const a = cells[i - 1];
    const b = cells[i];
    const c = cells[i + 1];
    const collinear =
      (a.x === b.x && b.x === c.x) || (a.y === b.y && b.y === c.y) ||
      ((b.x - a.x) * (c.y - b.y) === (b.y - a.y) * (c.x - b.x));
    if (!collinear) out.push(b);
  }
  out.push(cells[cells.length - 1]);
  return out;
}

// ---------------------------------------------------------------------------
// Product ↔ shelf indexing
// ---------------------------------------------------------------------------

/** productId → shelves containing it (a product may sit on multiple faces). */
export function productShelfIndex(layout: StoreLayout): Map<string, string[]> {
  const map = new Map<string, string[]>();
  for (const shelf of layout.shelves) {
    for (const pid of shelf.productIds) {
      const list = map.get(pid) ?? [];
      list.push(shelf.id);
      map.set(pid, list);
    }
  }
  return map;
}

/** All products assigned anywhere in the layout. */
export function layoutProductIds(layout: StoreLayout): Set<string> {
  const ids = new Set<string>();
  for (const s of layout.shelves) for (const pid of s.productIds) ids.add(pid);
  return ids;
}

/** World-space anchor point for a shelf (used for markers & camera focus). */
export function shelfAnchor(layout: StoreLayout, shelfId: string): Vec2 | null {
  const shelf = layout.shelves.find((s) => s.id === shelfId);
  if (!shelf) return null;
  const aisle = layout.aisles.find((a) => a.id === shelf.aisleId);
  if (!aisle) return null;
  const margin = 4;
  if (aisle.orientation === 'horizontal') {
    return { x: margin + shelf.positionAlong, y: aisle.offset };
  }
  return { x: aisle.offset, y: margin + shelf.positionAlong };
}

// ---------------------------------------------------------------------------
// Shelf geometry — single source for editor canvas + 3D scene
// ---------------------------------------------------------------------------

export const SHELF_LENGTH = 2.4; // meters along the aisle
export const SHELF_DEPTH = 0.9; // meters perpendicular to the aisle
export const SHELF_HEIGHT = 1.6;
/** Distance from aisle centerline to shelf center. */
export const SHELF_STANDOFF = 2.1;
const MARGIN = 4;

export interface ShelfPlacement {
  center: Vec2;
  /** Footprint size: x-extent × y-extent in world meters. */
  size: { w: number; d: number };
  /** Aisle the shelf belongs to. */
  aisleId: string;
}

/**
 * Shelf sits beside its aisle on the side opposite its facing direction
 * (a shelf "facing south" presents its face northward into the corridor…
 * convention: facing = direction the product face looks toward the aisle).
 */
export function shelfPlacement(layout: StoreLayout, shelfId: string): ShelfPlacement | null {
  const shelf = layout.shelves.find((s) => s.id === shelfId);
  if (!shelf) return null;
  const aisle = layout.aisles.find((a) => a.id === shelf.aisleId);
  if (!aisle) return null;
  const along = MARGIN + shelf.positionAlong;

  if (aisle.orientation === 'horizontal') {
    const side = shelf.facing === 'south' ? -SHELF_STANDOFF : SHELF_STANDOFF;
    return {
      center: { x: along, y: aisle.offset + side },
      size: { w: SHELF_LENGTH, d: SHELF_DEPTH },
      aisleId: aisle.id,
    };
  }
  const side = shelf.facing === 'east' ? -SHELF_STANDOFF : SHELF_STANDOFF;
  return {
    center: { x: aisle.offset + side, y: along },
    size: { w: SHELF_DEPTH, d: SHELF_LENGTH },
    aisleId: aisle.id,
  };
}

/** Aisle endpoint positions help the editor snap shelves. */
export function aisleSpan(aisle: { orientation: string; offset: number; length: number }): { from: Vec2; to: Vec2 } {
  const margin = 4;
  return aisle.orientation === 'horizontal'
    ? { from: { x: margin, y: aisle.offset }, to: { x: margin + aisle.length, y: aisle.offset } }
    : { from: { x: aisle.offset, y: margin }, to: { x: aisle.offset, y: margin + aisle.length } };
}
