import { memo, useMemo } from 'react';
import { Line } from '@react-three/drei';
import { GatedHtml } from './GatedHtml';
import type { StoreLayout } from '@smartcart/types';
import {
  SHELF_DEPTH,
  SHELF_HEIGHT,
  SHELF_LENGTH,
  aisleSpan,
  shelfPlacement,
} from '@smartcart/layout-engine';

/**
 * Static supermarket environment for the digital twin:
 * floor, perimeter glass, aisle corridors, shelf units with product
 * blocks, checkout counters, entrance/exit gates, plants, section labels.
 */

const PRODUCT_COLORS = ['#60a5fa', '#34d399', '#fbbf24', '#f472b6', '#a78bfa', '#fb923c', '#38bdf8', '#4ade80'];

interface Props {
  layout: StoreLayout;
  onSectionClick: (aisleId: string) => void;
}

export const StoreEnvironment = memo(function StoreEnvironment({ layout, onSectionClick }: Props) {
  const { width, depth } = layout.dimensions;

  return (
    <group>
      {/* Floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[width / 2, 0, depth / 2]} receiveShadow>
        <planeGeometry args={[width, depth]} />
        <meshStandardMaterial color="#eef4fb" roughness={0.9} metalness={0} />
      </mesh>
      {/* Subtle floor grid (4 m) */}
      <FloorGrid width={width} depth={depth} />

      {/* Perimeter glass walls */}
      <PerimeterWalls width={width} depth={depth} />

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
            {/* corridor strip */}
            <mesh
              rotation={[-Math.PI / 2, 0, 0]}
              position={[mid.x, 0.03, mid.y]}
            >
              <planeGeometry args={[horizontal ? a.length : 3.4, horizontal ? 3.4 : a.length]} />
              <meshStandardMaterial color="#e0e9f4" roughness={1} />
            </mesh>
            {/* center dash line */}
            <Line
              points={[
                [span.from.x, 0.06, span.from.y],
                [span.to.x, 0.06, span.to.y],
              ]}
              color="#bfdbfe"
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
              anchor={[mid.x, 0.4, mid.y]}
              position={[mid.x, 0.4, mid.y]}
              center
              distanceFactor={42}
              zIndexRange={[10, 0]}
              style={{ pointerEvents: 'none' }}
            >
              <div className="whitespace-nowrap rounded-full border border-blue-100 bg-white/90 px-2.5 py-1 text-[10px] font-semibold text-slate-600 shadow-sm backdrop-blur">
                {a.name}
                <span className="ml-1.5 font-normal text-slate-400">
                  {shelfCount} shelves · {productCount} items
                </span>
              </div>
            </GatedHtml>
          </group>
        );
      })}

      {/* Shelves with product blocks */}
      {layout.shelves.map((shelf) => {
        const pl = shelfPlacement(layout, shelf.id);
        if (!pl) return null;
        const aisle = layout.aisles.find((x) => x.id === pl.aisleId);
        const rotationY = aisle?.orientation === 'vertical' ? Math.PI / 2 : 0;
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

      <CheckoutCounters layout={layout} />
      <EntranceGate layout={layout} />
      <ExitGates layout={layout} />
      <Plants layout={layout} />
    </group>
  );
});

function PerimeterWalls({ width, depth }: { width: number; depth: number }) {
  const h = 1.4;
  const t = 0.25;
  const mat = <meshStandardMaterial color="#c7d6e8" transparent opacity={0.35} roughness={0.15} metalness={0.1} />;
  return (
    <group>
      <mesh position={[width / 2, h / 2, 0]}><boxGeometry args={[width, h, t]} />{mat}</mesh>
      <mesh position={[width / 2, h / 2, depth]}><boxGeometry args={[width, h, t]} />{mat}</mesh>
      <mesh position={[0, h / 2, depth / 2]}><boxGeometry args={[t, h, depth]} />{mat}</mesh>
      <mesh position={[width, h / 2, depth / 2]}><boxGeometry args={[t, h, depth]} />{mat}</mesh>
      {/* low glass rail on top */}
      <mesh position={[width / 2, h + 0.05, 0]}><boxGeometry args={[width, 0.1, t + 0.1]} /><meshStandardMaterial color="#94a3b8" /></mesh>
      <mesh position={[width / 2, h + 0.05, depth]}><boxGeometry args={[width, 0.1, t + 0.1]} /><meshStandardMaterial color="#94a3b8" /></mesh>
      <mesh position={[0, h + 0.05, depth / 2]}><boxGeometry args={[t + 0.1, 0.1, depth]} /><meshStandardMaterial color="#94a3b8" /></mesh>
      <mesh position={[width, h + 0.05, depth / 2]}><boxGeometry args={[t + 0.1, 0.1, depth]} /><meshStandardMaterial color="#94a3b8" /></mesh>
    </group>
  );
}

