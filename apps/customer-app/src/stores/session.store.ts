import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ShoppingSession } from '@smartcart/types';
import { MOCK_STORE_ID } from '@smartcart/mock-data/catalog';

export type SessionMode = 'live' | 'local';

interface SessionState {
  session: ShoppingSession | null;
  /**
   * 'live' = backed by an active FastAPI shopping session.
   * 'local' = prototype offline mode (backend unreachable or not yet synced).
   * Persisted state is NEVER proof of a live session — bootstrapSession()
   * re-validates against the backend on every app launch.
   */
  mode: SessionMode;
  /** Activate a trolley — local shell until the backend session syncs. */
  activate: (trolleyId: string) => ShoppingSession;
  /** Adopt the backend session's trolley code when it differs. */
  setTrolley: (trolleyId: string) => void;
  setMode: (mode: SessionMode) => void;
  end: () => void;
}

export const useSessionStore = create<SessionState>()(
  persist(
    (set) => ({
      session: null,
      mode: 'local',
      activate: (trolleyId) => {
        const session: ShoppingSession = {
          id: crypto.randomUUID(),
          trolleyId: trolleyId.trim().toUpperCase() || 'A-102',
          storeId: MOCK_STORE_ID,
          status: 'active',
          startedAt: new Date().toISOString(),
        };
        set({ session, mode: 'local' });
        return session;
      },
      setTrolley: (trolleyId) =>
        set((state) =>
          state.session
            ? { session: { ...state.session, trolleyId: trolleyId.trim().toUpperCase() } }
            : state,
        ),
      setMode: (mode) => set({ mode }),
      end: () => set({ session: null, mode: 'local' }),
    }),
    { name: 'smartcart-session' },
  ),
);
