import { ApiError } from '@smartcart/api-client';
import { api } from './api';
import { ensureCustomerIdentity } from './customerAuth.service';
import {
  endBackendSession,
  ensureBackendSession,
  getLastSessionError,
} from './sessionSync.service';
import { useSessionStore } from '../stores/session.store';
import { useSessionBootStore } from '../stores/sessionBoot.store';
import { useCustomerStore } from '../stores/customer.store';
import { useCartStore } from '../stores/cart.store';

/**
 * Customer onboarding & session bootstrap (Phase 01.5).
 *
 * Prototype identification flow:
 *   name + Indian mobile → backend customer account (see
 *   customerAuth.service.ts) → backend shopping session → local session
 *   + cart. The mobile-derived email is an internal identifier — never
 *   displayed. This is NOT production authentication: no OTP, no
 *   verified phone ownership.
 */

export interface StartShoppingInput {
  name: string;
  /** Normalized 10-digit mobile (validateMobile().value). */
  mobile: string;
  trolleyId: string;
}

export interface StartShoppingResult {
  /** 'live' = backend session synced; 'local' = prototype offline mode. */
  mode: 'live' | 'local';
}

/**
 * Bootstrap a shopping session. Idempotent: an existing active session
 * short-circuits, so double-clicks can't create duplicates.
 */
export async function startShopping(input: StartShoppingInput): Promise<StartShoppingResult> {
  if (useSessionStore.getState().session) {
    // Session already active (e.g. restored) — report the real sync state.
    const sessionId = await ensureBackendSession();
    return { mode: sessionId ? 'live' : 'local' };
  }

  // Local session first so resolveIds() sees the trolley code.
  useSessionStore.getState().activate(input.trolleyId);

  let mode: StartShoppingResult['mode'] = 'local';
  try {
    await ensureCustomerIdentity(input.name, input.mobile);
    const backendSessionId = await ensureBackendSession();
    mode = backendSessionId ? 'live' : 'local';
  } catch {
    /* backend unreachable — local prototype mode, cart still works */
  }

  useCustomerStore.getState().register({ name: input.name, mobile: input.mobile });
  return { mode };
}

/**
 * End the shopping session: closes the backend session when reachable,
 * clears local session + cart. The customer profile is kept on the
 * device so the welcome screen can greet them again.
 */
export async function endShopping(): Promise<void> {
  await endBackendSession();
  useCartStore.getState().clear();
  useSessionStore.getState().end();
}

// ---------------------------------------------------------------------------
// Boot-time session restore (lock-screen gate)
// ---------------------------------------------------------------------------

export type RestoreOutcome = 'live' | 'offline' | 'none';

function isNetworkError(err: unknown): boolean {
  return err instanceof ApiError && err.status === 0;
}

/**
 * Validate a persisted local session against the backend on app launch.
 *
 *  - 'live'    → backend session confirmed/restored; cart re-hydrated.
 *  - 'offline' → backend unreachable; session kept in local prototype mode.
 *  - 'none'    → no session, or the persisted session failed backend
 *                validation (expired/invalid auth, missing trolley) — local
 *                session + cart are cleared and the lock screen shows.
 *
 * localStorage is never trusted as proof of an active backend session.
 */
export async function restoreShoppingSession(): Promise<RestoreOutcome> {
  if (!useSessionStore.getState().session) return 'none';

  const customer = useCustomerStore.getState().customer;
  if (!customer) {
    // No stored identity to re-authenticate with — force re-onboarding.
    await endShopping();
    return 'none';
  }

  try {
    await ensureCustomerIdentity(customer.name, customer.mobile);
  } catch (err) {
    if (isNetworkError(err)) {
      useSessionStore.getState().setMode('local');
      return 'offline';
    }
    await endShopping();
    return 'none';
  }

  const sessionId = await ensureBackendSession();
  if (sessionId) {
    // Adopt the backend session's trolley code if it differs from the
    // persisted one (e.g. trolley reassigned or code corrected).
    try {
      const remote = await api.sessions.get(sessionId);
      const local = useSessionStore.getState().session;
      if (remote.trolleyCode && local && remote.trolleyCode !== local.trolleyId) {
        useSessionStore.getState().setTrolley(remote.trolleyCode);
      }
    } catch {
      /* cosmetic sync only — session itself is valid */
    }
    return 'live';
  }

  if (isNetworkError(getLastSessionError())) {
    useSessionStore.getState().setMode('local');
    return 'offline';
  }

  // Backend reachable but session/auth could not be established.
  await endShopping();
  return 'none';
}

let bootPromise: Promise<RestoreOutcome> | null = null;

/**
 * Run the boot-time session gate exactly once per app launch.
 * Idempotent (StrictMode double-mount safe); always flips the boot store
 * to 'ready' so the UI gate can never hang.
 */
export function bootstrapSession(): Promise<RestoreOutcome> {
  if (!bootPromise) {
    bootPromise = (async () => {
      try {
        return await restoreShoppingSession();
      } catch {
        return 'offline' as RestoreOutcome;
      } finally {
        useSessionBootStore.getState().setReady();
        bootPromise = null;
      }
    })();
  }
  return bootPromise;
}
