/**
 * Static UI constants for Phase 01.
 *
 * Store/session values below are SIMULATED placeholders so the shell can
 * render realistic chrome. Real session bootstrap arrives in Phase 02
 * (trolley activation) and Phase 05+ (backend).
 */

export const STORE_INFO = {
  name: 'FreshMart Downtown',
  branch: 'Flagship Store',
} as const;

/** Simulated trolley identity shown in the header until Phase 02. */
export const MOCK_TROLLEY = {
  id: 'A-102',
  status: 'active' as const,
} as const;

export const CURRENCY = 'INR';

export function formatPrice(priceMinor: number, currency = CURRENCY): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    maximumFractionDigits: priceMinor % 100 === 0 ? 0 : 2,
  }).format(priceMinor / 100);
}
