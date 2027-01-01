import type { StoreLayout } from '@smartcart/types';
import { MATS } from './materials';
import { GatedHtml } from '../GatedHtml';
import { CounterInstances } from './CounterInstances';

/**
 * Self-checkout bank — counters are GPU-instanced (CounterInstances);
 * this component adds the queue rails and the floating label.
 * Positions unchanged from the original implementation.
 */

const COUNTERS = [-7.5, -2.5, 2.5, 7.5];
const QUEUE_POSTS = [-9.5, -5.5, -1.5, 2.5, 6.5, 10.5];

export function CheckoutCounters({ layout, presentation = 'overview' }: { layout: StoreLayout; presentation?: 'overview' | 'navigation' }) {
  const nav = presentation === 'navigation';
  const poi = layout.pointsOfInterest.find((p) => p.kind === 'checkout');
  if (!poi) return null;
  const counters = COUNTERS.map((dx) => ({
    x: poi.position.x + dx,
    z: poi.position.y - 2.1,
  }));
  return (
    <group>
      <CounterInstances counters={counters} />
      {/* queue rails — posts inside the checkout aisle with connecting bars */}
      {QUEUE_POSTS.map((dx, i) => (
        <group key={dx}>
          <mesh position={[poi.position.x + dx, 0.45, poi.position.y - 0.9]} material={MATS.metal} castShadow>
            <boxGeometry args={[0.06, 0.9, 0.06]} />
          </mesh>
          {i < QUEUE_POSTS.length - 1 && (
            <mesh
              position={[poi.position.x + (dx + QUEUE_POSTS[i + 1]) / 2, 0.82, poi.position.y - 0.9]}
              material={MATS.metal}
            >
              <boxGeometry args={[Math.abs(QUEUE_POSTS[i + 1] - dx) - 0.15, 0.05, 0.05]} />
            </mesh>
          )}
        </group>
      ))}
      <GatedHtml
        anchor={[poi.position.x, 3.0, poi.position.y]}
        position={[poi.position.x, 3.0, poi.position.y]}
        center
        distanceFactor={nav ? undefined : 40}
        hideBeyond={nav ? 60 : 130}
        showWithin={nav ? 52 : 115}
        style={{ pointerEvents: 'none' }}
      >
        <div className="rounded-full bg-blue-700 px-3 py-1 text-[10px] font-bold text-white shadow">
          SELF CHECKOUT
        </div>
      </GatedHtml>
    </group>
  );
}
