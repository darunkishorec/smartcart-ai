import { memo, useMemo, type ReactNode } from 'react';
import { Line, Instances, Instance } from '@react-three/drei';
import * as THREE from 'three';
import { GatedHtml } from './GatedHtml';
import type { StoreLayout, Vec2 } from '@smartcart/types';
import {
  SHELF_DEPTH,
  SHELF_HEIGHT,
  SHELF_LENGTH,
  aisleSpan,
  shelfPlacement,
} from '@smartcart/layout-engine';

/**
 * Static supermarket environment for the digital twin:
 * tiled floor, framed glass perimeter, aisle corridors, gondola shelf
 * units with instanced merchandise, checkout counters, entrance/exit
 * gates, basket stacks, promo end-caps, plants, section labels.
 *
 * Visuals only — the walkable grid, A* routing and cart simulation in
 * cartSimulationService are untouched.
 */

/** Muted, realistic product-pack palette (deterministic per product id). */
const PRODUCT_COLORS = [
  '#e11d48', '#2563eb', '#059669', '#d97706', '#7c3aed', '#0891b2',
  '#dc2626', '#4f46e5', '#65a30d', '#c2410c', '#0d9488', '#9333ea',
  '#ca8a04', '#475569', '#be185d', '#1d4ed8',
];

/** Stable hash → palette index so a product keeps its color everywhere. */
function productColor(id: string): string {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return PRODUCT_COLORS[h % PRODUCT_COLORS.length];
}

interface Props {
  layout: StoreLayout;
  onSectionClick: (aisleId: string) => void;
  /**
   * 'overview' (default): management twin — labels scale with camera
   * distance via drei Html distanceFactor, tuned for the ~80 m orbit view.
   * 'navigation': customer chase-cam (~6 m) — distanceFactor scaling would
   * blow labels up ~7×, so labels render at fixed CSS size and are gated
   * to a much smaller radius.
   */
  presentation?: 'overview' | 'navigation';
}

