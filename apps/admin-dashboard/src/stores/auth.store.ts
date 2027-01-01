import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { AdminUser } from '@smartcart/types';
import { MOCK_USERS } from '@smartcart/mock-data/admin';
import { api, adminTokenStore } from '../services/api';

interface AuthState {
  user: AdminUser | null;
  /**
   * Tries real backend auth first (admin@smartcart.demo / demo1234 after
   * `seed_dev.py`); falls back to simulated demo credentials when the
   * backend is unreachable.
   */
  login: (email: string, password: string) => Promise<boolean>;
  logout: () => void;
}

/** Demo password for all mock accounts and the seeded dev admin. */
export const DEMO_PASSWORD = 'demo1234';

function toAdminUser(u: { id: string; email: string; name?: string; roles?: string[] }): AdminUser {
  const isAdmin = (u.roles ?? []).includes('ADMIN');
  return {
    id: u.id,
    name: u.name ?? u.email,
    email: u.email,
    role: isAdmin ? 'super_admin' : 'staff',
    storeId: '',
  };
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      login: async (email, password) => {
        // Real backend auth — seeded dev admin: admin@smartcart.demo / demo1234
        try {
          const tokens = await api.auth.login({ email: email.trim(), password });
          adminTokenStore.setTokens(tokens);
          set({ user: toAdminUser(tokens.user) });
          return true;
        } catch {
          /* backend unreachable or invalid — try demo credentials */
        }
        const user = MOCK_USERS.find(
          (u) => u.email.toLowerCase() === email.trim().toLowerCase(),
        );
        if (!user || password !== DEMO_PASSWORD) return false;
        set({ user: { ...user, lastLoginAt: new Date().toISOString() } });
        return true;
      },
      logout: () => {
        adminTokenStore.clear();
        set({ user: null });
      },
    }),
    { name: 'smartcart-admin-auth' },
  ),
);
