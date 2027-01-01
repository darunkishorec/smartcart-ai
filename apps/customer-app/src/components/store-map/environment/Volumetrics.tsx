import { useMemo } from 'react';
import * as THREE from 'three';
import { ceilingFixtures } from './Ceiling';
import { InstancedPart, worldMatrix } from './instancing';
import { lightPoolTexture } from './textures';

/**
 * Fake volumetric lighting — two instanced layers, ~2 draw calls:
 *
 *  1. Additive light-shaft cones under each ceiling fixture (apex at the
 *     lamp, widening to the floor). Very low opacity so they read as
 *     atmospheric depth, not solid geometry.
 *  2. Warm radial "light pools" on the floor under each fixture —
 *     grounds the fixtures and gives the aisle corridors depth.
 *
 * No fog changes, no screen-space passes, no per-frame CPU work.
 */

const CONE_GEO = new THREE.ConeGeometry(1.25, 3.85, 12, 1, true);
const POOL_GEO = new THREE.CircleGeometry(1.45, 24);

const shaftMat = new THREE.MeshBasicMaterial({
  color: '#fff3da',
  transparent: true,
  opacity: 0.045,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
  side: THREE.DoubleSide,
});

const poolMat = new THREE.MeshBasicMaterial({
  map: lightPoolTexture(),
  transparent: true,
  opacity: 0.14,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});

export function Volumetrics({ width, depth }: { width: number; depth: number }) {
  const { shafts, pools } = useMemo(() => {
    const fixtures = ceilingFixtures(width, depth);
    return {
      // cone apex at the fixture (~y 3.95), base near the floor
      shafts: fixtures.map((f) =>
        worldMatrix({ position: [f.x, 1.98, f.z] }),
      ),
      pools: fixtures.map((f) =>
        worldMatrix({ position: [f.x, 0.045, f.z], rotation: [-Math.PI / 2, 0, 0] }),
      ),
    };
  }, [width, depth]);

  return (
    <group>
      <InstancedPart geometry={CONE_GEO} material={shaftMat} matrices={shafts} />
      <InstancedPart geometry={POOL_GEO} material={poolMat} matrices={pools} />
    </group>
  );
}
