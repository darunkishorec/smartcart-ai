import { api, customerTokenStore } from './api';
import { useCustomerStore } from '../stores/customer.store';

/**
 * Customer backend identity (Phase 01).
 *
 * The lock screen collects name + Indian mobile; the backend account is
 * derived deterministically as `customer-<mobile>@smartcart.local` with a
 * generated password persisted in localStorage (same trust level as the
 * existing guest-creds flow). This is prototype identification, NOT
 * production auth — no OTP, no verified phone ownership.
 *
 * Shared by onboarding.service (explicit start) and sessionSync.service
 * (silent re-auth on reconnect) so a restored session always re-binds to
 * the real customer account, never a throwaway guest.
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
 * Throws when the backend path fails (caller decides offline vs invalid).
 */
export async function ensureCustomerIdentity(name: string, mobile: string): Promise<void> {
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

/**
 * Silent re-auth for an already-onboarded device: re-derives the customer
 * identity from the persisted profile. Returns false when no customer
 * profile exists (caller may fall back to guest auth).
 */
export async function ensureStoredCustomerIdentity(): Promise<boolean> {
  const customer = useCustomerStore.getState().customer;
  if (!customer) return false;
  await ensureCustomerIdentity(customer.name, customer.mobile);
  return true;
}
