import type { CartItem } from '@smartcart/types';
import { ApiError, toCartSnapshot } from '@smartcart/api-client';
import { api, customerTokenStore } from './api';
import { ensureStoredCustomerIdentity } from './customerAuth.service';
import { useSessionStore } from '../stores/session.store';
import { useCustomerStore } from '../stores/customer.store';
import { useScannerDiagnostics } from '../stores/scannerDiagnostics.store';

/**
 * Backend session & cart sync (Phase 05).
 *
 * Real integration path for the customer shopping flow:
 *   guest auth → resolve trolley/store UUIDs → POST /sessions →
 *   cart mutations mirrored to /sessions/{id}/cart*.
 *
 * Every entry point fails soft: if the backend is unreachable or any
 * call errors, the app keeps running on the local zustand cart exactly
 * as before. Nothing here fabricates data.
 */

interface GuestCreds {
  email: string;
  password: string;
}

const GUEST_KEY = 'smartcart-guest-creds';
const STORE_CODE = 'FM-001'; // seeded demo store (FreshMart Downtown)

let backendSessionId: string | null = null;
let ensurePromise: Promise<string | null> | null = null;
/** Last error from ensureBackendSession — lets callers distinguish
 *  network-offline (ApiError status 0) from invalid/expired sessions. */
let lastSessionError: unknown = null;
/** productId → backend cart item UUID, refreshed from GET cart. */
const itemIdByProduct = new Map<string, string>();
let cartHydrator: ((items: CartItem[]) => void) | null = null;

export function registerCartHydrator(fn: (items: CartItem[]) => void) {
  cartHydrator = fn;
}

export function getBackendSessionId(): string | null {
  return backendSessionId;
}

export function getLastSessionError(): unknown {
  return lastSessionError;
}

/** Drop the cached backend session id (e.g. after a 404 SESSION_NOT_FOUND)
 *  so the next sync re-resolves auth + active session. */
export function invalidateBackendSession(): void {
  backendSessionId = null;
  itemIdByProduct.clear();
  useScannerDiagnostics.getState().set({ sessionId: null, sessionMode: 'none' });
}

function loadGuestCreds(): GuestCreds | null {
  try {
    const raw = localStorage.getItem(GUEST_KEY);
    return raw ? (JSON.parse(raw) as GuestCreds) : null;
  } catch {
    return null;
  }
}

function saveGuestCreds(creds: GuestCreds) {
  try {
    localStorage.setItem(GUEST_KEY, JSON.stringify(creds));
  } catch {
    /* storage blocked — session just won't survive reload */
  }
}

/** Ensure a JWT exists: reuse stored session, else re-auth the onboarded
 *  customer, else login/register a guest (guest-only usage). */
