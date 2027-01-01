import { Suspense, useMemo, useRef, useSyncExternalStore } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Line } from '@react-three/drei';
import * as THREE from 'three';
import { DEMO_LAYOUT } from '../../data/storeMapLayout';
import { guidance, trolleyLive } from '../../stores/guidance.store';
import { StoreEnvironment } from '../store-map/StoreEnvironment';
import { TrolleyModel } from '../store-map/TrolleyModel';
import { EnvironmentRig } from '../store-map/environment/EnvironmentRig';
import { StoreLights } from '../store-map/environment/StoreLights';
import { blobShadowTexture } from '../store-map/environment/textures';

/**
 * Customer trolley viewport — immersive third-person chase view of the
 * shopper's own trolley inside the same StoreEnvironment the management
 * digital twin renders. The trolley pose is read per-frame from
 * trolleyLive (guidance engine ticks at 10 Hz, no React re-renders).
 */

const TROLLEY_COLOR = '#2563eb';

const blobTex = typeof document !== 'undefined' ? blobShadowTexture() : null;

export function TrolleyViewport() {
  const snap = useSyncExternalStore(guidance.subscribe, guidance.getSnapshot);

  const { width, depth } = DEMO_LAYOUT.dimensions;

  const routePoints = useMemo(
    () =>
      snap.route && snap.route.length > 1
        ? snap.route.map((p) => new THREE.Vector3(p.x, 0.12, p.y))
        : null,
    [snap.route],
  );

  return (
    <Canvas
      shadows="soft"
      dpr={[1, 1.5]}
      camera={{
        position: [width / 2 - 6, 3.6, depth - 8],
        fov: 50,
        near: 0.3,
        far: 240,
      }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      style={{ background: 'linear-gradient(180deg, #f4f7fb 0%, #e9eef5 100%)' }}
    >
      <color attach="background" args={['#e9eef5']} />
      <fog attach="fog" args={['#e9eef5', 55, 200]} />

      <StoreLights width={width} depth={depth} />
      <EnvironmentRig />

      <Suspense fallback={null}>
        {/* Environment is static — no section clicks in guidance mode. */}
        <StoreEnvironment
          layout={DEMO_LAYOUT}
          onSectionClick={() => {}}
          presentation="navigation"
        />
        <CustomerTrolley />
        {routePoints && (
          <Line
            points={routePoints}
            color="#2563eb"
            lineWidth={4}
            transparent
            opacity={0.9}
          />
        )}
        {snap.destination && snap.status === 'guiding' && (
          <DestinationBeacon pos={snap.destination.anchor} />
        )}
      </Suspense>

      <ChaseCamera width={width} depth={depth} />
    </Canvas>
  );
}

/** The shopper's trolley — pose read live each frame. */
function CustomerTrolley() {
  const ref = useRef<THREE.Group>(null);
  useFrame(() => {
    const g = ref.current;
    if (!g) return;
    g.position.set(trolleyLive.position.x, 0, trolleyLive.position.y);
    const target = Math.atan2(Math.cos(trolleyLive.heading), Math.sin(trolleyLive.heading));
    let diff = target - g.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    g.rotation.y += diff * 0.2;
  });
  return (
    <group ref={ref}>
      {/* soft contact shadow — grounds the trolley between shadow refreshes */}
      {blobTex && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
          <planeGeometry args={[1.5, 1.1]} />
          <meshBasicMaterial map={blobTex} transparent depthWrite={false} />
        </mesh>
      )}
      <TrolleyModel color={TROLLEY_COLOR} />
      {/* soft blob shadow helper is covered by real shadows; add status glow */}
      <pointLight position={[0, 1.6, 0]} intensity={0.6} distance={4} color={TROLLEY_COLOR} />
    </group>
  );
}

/** Distance from (px,pz) along (dx,dz) to the interior bounds, or Infinity. */
function rayToBounds(
  px: number, pz: number, dx: number, dz: number,
  minX: number, maxX: number, minZ: number, maxZ: number,
): number {
  let t = Infinity;
  if (dx > 1e-6) t = Math.min(t, (maxX - px) / dx);
  else if (dx < -1e-6) t = Math.min(t, (minX - px) / dx);
  if (dz > 1e-6) t = Math.min(t, (maxZ - pz) / dz);
  else if (dz < -1e-6) t = Math.min(t, (minZ - pz) / dz);
  return Math.max(t, 0);
}

/**
 * Damped chase camera — trails behind and above the trolley. The follow
 * distance shrinks and the camera rises when the trolley is close to a
 * wall, so the camera never leaves the store through the glass perimeter
 * and the trolley stays fully in frame.
 */
