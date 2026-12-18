import { create } from 'zustand';

export type SessionBootStatus = 'pending' | 'ready';

/**
 * Non-persisted boot gate. Stays 'pending' on every fresh app launch until
 * bootstrapSession() has validated (or rejected) the persisted session, so
 * shopping routes never render on unverified localStorage state.
 */
interface SessionBootState {
  status: SessionBootStatus;
  setReady: () => void;
}

export const useSessionBootStore = create<SessionBootState>((set) => ({
  status: 'pending',
  setReady: () => set({ status: 'ready' }),
}));
