import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';

/**
 * Camera fitting helpers for the supermarket scenes.
 *
 * `fitCameraToBounds` positions a perspective camera along a fixed
 * view direction at the smallest distance where every corner of a
 * world-space bounding box projects inside the viewport (with a
 * safety margin). Solved by bisection — ~24 projection passes, run
 * once per resize, never per frame.
 */

export interface CameraFitOptions {
  /** Point the camera looks at (store center by default). */
  target?: THREE.Vector3;
  /** Unit-ish direction from target toward the camera. */
  direction?: THREE.Vector3;
  /** Vertical fov in degrees (defaults to the camera's own fov). */
  fov?: number;
  /** NDC safety margin — 0.08 keeps ~8% of frame as padding. */
  margin?: number;
}

const _corner = new THREE.Vector3();
const _ndc = new THREE.Vector3();

/** True when all 8 bbox corners project inside the viewport margin. */
function fits(
  camera: THREE.PerspectiveCamera,
  target: THREE.Vector3,
  direction: THREE.Vector3,
  distance: number,
  min: THREE.Vector3,
  max: THREE.Vector3,
  margin: number,
): boolean {
  camera.position.copy(target).addScaledVector(direction, distance);
  camera.lookAt(target);
  camera.updateMatrixWorld(true);

  for (let i = 0; i < 8; i++) {
    _corner.set(
      i & 1 ? max.x : min.x,
      i & 2 ? max.y : min.y,
      i & 4 ? max.z : min.z,
    );
    _ndc.copy(_corner).project(camera);
    // Behind-camera points project with w < 0 — reject outright.
    if (_ndc.z > 1 || Math.abs(_ndc.x) > 1 - margin || Math.abs(_ndc.y) > 1 - margin) {
      return false;
    }
  }
  return true;
}

/**
 * Move `camera` (and optionally OrbitControls) so the box `min..max`
 * fits the current viewport. Returns the fitted distance.
 */
export function fitCameraToBounds(
  camera: THREE.Camera,
  min: THREE.Vector3,
  max: THREE.Vector3,
  opts: CameraFitOptions = {},
  controls?: OrbitControlsImpl | null,
): number {
  const persp = camera as THREE.PerspectiveCamera;
  const target = opts.target ?? new THREE.Vector3(
    (min.x + max.x) / 2,
    0,
    (min.z + max.z) / 2,
  );
  // ~43° elevation — low enough to read wall headers and shelf signage,
  // high enough to keep the whole footprint in frame.
  const direction = (opts.direction ?? new THREE.Vector3(0.55, 0.9, 0.78)).clone().normalize();
  const margin = opts.margin ?? 0.08;
  const aspectBackup = persp.aspect;

  // Temporarily force the camera's real aspect so projection is exact.
  persp.updateMatrixWorld(true);

  let lo = 1;
  let hi = 1200;
  // Ensure hi actually doesn't fit, then bisect.
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (fits(persp, target, direction, mid, min, max, margin)) hi = mid;
    else lo = mid;
  }

  // hi is the smallest fitting distance found; add 2% headroom.
  const distance = hi * 1.02;
  persp.position.copy(target).addScaledVector(direction, distance);
  persp.lookAt(target);
  persp.updateMatrixWorld(true);

  if (controls) {
    controls.target.copy(target);
    controls.update();
  }
  persp.aspect = aspectBackup;
  return distance;
}

/**
 * World-space bounds of the store scene incl. label/beacon headroom.
 * `roof` raises the top bound to include the ceiling slab; without it the
 * fit targets the interior volume (shelves + signs ≈ 3.4 m) so the store
 * fills the frame in open-roof mode.
 */
export function storeSceneBounds(
  width: number,
  depth: number,
  pad = 3,
  roof = false,
): { min: THREE.Vector3; max: THREE.Vector3 } {
  return {
    min: new THREE.Vector3(-pad, 0, -pad),
    max: new THREE.Vector3(width + pad, roof ? 5.2 : 3.4, depth + pad),
  };
}
