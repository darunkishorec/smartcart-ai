import { memo, useMemo, type ReactNode } from 'react';
import { Line, MeshReflectorMaterial } from '@react-three/drei';
import * as THREE from 'three';
import { GatedHtml } from './GatedHtml';
import type { StoreLayout, Vec2 } from '@smartcart/types';
import { aisleSpan, shelfPlacement } from '@smartcart/layout-engine';
import { ShelfInstances, type ShelfVisual } from './environment/ShelfInstances';
import { CheckoutCounters } from './environment/CheckoutCounters';
import { Wayfinding } from './environment/Wayfinding';
import { Volumetrics } from './environment/Volumetrics';
import { useStoreMapUi } from '../../stores/storeMap.store';
import { EntranceGate, ExitGates } from './environment/Gates';
import { BasketStacks, PromoEndcaps, Plants } from './environment/Props';
import { Ceiling } from './environment/Ceiling';
import { MATS } from './environment/materials';
import { productColor } from './environment/palette';
import { floorTexture } from './environment/textures';

/**
 * Static supermarket environment for the digital twin:
 * tiled floor, framed glass perimeter + skirting, aisle corridors,
 * gondola/refrigerated shelf units with instanced merchandise,
 * detailed checkout counters, entrance/exit gates, basket stacks,
 * promo end-caps, plants, suspended ceiling with light fixtures,
 * section labels.
 *
 * Visuals only — the walkable grid, A* routing and cart simulation in
 * cartSimulationService are untouched.
 */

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

/** Aisles whose shelving reads as refrigerated display cases. */
const FRIDGE_AISLES = new Set(['sec-dairy', 'sec-frozen', 'sec-meat']);

export const StoreEnvironment = memo(function StoreEnvironment({
  layout,
  onSectionClick,
  presentation = 'overview',
}: Props) {
  const { width, depth } = layout.dimensions;
  const nav = presentation === 'navigation';
  // Open-roof cutaway: the overview twin hides the ceiling slab unless the
  // user opts in; the chase-cam viewport always keeps it (camera stays
  // below the ceiling plane — see TrolleyViewport ChaseCamera).
  const showRoof = useStoreMapUi((s) => s.showRoof);
  const roofVisible = nav || showRoof;

  // Resolve every shelf to a render descriptor once — GPU-instanced.
  const shelfVisuals = useMemo<ShelfVisual[]>(() => {
    const out: ShelfVisual[] = [];
    for (const shelf of layout.shelves) {
      const pl = shelfPlacement(layout, shelf.id);
      if (!pl) continue;
      const aisle = layout.aisles.find((x) => x.id === pl.aisleId);
      if (!aisle) continue;
      // Rotate so local +Z (product face) points at the aisle centerline.
      const aisleCenter: Vec2 =
        aisle.orientation === 'horizontal'
          ? { x: pl.center.x, y: aisle.offset }
          : { x: aisle.offset, y: pl.center.y };
      const rotationY = Math.atan2(
        aisleCenter.x - pl.center.x,
        aisleCenter.y - pl.center.y,
      );
      out.push({
        x: pl.center.x,
        z: pl.center.y,
        rotationY,
        variant: FRIDGE_AISLES.has(aisle.id) ? 'fridge' : 'gondola',
        accent: productColor(aisle.id),
        productIds: shelf.productIds,
        aisleId: aisle.id,
      });
    }
    return out;
  }, [layout]);

  return (
    <group>
      <Floor width={width} depth={depth} />
      <PerimeterWalls layout={layout} />
      {roofVisible && <Ceiling width={width} depth={depth} />}
      <Volumetrics width={width} depth={depth} />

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
                      [span.to.x, 0.05, span.from.y - 1.7],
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
                      [span.to.x, 0.05, span.from.y + 1.7],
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

      {/* Gondola / refrigerated shelves — fully GPU-instanced */}
      <ShelfInstances shelves={shelfVisuals} />

      <CheckoutCounters layout={layout} presentation={presentation} />
      <EntranceGate layout={layout} presentation={presentation} />
      <ExitGates layout={layout} presentation={presentation} />
      <BasketStacks layout={layout} />
      <PromoEndcaps layout={layout} />
      <Plants layout={layout} />
      <Wayfinding layout={layout} />
      {!nav && <SectionHighlight shelfVisuals={shelfVisuals} />}
    </group>
  );
});

