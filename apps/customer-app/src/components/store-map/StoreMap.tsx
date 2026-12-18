import { Suspense, lazy, useEffect } from 'react';
import { StoreMapStats } from './StoreMapStats';
import { StoreMapControls } from './StoreMapControls';
import { CartDetailsPanel } from './CartDetailsPanel';
import { CartTrackingTimeline } from './CartTrackingTimeline';
import { StoreSectionCard } from './StoreSectionCard';
import { Skeleton } from '@smartcart/ui';

// Three.js scene is a heavy lazy chunk — only fetched on this route.
const IsometricStore = lazy(() =>
  import('./IsometricStore').then((m) => ({ default: m.IsometricStore })),
);

/**
 * Live supermarket digital twin — simulated smart-cart tracking.
 * All cart data is DEMO/SIMULATED until the backend integration phase.
 */
export function StoreMap() {
  // Ensure the customer's guided trolley is bound into the shared sim so
  // the twin shows it even if the shopper hasn't opened /navigate yet.
  useEffect(() => {
    void import('../../stores/guidance.store');
  }, []);

  return (
    <div className="relative -mx-4 -mt-6 h-[calc(100dvh-12.5rem)] min-h-[520px] overflow-hidden rounded-none bg-[#eef4fb] sm:-mx-6 lg:h-[calc(100dvh-8rem)] lg:rounded-3xl lg:shadow-card">
      <Suspense
        fallback={
          <div className="flex h-full items-center justify-center">
            <div className="space-y-3 text-center">
              <Skeleton className="mx-auto h-10 w-10 rounded-full" />
              <Skeleton className="h-4 w-48" />
              <Skeleton className="h-3 w-64" />
            </div>
          </div>
        }
      >
        <IsometricStore />
      </Suspense>

      {/* HUD overlays */}
      <StoreMapStats />
      <StoreMapControls />
      <CartDetailsPanel />
      <StoreSectionCard />
      <CartTrackingTimeline />
    </div>
  );
}
