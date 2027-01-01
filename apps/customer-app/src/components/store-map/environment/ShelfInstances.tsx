import { useMemo } from 'react';
import * as THREE from 'three';
import {
  SHELF_DEPTH as D,
  SHELF_HEIGHT as H,
  SHELF_LENGTH as L,
} from '@smartcart/layout-engine';
import { MATS } from './materials';
import { productColor } from './palette';
import { InstancedPart, partMatrix, type InstanceTransform } from './instancing';

/**
 * GPU-instanced rendering of every shelf unit in the store.
 *
 * Replaces ~20 meshes × 18 shelves (~360 draw calls) with ~15
 * InstancedMesh draw calls total — one per unique part geometry.
 * Fridge-variant extras (glass, mullions, glow) are instanced the
 * same way. Positions/rotations identical to the old ShelfUnit.
 */

export interface ShelfVisual {
  /** World position (x, z). */
  x: number;
  z: number;
  rotationY: number;
  variant: 'gondola' | 'fridge';
  accent: string;
  productIds: string[];
  /** Aisle this shelf belongs to — used for section highlighting. */
  aisleId?: string;
}

const ROWS = [0.42, 0.86, 1.3];
const PER_ROW = 7;
const colX = (col: number) => -L / 2 + 0.35 + (col / (PER_ROW - 1)) * (L - 0.7);

// Unique part geometries — created once, shared by all instances.
const GEO = {
  kick: new THREE.BoxGeometry(L, 0.12, D - 0.04),
  side: new THREE.BoxGeometry(0.06, H - 0.06, D),
  back: new THREE.BoxGeometry(L - 0.08, H - 0.04, 0.05),
  board: new THREE.BoxGeometry(L - 0.08, 0.045, D - 0.05),
  lip: new THREE.BoxGeometry(L - 0.08, 0.05, 0.03),
  rail: new THREE.BoxGeometry(L - 0.1, 0.05, 0.02),
  stripe: new THREE.BoxGeometry(L - 0.1, 0.02, 0.012),
  canopy: new THREE.BoxGeometry(L + 0.06, 0.07, D + 0.08),
  sign: new THREE.BoxGeometry(L * 0.55, 0.3, 0.05),
  signCap: new THREE.BoxGeometry(0.04, 0.34, 0.07),
  divider: new THREE.BoxGeometry(0.03, 0.4, 0.05),
  product: new THREE.BoxGeometry(1, 1, 1),
  fridgeGlass: new THREE.BoxGeometry(L - 0.1, H - 0.35, 0.015),
  mullion: new THREE.BoxGeometry(0.035, H - 0.32, 0.04),
  fridgeTopRail: new THREE.BoxGeometry(L - 0.08, 0.06, 0.04),
  fridgeBotRail: new THREE.BoxGeometry(L - 0.08, 0.08, 0.04),
  glow: new THREE.BoxGeometry(L - 0.3, 0.045, 0.06),
  fridgeStripe: new THREE.BoxGeometry(L + 0.04, 0.035, 0.03),
};

// White-base materials for per-instance coloring (signs, products).
const SIGN_MAT = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.5 });
const PRODUCT_MAT = new THREE.MeshPhysicalMaterial({
  color: '#ffffff',
  roughness: 0.42,
  metalness: 0.02,
  clearcoat: 0.5,
  clearcoatRoughness: 0.45,
  envMapIntensity: 0.7,
});

interface Bucket {
  matrices: THREE.Matrix4[];
  colors?: (string | THREE.Color)[];
}

