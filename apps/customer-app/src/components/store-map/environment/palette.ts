/** Muted, realistic product-pack palette (deterministic per product id). */
export const PRODUCT_COLORS = [
  '#e11d48', '#2563eb', '#059669', '#d97706', '#7c3aed', '#0891b2',
  '#dc2626', '#4f46e5', '#65a30d', '#c2410c', '#0d9488', '#9333ea',
  '#ca8a04', '#475569', '#be185d', '#1d4ed8',
];

/** Stable hash → palette index so a product keeps its color everywhere. */
export function productColor(id: string): string {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return PRODUCT_COLORS[h % PRODUCT_COLORS.length];
}
