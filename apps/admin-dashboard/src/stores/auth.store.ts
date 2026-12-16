import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { AdminUser } from '@smartcart/types';
import { MOCK_USERS } from '@smartcart/mock-data/admin';

interface AuthState {
  user: AdminUser | null;
  /** Simulated credential check until Spring Security lands (Phase 05+). */
  login: (email: string, password: string) => boolean;
  logout: () => void;
}

/** Demo password for all mock accounts. */
export const DEMO_PASSWORD = 'demo1234';

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      login: (email, password) => {
        const user = MOCK_USERS.find(
          (u) => u.email.toLowerCase() === email.trim().toLowerCase(),
        );
        if (!user || password !== DEMO_PASSWORD) return false;
        set({ user: { ...user, lastLoginAt: new Date().toISOString() } });
        return true;
      },
      logout: () => set({ user: null }),
    }),
    { name: 'smartcart-admin-auth' },
  ),
);
