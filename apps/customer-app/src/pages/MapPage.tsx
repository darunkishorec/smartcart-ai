import { StoreMap } from '../components/store-map/StoreMap';

/**
 * /map — live supermarket digital twin with simulated smart-cart tracking.
 * All cart positions/activity are SIMULATED frontend data until the
 * backend integration phase (see services/cartSimulationService.ts).
 */
export function MapPage() {
  return <StoreMap />;
}
