import type { StoreLayout } from '@smartcart/types';
import { MOCK_LAYOUTS } from '@smartcart/mock-data/admin';

/**
 * Layout service — Phase 04 mock.
 * Returns the published store layout; Phase 05+ fetches it from the
 * backend (same StoreLayout contract the editor writes).
 */

const delay = <T>(value: T, ms = 150): Promise<T> =>
  new Promise((r) => setTimeout(() => r(value), ms));

export const layoutService = {
  async publishedLayout(): Promise<StoreLayout | null> {
    return delay(MOCK_LAYOUTS.find((l) => l.published) ?? MOCK_LAYOUTS[0] ?? null);
  },
};
