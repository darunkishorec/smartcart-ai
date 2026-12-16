import type { Category, Product } from '@smartcart/types';
import { MOCK_CATEGORIES, MOCK_PRODUCTS } from '@smartcart/mock-data/catalog';

/**
 * Catalog service — Phase 02 mock implementation.
 *
 * Every function is async with a small artificial delay so loading
 * states behave like a real network layer. In Phase 05+ these calls are
 * replaced by @smartcart/api-client endpoints against Spring Boot;
 * the signatures below are the intended contract.
 */

const NETWORK_DELAY_MS = 220;

function delay<T>(value: T, ms = NETWORK_DELAY_MS): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(value), ms));
}

export const catalogService = {
  listCategories(): Promise<Category[]> {
    return delay([...MOCK_CATEGORIES].sort((a, b) => a.sortOrder - b.sortOrder));
  },

  listProducts(): Promise<Product[]> {
    return delay([...MOCK_PRODUCTS]);
  },

  async getProduct(id: string): Promise<Product | null> {
    await delay(null, 120);
    return MOCK_PRODUCTS.find((p) => p.id === id) ?? null;
  },

  /** Barcode is the primary identification method. */
  async findByBarcode(code: string): Promise<Product | null> {
    const normalized = code.trim();
    await delay(null, 150);
    return MOCK_PRODUCTS.find((p) => p.barcode === normalized) ?? null;
  },

  async findBySku(sku: string): Promise<Product | null> {
    const normalized = sku.trim().toLowerCase();
    await delay(null, 120);
    return MOCK_PRODUCTS.find((p) => p.sku.toLowerCase() === normalized) ?? null;
  },
};
