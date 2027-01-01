import { useMemo } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Realistic smart shopping trolley — shared by the digital-twin cart
 * markers (management view) and the customer's own trolley in the
 * navigation UI. Faces local +Z (direction of travel).
 *
 * Geometry is baked once per accent color and merged into one buffer
 * per material (6 draw calls per trolley instead of ~40) — 12 simulated
 * carts drop from ~480 draw calls to ~72.
 */

interface Props {
  /** Accent/status color — applied to grip, display bezel and badge. */
  color?: string;
  /** Show the trolley's status display screen. */
  showDisplay?: boolean;
}

type MatKey = 'frame' | 'wire' | 'plastic' | 'wheel' | 'accent' | 'screen';

const W = 0.62; // basket width  (x)
const D = 0.98; // basket depth  (z, front = +Z)
const BASKET_BOTTOM = 0.34;
const BASKET_TOP = 0.98;
const HANDLE_Y = 1.06;

const _p = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _s = new THREE.Vector3(1, 1, 1);

function mat4(x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): THREE.Matrix4 {
  _p.set(x, y, z);
  _e.set(rx, ry, rz);
  _q.setFromEuler(_e);
  return new THREE.Matrix4().compose(_p, _q, _s);
}

interface Part {
  geometry: THREE.BufferGeometry;
  matrix: THREE.Matrix4;
  mat: MatKey;
}

function buildParts(showDisplay: boolean): Part[] {
  const parts: Part[] = [];
  const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
  const cyl = (rt: number, rb: number, h: number, seg = 10) => new THREE.CylinderGeometry(rt, rb, h, seg);
  const sph = (r: number) => new THREE.SphereGeometry(r, 8, 8);

  const basketH = BASKET_TOP - BASKET_BOTTOM;
  const basketZ = D / 2 - 0.42;
  const wheelZ = D / 2 - 0.08;

  // ---- wheels / casters ----
  const casterPositions: [number, number][] = [
    [-W / 2 + 0.06, -wheelZ + 0.1],
    [W / 2 - 0.06, -wheelZ + 0.1],
    [-W / 2 + 0.06, wheelZ],
    [W / 2 - 0.06, wheelZ],
  ];
  for (const [wx, wz] of casterPositions) {
    parts.push({ geometry: cyl(0.085, 0.085, 0.05, 14), matrix: mat4(wx, 0.085, wz, 0, 0, Math.PI / 2), mat: 'wheel' });
    parts.push({ geometry: box(0.05, 0.07, 0.09), matrix: mat4(wx, 0.03, wz), mat: 'frame' });
  }

  // ---- undercarriage frame ----
  for (const x of [-W / 2 + 0.05, W / 2 - 0.05]) {
    parts.push({ geometry: box(0.045, 0.05, 0.85), matrix: mat4(x, 0.24, basketZ - 0.05), mat: 'frame' });
  }
  for (const z of [basketZ - 0.42, basketZ + 0.3, -wheelZ]) {
    parts.push({ geometry: box(W - 0.08, 0.05, 0.045), matrix: mat4(0, 0.24, z), mat: 'frame' });
  }

  // ---- basket ----
  parts.push({ geometry: box(W - 0.06, 0.04, 0.62), matrix: mat4(0, BASKET_BOTTOM - 0.02, basketZ), mat: 'plastic' });
  const corners: [number, number][] = [
    [-W / 2 + 0.03, basketZ - 0.31],
    [W / 2 - 0.03, basketZ - 0.31],
    [-W / 2 + 0.03, basketZ + 0.31],
    [W / 2 - 0.03, basketZ + 0.31],
  ];
  for (const [px, pz] of corners) {
    parts.push({ geometry: cyl(0.016, 0.016, basketH, 8), matrix: mat4(px, BASKET_BOTTOM + basketH / 2, pz), mat: 'frame' });
  }
  // top rim
  parts.push({ geometry: box(W, 0.035, 0.035), matrix: mat4(0, BASKET_TOP, basketZ - 0.31), mat: 'frame' });
  parts.push({ geometry: box(W, 0.035, 0.035), matrix: mat4(0, BASKET_TOP, basketZ + 0.31), mat: 'frame' });
  parts.push({ geometry: box(0.035, 0.035, 0.64), matrix: mat4(-W / 2 + 0.015, BASKET_TOP, basketZ), mat: 'frame' });
  parts.push({ geometry: box(0.035, 0.035, 0.64), matrix: mat4(W / 2 - 0.015, BASKET_TOP, basketZ), mat: 'frame' });

  // wire grid — 4 horizontal rails on all four sides
  const n = 4;
  for (let i = 1; i <= n; i++) {
    const y = BASKET_BOTTOM + (basketH * i) / (n + 1);
    parts.push({ geometry: box(0.02, 0.02, 0.6), matrix: mat4(-W / 2, y, basketZ), mat: 'wire' });
    parts.push({ geometry: box(0.02, 0.02, 0.6), matrix: mat4(W / 2, y, basketZ), mat: 'wire' });
    parts.push({ geometry: box(W - 0.04, 0.02, 0.02), matrix: mat4(0, y, basketZ + 0.3), mat: 'wire' });
    parts.push({ geometry: box(W - 0.04, 0.02, 0.02), matrix: mat4(0, y, basketZ - 0.3), mat: 'wire' });
  }
  // accent strip along the top front rim
  parts.push({ geometry: box(W - 0.02, 0.03, 0.04), matrix: mat4(0, BASKET_TOP - 0.01, basketZ + 0.31), mat: 'accent' });

  // ---- push handle (rear, -Z) ----
  for (const s of [-1, 1]) {
    parts.push({
      geometry: cyl(0.018, 0.018, 0.52, 8),
      matrix: mat4(s * (W / 2 - 0.08), (BASKET_TOP + HANDLE_Y) / 2 + 0.02, -wheelZ - 0.02, 0.35 * s, 0, 0),
      mat: 'frame',
    });
  }
  parts.push({ geometry: cyl(0.024, 0.024, W - 0.1, 10), matrix: mat4(0, HANDLE_Y, -wheelZ - 0.14, 0, 0, Math.PI / 2), mat: 'accent' });
  for (const s of [-1, 1]) {
    parts.push({ geometry: sph(0.032), matrix: mat4(s * (W - 0.12) / 2, HANDLE_Y, -wheelZ - 0.14), mat: 'plastic' });
  }

  // ---- smart display (group offset z = -wheelZ - 0.02) ----
  if (showDisplay) {
    const gz = -wheelZ - 0.02;
    parts.push({ geometry: cyl(0.015, 0.015, HANDLE_Y - BASKET_TOP, 8), matrix: mat4(W / 2 - 0.08, (BASKET_TOP + HANDLE_Y) / 2, gz + 0.02), mat: 'frame' });
    parts.push({ geometry: box(0.05, 0.05, 0.2), matrix: mat4(W / 2 - 0.08, HANDLE_Y - 0.02, gz - 0.1, 0.5, 0, 0), mat: 'frame' });
    parts.push({ geometry: box(0.2, 0.14, 0.02), matrix: mat4(W / 2 - 0.08, HANDLE_Y - 0.18, gz - 0.2, -0.5, 0, 0), mat: 'screen' });
  }

  return parts;
}

