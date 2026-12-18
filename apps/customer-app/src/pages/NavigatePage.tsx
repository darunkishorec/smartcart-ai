import { lazy, Suspense } from 'react';
import { Skeleton } from '@smartcart/ui';
import { GuidanceSheet } from '../components/navigation/GuidanceSheet';

// Three.js viewport is a heavy lazy chunk — only fetched on this route.
const TrolleyViewport = lazy(() =>
  import('../components/navigation/TrolleyViewport').then((m) => ({
    default: m.TrolleyViewport,
  })),
);

/**
 * /navigate — immersive customer trolley guidance: live 3D trolley
 * chase-cam, turn-by-turn instruction sheet and cart strip.
 * SIMULATED kinematics until the shared simulation/backend phase.
 */
export function NavigatePage() {
  return (
    <div className="relative -mx-4 -mt-6 h-[calc(100dvh-12.5rem)] min-h-[520px] overflow-hidden rounded-none bg-[#e9eef5] sm:-mx-6 lg:h-[calc(100dvh-8rem)] lg:rounded-3xl lg:shadow-card">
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
        <TrolleyViewport />
      </Suspense>
      <GuidanceSheet />
    </div>
  );
}
