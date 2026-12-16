import { useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html, Line, Trail } from '@react-three/drei';
import * as THREE from 'three';
import { cartSimulation, CART_STATUS_COLORS } from '../../services/cartSimulationService';
import { useStoreMapUi } from '../../stores/storeMap.store';
import type { CartSnapshot } from '../../types/storeMap';

/**
 * One simulated smart trolley: 3D mesh + movement trail + status ring +
 * floating label. Position/heading are read live from the simulation
 * engine every animation frame — React only re-renders on snapshot ticks.
 */

interface Props {
  cartId: string;
  snapshot: CartSnapshot;
}

// Label culling distances (meters). Generous so the default ~76 m camera
// still shows nearly all labels; mainly culls when zoomed in/out.
const LABEL_HIDE_BEYOND = 115;
const LABEL_SHOW_WITHIN = 100;
const _camTmp = new THREE.Vector3();
const _posTmp = new THREE.Vector3();

export function SmartCartMarker({ cartId, snapshot }: Props) {
  const groupRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const [hovered, setHovered] = useState(false);
  // Distance-gate the DOM labels: hide when the cart is far from camera.
  const [labelsVisible, setLabelsVisible] = useState(true);

  const selectedCartId = useStoreMapUi((s) => s.selectedCartId);
  const selectCart = useStoreMapUi((s) => s.selectCart);
  const selected = selectedCartId === cartId;

  const color = CART_STATUS_COLORS[snapshot.status] ?? '#64748b';

  // Route polylines for the selected cart (snapshot-time read is fine —
  // legs change at ~4 Hz publishes).
  const { fullRoute, legRoute } = useMemo(() => {
    if (!selected) return { fullRoute: null, legRoute: null };
    const live = cartSimulation.getCart(cartId);
    if (!live) return { fullRoute: null, legRoute: null };
    const toPoints = (pts: { x: number; y: number }[]) =>
      pts.map((p) => new THREE.Vector3(p.x, 0.14, p.y));
    return {
      fullRoute: live.fullRoute.length > 1 ? toPoints(live.fullRoute) : null,
      legRoute: live.leg && live.leg.length > 1 ? toPoints(live.leg) : null,
    };
  }, [selected, cartId, snapshot.status, snapshot.progressPct]);

  useFrame((state) => {
    const g = groupRef.current;
    const live = cartSimulation.getCart(cartId);
    if (!g || !live) return;
    g.position.set(live.position.x, 0, live.position.y);

    // Hysteresis distance gate for the floating labels (world coords —
    // this group sits at the scene root).
    _camTmp.copy(state.camera.position);
    const d = _camTmp.distanceTo(_posTmp.set(live.position.x, 1.7, live.position.y));
    const nextVisible = labelsVisible ? d < LABEL_HIDE_BEYOND : d < LABEL_SHOW_WITHIN;
    if (nextVisible !== labelsVisible) setLabelsVisible(nextVisible);
    // Smooth heading: shortest-arc lerp. Mesh forward is local +Z;
    // world dir = (cos h, sin h) in (x, z) → rotation.y = atan2(dx, dz).
    const target = Math.atan2(Math.cos(live.heading), Math.sin(live.heading));
    let diff = target - g.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    g.rotation.y += diff * 0.18;

    // Pulse the status ring.
    if (ringRef.current) {
      const s = 1 + Math.sin(state.clock.elapsedTime * 4 + cartId.length) * 0.08;
      ringRef.current.scale.setScalar(s);
      (ringRef.current.material as THREE.MeshBasicMaterial).opacity =
        0.35 + Math.sin(state.clock.elapsedTime * 4) * 0.15;
    }
  });

  const onClick = (e: { stopPropagation: () => void }) => {
    e.stopPropagation();
    selectCart(selected ? null : cartId);
  };

  return (
    <group>
      {/* Selected-cart route highlight */}
      {fullRoute && (
        <Line points={fullRoute} color="#93c5fd" lineWidth={2} transparent opacity={0.7} />
      )}
      {legRoute && (
        <Line points={legRoute} color="#2563eb" lineWidth={3.5} transparent opacity={0.95} />
      )}

      <Trail width={1.1} length={4.5} color={color} attenuation={(t) => t * t}>
        <group
          ref={groupRef}
          onClick={onClick}
          onPointerOver={(e) => {
            e.stopPropagation();
            setHovered(true);
            document.body.style.cursor = 'pointer';
          }}
          onPointerOut={() => {
            setHovered(false);
            document.body.style.cursor = 'default';
          }}
        >
          {/* status ring on floor */}
          <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.045, 0]}>
            <ringGeometry args={[0.75, 0.95, 28]} />
            <meshBasicMaterial color={color} transparent opacity={0.5} side={THREE.DoubleSide} />
          </mesh>
          {selected && (
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 0]}>
              <ringGeometry args={[1.0, 1.12, 28]} />
              <meshBasicMaterial color="#2563eb" transparent opacity={0.8} side={THREE.DoubleSide} />
            </mesh>
          )}

          {/* trolley body — faces local +Z */}
          <mesh position={[0, 0.42, 0]} castShadow>
            <boxGeometry args={[0.85, 0.5, 0.95]} />
            <meshStandardMaterial color="#e2e8f0" roughness={0.5} metalness={0.15} />
          </mesh>
          <mesh position={[0, 0.42, 0.28]}>
            <boxGeometry args={[0.7, 0.34, 0.4]} />
            <meshStandardMaterial color={color} roughness={0.5} />
          </mesh>
          {/* wheels */}
          {[
            [-0.32, -0.32], [0.32, -0.32], [-0.32, 0.32], [0.32, 0.32],
          ].map(([wx, wz], i) => (
            <mesh key={i} position={[wx, 0.07, wz]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.07, 0.07, 0.06, 10]} />
              <meshStandardMaterial color="#334155" roughness={0.8} />
            </mesh>
          ))}
          {/* push handle at back (-Z) */}
          {[-0.28, 0.28].map((hx) => (
            <mesh key={hx} position={[hx, 0.75, -0.42]}>
              <cylinderGeometry args={[0.025, 0.025, 0.6, 8]} />
              <meshStandardMaterial color="#64748b" roughness={0.4} metalness={0.4} />
            </mesh>
          ))}
          <mesh position={[0, 1.02, -0.42]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.03, 0.03, 0.66, 8]} />
            <meshStandardMaterial color="#64748b" roughness={0.4} metalness={0.4} />
          </mesh>
          {/* direction arrow */}
          <mesh position={[0, 0.5, 0.62]} rotation={[Math.PI / 2, 0, 0]}>
            <coneGeometry args={[0.09, 0.28, 8]} />
            <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.4} />
          </mesh>

          {/* floating id label — inside the moving group so it follows the
              cart; distance-gated to avoid DOM work for far carts */}
          {labelsVisible && (
            <Html position={[0, 1.7, 0]} center distanceFactor={34} zIndexRange={[5, 0]}>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  selectCart(selected ? null : cartId);
                }}
                className={`flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-[10px] font-bold shadow-sm backdrop-blur transition-transform ${
                  selected ? 'scale-110 border-blue-500 bg-blue-600 text-white' : 'border-slate-200 bg-white/90 text-slate-700'
                }`}
                style={{ pointerEvents: 'auto' }}
              >
                <span className="h-1.5 w-1.5 rounded-full" style={{ background: selected ? '#fff' : color }} />
                {cartId}
              </button>
            </Html>
          )}

          {/* hover tooltip */}
          {labelsVisible && (hovered || selected) && (
            <Html position={[0, 2.6, 0]} center distanceFactor={30} zIndexRange={[20, 0]}>
              <div className="w-44 rounded-xl border border-slate-200 bg-white/95 p-2.5 text-left shadow-xl backdrop-blur">
                <p className="text-[11px] font-bold text-slate-800">{cartId} · {snapshot.customerId}</p>
                <p className="mt-0.5 text-[10px] capitalize text-slate-500">
                  {snapshot.status} — {snapshot.locationLabel}
                </p>
                <p className="mt-1 text-[10px] text-slate-600">{snapshot.activity}</p>
                <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-slate-100">
                  <div className="h-full rounded-full bg-blue-600" style={{ width: `${snapshot.progressPct}%` }} />
                </div>
                <p className="mt-1 text-[9px] text-slate-400">{snapshot.progressPct}% of journey</p>
              </div>
            </Html>
          )}
        </group>
      </Trail>
    </group>
  );
}
