import { useMemo } from 'react';
import * as THREE from 'three';

/**
 * Realistic smart shopping trolley — shared by the digital-twin cart
 * markers (management view) and, later, the customer's own trolley in
 * the navigation UI. Faces local +Z (direction of travel).
 *
 * ~40 meshes per instance; kept deliberately low-poly with flat-shaded
 * materials so 8–12 simultaneous carts stay cheap.
 */

interface Props {
  /** Accent/status color — applied to grip, display bezel and badge. */
  color?: string;
  /** Show the trolley's status display screen. */
  showDisplay?: boolean;
}

const W = 0.62; // basket width  (x)
const D = 0.98; // basket depth  (z, front = +Z)
const BASKET_BOTTOM = 0.34;
const BASKET_TOP = 0.98;
const HANDLE_Y = 1.06;

export function TrolleyModel({ color = '#2563eb', showDisplay = true }: Props) {
  const mats = useMemo(
    () => ({
      frame: new THREE.MeshStandardMaterial({ color: '#3a4356', roughness: 0.45, metalness: 0.6 }),
      wire: new THREE.MeshStandardMaterial({ color: '#5b6778', roughness: 0.4, metalness: 0.7 }),
      plastic: new THREE.MeshStandardMaterial({ color: '#22293a', roughness: 0.6 }),
      wheel: new THREE.MeshStandardMaterial({ color: '#1c2333', roughness: 0.85 }),
      accent: new THREE.MeshStandardMaterial({
        color,
        roughness: 0.4,
        emissive: color,
        emissiveIntensity: 0.25,
      }),
      screen: new THREE.MeshStandardMaterial({
        color: '#0b1220',
        roughness: 0.2,
        emissive: color,
        emissiveIntensity: 0.35,
      }),
    }),
    [color],
  );

  const basketH = BASKET_TOP - BASKET_BOTTOM;
  const basketZ = D / 2 - 0.42; // basket occupies front ~0.56 of depth
  const wheelZ = D / 2 - 0.08;

  // Wire grid: horizontal rails on both long sides + front/back.
  const wireRows = useMemo(() => {
    const rows: { pos: [number, number, number]; size: [number, number, number] }[] = [];
    const n = 4;
    for (let i = 1; i <= n; i++) {
      const y = BASKET_BOTTOM + (basketH * i) / (n + 1);
      // long sides (x = ±W/2)
      rows.push({ pos: [-W / 2, y, basketZ], size: [0.02, 0.02, 0.6] });
      rows.push({ pos: [W / 2, y, basketZ], size: [0.02, 0.02, 0.6] });
      // front & back (z edges of basket)
      const zF = basketZ + 0.3;
      const zB = basketZ - 0.3;
      rows.push({ pos: [0, y, zF], size: [W - 0.04, 0.02, 0.02] });
      rows.push({ pos: [0, y, zB], size: [W - 0.04, 0.02, 0.02] });
    }
    return rows;
  }, [basketH, basketZ]);

  const casterPositions: [number, number][] = [
    [-W / 2 + 0.06, -wheelZ + 0.1],
    [W / 2 - 0.06, -wheelZ + 0.1],
    [-W / 2 + 0.06, wheelZ],
    [W / 2 - 0.06, wheelZ],
  ];

  return (
    <group>
      {/* ---- wheels / casters ---- */}
      {casterPositions.map(([wx, wz], i) => (
        <group key={i} position={[wx, 0.085, wz]}>
          {/* wheel */}
          <mesh material={mats.wheel} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.085, 0.085, 0.05, 14]} />
          </mesh>
          {/* caster fork */}
          <mesh material={mats.frame} position={[0, 0.03, 0]}>
            <boxGeometry args={[0.05, 0.07, 0.09]} />
          </mesh>
        </group>
      ))}

      {/* ---- undercarriage frame ---- */}
      {/* longitudinal rails */}
      {[-W / 2 + 0.05, W / 2 - 0.05].map((x, i) => (
        <mesh key={i} material={mats.frame} position={[x, 0.24, basketZ - 0.05]} castShadow>
          <boxGeometry args={[0.045, 0.05, 0.85]} />
        </mesh>
      ))}
      {/* cross members */}
      {[basketZ - 0.42, basketZ + 0.3, -wheelZ].map((z, i) => (
        <mesh key={i} material={mats.frame} position={[0, 0.24, z]}>
          <boxGeometry args={[W - 0.08, 0.05, 0.045]} />
        </mesh>
      ))}

      {/* ---- basket ---- */}
      {/* floor tray */}
      <mesh material={mats.plastic} position={[0, BASKET_BOTTOM - 0.02, basketZ]} castShadow>
        <boxGeometry args={[W - 0.06, 0.04, 0.62]} />
      </mesh>
      {/* corner posts */}
      {[
        [-W / 2 + 0.03, basketZ - 0.31],
        [W / 2 - 0.03, basketZ - 0.31],
        [-W / 2 + 0.03, basketZ + 0.31],
        [W / 2 - 0.03, basketZ + 0.31],
      ].map(([px, pz], i) => (
        <mesh
          key={i}
          material={mats.frame}
          position={[px, BASKET_BOTTOM + basketH / 2, pz]}
          castShadow
        >
          <cylinderGeometry args={[0.016, 0.016, basketH, 8]} />
        </mesh>
      ))}
      {/* top rim */}
      {[
        { pos: [0, BASKET_TOP, basketZ - 0.31] as const, size: [W, 0.035, 0.035] as const },
        { pos: [0, BASKET_TOP, basketZ + 0.31] as const, size: [W, 0.035, 0.035] as const },
        { pos: [-W / 2 + 0.015, BASKET_TOP, basketZ] as const, size: [0.035, 0.035, 0.64] as const },
        { pos: [W / 2 - 0.015, BASKET_TOP, basketZ] as const, size: [0.035, 0.035, 0.64] as const },
      ].map((r, i) => (
        <mesh key={i} material={mats.frame} position={[...r.pos]} castShadow>
          <boxGeometry args={[...r.size]} />
        </mesh>
      ))}
      {/* wire grid */}
      {wireRows.map((w, i) => (
        <mesh key={i} material={mats.wire} position={w.pos}>
          <boxGeometry args={w.size} />
        </mesh>
      ))}
      {/* accent strip along the top front rim */}
      <mesh material={mats.accent} position={[0, BASKET_TOP - 0.01, basketZ + 0.31]}>
        <boxGeometry args={[W - 0.02, 0.03, 0.04]} />
      </mesh>

      {/* ---- push handle (rear, -Z) ---- */}
      {/* two angled supports */}
      {[-1, 1].map((s) => (
        <mesh
          key={s}
          material={mats.frame}
          position={[(s * (W / 2 - 0.08)), (BASKET_TOP + HANDLE_Y) / 2 + 0.02, -wheelZ - 0.02]}
          rotation={[0.35 * s, 0, 0]}
          castShadow
        >
          <cylinderGeometry args={[0.018, 0.018, 0.52, 8]} />
        </mesh>
      ))}
      {/* grip bar */}
      <mesh material={mats.accent} position={[0, HANDLE_Y, -wheelZ - 0.14]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.024, 0.024, W - 0.1, 10]} />
      </mesh>
      {/* grip end caps */}
      {[-1, 1].map((s) => (
        <mesh key={s} material={mats.plastic} position={[(s * (W - 0.12)) / 2, HANDLE_Y, -wheelZ - 0.14]}>
          <sphereGeometry args={[0.032, 8, 8]} />
        </mesh>
      ))}

      {/* ---- smart display post + screen ---- */}
      {showDisplay && (
        <group position={[0, 0, -wheelZ - 0.02]}>
          <mesh material={mats.frame} position={[W / 2 - 0.08, (BASKET_TOP + HANDLE_Y) / 2, 0.02]}>
            <cylinderGeometry args={[0.015, 0.015, HANDLE_Y - BASKET_TOP, 8]} />
          </mesh>
          <mesh material={mats.frame} position={[W / 2 - 0.08, HANDLE_Y - 0.02, -0.1]} rotation={[0.5, 0, 0]}>
            <boxGeometry args={[0.05, 0.05, 0.2]} />
          </mesh>
          {/* screen */}
          <mesh material={mats.screen} position={[W / 2 - 0.08, HANDLE_Y - 0.18, -0.2]} rotation={[-0.5, 0, 0]}>
            <boxGeometry args={[0.2, 0.14, 0.02]} />
          </mesh>
        </group>
      )}
    </group>
  );
}
