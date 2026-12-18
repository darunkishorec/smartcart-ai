import type { Category, Product } from '@smartcart/types';
import { MOCK_CATEGORIES, MOCK_PRODUCTS } from '@smartcart/mock-data/catalog';
import { toCategory, toProduct } from '@smartcart/api-client';
import { api } from './api';

/**
 * Catalog service — Phase 05 API-first with mock fallback.
 *
 * Every read tries the FastAPI backend first; on any failure
 * (backend down, network error, 404) it transparently falls back to the
 * shared mock fixtures so the app keeps working in demo mode. The seam is
 * deliberately per-call — once the backend is stable the fallback can be
 * removed without touching UI code.
 *
 * NOTE: backend product ids are UUIDs, so API-sourced products won't match
 * the simulated store layout's productIds until shelf assignments are
 * synced (Phase 05 layout integration). Navigation degrades gracefully.
 */

const NETWORK_DELAY_MS = 220;

function delay<T>(value: T, ms = NETWORK_DELAY_MS): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(value), ms));
}

/** Run `apiCall`; on failure run `mockCall`. */
async function apiOr<T>(apiCall: () => Promise<T>, mockCall: () => Promise<T>): Promise<T> {
  try {
    return await apiCall();
  } catch {
    return mockCall();
  }
}

export const catalogService = {
  listCategories(): Promise<Category[]> {
    return apiOr(
      async () => (await api.categories.list()).map(toCategory),
      () => delay([...MOCK_CATEGORIES].sort((a, b) => a.sortOrder - b.sortOrder)),
    );
  },

  listProducts(): Promise<Product[]> {
    return apiOr(
      async () => {
        const page = await api.products.list({ size: 100 });
        return page.content.map(toProduct);
      },
      () => delay([...MOCK_PRODUCTS]),
    );
  },

  async getProduct(id: string): Promise<Product | null> {
    return apiOr(
      async () => toProduct(await api.products.get(id)),
      async () => {
        await delay(null, 120);
        return MOCK_PRODUCTS.find((p) => p.id === id) ?? null;
      },
    );
  },

  /** Barcode is the primary identification method. */
  async findByBarcode(code: string): Promise<Product | null> {
    const normalized = code.trim();
    return apiOr(
      async () => toProduct(await api.products.byBarcode(normalized)),
      async () => {
        await delay(null, 150);
        return MOCK_PRODUCTS.find((p) => p.barcode === normalized) ?? null;
      },
    );
  },

  /**
   * SKU lookup — no backend endpoint exists yet (products are fetched by
   * id/barcode/search only), so this stays on mock fixtures for now.
   */
  async findBySku(sku: string): Promise<Product | null> {
    const normalized = sku.trim().toLowerCase();
    await delay(null, 120);
    return MOCK_PRODUCTS.find((p) => p.sku.toLowerCase() === normalized) ?? null;
  },
};
