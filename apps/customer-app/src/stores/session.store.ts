import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ShoppingSession } from '@smartcart/types';
import { MOCK_STORE_ID } from '@smartcart/mock-data/catalog';

interface SessionState {
  session: ShoppingSession | null;
  /** Activate a trolley — simulated until backend session API (Phase 05). */
  activate: (trolleyId: string) => ShoppingSession;
  end: () => void;
}

export const useSessionStore = create<SessionState>()(
  persist(
    (set) => ({
      session: null,
      activate: (trolleyId) => {
        const session: ShoppingSession = {
          id: crypto.randomUUID(),
          trolleyId: trolleyId.trim().toUpperCase() || 'A-102',
          storeId: MOCK_STORE_ID,
          status: 'active',
          startedAt: new Date().toISOString(),
        };
        set({ session });
        return session;
      },
      end: () => set({ session: null }),
    }),
    { name: 'smartcart-session' },
  ),
);
