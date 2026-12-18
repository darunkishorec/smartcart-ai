import { createApi, createSessionTokenStore } from '@smartcart/api-client';

/**
 * SmartCart backend API singleton for the admin console.
 *
 * Base URL comes from `VITE_API_URL` (default http://localhost:8000/api/v1).
 * Shares the same FastAPI backend + PostgreSQL database as the customer
 * app — one source of truth for sessions, carts, orders and devices.
 * Auth tokens live in sessionStorage; the access token is refreshed
 * silently by the shared ApiClient on 401.
 */
export const adminTokenStore = createSessionTokenStore('smartcart-admin-auth');
export const API_BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:8000/api/v1';

export const api = createApi({
  baseUrl: API_BASE_URL,
  tokenStore: adminTokenStore,
  onSessionExpired: () => {
    try {
      sessionStorage.removeItem('smartcart-admin-auth');
    } catch {
      /* ignore */
    }
  },
});
