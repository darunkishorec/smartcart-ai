import { useMemo } from 'react';
import * as THREE from 'three';
import { MATS } from './materials';
import { InstancedPart, partMatrix, type InstanceTransform } from './instancing';

/**
 * GPU-instanced self-checkout counters — the 4 identical units become
 * ~14 InstancedMesh draw calls instead of ~50 individual meshes.
 * Local-space part layout is identical to the old CheckoutUnit.
 */

const ROLLER_XS = [-1.45, -1.12, -0.79, -0.46, -0.13, 0.2, 0.53, 0.86];

const GEO = {
  kick: new THREE.BoxGeometry(3.4, 0.1, 1.34),
  body: new THREE.BoxGeometry(3.4, 0.95, 1.3),
  groove: new THREE.BoxGeometry(3.1, 0.62, 0.015),
  top: new THREE.BoxGeometry(3.55, 0.05, 1.45),
  belt: new THREE.BoxGeometry(2.3, 0.05, 0.75),
  rail: new THREE.BoxGeometry(2.3, 0.035, 0.025),
  roller: new THREE.CylinderGeometry(0.045, 0.045, 0.78, 10),
  pole: new THREE.CylinderGeometry(0.025, 0.025, 0.6, 8),
  poleBase: new THREE.CylinderGeometry(0.09, 0.11, 0.06, 10),
  readerBezel: new THREE.BoxGeometry(0.22, 0.16, 0.06),
  readerScreen: new THREE.BoxGeometry(0.18, 0.12, 0.012),
  dispPole: new THREE.CylinderGeometry(0.022, 0.022, 1.5, 8),
  dispBezel: new THREE.BoxGeometry(0.36, 0.28, 0.04),
  dispScreen: new THREE.BoxGeometry(0.3, 0.22, 0.012),
  bagTop: new THREE.BoxGeometry(0.7, 0.06, 1.1),
  bagRing: new THREE.RingGeometry(0.16, 0.2, 24),
  laneStrip: new THREE.BoxGeometry(3.0, 0.09, 0.02),
  laneLight: new THREE.BoxGeometry(0.28, 0.1, 0.02),
};

interface CounterVisual {
  x: number;
  z: number;
}

export function CounterInstances({ counters }: { counters: CounterVisual[] }) {
  const buckets = useMemo(() => {
    const B = new Map<string, THREE.Matrix4[]>();
    const push = (key: string, parent: THREE.Matrix4, t: InstanceTransform) => {
      let arr = B.get(key);
      if (!arr) B.set(key, (arr = []));
      arr.push(partMatrix(parent, t));
    };

    for (const c of counters) {
      const parent = new THREE.Matrix4().makeTranslation(c.x, 0, c.z);

      push('kick', parent, { position: [0, 0.05, 0] });
      push('body', parent, { position: [0, 0.52, 0] });
      push('groove', parent, { position: [0, 0.52, 0.658] });
      push('top', parent, { position: [0, 1.02, 0] });
      push('belt', parent, { position: [-0.4, 1.065, 0] });
      for (const dz of [-0.375, 0.375]) {
        push('rail', parent, { position: [-0.4, 1.1, dz] });
      }
      for (const rx of ROLLER_XS) {
        push('roller', parent, {
          position: [rx, 1.075, 0],
          rotation: [Math.PI / 2, 0, 0],
        });
      }
      // card reader
      push('pole', parent, { position: [0.9, 1.32, -0.35] });
      push('poleBase', parent, { position: [0.9, 0.2, -0.35] });
      push('readerBezel', parent, { position: [0.9, 1.66, -0.35], rotation: [0.3, 0, 0] });
      push('readerScreen', parent, { position: [0.9, 1.662, -0.318], rotation: [0.3, 0, 0] });
      // customer display
      push('dispPole', parent, { position: [1.35, 1.35, 0.45] });
      push('dispBezel', parent, { position: [1.35, 1.15, 0.5], rotation: [-0.35, 0, 0] });
      push('dispScreen', parent, { position: [1.35, 1.152, 0.523], rotation: [-0.35, 0, 0] });
      // bagging
      push('bagTop', parent, { position: [1.85, 0.945, 0] });
      push('bagRing', parent, { position: [1.85, 0.99, 0], rotation: [-Math.PI / 2, 0, 0] });
      // emissive lane-status strip + open-lane beacon on the customer face
      push('laneStrip', parent, { position: [0, 0.93, 0.656] });
      push('laneLight', parent, { position: [-1.45, 0.93, 0.656] });
    }
    return B;
  }, [counters]);

  const get = (key: string) => buckets.get(key) ?? [];

  return (
    <group>
      <InstancedPart geometry={GEO.kick} material={MATS.checkoutKick} matrices={get('kick')} />
      <InstancedPart geometry={GEO.body} material={MATS.checkoutBody} matrices={get('body')} castShadow receiveShadow />
      <InstancedPart geometry={GEO.groove} material={MATS.checkoutKick} matrices={get('groove')} />
      <InstancedPart geometry={GEO.top} material={MATS.checkoutTop} matrices={get('top')} castShadow />
      <InstancedPart geometry={GEO.belt} material={MATS.belt} matrices={get('belt')} />
      <InstancedPart geometry={GEO.rail} material={MATS.roller} matrices={get('rail')} />
      <InstancedPart geometry={GEO.roller} material={MATS.roller} matrices={get('roller')} />
      <InstancedPart geometry={GEO.pole} material={MATS.metal} matrices={get('pole')} />
      <InstancedPart geometry={GEO.poleBase} material={MATS.metal} matrices={get('poleBase')} />
      <InstancedPart geometry={GEO.readerBezel} material={MATS.screenBezel} matrices={get('readerBezel')} />
      <InstancedPart geometry={GEO.readerScreen} material={MATS.screenGlow} matrices={get('readerScreen')} />
      <InstancedPart geometry={GEO.dispPole} material={MATS.metal} matrices={get('dispPole')} />
      <InstancedPart geometry={GEO.dispBezel} material={MATS.screenBezel} matrices={get('dispBezel')} />
      <InstancedPart geometry={GEO.dispScreen} material={MATS.screenGlow} matrices={get('dispScreen')} />
      <InstancedPart geometry={GEO.bagTop} material={MATS.checkoutTop} matrices={get('bagTop')} castShadow />
      <InstancedPart geometry={GEO.bagRing} material={MATS.screenBezel} matrices={get('bagRing')} />
      <InstancedPart geometry={GEO.laneStrip} material={MATS.checkoutStrip} matrices={get('laneStrip')} />
      <InstancedPart geometry={GEO.laneLight} material={MATS.laneLight} matrices={get('laneLight')} />
    </group>
  );
}
