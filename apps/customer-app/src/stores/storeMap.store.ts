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
  followCam: boolean;
  cartSearch: string;

  selectCart: (id: string | null) => void;
  selectSection: (id: string | null) => void;
  setFilter: (f: CartStatusFilter) => void;
  setShowCarts: (v: boolean) => void;
  setFollowCam: (v: boolean) => void;
  setCartSearch: (q: string) => void;
}

export const useStoreMapUi = create<StoreMapUiState>((set) => ({
  selectedCartId: null,
  selectedSectionId: null,
  filter: 'all',
  showCarts: true,
  followCam: false,
  cartSearch: '',

  selectCart: (selectedCartId) => set({ selectedCartId }),
  selectSection: (selectedSectionId) => set({ selectedSectionId }),
  setFilter: (filter) => set({ filter }),
  setShowCarts: (showCarts) => set({ showCarts }),
  setFollowCam: (followCam) => set({ followCam }),
  setCartSearch: (cartSearch) => set({ cartSearch }),
}));