async function ensureAuth(): Promise<void> {
  try {
    await api.users.me();
    return;
  } catch {
    /* not authenticated — continue */
  }

  // An onboarded customer must re-bind to THEIR account — falling back to
  // a throwaway guest here would attach the cart to the wrong identity.
  if (useCustomerStore.getState().customer) {
    await ensureStoredCustomerIdentity();
    return;
  }

  const stored = loadGuestCreds();
  if (stored) {
    try {
      const tokens = await api.auth.login(stored);
      customerTokenStore.setTokens(tokens);
      return;
    } catch {
      /* stale creds — register a fresh guest below */
    }
  }

  const email = `guest-${crypto.randomUUID().slice(0, 8)}@smartcart.app`;
  const password = `Gst!${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
  const tokens = await api.auth.register({
    name: 'Guest Shopper',
    email,
    password,
  });
  customerTokenStore.setTokens(tokens);
  saveGuestCreds({ email, password });
}

/** Resolve the demo store + the shopper's trolley code to backend UUIDs. */
async function resolveIds(): Promise<{ storeId: string; trolleyId: string } | null> {
  const stores = await api.stores.list({ size: 50 });
  const store =
    stores.content.find((s) => s.storeCode === STORE_CODE) ?? stores.content[0];
  if (!store) return null;

  const trolleyCode =
    useSessionStore.getState().session?.trolleyId ?? 'A-102';
  const trolleys = await api.trolleys.list({ storeId: store.id, size: 100 });
  const trolley = trolleys.content.find((t) => t.trolleyCode === trolleyCode);
  if (!trolley) return null;
  return { storeId: store.id, trolleyId: trolley.id };
}

/**
 * Ensure a backend shopping session exists; returns its id or null when
 * the backend path is unavailable (caller falls back to local-only mode).
 */
export function ensureBackendSession(): Promise<string | null> {
  if (backendSessionId) return Promise.resolve(backendSessionId);
  if (!ensurePromise) {
    ensurePromise = (async () => {
      try {
        await ensureAuth();
        const ids = await resolveIds();
        if (!ids) {
          lastSessionError = new ApiError(404, 'STORE_TROLLEY_UNRESOLVED', 'Store/trolley resolution failed');
          useScannerDiagnostics.getState().set({ sessionError: 'Store/trolley resolution failed', sessionMode: 'local' });
          useSessionStore.getState().setMode('local');
          return null;
        }
        let sessionId: string | null = null;
        try {
          const active = await api.sessions.active();
          sessionId = active.id;
        } catch (err) {
          if (!(err instanceof ApiError && err.status === 404)) throw err;
        }
        if (!sessionId) {
          const started = await api.sessions.start(ids);
          sessionId = started.id;
        }
        backendSessionId = sessionId;
        lastSessionError = null;
        useSessionStore.getState().setMode('live');
        useScannerDiagnostics.getState().set({ sessionId, sessionError: null, sessionMode: 'live' });
        void import('./realtime.service')
          .then((m) => m.connectSessionRealtime(sessionId))
          .catch(() => {});
        await refreshCart();
        return sessionId;
      } catch (err) {
        lastSessionError = err;
        useSessionStore.getState().setMode('local');
        useScannerDiagnostics.getState().set({
          sessionError: err instanceof Error ? err.message : 'Backend session unavailable',
          sessionMode: 'local',
        });
        return null;
      } finally {
        ensurePromise = null;
      }
    })();
  }
  return ensurePromise;
}

/** End the backend shopping session (COMPLETED) and reset sync state. */
export async function endBackendSession(): Promise<void> {
  const sessionId = backendSessionId;
  void import('./realtime.service')
    .then((m) => m.disconnectRealtime())
    .catch(() => {});
  backendSessionId = null;
  useScannerDiagnostics.getState().set({ sessionId: null, sessionError: null, sessionMode: 'none' });
  itemIdByProduct.clear();
  if (!sessionId) return;
  try {
    await api.sessions.end(sessionId);
  } catch {
    /* session may already be closed or backend unreachable */
  }
}

/** Pull the server cart and hydrate the local store + item-id map. */
export async function refreshCart(): Promise<void> {
  if (!backendSessionId) return;
  try {
    const dto = await api.cart.get(backendSessionId);
    const snap = toCartSnapshot(dto);
    itemIdByProduct.clear();
    for (const i of snap.items) {
      if (i.id) itemIdByProduct.set(i.productId, i.id);
    }
    cartHydrator?.(snap.items);
  } catch {
    /* keep local cart on failure */
  }
}

async function serverItemId(productId: string): Promise<string | null> {
  const known = itemIdByProduct.get(productId);
  if (known) return known;
  await refreshCart();
  return itemIdByProduct.get(productId) ?? null;
}

// -- cart mutations (called by cart.store after local updates) ---------------

/** Delta-add `quantity` of `productId` to the server cart. */
export async function pushAddItem(productId: string, quantity: number): Promise<boolean> {
  const sessionId = await ensureBackendSession();
  if (!sessionId || quantity <= 0) return false;
  try {
    await api.cart.addItem(sessionId, productId, quantity);
    await refreshCart();
    return true;
  } catch {
    return false;
  }
}

/** Set absolute quantity for `productId` (0 removes). */
export async function pushSetQuantity(productId: string, quantity: number): Promise<void> {
  const sessionId = await ensureBackendSession();
  if (!sessionId) return;
  try {
    if (quantity <= 0) {
      const itemId = await serverItemId(productId);
      if (itemId) {
        await api.cart.removeItem(itemId);
        await refreshCart();
      }
      return;
    }
    const itemId = await serverItemId(productId);
    if (!itemId) {
      // Item not on server yet — add the delta.
      await api.cart.addItem(sessionId, productId, quantity);
    } else {
      await api.cart.updateItem(itemId, quantity);
    }
    await refreshCart();
  } catch {
    /* local cart already reflects the change */
  }
}

export async function pushRemoveItem(productId: string): Promise<void> {
  await pushSetQuantity(productId, 0);
}