export function TrolleyModel({ color = '#2563eb', showDisplay = true }: Props) {
  const merged = useMemo(() => {
    const mats = {
      frame: new THREE.MeshStandardMaterial({ color: '#3a4356', roughness: 0.35, metalness: 0.75, envMapIntensity: 1.0 }),
      wire: new THREE.MeshStandardMaterial({ color: '#5b6778', roughness: 0.3, metalness: 0.85, envMapIntensity: 1.1 }),
      plastic: new THREE.MeshStandardMaterial({ color: '#22293a', roughness: 0.6, metalness: 0.05, envMapIntensity: 0.5 }),
      wheel: new THREE.MeshStandardMaterial({ color: '#1c2333', roughness: 0.85, metalness: 0.0, envMapIntensity: 0.3 }),
      accent: new THREE.MeshStandardMaterial({
        color,
        roughness: 0.4,
        metalness: 0.3,
        emissive: color,
        emissiveIntensity: 0.25,
        envMapIntensity: 0.8,
      }),
      screen: new THREE.MeshStandardMaterial({
        color: '#0b1220',
        roughness: 0.2,
        metalness: 0.2,
        emissive: color,
        emissiveIntensity: 0.35,
        envMapIntensity: 0.9,
      }),
    } as Record<MatKey, THREE.MeshStandardMaterial>;

    const buckets: Record<MatKey, THREE.BufferGeometry[]> = {
      frame: [], wire: [], plastic: [], wheel: [], accent: [], screen: [],
    };
    for (const p of buildParts(showDisplay)) {
      buckets[p.mat].push(p.geometry.clone().applyMatrix4(p.matrix));
    }
    const out = {} as Record<MatKey, { geometry: THREE.BufferGeometry; material: THREE.Material } | null>;
    (Object.keys(buckets) as MatKey[]).forEach((k) => {
      const geos = buckets[k];
      out[k] = geos.length
        ? { geometry: mergeGeometries(geos, false)!, material: mats[k] }
        : null;
    });
    return out;
  }, [color, showDisplay]);

  return (
    <group>
      {(Object.keys(merged) as MatKey[]).map((k) => {
        const part = merged[k];
        if (!part) return null;
        return <mesh key={k} geometry={part.geometry} material={part.material} castShadow />;
      })}
    </group>
  );
}
