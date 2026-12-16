import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';

/**
 * Bridge between the R3F canvas (camera + OrbitControls) and DOM overlay
 * controls (zoom / reset / follow). Populated by <CameraRig/> inside the
 * Canvas; consumed by <StoreMapControls/> outside it.
 */
export const cameraRig = {
  controls: null as OrbitControlsImpl | null,
  camera: null as THREE.Camera | null,
  /** Desired look-at target (used by follow-cam; lerped each frame). */
  followTarget: null as THREE.Vector3 | null,
  homePosition: new THREE.Vector3(),
  homeTarget: new THREE.Vector3(),
};

export function rigZoom(factor: number) {
  const { camera, controls } = cameraRig;
  if (!camera || !controls) return;
  const target = controls.target;
  camera.position.sub(target).multiplyScalar(factor).add(target);
  controls.update();
}

export function rigReset() {
  const { camera, controls } = cameraRig;
  if (!camera || !controls) return;
  camera.position.copy(cameraRig.homePosition);
  controls.target.copy(cameraRig.homeTarget);
  cameraRig.followTarget = null;
  controls.update();
}
