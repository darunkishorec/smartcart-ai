import { createApi, createSessionTokenStore } from '@smartcart/api-client';

/**
 * Admin dashboard API singleton.
 *
 * Base URL comes from `VITE_API_URL` (default http://localhost:8080/api/v1).
 * Access tokens live in memory + refresh token in sessionStorage; pages fall
 * back to @smartcart/mock-data fixtures when the backend is unreachable.
 */
export const adminTokenStore = createSessionTokenStore('smartcart-admin-api-auth');

export const api = createApi({
  baseUrl: import.meta.env.VITE_API_URL ?? 'http://localhost:8080/api/v1',
  tokenStore: adminTokenStore,
  onSessionExpired: () => {
    adminTokenStore.clear();
  },
});
