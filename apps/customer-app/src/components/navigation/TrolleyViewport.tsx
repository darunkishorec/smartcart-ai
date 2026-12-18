import { Suspense, useMemo, useRef, useSyncExternalStore } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Line } from '@react-three/drei';
import * as THREE from 'three';
import { DEMO_LAYOUT } from '../../data/storeMapLayout';
import { guidance, trolleyLive } from '../../stores/guidance.store';
import { StoreEnvironment } from '../store-map/StoreEnvironment';
import { TrolleyModel } from '../store-map/TrolleyModel';

/**
 * Customer trolley viewport — immersive third-person chase view of the
 * shopper's own trolley inside the same StoreEnvironment the management
 * digital twin renders. The trolley pose is read per-frame from
 * trolleyLive (guidance engine ticks at 10 Hz, no React re-renders).
 */

const TROLLEY_COLOR = '#2563eb';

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
      shadows
      dpr={[1, 1.5]}
      camera={{
        position: [width / 2 - 6, 3.6, depth - 8],
        fov: 50,
        near: 0.3,
        far: 300,
      }}
      gl={{ antialias: true }}
      style={{ background: 'linear-gradient(180deg, #f4f7fb 0%, #e9eef5 100%)' }}
    >
      <color attach="background" args={['#e9eef5']} />
      <fog attach="fog" args={['#e9eef5', 40, 140]} />

      <ambientLight intensity={0.8} />
      <directionalLight
        position={[width * 0.7, depth * 1.6, depth * 0.9]}
        intensity={1.25}
        color="#fff6e8"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-width / 2}
        shadow-camera-right={width / 2}
        shadow-camera-top={depth}
        shadow-camera-bottom={-depth}
        shadow-camera-far={depth * 4}
      />
      <hemisphereLight args={['#ffffff', '#e8e0d2', 0.55]} />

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

      <ChaseCamera />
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
      <TrolleyModel color={TROLLEY_COLOR} />
      {/* soft blob shadow helper is covered by real shadows; add status glow */}
      <pointLight position={[0, 1.6, 0]} intensity={0.6} distance={4} color={TROLLEY_COLOR} />
    </group>
  );
}

/** Damped chase camera — sits behind and above the trolley. */
function ChaseCamera() {
  const look = useRef(new THREE.Vector3(trolleyLive.position.x, 1, trolleyLive.position.y));
  const desired = useRef(new THREE.Vector3());
  useFrame((state, dt) => {
    const { position, heading } = trolleyLive;
    // forward in world (x,z) = (cos h, sin h); camera trails behind it.
    const fx = Math.cos(heading);
    const fz = Math.sin(heading);
    desired.current.set(
      position.x - fx * 5.6,
      3.3,
      position.y - fz * 5.6,
    );
    // slight lateral offset so the trolley isn't dead-center
    desired.current.x += -fz * 0.8;
    desired.current.z += fx * 0.8;

    const cam = state.camera;
    const k = 1 - Math.exp(-dt * 3.2);
    cam.position.lerp(desired.current, k);

    const lookTarget = new THREE.Vector3(
      position.x + fx * 3.4 - fz * 0.5,
      0.9,
      position.y + fz * 3.4 + fx * 0.5,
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
        <meshBasicMaterial color="#f59e0b" transparent opacity={0.85} side={THREE.DoubleSide} />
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
        <meshStandardMaterial color="#f59e0b" emissive="#f59e0b" emissiveIntensity={0.5} />
      </mesh>
    </group>
  );
}