// ---------------------------------------------------------------------------
// Section highlight — translucent emissive shell over shelves of the
// selected aisle (overview view only).
// ---------------------------------------------------------------------------

const HL_W = 2.75;
const HL_H = 2.3;
const HL_D = 1.25;
const HL_EDGE_GEO = new THREE.EdgesGeometry(new THREE.BoxGeometry(HL_W, HL_H, HL_D));

function SectionHighlight({ shelfVisuals }: { shelfVisuals: ShelfVisual[] }) {
  const selected = useStoreMapUi((s) => s.selectedSectionId);
  if (!selected) return null;
  const targets = shelfVisuals.filter((s) => s.aisleId === selected);
  if (targets.length === 0) return null;
  return (
    <group>
      {targets.map((s, i) => (
        <group key={i} position={[s.x, 0, s.z]} rotation={[0, s.rotationY, 0]}>
          <mesh position={[0, HL_H / 2 - 0.05, 0]}>
            <boxGeometry args={[HL_W, HL_H, HL_D]} />
            <meshBasicMaterial
              color="#2563eb"
              transparent
              opacity={0.1}
              depthWrite={false}
            />
          </mesh>
          <lineSegments geometry={HL_EDGE_GEO} position={[0, HL_H / 2 - 0.05, 0]}>
            <lineBasicMaterial color="#60a5fa" transparent opacity={0.85} />
          </lineSegments>
        </group>
      ))}
    </group>
  );
}

// ---------------------------------------------------------------------------
// Floor — procedural porcelain tile texture (environment/textures.ts)
// ---------------------------------------------------------------------------

function Floor({ width, depth }: { width: number; depth: number }) {
  const texture = useMemo(() => {
    const t = floorTexture();
    // texture covers 2×2 m → repeat over the full store
    t.repeat.set(width / 2, depth / 2);
    return t;
  }, [width, depth]);
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[width / 2, 0, depth / 2]} receiveShadow>
      <planeGeometry args={[width, depth]} />
      {/* Semi-polished porcelain: blurred planar reflection at 512²,
          low mirror strength — reads as floor sheen, not a mirror. */}
      <MeshReflectorMaterial
        map={texture}
        blur={[220, 50]}
        resolution={512}
        mixBlur={0.85}
        mixStrength={1.6}
        mirror={0.38}
        depthScale={0.35}
        minDepthThreshold={0.4}
        maxDepthThreshold={1.4}
        color="#d9d4c9"
        metalness={0.06}
        roughness={0.6}
        envMapIntensity={0.55}
      />
    </mesh>
  );
}

// ---------------------------------------------------------------------------
// Perimeter — framed glass walls with header band and POI openings,
// plus interior skirting boards at the floor line.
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
    <meshPhysicalMaterial
      color="#c3d9ec"
      transparent
      opacity={0.16}
      roughness={0.05}
      metalness={0.1}
      clearcoat={0.6}
      clearcoatRoughness={0.15}
      envMapIntensity={1.6}
      side={THREE.DoubleSide}
      depthWrite={false}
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

      {/* skirting boards — interior floor-line trim on all four walls.
          Runs full length; across doorways it reads as a threshold strip. */}
      <mesh position={[width / 2, 0.06, 0.04]} material={MATS.skirting} receiveShadow>
        <boxGeometry args={[width, 0.12, 0.07]} />
      </mesh>
      <mesh position={[width / 2, 0.06, depth - 0.04]} material={MATS.skirting} receiveShadow>
        <boxGeometry args={[width, 0.12, 0.07]} />
      </mesh>
      <mesh position={[0.04, 0.06, depth / 2]} material={MATS.skirting} receiveShadow>
        <boxGeometry args={[0.07, 0.12, depth]} />
      </mesh>
      <mesh position={[width - 0.04, 0.06, depth / 2]} material={MATS.skirting} receiveShadow>
        <boxGeometry args={[0.07, 0.12, depth]} />
      </mesh>
    </group>
  );
}