export const StoreEnvironment = memo(function StoreEnvironment({
  layout,
  onSectionClick,
  presentation = 'overview',
}: Props) {
  const { width, depth } = layout.dimensions;
  const nav = presentation === 'navigation';

  return (
    <group>
      <Floor width={width} depth={depth} />
      <PerimeterWalls layout={layout} />

      {/* Aisle corridors + section labels + click zones */}
      {layout.aisles.map((a) => {
        const span = aisleSpan(a);
        const mid = { x: (span.from.x + span.to.x) / 2, y: (span.from.y + span.to.y) / 2 };
        const horizontal = a.orientation === 'horizontal';
        const shelfCount = layout.shelves.filter((s) => s.aisleId === a.id).length;
        const productCount = layout.shelves
          .filter((s) => s.aisleId === a.id)
          .reduce((n, s) => n + s.productIds.length, 0);
        return (
          <group key={a.id}>
            {/* corridor carpet strip */}
            <mesh
              rotation={[-Math.PI / 2, 0, 0]}
              position={[mid.x, 0.03, mid.y]}
              receiveShadow
            >
              <planeGeometry args={[horizontal ? a.length : 3.4, horizontal ? 3.4 : a.length]} />
              <meshStandardMaterial color="#e7e4de" roughness={1} />
            </mesh>
            {/* aisle edge lines */}
            <Line
              points={
                horizontal
                  ? [
                      [span.from.x, 0.05, span.from.y - 1.7],
                      [span.to.x, 0.05, span.to.y - 1.7],
                    ]
                  : [
                      [span.from.x - 1.7, 0.05, span.from.y],
                      [span.from.x - 1.7, 0.05, span.to.y],
                    ]
              }
              color="#c9c4b8"
              lineWidth={1}
            />
            <Line
              points={
                horizontal
                  ? [
                      [span.from.x, 0.05, span.from.y + 1.7],
                      [span.to.x, 0.05, span.to.y + 1.7],
                    ]
                  : [
                      [span.from.x + 1.7, 0.05, span.from.y],
                      [span.from.x + 1.7, 0.05, span.to.y],
                    ]
              }
              color="#c9c4b8"
              lineWidth={1}
            />
            {/* center guidance dashes */}
            <Line
              points={[
                [span.from.x, 0.06, span.from.y],
                [span.to.x, 0.06, span.to.y],
              ]}
              color="#f8fafc"
              lineWidth={1}
              dashed
              dashSize={1.2}
              gapSize={0.8}
            />
            {/* generous invisible click zone */}
            <mesh
              rotation={[-Math.PI / 2, 0, 0]}
              position={[mid.x, 0.05, mid.y]}
              onClick={(e) => {
                e.stopPropagation();
                onSectionClick(a.id);
              }}
            >
              <planeGeometry args={[horizontal ? a.length : 7, horizontal ? 7 : a.length]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>
            {/* floating section label — distance-gated to save DOM work */}
            <GatedHtml
              anchor={[mid.x, 2.2, mid.y]}
              position={[mid.x, 2.2, mid.y]}
              center
              distanceFactor={nav ? undefined : 42}
              hideBeyond={nav ? 55 : 130}
              showWithin={nav ? 48 : 115}
              zIndexRange={[10, 0]}
              style={{ pointerEvents: 'none' }}
            >
              <div
                className={
                  nav
                    ? 'whitespace-nowrap rounded-full border border-slate-200 bg-white/90 px-2 py-0.5 text-[11px] font-semibold text-slate-600 shadow-sm backdrop-blur'
                    : 'whitespace-nowrap rounded-full border border-slate-200 bg-white/90 px-2.5 py-1 text-[10px] font-semibold text-slate-600 shadow-sm backdrop-blur'
                }
              >
                {a.name}
                {!nav && (
                  <span className="ml-1.5 font-normal text-slate-400">
                    {shelfCount} shelves · {productCount} items
                  </span>
                )}
              </div>
            </GatedHtml>
          </group>
        );
      })}

      {/* Gondola shelves */}
      {layout.shelves.map((shelf) => {
        const pl = shelfPlacement(layout, shelf.id);
        if (!pl) return null;
        const aisle = layout.aisles.find((x) => x.id === pl.aisleId);
        if (!aisle) return null;
        // Rotate so local +Z (product face) points at the aisle centerline.
        const aisleCenter: Vec2 =
          aisle.orientation === 'horizontal'
            ? { x: pl.center.x, y: aisle.offset }
            : { x: aisle.offset, y: pl.center.y };
        const rotationY = Math.atan2(
          aisleCenter.x - pl.center.x,
          aisleCenter.y - pl.center.y,
        );
        return (
          <ShelfUnit
            key={shelf.id}
            x={pl.center.x}
            z={pl.center.y}
            rotationY={rotationY}
            productIds={shelf.productIds}
          />
        );
      })}

      <CheckoutCounters layout={layout} presentation={presentation} />
      <EntranceGate layout={layout} presentation={presentation} />
      <ExitGates layout={layout} presentation={presentation} />
      <BasketStacks layout={layout} />
      <PromoEndcaps layout={layout} />
      <Plants layout={layout} />
    </group>
  );
});

// ---------------------------------------------------------------------------
// Floor — procedural 2 m tile texture, generated once
// ---------------------------------------------------------------------------

function makeFloorTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#eceae4';
  g.fillRect(0, 0, 256, 256);
  // subtle per-tile value noise
  for (let i = 0; i < 256; i += 128) {
    for (let j = 0; j < 256; j += 128) {
      const v = 236 + Math.floor(Math.random() * 10);
      g.fillStyle = `rgb(${v},${v - 2},${v - 8})`;
      g.fillRect(i, j, 128, 128);
    }
  }
  // grout lines (tile = 2 m → texture repeat covers 2×2 m)
  g.strokeStyle = '#d8d4ca';
  g.lineWidth = 3;
  for (let k = 0; k <= 256; k += 128) {
    g.beginPath(); g.moveTo(k, 0); g.lineTo(k, 256); g.stroke();
    g.beginPath(); g.moveTo(0, k); g.lineTo(256, k); g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function Floor({ width, depth }: { width: number; depth: number }) {
  const texture = useMemo(() => {
    const t = makeFloorTexture();
    t.repeat.set(width / 2, depth / 2);
    return t;
  }, [width, depth]);
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[width / 2, 0, depth / 2]} receiveShadow>
      <planeGeometry args={[width, depth]} />
      <meshStandardMaterial map={texture} roughness={0.85} metalness={0.02} />
    </mesh>
  );
}

