import { create } from 'zustand';
import type { CartStatusFilter } from '../types/storeMap';

/**
 * Store Map UI state — selection, filtering, camera prefs.
 * Simulation data lives in cartSimulationService; this store only holds
 * what the admin is looking at.
 */
interface StoreMapUiState {
  selectedCartId: string | null;
  selectedSectionId: string | null;
  filter: CartStatusFilter;
  showCarts: boolean;
  /** Overview-mode ceiling slab. Off by default (open-roof cutaway). */
  showRoof: boolean;
  /** Planned route polylines for the selected cart. */
  showRoutes: boolean;
  /** Floating cart ID labels in the 3D scene. */
  showLabels: boolean;
  /** Debug overlay: FPS / draw-call readout (drei Stats). */
  showPerf: boolean;
  followCam: boolean;
  cartSearch: string;

  selectCart: (id: string | null) => void;
  selectSection: (id: string | null) => void;
  setFilter: (f: CartStatusFilter) => void;
  setShowCarts: (v: boolean) => void;
  setShowRoof: (v: boolean) => void;
  setShowRoutes: (v: boolean) => void;
  setShowLabels: (v: boolean) => void;
  setShowPerf: (v: boolean) => void;
  setFollowCam: (v: boolean) => void;
  setCartSearch: (q: string) => void;
}

export const useStoreMapUi = create<StoreMapUiState>((set) => ({
  selectedCartId: null,
  selectedSectionId: null,
  filter: 'all',
  showCarts: true,
  showRoof: false,
  showRoutes: true,
  showLabels: true,
  showPerf: false,
  followCam: false,
  cartSearch: '',

  selectCart: (selectedCartId) => set({ selectedCartId }),
  selectSection: (selectedSectionId) => set({ selectedSectionId }),
  setFilter: (filter) => set({ filter }),
  setShowCarts: (showCarts) => set({ showCarts }),
  setShowRoof: (showRoof) => set({ showRoof }),
  setShowRoutes: (showRoutes) => set({ showRoutes }),
  setShowLabels: (showLabels) => set({ showLabels }),
  setShowPerf: (showPerf) => set({ showPerf }),
  setFollowCam: (followCam) => set({ followCam }),
  setCartSearch: (cartSearch) => set({ cartSearch }),
}));
