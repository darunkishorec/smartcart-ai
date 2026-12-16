import { create } from 'zustand';
import type {
  Category,
  InventoryItem,
  Product,
  StoreLayout,
  Trolley,
  TrolleyStatus,
} from '@smartcart/types';
import {
  MOCK_CATEGORIES,
  MOCK_LAYOUTS,
  MOCK_PRODUCTS,
  MOCK_TROLLEYS,
} from '@smartcart/mock-data';

/**
 * Mutable admin data — seeded from mock fixtures.
 * In Phase 05+ mutations become API calls with optimistic updates;
 * this store then holds server state via TanStack Query instead.
 */

interface AdminDataState {
  products: Product[];
  categories: Category[];
  inventory: Record<string, InventoryItem>;
  trolleys: Trolley[];
  layouts: StoreLayout[];

  updateProduct: (id: string, patch: Partial<Product>) => void;
  adjustStock: (productId: string, delta: number) => void;
  addCategory: (category: Category) => void;
  updateCategory: (id: string, patch: Partial<Category>) => void;
  deleteCategory: (id: string) => boolean;
  setTrolleyStatus: (id: string, status: TrolleyStatus) => void;
  publishLayout: (id: string, published: boolean) => void;
}

const REORDER_DEFAULT = 10;

function seedInventory(): Record<string, InventoryItem> {
  const inv: Record<string, InventoryItem> = {};
  for (const p of MOCK_PRODUCTS) {
    inv[p.id] = {
      productId: p.id,
      onHand: p.stockCount ?? 0,
      reserved: p.stockCount ? Math.min(3, Math.floor(p.stockCount * 0.1)) : 0,
      reorderLevel: REORDER_DEFAULT,
    };
  }
  return inv;
}

export const useAdminData = create<AdminDataState>((set, get) => ({
  products: MOCK_PRODUCTS,
  categories: MOCK_CATEGORIES,
  inventory: seedInventory(),
  trolleys: MOCK_TROLLEYS,
  layouts: MOCK_LAYOUTS,

  updateProduct: (id, patch) =>
    set((s) => ({
      products: s.products.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    })),

  adjustStock: (productId, delta) =>
    set((s) => {
      const item = s.inventory[productId];
      const product = s.products.find((p) => p.id === productId);
      if (!item || !product) return s;
      const onHand = Math.max(0, item.onHand + delta);
      const stockCount = onHand;
      return {
        inventory: { ...s.inventory, [productId]: { ...item, onHand } },
        products: s.products.map((p) =>
          p.id === productId ? { ...p, stockCount, inStock: onHand > 0 } : p,
        ),
      };
    }),

  addCategory: (category) =>
    set((s) => ({ categories: [...s.categories, category] })),

  updateCategory: (id, patch) =>
    set((s) => ({
      categories: s.categories.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    })),

  deleteCategory: (id) => {
    const inUse = get().products.some((p) => p.categoryId === id);
    if (inUse) return false;
    set((s) => ({ categories: s.categories.filter((c) => c.id !== id) }));
    return true;
  },

  setTrolleyStatus: (id, status) =>
    set((s) => ({
      trolleys: s.trolleys.map((t) =>
        t.id === id
          ? {
              ...t,
              status,
              sessionId: status === 'active' ? t.sessionId : undefined,
            }
          : t,
      ),
    })),

  publishLayout: (id, published) =>
    set((s) => ({
      layouts: s.layouts.map((l) =>
        l.id === id ? { ...l, published, version: published ? l.version + 1 : l.version } : l,
      ),
    })),
}));
