import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/**
 * Customer profile for the laptop prototype.
 *
 * This is LOCAL identification only — name + mobile collected on the
 * welcome screen. It is NOT production authentication: there is no OTP,
 * no password, and the backend account (when reachable) is a generated
 * guest credential. Mobile is stored locally so the backend identity can
 * be re-derived; it is never rendered in full or sent to the digital
 * twin.
 */
export interface CustomerProfile {
  name: string;
  /** Normalized 10-digit Indian mobile. */
  mobile: string;
}

interface CustomerState {
  customer: CustomerProfile | null;
  register: (profile: CustomerProfile) => void;
  clear: () => void;
}

export const useCustomerStore = create<CustomerState>()(
  persist(
    (set) => ({
      customer: null,
      register: (customer) => set({ customer }),
      clear: () => set({ customer: null }),
    }),
    { name: 'smartcart-customer' },
  ),
);