// ---------------------------------------------------------------------------
// Perimeter — framed glass walls with header band and POI openings
// ---------------------------------------------------------------------------

const WALL_H = 3.2;
const WALL_T = 0.18;

interface WallSeg { from: number; to: number }

function wallSegments(length: number, gaps: WallSeg[]): WallSeg[] {
  const sorted = [...gaps].sort((a, b) => a.from - b.from);
  const segs: WallSeg[] = [];
  let cursor = 0;
  for (const g of sorted) {
    if (g.from > cursor) segs.push({ from: cursor, to: g.from });
    cursor = Math.max(cursor, g.to);
  }
  if (cursor < length) segs.push({ from: cursor, to: length });
  return segs;
}

function PerimeterWalls({ layout }: { layout: StoreLayout }) {
  const { width, depth } = layout.dimensions;
  const entrance = layout.pointsOfInterest.find((p) => p.kind === 'entrance');
  const exit = layout.pointsOfInterest.find((p) => p.kind === 'exit');

  // Gaps: entrance on the south wall (z = depth), exit on the east wall.
  const southGaps: WallSeg[] = entrance
    ? [{ from: entrance.position.x - 4.5, to: entrance.position.x + 4.5 }]
    : [];
  const eastGaps: WallSeg[] = exit
    ? [{ from: exit.position.y - 2.6, to: exit.position.y + 2.6 }]
    : [];

  const glass = (
    <meshStandardMaterial
      color="#bcd2e8"
      transparent
      opacity={0.28}
      roughness={0.12}
      metalness={0.35}
      side={THREE.DoubleSide}
    />
  );
  const frame = <meshStandardMaterial color="#3f4c63" roughness={0.45} metalness={0.55} />;
  const header = <meshStandardMaterial color="#2b3648" roughness={0.6} />;

  const renderWall = (
    key: string,
    length: number,
    gaps: WallSeg[],
    place: (s: number, e: number) => { pos: [number, number, number]; rotY: number; len: number },
  ) =>
    wallSegments(length, gaps).map((seg) => {
      const { pos, rotY, len } = place(seg.from, seg.to);
      const mid = (seg.from + seg.to) / 2;
      const segs: ReactNode[] = [];
      // glass panel
      segs.push(
        <mesh key={`${key}-g`} position={pos} rotation={[0, rotY, 0]}>
          <boxGeometry args={[len, WALL_H, WALL_T]} />
          {glass}
        </mesh>,
      );
      // header band
      segs.push(
        <mesh
          key={`${key}-h`}
          position={[pos[0], WALL_H + 0.3, pos[2]]}
          rotation={[0, rotY, 0]}
        >
          <boxGeometry args={[len, 0.6, WALL_T + 0.06]} />
          {header}
        </mesh>,
      );
      // mullions every ~8 m along the segment
      const step = 8;
      for (let m = seg.from + step; m < seg.to - 0.5; m += step) {
        const off = m - mid;
        const mp: [number, number, number] = rotY === 0
          ? [pos[0] + off, WALL_H / 2 + 0.3, pos[2]]
          : [pos[0], WALL_H / 2 + 0.3, pos[2] + off];
        segs.push(
          <mesh key={`${key}-m${m.toFixed(1)}`} position={mp}>
            <boxGeometry args={[0.14, WALL_H + 0.9, WALL_T + 0.08]} />
            {frame}
          </mesh>,
        );
      }
      // end posts
      for (const edge of [seg.from, seg.to]) {
        const off = edge - mid;
        const ep: [number, number, number] = rotY === 0
          ? [pos[0] + off, WALL_H / 2 + 0.3, pos[2]]
          : [pos[0], WALL_H / 2 + 0.3, pos[2] + off];
        segs.push(
          <mesh key={`${key}-p${edge.toFixed(1)}`} position={ep}>
            <boxGeometry args={[0.22, WALL_H + 0.9, WALL_T + 0.1]} />
            {frame}
          </mesh>,
        );
      }
      return <group key={`${key}-${seg.from.toFixed(1)}`}>{segs}</group>;
    });

  return (
    <group>
      {/* north (z=0) and south (z=depth) walls run along x */}
      {renderWall('north', width, [], (f, t) => ({
        pos: [(f + t) / 2, WALL_H / 2 + 0.3, -WALL_T / 2],
        rotY: 0,
        len: t - f,
      }))}
      {renderWall('south', width, southGaps, (f, t) => ({
        pos: [(f + t) / 2, WALL_H / 2 + 0.3, depth + WALL_T / 2],
        rotY: 0,
        len: t - f,
      }))}
      {/* west (x=0) and east (x=width) walls run along z */}
      {renderWall('west', depth, [], (f, t) => ({
        pos: [-WALL_T / 2, WALL_H / 2 + 0.3, (f + t) / 2],
        rotY: Math.PI / 2,
        len: t - f,
      }))}
      {renderWall('east', depth, eastGaps, (f, t) => ({
        pos: [width + WALL_T / 2, WALL_H / 2 + 0.3, (f + t) / 2],
        rotY: Math.PI / 2,
        len: t - f,
      }))}
    </group>
  );
}