export function ShelfInstances({ shelves }: { shelves: ShelfVisual[] }) {
  const buckets = useMemo(() => {
    const B = new Map<string, Bucket>();
    const push = (key: string, matrix: THREE.Matrix4, color?: string) => {
      let b = B.get(key);
      if (!b) B.set(key, (b = { matrices: [] }));
      b.matrices.push(matrix);
      if (color !== undefined) {
        b.colors ??= [];
        // colors array must stay index-aligned with matrices
        while (b.colors.length < b.matrices.length - 1) b.colors.push('#ffffff');
        b.colors.push(color);
      }
    };

    for (const s of shelves) {
      const parent = new THREE.Matrix4().compose(
        new THREE.Vector3(s.x, 0, s.z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, s.rotationY, 0)),
        new THREE.Vector3(1, 1, 1),
      );
      const add = (key: string, t: InstanceTransform, color?: string) =>
        push(key, partMatrix(parent, t), color);
      const fridge = s.variant === 'fridge';

      // structure
      add('kick', { position: [0, 0.06, 0] });
      for (const side of [-1, 1]) {
        add(fridge ? 'sideFridge' : 'sideGondola', {
          position: [side * (L / 2 - 0.03), H / 2 + 0.04, 0],
        });
      }
      add('back', { position: [0, H / 2 + 0.02, -D / 2 + 0.04] });
      for (const y of ROWS) {
        add('board', { position: [0, y, 0] });
        add('lip', { position: [0, y + 0.045, D / 2 - 0.035] });
        if (!fridge) {
          add('rail', { position: [0, y - 0.062, D / 2 + 0.004] });
          add('stripe', { position: [0, y - 0.062, D / 2 + 0.013] });
        }
        // shelf dividers between product columns
        for (let i = 0; i < PER_ROW - 1; i++) {
          add('divider', {
            position: [(colX(i) + colX(i + 1)) / 2, y + 0.2, D / 2 - 0.1],
          });
        }
      }
      add('canopy', { position: [0, H + 0.02, 0] });
      add('sign', { position: [0, H + 0.4, 0] }, s.accent);
      for (const side of [-1, 1]) {
        add('signCap', { position: [side * L * 0.28, H + 0.4, 0] });
      }

      // products — unit cube scaled per instance, deterministic colors
      const ids = s.productIds.slice(0, ROWS.length * PER_ROW);
      ids.forEach((pid, i) => {
        const row = Math.floor(i / PER_ROW);
        const col = i % PER_ROW;
        const jitter = ((i * 37) % 10) / 10 - 0.5;
        add(
          'product',
          {
            position: [colX(col) + jitter * 0.1, ROWS[row] + 0.17, D / 2 - 0.28],
            scale: [0.16 + ((i * 13) % 5) * 0.012, 0.3 + ((i * 7) % 4) * 0.02, 0.24],
          },
          productColor(pid),
        );
      });

      // refrigerated-case extras
      if (fridge) {
        add('fridgeGlass', { position: [0, 0.95, D / 2 + 0.008] });
        for (const fx of [-1 / 3, 0, 1 / 3]) {
          add('mullion', { position: [fx * L, 0.95, D / 2 + 0.02] });
        }
        add('fridgeTopRail', { position: [0, H - 0.22, D / 2 + 0.02] });
        add('fridgeBotRail', { position: [0, 0.32, D / 2 + 0.02] });
        add('glow', { position: [0, H - 0.14, -D / 2 + 0.14] });
        add('fridgeStripe', { position: [0, H + 0.055, D / 2 - 0.02] }, s.accent);
      }
    }
    return B;
  }, [shelves]);

  const get = (key: string): Bucket => buckets.get(key) ?? { matrices: [] };

  return (
    <group>
      <InstancedPart geometry={GEO.kick} material={MATS.kickPlate} matrices={get('kick').matrices} castShadow receiveShadow />
      <InstancedPart geometry={GEO.side} material={MATS.shelfFrame} matrices={get('sideGondola').matrices} castShadow />
      <InstancedPart geometry={GEO.side} material={MATS.fridgeFrame} matrices={get('sideFridge').matrices} castShadow />
      <InstancedPart geometry={GEO.back} material={MATS.shelfBoard} matrices={get('back').matrices} />
      <InstancedPart geometry={GEO.board} material={MATS.shelfBoard} matrices={get('board').matrices} castShadow receiveShadow />
      <InstancedPart geometry={GEO.lip} material={MATS.shelfLip} matrices={get('lip').matrices} />
      <InstancedPart geometry={GEO.rail} material={MATS.priceRail} matrices={get('rail').matrices} />
      <InstancedPart geometry={GEO.stripe} material={MATS.priceStripe} matrices={get('stripe').matrices} />
      <InstancedPart geometry={GEO.canopy} material={MATS.canopy} matrices={get('canopy').matrices} castShadow />
      <InstancedPart geometry={GEO.sign} material={SIGN_MAT} matrices={get('sign').matrices} colors={get('sign').colors} />
      <InstancedPart geometry={GEO.signCap} material={MATS.shelfFrame} matrices={get('signCap').matrices} />
      <InstancedPart geometry={GEO.divider} material={MATS.divider} matrices={get('divider').matrices} />
      <InstancedPart geometry={GEO.product} material={PRODUCT_MAT} matrices={get('product').matrices} colors={get('product').colors} />
      <InstancedPart geometry={GEO.fridgeGlass} material={MATS.fridgeGlass} matrices={get('fridgeGlass').matrices} />
      <InstancedPart geometry={GEO.mullion} material={MATS.fridgeFrame} matrices={get('mullion').matrices} />
      <InstancedPart geometry={GEO.fridgeTopRail} material={MATS.fridgeFrame} matrices={get('fridgeTopRail').matrices} />
      <InstancedPart geometry={GEO.fridgeBotRail} material={MATS.fridgeFrame} matrices={get('fridgeBotRail').matrices} />
      <InstancedPart geometry={GEO.glow} material={MATS.fridgeGlow} matrices={get('glow').matrices} />
      <InstancedPart geometry={GEO.fridgeStripe} material={SIGN_MAT} matrices={get('fridgeStripe').matrices} colors={get('fridgeStripe').colors} />
    </group>
  );
}

