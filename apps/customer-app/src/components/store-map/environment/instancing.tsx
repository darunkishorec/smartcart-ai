import { useLayoutEffect, useRef } from 'react';
import * as THREE from 'three';

/**
 * Generic instancing helpers — one InstancedMesh per unique
 * geometry+material pair, matrices/colors baked once per layout.
 */

export interface InstanceTransform {
  position: [number, number, number];
  rotation?: [number, number, number];
  scale?: [number, number, number];
  color?: string;
}

const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _scl = new THREE.Vector3();
const _m = new THREE.Matrix4();

/** Local transform → world matrix under a parent (shelf/counter) matrix. */
export function partMatrix(
  parent: THREE.Matrix4,
  t: InstanceTransform,
): THREE.Matrix4 {
  _pos.set(...t.position);
  _euler.set(...(t.rotation ?? [0, 0, 0]));
  _quat.setFromEuler(_euler);
  _scl.set(...(t.scale ?? [1, 1, 1]));
  return _m.compose(_pos, _quat, _scl).premultiply(parent).clone();
}

/** Plain world-space matrix (no parent). */
export function worldMatrix(t: InstanceTransform): THREE.Matrix4 {
  return partMatrix(new THREE.Matrix4(), t);
}

interface InstancedPartProps {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  /** One matrix per instance. */
  matrices: THREE.Matrix4[];
  /** Optional per-instance colors (requires material.color = white). */
  colors?: (string | THREE.Color)[];
  castShadow?: boolean;
  receiveShadow?: boolean;
}

export function InstancedPart({
  geometry,
  material,
  matrices,
  colors,
  castShadow = false,
  receiveShadow = false,
}: InstancedPartProps) {
  const ref = useRef<THREE.InstancedMesh>(null!);

  useLayoutEffect(() => {
    const m = ref.current;
    matrices.forEach((mat, i) => m.setMatrixAt(i, mat));
    if (colors) {
      colors.forEach((c, i) => m.setColorAt(i, new THREE.Color(c)));
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
  }, [matrices, colors]);

  if (matrices.length === 0) return null;
  return (
    <instancedMesh
      ref={ref}
      args={[geometry, material, matrices.length]}
      frustumCulled={false}
      castShadow={castShadow}
      receiveShadow={receiveShadow}
    />
  );
}

/** Collect matrices for a list of local transforms under each parent. */
export function collectMatrices(
  parents: THREE.Matrix4[],
  makeTransforms: () => InstanceTransform[],
): THREE.Matrix4[] {
  const transforms = makeTransforms();
  const out: THREE.Matrix4[] = [];
  for (const p of parents) {
    for (const t of transforms) out.push(partMatrix(p, t));
  }
  return out;
}