// ---------------------------------------------------------------------------
// Gondola shelf unit — instanced merchandise, aisle-facing product side
// ---------------------------------------------------------------------------

const SHELF_ROWS = [0.42, 0.86, 1.3]; // product-row heights
const PRODUCTS_PER_ROW = 7;

function ShelfUnit({
  x, z, rotationY, productIds,
}: {
  x: number; z: number; rotationY: number;
  productIds: string[];
}) {
  const L = SHELF_LENGTH;
  const D = SHELF_DEPTH;
  const H = SHELF_HEIGHT;
  const frameMat = <meshStandardMaterial color="#8d99ae" roughness={0.5} metalness={0.35} />;
  const boardMat = <meshStandardMaterial color="#e8e4da" roughness={0.7} />;
  const kickMat = <meshStandardMaterial color="#2f3b52" roughness={0.6} />;

  // Instance transforms for product boxes: row × column grid on the +Z face.
  const products = useMemo(() => {
    const items: { id: string; pos: [number, number, number]; color: string; w: number; h: number }[] = [];
    const ids = productIds.slice(0, SHELF_ROWS.length * PRODUCTS_PER_ROW);
    ids.forEach((pid, i) => {
      const row = Math.floor(i / PRODUCTS_PER_ROW);
      const col = i % PRODUCTS_PER_ROW;
      const jitter = ((i * 37) % 10) / 10 - 0.5; // ±0.05 deterministic jitter
      items.push({
        id: pid,
        pos: [
          -L / 2 + 0.35 + (col / (PRODUCTS_PER_ROW - 1)) * (L - 0.7) + jitter * 0.1,
          SHELF_ROWS[row] + 0.17,
          D / 2 - 0.28,
        ],
        color: productColor(pid),
        w: 0.16 + ((i * 13) % 5) * 0.012,
        h: 0.3 + ((i * 7) % 4) * 0.02,
      });
    });
    return items;
  }, [productIds, L, D]);

  return (
    <group position={[x, 0, z]} rotation={[0, rotationY, 0]}>
      {/* kick plate */}
      <mesh position={[0, 0.07, 0]} castShadow>
        <boxGeometry args={[L, 0.14, D]} />
        {kickMat}
      </mesh>
      {/* side panels */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[(s * (L - 0.06)) / 2, H / 2 + 0.05, 0]} castShadow>
          <boxGeometry args={[0.06, H, D]} />
          {frameMat}
        </mesh>
      ))}
      {/* back panel */}
      <mesh position={[0, H / 2 + 0.05, -D / 2 + 0.03]}>
        <boxGeometry args={[L - 0.06, H, 0.05]} />
        {boardMat}
      </mesh>
      {/* shelf boards + price rails */}
      {SHELF_ROWS.map((y, r) => (
        <group key={r}>
          <mesh position={[0, y, 0]} castShadow>
            <boxGeometry args={[L - 0.1, 0.05, D - 0.04]} />
            {boardMat}
          </mesh>
          {/* price rail on the aisle face */}
          <mesh position={[0, y - 0.1, D / 2 + 0.005]}>
            <boxGeometry args={[L - 0.1, 0.07, 0.02]} />
            <meshStandardMaterial color="#f1f5f9" roughness={0.5} />
          </mesh>
          <mesh position={[0, y - 0.1, D / 2 + 0.012]}>
            <boxGeometry args={[L - 0.1, 0.025, 0.012]} />
            <meshStandardMaterial color="#2563eb" roughness={0.4} />
          </mesh>
        </group>
      ))}
      {/* canopy top */}
      <mesh position={[0, H + 0.08, 0]} castShadow>
        <boxGeometry args={[L + 0.1, 0.08, D + 0.12]} />
        {boardMat}
      </mesh>
      {/* hanging aisle sign strip */}
      <mesh position={[0, H + 0.42, 0]}>
        <boxGeometry args={[L * 0.6, 0.3, 0.04]} />
        <meshStandardMaterial color="#1e3a8a" roughness={0.5} />
      </mesh>

      {/* instanced product boxes */}
      {products.length > 0 && (
        <Instances limit={products.length} range={products.length} frustumCulled={false}>
          <boxGeometry args={[1, 1, 0.24]} />
          <meshStandardMaterial roughness={0.55} />
          {products.map((p) => (
            <Instance
              key={p.id}
              position={p.pos}
              scale={[p.w, p.h, 1]}
              color={p.color}
            />
          ))}
        </Instances>
      )}
    </group>
  );
}

