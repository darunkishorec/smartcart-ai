import { useMemo } from 'react';
import { Instances, Instance } from '@react-three/drei';
import { MATS } from './materials';

/**
 * Suspended ceiling — slab, structural beams and a grid of recessed
 * LED light fixtures. Geometry only; the lighting rig itself is a
 * separate concern (Phase 04 shadow tuning).
 */

const CEILING_Y = 4.15;

/** Fixture grid positions — shared with Volumetrics (light shafts). */
export function ceilingFixtures(width: number, depth: number): { x: number; z: number }[] {
  const pts: { x: number; z: number }[] = [];
  const xs = [8, 16, 24, 32, 40, 48, 56];
  const zs = [5, 13, 21, 29, 37, 42.5];
  for (const z of zs) {
    for (const x of xs) {
      if (x > width - 4 || z > depth - 2) continue;
      pts.push({ x, z });
    }
  }
  return pts;
}

export function Ceiling({ width, depth }: { width: number; depth: number }) {
  const fixtures = useMemo(() => ceilingFixtures(width, depth), [width, depth]);

  const beamsX = useMemo(() => {
    const zs = [5, 13, 21, 29, 37];
    return zs.filter((z) => z < depth - 2);
  }, [depth]);

  const beamsZ = useMemo(() => {
    const xs = [8, 16, 24, 32, 40, 48, 56];
    return xs.filter((x) => x < width - 4);
  }, [width]);

  return (
    <group>
      {/* ceiling slab */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[width / 2, CEILING_Y, depth / 2]} material={MATS.ceiling}>
        <planeGeometry args={[width + 0.4, depth + 0.4]} />
      </mesh>

      {/* beams along X (at each fixture row) and along Z (at each column) */}
      {beamsX.map((z) => (
        <mesh key={`bx${z}`} position={[width / 2, CEILING_Y - 0.08, z]} material={MATS.beam}>
          <boxGeometry args={[width, 0.16, 0.18]} />
        </mesh>
      ))}
      {beamsZ.map((x) => (
        <mesh key={`bz${x}`} position={[x, CEILING_Y - 0.08, depth / 2]} material={MATS.beam}>
          <boxGeometry args={[0.18, 0.16, depth]} />
        </mesh>
      ))}

      {/* recessed fixtures — housing + emissive lens, 2 draw calls total */}
      <Instances limit={fixtures.length} range={fixtures.length} frustumCulled={false}>
        <boxGeometry args={[2.6, 0.09, 0.7]} />
        <meshStandardMaterial color="#d3dae2" roughness={0.6} />
        {fixtures.map((f, i) => (
          <Instance key={i} position={[f.x, CEILING_Y - 0.16, f.z]} />
        ))}
      </Instances>
      <Instances limit={fixtures.length} range={fixtures.length} frustumCulled={false}>
        <boxGeometry args={[2.4, 0.03, 0.5]} />
        <meshStandardMaterial color="#ffffff" emissive="#fff3da" emissiveIntensity={0.85} />
        {fixtures.map((f, i) => (
          <Instance key={i} position={[f.x, CEILING_Y - 0.215, f.z]} />
        ))}
      </Instances>
    </group>
  );
}
