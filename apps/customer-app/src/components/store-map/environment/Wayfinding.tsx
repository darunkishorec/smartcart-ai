import { useMemo } from 'react';
import * as THREE from 'three';
import type { StoreLayout } from '@smartcart/types';
import { aisleSpan } from '@smartcart/layout-engine';
import { MATS } from './materials';
import { productColor } from './palette';
import { InstancedPart, worldMatrix, type InstanceTransform } from './instancing';

/**
 * Hanging aisle blade signs at both ends of every shopping aisle —
 * the directional signage layer. Colored faces per aisle, suspended
 * from the ceiling on slim rods. Fully instanced (3 draw calls).
 */

const BLADE_Y = 3.0;
const CEILING_Y = 4.12;

const BLADE_GEO = new THREE.BoxGeometry(1, 1, 1);
const FACE_GEO = new THREE.BoxGeometry(1, 1, 1);
const ROD_GEO = new THREE.CylinderGeometry(0.015, 0.015, 1, 6);

export function Wayfinding({ layout }: { layout: StoreLayout }) {
  const { body, face, faceColors, rods } = useMemo(() => {
    const body: InstanceTransform[] = [];
    const face: InstanceTransform[] = [];
    const faceColors: string[] = [];
    const rods: InstanceTransform[] = [];

    for (const a of layout.aisles) {
      if (a.id === 'sec-checkout') continue; // queue corridor isn't a department
      const span = aisleSpan(a);
      const accent = productColor(a.id);
      const horizontal = a.orientation === 'horizontal';
      const ends = horizontal
        ? [
            { x: span.from.x + 1.4, z: a.offset },
            { x: span.to.x - 1.4, z: a.offset },
          ]
        : [
            { x: a.offset, z: span.from.y + 1.4 },
            { x: a.offset, z: span.to.y - 1.4 },
          ];

      for (const e of ends) {
        const bladeScale: [number, number, number] = horizontal
          ? [0.05, 0.55, 1.0]
          : [1.0, 0.55, 0.05];
        const faceScale: [number, number, number] = horizontal
          ? [0.014, 0.5, 0.94]
          : [0.94, 0.5, 0.014];
        body.push({ position: [e.x, BLADE_Y, e.z], scale: bladeScale });
        // colored faces on both sides of the blade
        for (const s of [-1, 1]) {
          face.push({
            position: horizontal
              ? [e.x + 0.032 * s, BLADE_Y, e.z]
              : [e.x, BLADE_Y, e.z + 0.032 * s],
            scale: faceScale,
          });
          faceColors.push(accent);
        }
        // suspension rod from blade top to the ceiling
        rods.push({
          position: [e.x, (BLADE_Y + 0.28 + CEILING_Y) / 2, e.z],
          scale: [1, CEILING_Y - (BLADE_Y + 0.28), 1],
        });
      }
    }
    return {
      body: body.map(worldMatrix),
      face: face.map(worldMatrix),
      faceColors,
      rods: rods.map(worldMatrix),
    };
  }, [layout]);

  return (
    <group>
      <InstancedPart geometry={ROD_GEO} material={MATS.beam} matrices={rods} />
      <InstancedPart geometry={BLADE_GEO} material={MATS.fixtureHousing} matrices={body} />
      <InstancedPart
        geometry={FACE_GEO}
        material={MATS.bladeFace}
        matrices={face}
        colors={faceColors}
      />
    </group>
  );
}
