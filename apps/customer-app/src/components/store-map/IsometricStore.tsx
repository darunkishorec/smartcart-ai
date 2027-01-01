import { Suspense, useCallback, useEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, Stats } from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { cartSimulation } from '../../services/cartSimulationService';
import { cameraRig } from './cameraRig';
import { fitCameraToBounds, storeSceneBounds } from './cameraFit';
import { EnvironmentRig } from './environment/EnvironmentRig';
import { StoreLights } from './environment/StoreLights';
import { useStoreMapUi } from '../../stores/storeMap.store';
import { StoreEnvironment } from './StoreEnvironment';
import { SmartCartMarker } from './SmartCartMarker';
import { blobShadowTexture } from './environment/textures';
import type { CartSnapshot } from '../../types/storeMap';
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
  const showRoof = useStoreMapUi((s) => s.showRoof);
  const showPerf = useStoreMapUi((s) => s.showPerf);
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
      shadows="soft"
      dpr={[1, 1.75]}
      camera={{
        position: [width * 0.6, depth * 1.1, depth * 1.2],
        fov: 42,
        near: 1,
        far: 800,
      }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      onPointerMissed={() => selectCart(null)}
      style={{ background: 'linear-gradient(180deg, #f8fbff 0%, #eef4fb 100%)' }}
    >
      <color attach="background" args={['#eef4fb']} />
      <fog attach="fog" args={['#eef4fb', 170, 460]} />

      <StoreLights width={width} depth={depth} />
      <EnvironmentRig />

      <Suspense fallback={null}>
        <StoreEnvironment layout={layout} onSectionClick={handleSectionClick} />
        <CartBlobShadows carts={visibleCarts} />
        {visibleCarts.map((c) => (
          <SmartCartMarker key={c.id} cartId={c.id} snapshot={c} />
        ))}
      </Suspense>

      <CameraRig followCartId={followCam ? selectedCartId : null} width={width} depth={depth} roof={showRoof} />
      <OrbitControls
        makeDefault
        enableDamping
        dampingFactor={0.08}
        maxPolarAngle={Math.PI / 2.25}
        minDistance={15}
        maxDistance={260}
        target={[width / 2, 0, depth / 2]}
      />
      {showPerf && <Stats />}
    </Canvas>
  );
}

/**
 * Soft contact shadows under every visible simulated cart — one instanced
 * draw call, matrices rewritten per frame from the live sim positions.
 * The 2048² shadow map's ~2.7 cm texels are too coarse at overview
 * distance; these discs keep carts visually grounded.
 */
const MAX_SHADOW_CARTS = 16;

function CartBlobShadows({ carts }: { carts: CartSnapshot[] }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const tex = useMemo(() => blobShadowTexture(), []);
  const mat4 = useMemo(() => new THREE.Matrix4(), []);
  const quat = useMemo(
    () => new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)),
    [],
  );
  const pos = useMemo(() => new THREE.Vector3(), []);
  const scl = useMemo(() => new THREE.Vector3(1.7, 1.25, 1), []);

  useFrame(() => {
    const im = ref.current;
    if (!im) return;
    let i = 0;
    for (const c of carts) {
      if (i >= MAX_SHADOW_CARTS) break;
      const live = cartSimulation.getCart(c.id);
      if (!live) continue;
      mat4.compose(pos.set(live.position.x, 0.028, live.position.y), quat, scl);
      im.setMatrixAt(i++, mat4);
    }
    im.count = i;
    im.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={ref} args={[undefined, undefined, MAX_SHADOW_CARTS]} frustumCulled={false}>
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial map={tex} transparent depthWrite={false} opacity={0.55} />
    </instancedMesh>
  );
}

/**
 * Registers camera/controls with the DOM-control bridge; fits the whole
 * store into the viewport on mount and on resize (until the user takes
 * over the camera); handles follow-cam.
 */
function CameraRig({
  followCartId,
  width,
  depth,
  roof,
}: {
  followCartId: string | null;
  width: number;
  depth: number;
  roof: boolean;
}) {
  const camera = useThree((s) => s.camera);
  const controls = useThree((s) => s.controls) as OrbitControlsImpl | null;
  const size = useThree((s) => s.size);
  const fitted = useRef(false);
  const interacted = useRef(false);

  const refit = useCallback(() => {
    if (!controls) return;
    const { min, max } = storeSceneBounds(width, depth, 3, roof);
    fitCameraToBounds(camera, min, max, {}, controls);
  }, [camera, controls, width, depth, roof]);

  // Stop auto-fitting once the user grabs the camera.
  useEffect(() => {
    if (!controls) return;
    const mark = () => {
      interacted.current = true;
    };
    controls.addEventListener('start', mark);
    return () => controls.removeEventListener('start', mark);
  }, [controls]);

  // Refit on viewport resize (and roof toggle) while the camera is still
  // at its home pose.
  useEffect(() => {
    if (fitted.current && !interacted.current) refit();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size.width, size.height, roof]);

  useFrame(() => {
    cameraRig.camera = camera;
    cameraRig.controls = controls;
    if (controls && !fitted.current) {
      fitted.current = true;
      refit();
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
