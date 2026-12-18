import { Suspense, useCallback, useMemo, useRef, useSyncExternalStore } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { cartSimulation } from '../../services/cartSimulationService';
import { cameraRig } from './cameraRig';
import { useStoreMapUi } from '../../stores/storeMap.store';
import { StoreEnvironment } from './StoreEnvironment';
import { SmartCartMarker } from './SmartCartMarker';
import type { CartStatusFilter } from '../../types/storeMap';

/**
 * Isometric 3D digital-twin viewport. The simulation engine mutates cart
 * positions on a 100 ms tick; markers read them per animation frame.
 * React re-renders only on ~4 Hz snapshots (spawn/despawn/status changes).
 */

const FILTER_STATUSES: Record<CartStatusFilter, Set<string>> = {
  all: new Set(['entering', 'moving', 'shopping', 'paused', 'checkout', 'exiting']),
  shopping: new Set(['shopping', 'paused']),
  moving: new Set(['moving', 'entering', 'exiting']),
  checkout: new Set(['checkout']),
};

export function IsometricStore() {
  const snap = useSyncExternalStore(cartSimulation.subscribe, cartSimulation.getSnapshot);
  const filter = useStoreMapUi((s) => s.filter);
  const showCarts = useStoreMapUi((s) => s.showCarts);
  const selectedCartId = useStoreMapUi((s) => s.selectedCartId);
  const selectCart = useStoreMapUi((s) => s.selectCart);
  const followCam = useStoreMapUi((s) => s.followCam);
  // Stable callback so the memoized StoreEnvironment doesn't re-render on
  // every 4 Hz cart snapshot.
  const handleSectionClick = useCallback(
    (aisleId: string) => useStoreMapUi.getState().selectSection(aisleId),
    [],
  );

  const layout = cartSimulation.layout;
  const { width, depth } = layout.dimensions;

  const visibleCarts = useMemo(
    () =>
      snap.carts.filter(
        (c) => showCarts && FILTER_STATUSES[filter].has(c.status),
      ),
    [snap.carts, filter, showCarts],
  );

  return (
    <Canvas
      shadows
      dpr={[1, 1.75]}
      camera={{
        position: [width * 0.78, depth * 1.35, depth * 1.5],
        fov: 42,
        near: 0.5,
        far: 400,
      }}
      gl={{ antialias: true }}
      onPointerMissed={() => selectCart(null)}
      style={{ background: 'linear-gradient(180deg, #f8fbff 0%, #eef4fb 100%)' }}
    >
      <color attach="background" args={['#eef4fb']} />
      <fog attach="fog" args={['#eef4fb', 140, 320]} />

      <ambientLight intensity={0.75} />
      <directionalLight
        position={[width * 0.7, depth * 1.6, depth * 0.9]}
        intensity={1.3}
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
        <StoreEnvironment layout={layout} onSectionClick={handleSectionClick} />
        {visibleCarts.map((c) => (
          <SmartCartMarker key={c.id} cartId={c.id} snapshot={c} />
        ))}
      </Suspense>

      <CameraRig followCartId={followCam ? selectedCartId : null} />
      <OrbitControls
        makeDefault
        enableDamping
        dampingFactor={0.08}
        maxPolarAngle={Math.PI / 2.25}
        minDistance={12}
        maxDistance={180}
        target={[width / 2, 0, depth / 2]}
      />
    </Canvas>
  );
}

/** Registers camera/controls with the DOM-control bridge; handles follow-cam. */
function CameraRig({ followCartId }: { followCartId: string | null }) {
  const camera = useThree((s) => s.camera);
  const controls = useThree((s) => s.controls) as OrbitControlsImpl | null;
  const homeCaptured = useRef(false);

  useFrame(() => {
    cameraRig.camera = camera;
    cameraRig.controls = controls;
    if (controls && !homeCaptured.current) {
      homeCaptured.current = true;
      cameraRig.homePosition.copy(camera.position);
      cameraRig.homeTarget.copy(controls.target);
    }
    if (!controls) return;
    if (followCartId) {
      const live = cartSimulation.getCart(followCartId);
      if (live) {
        const target = new THREE.Vector3(live.position.x, 0, live.position.y);
        controls.target.lerp(target, 0.12);
      }
    }
    controls.update();
  });

  return null;
}
