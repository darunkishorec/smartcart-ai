import { api, customerTokenStore } from './api';
import { endBackendSession, ensureBackendSession } from './sessionSync.service';
import { useSessionStore } from '../stores/session.store';
import { useCustomerStore } from '../stores/customer.store';
import { useCartStore } from '../stores/cart.store';

/**
 * Customer onboarding & session bootstrap (Phase 01.5).
 *
 * Prototype identification flow:
 *   name + Indian mobile → backend guest account (real register/login
 *   when reachable) → backend shopping session → local session + cart.
 *
 * The mobile-derived email (`customer-<mobile>@smartcart.local`) is an
 * internal identifier — it is never displayed. Generated credentials are
 * stored in localStorage like the existing guest-creds flow. This is NOT
 * production authentication: no OTP, no verified phone ownership.
 */

const CREDS_KEY = 'smartcart-customer-creds';

interface CustomerCreds {
  email: string;
  password: string;
}

function loadCreds(): CustomerCreds | null {
  try {
    const raw = localStorage.getItem(CREDS_KEY);
    return raw ? (JSON.parse(raw) as CustomerCreds) : null;
  } catch {
    return null;
  }
}

function saveCreds(creds: CustomerCreds): void {
  try {
    localStorage.setItem(CREDS_KEY, JSON.stringify(creds));
  } catch {
    /* storage blocked — session just won't survive reload */
  }
}

function newPassword(): string {
  return `Cst!${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
}

/**
 * Ensure a backend identity for this customer exists.
 * Order: existing token → stored creds login → register new account.
 * Throws when the backend path fails (caller falls back to local mode).
 */
async function ensureCustomerIdentity(name: string, mobile: string): Promise<void> {
  const email = `customer-${mobile}@smartcart.local`;

  try {
    await api.users.me();
    return; // already authenticated on this device
  } catch {
    /* continue */
  }

  const stored = loadCreds();
  if (stored && stored.email === email) {
    try {
      const tokens = await api.auth.login({ email, password: stored.password });
      customerTokenStore.setTokens(tokens);
      return;
    } catch {
      /* stale creds — fall through to register */
    }
  }

  const password = stored?.email === email ? stored.password : newPassword();
  try {
    const tokens = await api.auth.register({
      name,
      email,
      password,
      phone: `+91${mobile}`,
    });
    customerTokenStore.setTokens(tokens);
    saveCreds({ email, password });
  } catch (registerErr) {
    // Email already registered (e.g. creds lost) — try stored password,
    // otherwise surface the failure so the caller can go local-only.
    if (stored) {
      try {
        const tokens = await api.auth.login({ email, password: stored.password });
        customerTokenStore.setTokens(tokens);
        return;
      } catch {
        /* fall through */
      }
    }
    throw registerErr;
  }
}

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
    return { mode: 'live' };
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