function FloorGrid({ width, depth }: { width: number; depth: number }) {
  const { v, h } = useMemo(() => {
    const v: [number, number, number][][] = [];
    const h: [number, number, number][][] = [];
    for (let x = 4; x < width; x += 4) v.push([[x, 0.025, 0], [x, 0.025, depth]]);
    for (let y = 4; y < depth; y += 4) h.push([[0, 0.025, y], [width, 0.025, y]]);
    return { v, h };
  }, [width, depth]);
  return (
    <group>
      <Line segments points={v.flat()} color="#dbe7f5" lineWidth={1} />
      <Line segments points={h.flat()} color="#dbe7f5" lineWidth={1} />
    </group>
  );
}

function ShelfUnit({
  x, z, rotationY, productIds,
}: {
  x: number; z: number; rotationY: number;
  productIds: string[];
}) {
  const shown = productIds.slice(0, 10);
  const cols = 5;
  return (
    <group position={[x, 0, z]} rotation={[0, rotationY, 0]}>
      {/* uprights + boards */}
      <mesh position={[0, SHELF_HEIGHT / 2, 0]} castShadow>
        <boxGeometry args={[SHELF_LENGTH, SHELF_HEIGHT, SHELF_DEPTH]} />
        <meshStandardMaterial color="#dbe4f0" roughness={0.6} />
      </mesh>
      {[0.35, 0.7, 1.0].map((f) => (
        <mesh key={f} position={[0, SHELF_HEIGHT * f, 0]}>
          <boxGeometry args={[SHELF_LENGTH + 0.12, 0.05, SHELF_DEPTH + 0.12]} />
          <meshStandardMaterial color="#c3d0e0" roughness={0.6} />
        </mesh>
      ))}
      {/* product blocks on lower two shelves */}
      {shown.map((pid, i) => {
        const row = i % 2;
        const col = i % cols;
        const along = -SHELF_LENGTH / 2 + 0.4 + col * ((SHELF_LENGTH - 0.8) / (cols - 1));
        const y = row === 0 ? 0.62 : 1.05;
        const color = PRODUCT_COLORS[(i * 3 + shown.length) % PRODUCT_COLORS.length];
        return (
          <mesh key={pid} position={[along, y, 0]} castShadow>
            <boxGeometry args={[0.3, 0.34, SHELF_DEPTH * 0.7]} />
            <meshStandardMaterial color={color} roughness={0.5} />
          </mesh>
        );
      })}
      {/* price rail */}
      <mesh position={[0, 1.32, SHELF_DEPTH / 2 + 0.02]}>
        <boxGeometry args={[SHELF_LENGTH, 0.16, 0.03]} />
        <meshStandardMaterial color="#2563eb" roughness={0.4} />
      </mesh>
    </group>
  );
}

function CheckoutCounters({ layout }: { layout: StoreLayout }) {
  const poi = layout.pointsOfInterest.find((p) => p.kind === 'checkout');
  if (!poi) return null;
  const counters = [-7.5, -2.5, 2.5, 7.5];
  return (
    <group>
      {counters.map((dx, i) => (
        <group key={i} position={[poi.position.x + dx, 0, poi.position.y - 2.1]}>
          <mesh position={[0, 0.55, 0]} castShadow>
            <boxGeometry args={[3.4, 1.1, 1.4]} />
            <meshStandardMaterial color="#ffffff" roughness={0.4} />
          </mesh>
          <mesh position={[0, 1.12, 0]}>
            <boxGeometry args={[3.5, 0.06, 1.5]} />
            <meshStandardMaterial color="#2563eb" roughness={0.3} />
          </mesh>
          {/* bagging end */}
          <mesh position={[1.9, 0.4, 0]}>
            <boxGeometry args={[0.5, 0.8, 1.2]} />
            <meshStandardMaterial color="#e2e8f0" roughness={0.7} />
          </mesh>
        </group>
      ))}
      <GatedHtml
        anchor={[poi.position.x, 2.6, poi.position.y]}
        position={[poi.position.x, 2.6, poi.position.y]}
        center
        distanceFactor={40}
        style={{ pointerEvents: 'none' }}
      >
        <div className="rounded-full bg-blue-600 px-3 py-1 text-[10px] font-bold text-white shadow">
          SELF CHECKOUT
        </div>
      </GatedHtml>
    </group>
  );
}