// ---------------------------------------------------------------------------
// Checkout — counters with conveyor, card reader, bagging platform
// ---------------------------------------------------------------------------

function CheckoutCounters({ layout, presentation = 'overview' }: { layout: StoreLayout; presentation?: 'overview' | 'navigation' }) {
  const nav = presentation === 'navigation';
  const poi = layout.pointsOfInterest.find((p) => p.kind === 'checkout');
  if (!poi) return null;
  const counters = [-7.5, -2.5, 2.5, 7.5];
  return (
    <group>
      {counters.map((dx, i) => (
        <group key={i} position={[poi.position.x + dx, 0, poi.position.y - 2.1]}>
          {/* counter body */}
          <mesh position={[0, 0.5, 0]} castShadow>
            <boxGeometry args={[3.4, 1.0, 1.3]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.35} />
          </mesh>
          {/* kick */}
          <mesh position={[0, 0.05, 0]}>
            <boxGeometry args={[3.4, 0.1, 1.3]} />
            <meshStandardMaterial color="#334155" roughness={0.6} />
          </mesh>
          {/* conveyor belt */}
          <mesh position={[-0.4, 1.03, 0]}>
            <boxGeometry args={[2.2, 0.05, 0.7]} />
            <meshStandardMaterial color="#1e293b" roughness={0.8} />
          </mesh>
          {/* card reader on a pole */}
          <mesh position={[0.9, 1.35, -0.35]}>
            <cylinderGeometry args={[0.025, 0.025, 0.6, 8]} />
            <meshStandardMaterial color="#64748b" metalness={0.4} roughness={0.4} />
          </mesh>
          <mesh position={[0.9, 1.68, -0.35]} rotation={[0.3, 0, 0]}>
            <boxGeometry args={[0.22, 0.16, 0.06]} />
            <meshStandardMaterial color="#0f172a" roughness={0.4} />
          </mesh>
          {/* bagging platform at the far end */}
          <mesh position={[1.85, 0.92, 0]}>
            <boxGeometry args={[0.7, 0.06, 1.1]} />
            <meshStandardMaterial color="#e2e8f0" roughness={0.7} />
          </mesh>
        </group>
      ))}
      {/* queue rails */}
      {[-9.5, -5.5, -1.5, 2.5, 6.5, 10.5].map((dx) => (
        <mesh key={dx} position={[poi.position.x + dx, 0.45, poi.position.y - 4.6]}>
          <boxGeometry args={[0.06, 0.9, 0.06]} />
          <meshStandardMaterial color="#94a3b8" metalness={0.5} roughness={0.4} />
        </mesh>
      ))}
      <GatedHtml
        anchor={[poi.position.x, 3.0, poi.position.y]}
        position={[poi.position.x, 3.0, poi.position.y]}
        center
        distanceFactor={nav ? undefined : 40}
        hideBeyond={nav ? 60 : 130}
        showWithin={nav ? 52 : 115}
        style={{ pointerEvents: 'none' }}
      >
        <div className="rounded-full bg-blue-700 px-3 py-1 text-[10px] font-bold text-white shadow">
          SELF CHECKOUT
        </div>
      </GatedHtml>
    </group>
  );
}

