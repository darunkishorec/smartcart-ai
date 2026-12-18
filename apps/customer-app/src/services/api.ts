import { createApi, createSessionTokenStore } from '@smartcart/api-client';

/**
 * SmartCart backend API singleton (Phase 05).
 *
 * Base URL comes from `VITE_API_URL` (default http://localhost:8000/api/v1).
 * Auth tokens live in sessionStorage via the shared token store; public
 * catalog/layout endpoints work without a session.
 *
 * Services call this and fall back to @smartcart/mock-data fixtures when
 * the backend is unreachable — see catalog.service.ts / layout.service.ts.
 */
export const customerTokenStore = createSessionTokenStore('smartcart-customer-auth');
export const API_BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:8000/api/v1';

export const api = createApi({
  baseUrl: API_BASE_URL,
  tokenStore: customerTokenStore,
  onSessionExpired: () => {
    // Customer app has no login UI yet; just drop stale tokens.
    try {
      sessionStorage.removeItem('smartcart-customer-auth');
    } catch {
      /* ignore */
    }
  },
});
