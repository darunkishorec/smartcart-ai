import type { StoreLayout } from '@smartcart/types';
import { MATS } from './materials';
import { GatedHtml } from '../GatedHtml';

/**
 * Entrance & exit architecture — pillars, header beams, glass doors,
 * turnstile lanes and signage. Positions unchanged.
 */

export function EntranceGate({ layout, presentation = 'overview' }: { layout: StoreLayout; presentation?: 'overview' | 'navigation' }) {
  const nav = presentation === 'navigation';
  const poi = layout.pointsOfInterest.find((p) => p.kind === 'entrance');
  if (!poi) return null;
  const { x, y } = poi.position;
  return (
    <group position={[x, 0, y]}>
      {/* pillars + header beam matching the wall opening */}
      {[-4.6, 4.6].map((dx) => (
        <mesh key={dx} position={[dx, 1.75, 0]} material={MATS.gateBlue} castShadow>
          <boxGeometry args={[0.55, 3.5, 0.55]} />
        </mesh>
      ))}
      <mesh position={[0, 3.65, 0]} material={MATS.gateBlueDark}>
        <boxGeometry args={[9.8, 0.5, 0.7]} />
      </mesh>
      {/* header inset panel + directory strip */}
      <mesh position={[0, 3.64, 0.36]} material={MATS.entrancePanel}>
        <boxGeometry args={[8.6, 0.32, 0.04]} />
      </mesh>
      {/* emissive strip along the door heads */}
      {[-2.25, 2.25].map((dx) => (
        <mesh key={dx} position={[dx, 2.78, 0.12]} material={MATS.laneLight}>
          <boxGeometry args={[3.3, 0.05, 0.03]} />
        </mesh>
      ))}
      {/* wall-mounted department directory — interior face of south wall.
          Local z ≈ depth - 0.25 - entrance.y so it sits just inside. */}
      <group position={[-6, 0, 1.77]}>
        <mesh position={[0, 1.9, 0]}>
          <boxGeometry args={[2.6, 1.5, 0.05]} />
          <meshStandardMaterial color="#1f2937" roughness={0.5} />
        </mesh>
        {[
          { y: 2.28, c: '#2563eb' },
          { y: 1.92, c: '#059669' },
          { y: 1.56, c: '#d97706' },
        ].map((r) => (
          <mesh key={r.y} position={[0, r.y, -0.035]}>
            <boxGeometry args={[2.3, 0.3, 0.015]} />
            <meshStandardMaterial
              color={r.c}
              roughness={0.4}
              emissive={r.c}
              emissiveIntensity={0.45}
            />
          </mesh>
        ))}
      </group>
      {/* sliding glass doors */}
      {[-2.25, 2.25].map((dx) => (
        <group key={dx} position={[dx, 0, 0.1]}>
          <mesh position={[0, 1.45, 0]} material={MATS.fridgeGlass}>
            <boxGeometry args={[3.3, 2.5, 0.05]} />
          </mesh>
          {/* door frame edges */}
          <mesh position={[0, 2.72, 0]} material={MATS.gateBlueDark}>
            <boxGeometry args={[3.4, 0.08, 0.08]} />
          </mesh>
          <mesh position={[0, 0.18, 0]} material={MATS.gateBlueDark}>
            <boxGeometry args={[3.4, 0.1, 0.08]} />
          </mesh>
          {[-1.65, 1.65].map((ex) => (
            <mesh key={ex} position={[ex, 1.45, 0]} material={MATS.gateBlueDark}>
              <boxGeometry args={[0.07, 2.56, 0.08]} />
            </mesh>
          ))}
          {/* push bar */}
          <mesh position={[0, 1.05, 0.08]} material={MATS.gateBlueDark}>
            <boxGeometry args={[2.6, 0.06, 0.05]} />
          </mesh>
        </group>
      ))}
      {/* floor mat */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 1.6]} receiveShadow>
        <planeGeometry args={[8.4, 2.6]} />
        <meshStandardMaterial color="#dbeafe" roughness={1} />
      </mesh>
      <GatedHtml
        anchor={[x, 4.4, y]}
        position={[0, 4.4, 0]}
        center
        distanceFactor={nav ? undefined : 40}
        hideBeyond={nav ? 60 : 130}
        showWithin={nav ? 52 : 115}
        style={{ pointerEvents: 'none' }}
      >
        <div className="rounded-full bg-blue-700 px-3 py-1 text-[10px] font-bold text-white shadow">ENTRANCE</div>
      </GatedHtml>
    </group>
  );
}

export function ExitGates({ layout, presentation = 'overview' }: { layout: StoreLayout; presentation?: 'overview' | 'navigation' }) {
  const nav = presentation === 'navigation';
  const poi = layout.pointsOfInterest.find((p) => p.kind === 'exit');
  if (!poi) return null;
  const { x, y } = poi.position;
  return (
    <group position={[x, 0, y]}>
      {[-2.4, 2.4].map((dz) => (
        <mesh key={dz} position={[0, 1.5, dz]} material={MATS.gateAmber} castShadow>
          <boxGeometry args={[0.55, 3, 0.55]} />
        </mesh>
      ))}
      <mesh position={[0, 3.15, 0]} material={MATS.gateAmberDark}>
        <boxGeometry args={[0.7, 0.4, 5.6]} />
      </mesh>
      {/* canopy slab over the lanes + emissive edge strip */}
      <mesh position={[0.35, 2.55, 0]} material={MATS.gateAmberDark}>
        <boxGeometry args={[1.1, 0.1, 5.4]} />
      </mesh>
      <mesh position={[0.35, 2.49, 0]} material={MATS.exitStrip}>
        <boxGeometry args={[0.85, 0.03, 5.2]} />
      </mesh>
      {/* turnstile lanes: pedestal + three arms each */}
      {[-1.2, 1.2].map((dz) => (
        <group key={dz} position={[0, 0, dz]}>
          <mesh position={[0, 0.45, 0]} material={MATS.metal} castShadow>
            <cylinderGeometry args={[0.16, 0.2, 0.9, 12]} />
          </mesh>
          <mesh position={[0, 0.92, 0]} material={MATS.gateAmber}>
            <cylinderGeometry args={[0.2, 0.16, 0.08, 12]} />
          </mesh>
          {/* lane status light */}
          <mesh position={[0, 0.99, 0]} material={MATS.turnstileLight}>
            <sphereGeometry args={[0.05, 10, 10]} />
          </mesh>
          {[0, (Math.PI * 2) / 3, (Math.PI * 4) / 3].map((a) => (
            <mesh
              key={a}
              position={[Math.cos(a) * 0.32, 0.95, Math.sin(a) * 0.32]}
              rotation={[0, -a, 0]}
              material={MATS.roller}
            >
              <boxGeometry args={[0.62, 0.04, 0.06]} />
            </mesh>
          ))}
        </group>
      ))}
      <GatedHtml
        anchor={[x, 4, y]}
        position={[0, 4, 0]}
        center
        distanceFactor={nav ? undefined : 40}
        hideBeyond={nav ? 60 : 130}
        showWithin={nav ? 52 : 115}
        style={{ pointerEvents: 'none' }}
      >
        <div className="rounded-full bg-amber-600 px-3 py-1 text-[10px] font-bold text-white shadow">EXIT</div>
      </GatedHtml>
    </group>
  );
}
