import { useMemo } from 'react';
import type { StoreLayout } from '@smartcart/types';
import { MATS } from './materials';
import { PRODUCT_COLORS } from './palette';

/**
 * Store dressing — basket stacks, promo end-caps and plants.
 * Positions unchanged; geometry refined (trunks, varied foliage,
 * two-tier displays).
 */

export function BasketStacks({ layout }: { layout: StoreLayout }) {
  const entrance = layout.pointsOfInterest.find((p) => p.kind === 'entrance');
  if (!entrance) return null;
  const spots = [
    { x: entrance.position.x - 6.5, y: entrance.position.y + 2.5 },
    { x: entrance.position.x + 6.5, y: entrance.position.y + 2.5 },
    { x: entrance.position.x - 8.5, y: entrance.position.y - 1.5 },
  ];
  return (
    <group>
      {spots.map((s, i) => (
        <group key={i} position={[s.x, 0, s.y]}>
          {/* stack of wire baskets */}
          {[0, 1, 2, 3].map((b) => (
            <mesh
              key={b}
              position={[0, 0.09 + b * 0.17, 0]}
              material={b % 2 ? MATS.basketWire : MATS.basketWire2}
              castShadow
            >
              <boxGeometry args={[0.62, 0.14, 0.45]} />
            </mesh>
          ))}
          {/* one basket tilted on top */}
          <mesh position={[0.1, 0.78, 0]} rotation={[0, 0.3, 0.15]} material={MATS.basketWire} castShadow>
            <boxGeometry args={[0.62, 0.14, 0.45]} />
          </mesh>
          {/* a couple of loose baskets on the floor */}
          <mesh position={[-0.55, 0.08, 0.5]} rotation={[0, 0.5, 0]} material={MATS.basketWire2} castShadow>
            <boxGeometry args={[0.62, 0.14, 0.45]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

export function PromoEndcaps({ layout }: { layout: StoreLayout }) {
  const entrance = layout.pointsOfInterest.find((p) => p.kind === 'entrance');
  if (!entrance) return null;
  const spots = [
    { x: entrance.position.x - 11, y: entrance.position.y + 4, color: '#dc2626' },
    { x: entrance.position.x + 11, y: entrance.position.y + 4, color: '#d97706' },
  ];
  return (
    <group>
      {spots.map((s, i) => (
        <group key={i} position={[s.x, 0, s.y]}>
          {/* plinth + two-tier tower */}
          <mesh position={[0, 0.05, 0]} material={MATS.kickPlate} castShadow>
            <boxGeometry args={[1.7, 0.1, 0.9]} />
          </mesh>
          <mesh position={[0, 0.8, 0]} material={MATS.promoBody} castShadow>
            <boxGeometry args={[1.6, 1.4, 0.8]} />
          </mesh>
          <mesh position={[0, 1.32, -0.06]} material={MATS.shelfBoard}>
            <boxGeometry args={[1.5, 0.06, 0.66]} />
          </mesh>
          <mesh position={[0, 1.72, -0.04]} material={MATS.promoBody} castShadow>
            <boxGeometry args={[1.3, 0.72, 0.6]} />
          </mesh>
          {/* header band */}
          <mesh position={[0, 2.12, 0]}>
            <boxGeometry args={[1.7, 0.22, 0.9]} />
            <meshStandardMaterial color={s.color} roughness={0.4} />
          </mesh>
          {/* impulse items — bottom + top tier */}
          {[-0.5, 0, 0.5].map((px, j) => (
            <mesh key={j} position={[px, 0.32, 0.42]}>
              <boxGeometry args={[0.3, 0.28, 0.16]} />
              <meshStandardMaterial color={PRODUCT_COLORS[(i * 5 + j * 3) % PRODUCT_COLORS.length]} roughness={0.55} />
            </mesh>
          ))}
          {[-0.35, 0.15].map((px, j) => (
            <mesh key={`t${j}`} position={[px, 1.45, 0.3]}>
              <boxGeometry args={[0.26, 0.24, 0.15]} />
              <meshStandardMaterial color={PRODUCT_COLORS[(i * 7 + j * 4 + 2) % PRODUCT_COLORS.length]} roughness={0.55} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

export function Plants({ layout }: { layout: StoreLayout }) {
  const spots = useMemo(() => {
    const { width, depth } = layout.dimensions;
    return [
      { x: 3, y: 3 }, { x: width - 3, y: 3 }, { x: 3, y: depth - 3 }, { x: width - 3, y: depth - 3 },
      { x: width / 2 - 14, y: 3.5 }, { x: width / 2 + 14, y: depth - 3.5 },
    ];
  }, [layout]);
  return (
    <group>
      {spots.map((s, i) => (
        <group key={i} position={[s.x, 0, s.y]}>
          {/* trunk */}
          <mesh position={[0, 0.55, 0]} material={MATS.trunk} castShadow>
            <cylinderGeometry args={[0.07, 0.09, 0.7, 8]} />
          </mesh>
          <mesh position={[0, 0.3, 0]} material={MATS.pot} castShadow>
            <cylinderGeometry args={[0.45, 0.35, 0.6, 10]} />
          </mesh>
          {/* layered foliage */}
          <mesh position={[0, 1.15, 0]} material={MATS.foliage} castShadow>
            <icosahedronGeometry args={[0.55, 1]} />
          </mesh>
          <mesh position={[0.32, 1.5, 0.18]} material={MATS.foliage2} castShadow>
            <icosahedronGeometry args={[0.38, 1]} />
          </mesh>
          <mesh position={[-0.28, 1.45, -0.15]} material={MATS.foliage}>
            <icosahedronGeometry args={[0.32, 1]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