// ---------------------------------------------------------------------------
// Entrance / exit
// ---------------------------------------------------------------------------

function EntranceGate({ layout, presentation = 'overview' }: { layout: StoreLayout; presentation?: 'overview' | 'navigation' }) {
  const nav = presentation === 'navigation';
  const poi = layout.pointsOfInterest.find((p) => p.kind === 'entrance');
  if (!poi) return null;
  const { x, y } = poi.position;
  return (
    <group position={[x, 0, y]}>
      {/* pillars + header beam matching the wall opening */}
      {[-4.6, 4.6].map((dx) => (
        <mesh key={dx} position={[dx, 1.75, 0]} castShadow>
          <boxGeometry args={[0.55, 3.5, 0.55]} />
          <meshStandardMaterial color="#2563eb" roughness={0.4} />
        </mesh>
      ))}
      <mesh position={[0, 3.65, 0]}>
        <boxGeometry args={[9.8, 0.5, 0.7]} />
        <meshStandardMaterial color="#1e3a8a" roughness={0.4} />
      </mesh>
      {/* floor mat */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 1.6]} receiveShadow>
        <planeGeometry args={[8.4, 2.6]} />
        <meshStandardMaterial color="#dbeafe" roughness={1} />
      </mesh>
      <GatedHtml
        anchor={[x, 4.4, y]}
        position={[0, 4.4, 0]}
        center
        distanceFactor={nav ? undefined : 40}
        hideBeyond={nav ? 60 : 130}
        showWithin={nav ? 52 : 115}
        style={{ pointerEvents: 'none' }}
      >
        <div className="rounded-full bg-blue-700 px-3 py-1 text-[10px] font-bold text-white shadow">ENTRANCE</div>
      </GatedHtml>
    </group>
  );
}

function ExitGates({ layout, presentation = 'overview' }: { layout: StoreLayout; presentation?: 'overview' | 'navigation' }) {
  const nav = presentation === 'navigation';
  const poi = layout.pointsOfInterest.find((p) => p.kind === 'exit');
  if (!poi) return null;
  const { x, y } = poi.position;
  return (
    <group position={[x, 0, y]}>
      {[-2.4, 2.4].map((dz) => (
        <mesh key={dz} position={[0, 1.5, dz]} castShadow>
          <boxGeometry args={[0.55, 3, 0.55]} />
          <meshStandardMaterial color="#f59e0b" roughness={0.4} />
        </mesh>
      ))}
      <mesh position={[0, 3.15, 0]}>
        <boxGeometry args={[0.7, 0.4, 5.6]} />
        <meshStandardMaterial color="#b45309" roughness={0.4} />
      </mesh>
      {/* turnstile arms */}
      {[-1.2, 1.2].map((dz) => (
        <mesh key={dz} position={[0, 0.55, dz]} rotation={[0, 0.5, 0]}>
          <boxGeometry args={[0.9, 0.05, 0.08]} />
          <meshStandardMaterial color="#94a3b8" metalness={0.5} roughness={0.4} />
        </mesh>
      ))}
      <GatedHtml
        anchor={[x, 4, y]}
        position={[0, 4, 0]}
        center
        distanceFactor={nav ? undefined : 40}
        hideBeyond={nav ? 60 : 130}
        showWithin={nav ? 52 : 115}
        style={{ pointerEvents: 'none' }}
      >
        <div className="rounded-full bg-amber-600 px-3 py-1 text-[10px] font-bold text-white shadow">EXIT</div>
      </GatedHtml>
    </group>
  );
}

