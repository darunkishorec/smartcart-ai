import { useMemo } from 'react';
import { Canvas } from '@react-three/fiber';
import { Html, Line, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import type { StoreLayout, Vec2 } from '@smartcart/types';
import { SHELF_DEPTH, SHELF_HEIGHT, SHELF_LENGTH, shelfPlacement } from '@smartcart/layout-engine';

interface StoreSceneProps {
  layout: StoreLayout;
  trolleyPos: Vec2;
  route: Vec2[] | null;
  selectedShelfId: string | null;
  highlightedShelfIds: Set<string>;
  onFloorClick: (p: Vec2) => void;
  onShelfClick: (shelfId: string) => void;
}

/**
 * Interactive 3D supermarket — R3F scene shared coordinate system with
 * the layout engine and the 2D editor schematic.
 * World mapping: layout (x, y-meters) → scene (x, z).
 */
export function StoreScene(props: StoreSceneProps) {
  const { layout } = props;
  const { width, depth } = layout.dimensions;

  const routePoints = useMemo(
    () =>
      props.route?.map((p) => new THREE.Vector3(p.x, 0.15, p.y)) ?? [],
    [props.route],
  );

  return (
    <Canvas
      camera={{ position: [width * 0.62, depth * 0.95, depth * 0.85], fov: 45, near: 0.1, far: 500 }}
      dpr={[1, 2]}
      gl={{ antialias: true }}
      style={{ background: 'var(--color-background)' }}
    >
      <color attach="background" args={['#fafaf9']} />
      <fog attach="fog" args={['#fafaf9', 120, 260]} />
      <ambientLight intensity={0.75} />
      <directionalLight position={[30, 50, 20]} intensity={1.1} castShadow />

      <StoreFloor
        width={width}
        depth={depth}
        onFloorClick={props.onFloorClick}
      />
      <Aisles layout={layout} />
      <Shelves
        layout={layout}
        selectedShelfId={props.selectedShelfId}
        highlightedShelfIds={props.highlightedShelfIds}
        onShelfClick={props.onShelfClick}
      />
      <PointsOfInterest layout={layout} />
      <TrolleyMarker pos={props.trolleyPos} />
      {routePoints.length > 1 && (
        <Line points={routePoints} color="#059669" lineWidth={4} dashed={false} />
      )}
      {routePoints.length > 1 && (
        <Line points={routePoints} color="#34d399" lineWidth={1.5} dashed dashSize={0.8} gapSize={0.5} />
      )}

      <OrbitControls
        makeDefault
        enableDamping
        dampingFactor={0.08}
        maxPolarAngle={Math.PI / 2.15}
        minDistance={8}
        maxDistance={140}
        target={[width / 2, 0, depth / 2]}
      />
    </Canvas>
  );
}

function StoreFloor({
  width,
  depth,
  onFloorClick,
}: {
  width: number;
  depth: number;
  onFloorClick: (p: Vec2) => void;
}) {
  return (
    <group>
      {/* Base slab */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[width / 2, 0, depth / 2]}
        receiveShadow
        onPointerDown={(e) => {
          e.stopPropagation();
          onFloorClick({ x: e.point.x, y: e.point.z });
        }}
      >
        <planeGeometry args={[width, depth]} />
        <meshStandardMaterial color="#f5f5f4" roughness={0.95} />
      </mesh>

      <LayoutBounds width={width} depth={depth} />
    </group>
  );
}

function LayoutBounds({ width, depth }: { width: number; depth: number }) {
  const wallColor = '#d6d3d1';
  const t = 0.3;
  const h = 0.6;
  return (
    <group>
      {/* Four walls */}
      <mesh position={[width / 2, h / 2, 0]}><boxGeometry args={[width, h, t]} /><meshStandardMaterial color={wallColor} /></mesh>
      <mesh position={[width / 2, h / 2, depth]}><boxGeometry args={[width, h, t]} /><meshStandardMaterial color={wallColor} /></mesh>
      <mesh position={[0, h / 2, depth / 2]}><boxGeometry args={[t, h, depth]} /><meshStandardMaterial color={wallColor} /></mesh>
      <mesh position={[width, h / 2, depth / 2]}><boxGeometry args={[t, h, depth]} /><meshStandardMaterial color={wallColor} /></mesh>
    </group>
  );
}

function Aisles({ layout }: { layout: StoreLayout }) {
  return (
    <group>
      {layout.aisles.map((a) => {
        const isH = a.orientation === 'horizontal';
        const cx = isH ? 4 + a.length / 2 : a.offset;
        const cz = isH ? a.offset : 4 + a.length / 2;
        return (
          <mesh key={a.id} position={[cx, 0.02, cz]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[isH ? a.length : 3.2, isH ? 3.2 : a.length]} />
            <meshStandardMaterial color="#e7e5e4" roughness={1} />
          </mesh>
        );
      })}
    </group>
  );
}

function shelfWorldPos(layout: StoreLayout, shelfId: string) {
  const shelf = layout.shelves.find((s) => s.id === shelfId);
  const placement = shelfPlacement(layout, shelfId);
  if (!shelf || !placement) return null;
  const aisle = layout.aisles.find((a) => a.id === placement.aisleId);
  return {
    pos: placement.center,
    rotationY: aisle?.orientation === 'vertical' ? Math.PI / 2 : 0,
    size: placement.size,
    aisleName: aisle?.name ?? '',
    shelf,
  };
}

function Shelves({
  layout,
  selectedShelfId,
  highlightedShelfIds,
  onShelfClick,
}: {
  layout: StoreLayout;
  selectedShelfId: string | null;
  highlightedShelfIds: Set<string>;
  onShelfClick: (id: string) => void;
}) {
  return (
    <group>
      {layout.shelves.map((shelf) => {
        const w = shelfWorldPos(layout, shelf.id);
        if (!w) return null;
        const isHighlighted = highlightedShelfIds.has(shelf.id) || selectedShelfId === shelf.id;
        const color = shelf.productIds.length === 0 ? '#d6d3d1' : isHighlighted ? '#059669' : '#78716c';
        return (
          <group key={shelf.id} position={[w.pos.x, 0, w.pos.y]} rotation={[0, w.rotationY, 0]}>
            <mesh
              position={[0, SHELF_HEIGHT / 2, 0]}
              castShadow
              onClick={(e) => {
                e.stopPropagation();
                onShelfClick(shelf.id);
              }}
            >
              <boxGeometry args={[SHELF_LENGTH, SHELF_HEIGHT, SHELF_DEPTH]} />
              <meshStandardMaterial
                color={color}
                roughness={0.7}
                emissive={isHighlighted ? '#059669' : '#000000'}
                emissiveIntensity={isHighlighted ? 0.35 : 0}
              />
            </mesh>
            {/* Two shelf boards for depth cue */}
            <mesh position={[0, SHELF_HEIGHT * 0.66, 0]}>
              <boxGeometry args={[SHELF_LENGTH, 0.06, SHELF_DEPTH + 0.15]} />
              <meshStandardMaterial color={color} roughness={0.7} />
            </mesh>
            <mesh position={[0, SHELF_HEIGHT * 0.33, 0]}>
              <boxGeometry args={[SHELF_LENGTH, 0.06, SHELF_DEPTH + 0.15]} />
              <meshStandardMaterial color={color} roughness={0.7} />
            </mesh>
            {(isHighlighted || selectedShelfId === shelf.id) && (
              <Html position={[0, SHELF_HEIGHT + 0.6, 0]} center distanceFactor={30}>
                <div className="whitespace-nowrap rounded-lg border border-border bg-surface px-2 py-1 text-[11px] font-semibold shadow-card">
                  {w.shelf.label ?? shelf.id} · {shelf.productIds.length} items
                </div>
              </Html>
            )}
          </group>
        );
      })}
    </group>
  );
}

function PointsOfInterest({ layout }: { layout: StoreLayout }) {
  return (
    <group>
      {layout.pointsOfInterest.map((p) => (
        <group key={p.id} position={[p.position.x, 0, p.position.y]}>
          <mesh position={[0, 0.9, 0]}>
            <cylinderGeometry args={[0.35, 0.45, 1.8, 12]} />
            <meshStandardMaterial
              color={p.kind === 'exit' ? '#f59e0b' : p.kind === 'checkout' ? '#059669' : '#0284c7'}
              roughness={0.6}
            />
          </mesh>
          <Html position={[0, 2.4, 0]} center distanceFactor={34}>
            <div className="whitespace-nowrap rounded-lg bg-foreground/85 px-2 py-1 text-[10px] font-medium text-white backdrop-blur">
              {p.name}
            </div>
          </Html>
          <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.8, 1.1, 24]} />
            <meshBasicMaterial color="#f59e0b" transparent opacity={0.5} side={THREE.DoubleSide} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function TrolleyMarker({ pos }: { pos: Vec2 }) {
  return (
    <group position={[pos.x, 0, pos.y]}>
      <mesh position={[0, 0.55, 0]} castShadow>
        <sphereGeometry args={[0.45, 20, 20]} />
        <meshStandardMaterial color="#059669" emissive="#059669" emissiveIntensity={0.4} roughness={0.4} />
      </mesh>
      <mesh position={[0, 1.15, 0]}>
        <cylinderGeometry args={[0.05, 0.05, 0.7, 8]} />
        <meshStandardMaterial color="#1c1917" />
      </mesh>
      <mesh position={[0, 1.55, 0]}>
        <sphereGeometry args={[0.14, 12, 12]} />
        <meshStandardMaterial color="#ffffff" emissive="#ffffff" emissiveIntensity={0.5} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <ringGeometry args={[0.7, 0.95, 28]} />
        <meshBasicMaterial color="#059669" transparent opacity={0.55} side={THREE.DoubleSide} />
      </mesh>
      <Html position={[0, 2.3, 0]} center distanceFactor={30}>
        <div className="whitespace-nowrap rounded-lg bg-primary px-2 py-1 text-[10px] font-bold text-primary-foreground shadow-card">
          Your trolley
        </div>
      </Html>
    </group>
  );
}
