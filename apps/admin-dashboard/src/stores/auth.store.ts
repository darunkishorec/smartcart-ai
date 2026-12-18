import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { AdminRole, AdminUser } from '@smartcart/types';
import { api, adminTokenStore } from '../services/api';

/**
 * Admin console auth — real FastAPI backend (Phase 03).
 *
 * Login hits POST /auth/login; the returned roles must include ADMIN or
 * STAFF (backend /admin/* endpoints enforce the same via require_roles).
 * Only the user profile is persisted — tokens live in the api-client
 * session token store and are silently refreshed on 401.
 */

type BootStatus = 'idle' | 'checking' | 'ready';

/** Backend role names allowed into the console. */
const STAFF_ROLES = new Set(['ADMIN', 'STAFF']);

function toAdminRole(roles: string[]): AdminRole | null {
  if (roles.includes('ADMIN')) return 'super_admin';
  if (roles.includes('STAFF')) return 'staff';
  return null;
}

interface AuthState {
  user: AdminUser | null;
  /** 'checking' while a persisted session is re-validated on boot. */
  status: BootStatus;
  login: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  logout: () => void;
  /** Re-validate a persisted user against the backend once per launch. */
  restore: () => Promise<void>;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      status: 'idle',

      login: async (email, password) => {
        try {
          const tokens = await api.auth.login({ email: email.trim(), password });
          const backendRoles = tokens.user.roles ?? [];
          const role = toAdminRole(backendRoles);
          if (!role || !backendRoles.some((r) => STAFF_ROLES.has(r))) {
            adminTokenStore.clear();
            return { ok: false, error: 'This account does not have admin access.' };
          }
          adminTokenStore.setTokens(tokens);
          set({
            user: {
              id: tokens.user.id,
              name: tokens.user.name,
              email: tokens.user.email,
              role,
              storeId: '',
              lastLoginAt: new Date().toISOString(),
            },
            status: 'ready',
          });
          return { ok: true };
        } catch (err) {
          const message =
            err instanceof Error && 'status' in err && (err as { status: number }).status === 0
              ? 'Backend unreachable — check that the API server is running.'
              : err instanceof Error
                ? err.message
                : 'Login failed';
          return { ok: false, error: message };
        }
      },

      logout: () => {
        const refreshToken = adminTokenStore.getRefreshToken();
        adminTokenStore.clear();
        set({ user: null, status: 'ready' });
        if (refreshToken) void api.auth.logout(refreshToken).catch(() => {});
      },

      restore: async () => {
        if (!get().user) {
          set({ status: 'ready' });
          return;
        }
        set({ status: 'checking' });
        try {
          // users.me() triggers a silent token refresh on 401.
          await api.users.me();
          set({ status: 'ready' });
        } catch {
          adminTokenStore.clear();
          set({ user: null, status: 'ready' });
        }
      },
    }),
    {
      name: 'smartcart-admin-auth',
      // Persist only the profile — tokens/status are re-validated on boot.
      partialize: (state) => ({ user: state.user }),
    },
  ),
);