// ---------------------------------------------------------------------------
// Props & decor
// ---------------------------------------------------------------------------

function BasketStacks({ layout }: { layout: StoreLayout }) {
  const entrance = layout.pointsOfInterest.find((p) => p.kind === 'entrance');
  if (!entrance) return null;
  const spots = [
    { x: entrance.position.x - 6.5, y: entrance.position.y + 2.5 },
    { x: entrance.position.x + 6.5, y: entrance.position.y + 2.5 },
    { x: entrance.position.x - 8.5, y: entrance.position.y - 1.5 },
  ];
  return (
    <group>
      {spots.map((s, i) => (
        <group key={i} position={[s.x, 0, s.y]}>
          {/* stack of wire baskets */}
          {[0, 1, 2, 3].map((b) => (
            <mesh key={b} position={[0, 0.09 + b * 0.17, 0]} castShadow>
              <boxGeometry args={[0.62, 0.14, 0.45]} />
              <meshStandardMaterial color="#9aa7b8" metalness={0.45} roughness={0.45} wireframe={false} />
            </mesh>
          ))}
          {/* one basket tilted on top */}
          <mesh position={[0.1, 0.78, 0]} rotation={[0, 0.3, 0.15]}>
            <boxGeometry args={[0.62, 0.14, 0.45]} />
            <meshStandardMaterial color="#7d8ca0" metalness={0.45} roughness={0.45} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function PromoEndcaps({ layout }: { layout: StoreLayout }) {
  const entrance = layout.pointsOfInterest.find((p) => p.kind === 'entrance');
  if (!entrance) return null;
  const spots = [
    { x: entrance.position.x - 11, y: entrance.position.y + 4, color: '#dc2626' },
    { x: entrance.position.x + 11, y: entrance.position.y + 4, color: '#d97706' },
  ];
  return (
    <group>
      {spots.map((s, i) => (
        <group key={i} position={[s.x, 0, s.y]}>
          {/* promo tower */}
          <mesh position={[0, 0.75, 0]} castShadow>
            <boxGeometry args={[1.6, 1.5, 0.8]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.4} />
          </mesh>
          {/* header band */}
          <mesh position={[0, 1.58, 0]}>
            <boxGeometry args={[1.7, 0.22, 0.9]} />
            <meshStandardMaterial color={s.color} roughness={0.4} />
          </mesh>
          {/* impulse items */}
          {[-0.5, 0, 0.5].map((px, j) => (
            <mesh key={j} position={[px, 0.35, 0.42]}>
              <boxGeometry args={[0.3, 0.28, 0.16]} />
              <meshStandardMaterial color={PRODUCT_COLORS[(i * 5 + j * 3) % PRODUCT_COLORS.length]} roughness={0.55} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

function Plants({ layout }: { layout: StoreLayout }) {
  const spots = useMemo(() => {
    const { width, depth } = layout.dimensions;
    return [
      { x: 3, y: 3 }, { x: width - 3, y: 3 }, { x: 3, y: depth - 3 }, { x: width - 3, y: depth - 3 },
      { x: width / 2 - 14, y: 3.5 }, { x: width / 2 + 14, y: depth - 3.5 },
    ];
  }, [layout]);
  return (
    <group>
      {spots.map((s, i) => (
        <group key={i} position={[s.x, 0, s.y]}>
          <mesh position={[0, 0.3, 0]} castShadow>
            <cylinderGeometry args={[0.45, 0.35, 0.6, 10]} />
            <meshStandardMaterial color="#8a6f4d" roughness={0.8} />
          </mesh>
          <mesh position={[0, 1.05, 0]} castShadow>
            <icosahedronGeometry args={[0.55, 1]} />
            <meshStandardMaterial color="#3f9142" roughness={0.7} flatShading />
          </mesh>
          <mesh position={[0.3, 1.4, 0.15]}>
            <icosahedronGeometry args={[0.35, 1]} />
            <meshStandardMaterial color="#2f7a33" roughness={0.7} flatShading />
          </mesh>
        </group>
      ))}
    </group>
  );
}