function EntranceGate({ layout }: { layout: StoreLayout }) {
  const poi = layout.pointsOfInterest.find((p) => p.kind === 'entrance');
  if (!poi) return null;
  const { x, y } = poi.position;
  return (
    <group position={[x, 0, y]}>
      {[-4, 4].map((dx) => (
        <mesh key={dx} position={[dx, 1.5, 0]} castShadow>
          <boxGeometry args={[0.5, 3, 0.5]} />
          <meshStandardMaterial color="#2563eb" roughness={0.4} />
        </mesh>
      ))}
      <mesh position={[0, 3.1, 0]}>
        <boxGeometry args={[8.6, 0.35, 0.6]} />
        <meshStandardMaterial color="#2563eb" roughness={0.4} />
      </mesh>
      {/* floor mat */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 1.4]}>
        <planeGeometry args={[7, 2.4]} />
        <meshStandardMaterial color="#dbeafe" roughness={1} />
      </mesh>
      <GatedHtml
        anchor={[x, 3.9, y]}
        position={[0, 3.9, 0]}
        center
        distanceFactor={40}
        style={{ pointerEvents: 'none' }}
      >
        <div className="rounded-full bg-blue-600 px-3 py-1 text-[10px] font-bold text-white shadow">ENTRANCE</div>
      </GatedHtml>
    </group>
  );
}

function ExitGates({ layout }: { layout: StoreLayout }) {
  const poi = layout.pointsOfInterest.find((p) => p.kind === 'exit');
  if (!poi) return null;
  const { x, y } = poi.position;
  return (
    <group position={[x, 0, y]}>
      {[-2.5, 2.5].map((dz) => (
        <mesh key={dz} position={[0, 1.4, dz]} castShadow>
          <boxGeometry args={[0.5, 2.8, 0.5]} />
          <meshStandardMaterial color="#f59e0b" roughness={0.4} />
        </mesh>
      ))}
      <mesh position={[0, 2.95, 0]}>
        <boxGeometry args={[0.6, 0.3, 6]} />
        <meshStandardMaterial color="#f59e0b" roughness={0.4} />
      </mesh>
      <GatedHtml
        anchor={[x, 4, y]}
        position={[0, 4, 0]}
        center
        distanceFactor={40}
        style={{ pointerEvents: 'none' }}
      >
        <div className="rounded-full bg-amber-500 px-3 py-1 text-[10px] font-bold text-white shadow">EXIT</div>
      </GatedHtml>
    </group>
  );
}

function Plants({ layout }: { layout: StoreLayout }) {
  const spots = useMemo(() => {
    const { width, depth } = layout.dimensions;
    return [
      { x: 3, y: 3 }, { x: width - 3, y: 3 }, { x: 3, y: depth - 3 }, { x: width - 3, y: depth - 3 },
      { x: width / 2 - 10, y: 3.5 }, { x: width / 2 + 10, y: depth - 3.5 },
    ];
  }, [layout]);
  return (
    <group>
      {spots.map((s, i) => (
        <group key={i} position={[s.x, 0, s.y]}>
          <mesh position={[0, 0.3, 0]} castShadow>
            <cylinderGeometry args={[0.45, 0.35, 0.6, 10]} />
            <meshStandardMaterial color="#b45309" roughness={0.8} />
          </mesh>
          <mesh position={[0, 1.05, 0]} castShadow>
            <icosahedronGeometry args={[0.55, 1]} />
            <meshStandardMaterial color="#22c55e" roughness={0.7} flatShading />
          </mesh>
          <mesh position={[0.3, 1.4, 0.15]}>
            <icosahedronGeometry args={[0.35, 1]} />
            <meshStandardMaterial color="#16a34a" roughness={0.7} flatShading />
          </mesh>
        </group>
      ))}
    </group>
  );
}
