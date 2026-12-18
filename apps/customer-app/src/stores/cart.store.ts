import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { CartItem, Product } from '@smartcart/types';
import {
  pushAddItem,
  pushRemoveItem,
  pushSetQuantity,
  registerCartHydrator,
} from '../services/sessionSync.service';
import { playProductRemoval, playScanSuccess } from '../services/sound.service';

interface CartState {
  items: CartItem[];
  /**
   * Add a product. Merges into the existing line (no duplicate rows) and
   * clamps to available stock. Returns the quantity actually added.
   */
  addProduct: (product: Product, quantity?: number, sync?: boolean) => number;
  setQuantity: (productId: string, quantity: number) => void;
  removeProduct: (productId: string) => void;
  clear: () => void;
}

function clampQty(product: Product, requested: number): number {
  if (!product.inStock) return 0;
  const max = product.stockCount ?? Number.MAX_SAFE_INTEGER;
  return Math.max(0, Math.min(requested, max));
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],

      addProduct: (product, quantity = 1, sync = true) => {
        const { items } = get();
        const existing = items.find((i) => i.productId === product.id);
        const currentQty = existing?.quantity ?? 0;
        // Clamp the *resulting* quantity to stock.
        const allowed = clampQty(product, currentQty + quantity);
        const added = allowed - currentQty;
        if (added <= 0) return 0;

        if (existing) {
          set({
            items: items.map((i) =>
              i.productId === product.id
                ? { ...i, quantity: allowed }
                : i,
            ),
          });
        } else {
          set({
            items: [
              ...items,
              {
                productId: product.id,
                quantity: allowed,
                unitPriceMinor: product.priceMinor,
              },
            ],
          });
        }
        // Mirror the delta to the backend cart when reachable (no-op in
        // demo mode — see sessionSync.service.ts).
        if (sync && added > 0) void pushAddItem(product.id, added);
        return added;
      },

      setQuantity: (productId, quantity) => {
        const prev = get().items.find((i) => i.productId === productId)?.quantity ?? 0;
        set((state) => ({
          items:
            quantity <= 0
              ? state.items.filter((i) => i.productId !== productId)
              : state.items.map((i) =>
                  i.productId === productId ? { ...i, quantity } : i,
                ),
        }));
        if (quantity > prev) playScanSuccess();
        else if (quantity < prev) playProductRemoval();
        void pushSetQuantity(productId, quantity);
      },

      removeProduct: (productId) => {
        set((state) => ({
          items: state.items.filter((i) => i.productId !== productId),
        }));
        playProductRemoval();
        void pushRemoveItem(productId);
      },

      clear: () => set({ items: [] }),
    }),
    { name: 'smartcart-cart' },
  ),
);

// Server cart → local store hydration (no-op until a backend session
// exists; see sessionSync.service.ts).
registerCartHydrator((items) => {
  useCartStore.setState({ items });
});

/** Derived totals — kept out of the store to avoid stale duplicates. */
export function cartTotals(items: CartItem[]) {
  const itemCount = items.reduce((sum, i) => sum + i.quantity, 0);
  const subtotalMinor = items.reduce(
    (sum, i) => sum + i.quantity * i.unitPriceMinor,
    0,
  );
  return { itemCount, subtotalMinor };
}
