import type { StoreLayout } from '@smartcart/types';
import { MOCK_LAYOUTS } from '@smartcart/mock-data/admin';
import { toStoreLayout } from '@smartcart/api-client';
import { api } from './api';

/**
 * Layout service — Phase 05 API-first with mock fallback.
 *
 * Fetches the published layout for the store's first backend store record;
 * falls back to the shared mock layouts when the backend is unreachable.
 * Same StoreLayout contract the store editor writes.
 */

const delay = <T>(value: T, ms = 150): Promise<T> =>
  new Promise((r) => setTimeout(() => r(value), ms));

async function fetchPublishedLayout(): Promise<StoreLayout | null> {
  const stores = await api.stores.list({ size: 1 });
  const store = stores.content[0];
  if (!store) return null;
  const layout = await api.layouts.publishedForStore(store.id);
  return layout ? toStoreLayout(layout) : null;
}

export const layoutService = {
  async publishedLayout(): Promise<StoreLayout | null> {
    try {
      const layout = await fetchPublishedLayout();
      if (layout) return layout;
    } catch {
      /* backend unavailable — fall through to fixtures */
    }
    return delay(MOCK_LAYOUTS.find((l) => l.published) ?? MOCK_LAYOUTS[0] ?? null);
  },
};