function ChaseCamera({ width, depth }: { width: number; depth: number }) {
  const look = useRef(new THREE.Vector3(trolleyLive.position.x, 1, trolleyLive.position.y));
  const desired = useRef(new THREE.Vector3());
  // Interior bounds inset past the glass walls.
  const minX = 1.4;
  const maxX = width - 1.4;
  const minZ = 1.4;
  const maxZ = depth - 1.4;

  useFrame((state, dt) => {
    const { position, heading } = trolleyLive;
    // forward in world (x,z) = (cos h, sin h); camera trails behind it.
    const fx = Math.cos(heading);
    const fz = Math.sin(heading);

    // Clearance directly behind the trolley.
    const behind = rayToBounds(position.x, position.y, -fx, -fz, minX, maxX, minZ, maxZ);

    // Camera direction from trolley → camera. Normally straight back
    // (-forward); when the trolley is close to a wall, swing diagonally
    // toward whichever side has more room so the camera stays inside.
    let cdx = -fx;
    let cdz = -fz;
    if (behind < 4.4) {
      const swing = Math.min(1, (4.4 - behind) / 4.4);
      // Perpendiculars: left = (-fz, fx), right = (fz, -fx).
      const leftClear = rayToBounds(position.x, position.y, -fz, fx, minX, maxX, minZ, maxZ);
      const rightClear = rayToBounds(position.x, position.y, fz, -fx, minX, maxX, minZ, maxZ);
      const side = leftClear >= rightClear ? 1 : -1;
      const px = -fz * side;
      const pz = fx * side;
      const w = swing * 0.85;
      cdx = -fx * (1 - w) + px * w;
      cdz = -fz * (1 - w) + pz * w;
    }
    const dirLen = Math.hypot(cdx, cdz) || 1;
    cdx /= dirLen;
    cdz /= dirLen;

    // Follow distance along that direction, clamped to stay inside.
    const room = rayToBounds(position.x, position.y, cdx, cdz, minX, maxX, minZ, maxZ);
    const dist = Math.min(6.2, Math.max(2.9, room * 0.8));
    // Rise as the camera is forced closer so shelves don't fill the frame —
    // but stay below the ceiling slab (CEILING_Y = 4.15) so the roof never
    // occludes the trolley.
    const height = Math.min(3.85, 3.5 + (6.2 - dist) * 0.55);

    desired.current.set(
      position.x + cdx * dist,
      height,
      position.y + cdz * dist,
    );
    // Safety clamp — never let the camera leave the store interior.
    desired.current.x = Math.min(maxX, Math.max(minX, desired.current.x));
    desired.current.z = Math.min(maxZ, Math.max(minZ, desired.current.z));
    desired.current.y = Math.min(3.85, Math.max(2.0, desired.current.y));

    const cam = state.camera;
    const k = 1 - Math.exp(-dt * 3.0);
    cam.position.lerp(desired.current, k);

    // Aim between the trolley and the direction of travel — short lead
    // when the camera is pulled in close keeps the trolley fully visible.
    const lead = dist < 4.4 ? 1.4 : 2.6;
    const lookTarget = new THREE.Vector3(
      position.x + fx * lead - fz * 0.4,
      0.95,
      position.y + fz * lead + fx * 0.4,
    );
    look.current.lerp(lookTarget, k);
    cam.lookAt(look.current);
  });
  return null;
}

/** Pulsing beacon at the destination shelf anchor. */
function DestinationBeacon({ pos }: { pos: { x: number; y: number } }) {
  const ring = useRef<THREE.Mesh>(null);
  const beam = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (ring.current) {
      const s = 1 + Math.sin(t * 3.2) * 0.15;
      ring.current.scale.setScalar(s);
    }
    if (beam.current) {
      (beam.current.material as THREE.MeshBasicMaterial).opacity =
        0.1 + Math.sin(t * 3.2) * 0.05;
    }
  });
  return (
    <group position={[pos.x, 0, pos.y]}>
      <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.06, 0]}>
        <ringGeometry args={[0.8, 1.05, 32]} />
        <meshStandardMaterial
          color="#f59e0b"
          emissive="#f59e0b"
          emissiveIntensity={0.9}
          transparent
          opacity={0.9}
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh ref={beam} position={[0, 1.6, 0]}>
        <cylinderGeometry args={[0.35, 0.5, 3.2, 16, 1, true]} />
        <meshBasicMaterial
          color="#f59e0b"
          transparent
          opacity={0.12}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
      {/* floating destination pin */}
      <mesh position={[0, 3.4, 0]}>
        <coneGeometry args={[0.28, 0.6, 4]} />
        <meshStandardMaterial color="#f59e0b" emissive="#f59e0b" emissiveIntensity={0.9} />
      </mesh>
      {/* soft glow so the beacon reads at distance */}
      <pointLight position={[0, 2.4, 0]} intensity={1.4} distance={7} color="#f59e0b" />
    </group>
  );
}
