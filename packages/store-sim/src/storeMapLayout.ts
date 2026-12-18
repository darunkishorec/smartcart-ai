import type { Product, StoreLayout } from '@smartcart/types';
import { MOCK_PRODUCTS, MOCK_STORE_ID } from '@smartcart/mock-data/catalog';

/**
 * Demo supermarket layout for the live Store Map digital twin.
 *
 * SIMULATED data — richer than the admin fixture layout because the map
 * needs 12 distinguishable sections. Same StoreLayout contract, so the
 * layout-engine (grid, A*, shelf placement) applies unchanged.
 * Phase 05 replaces this with GET /api/store/map/layout.
 */

// Extra map-only demo products for sections the shared catalog doesn't
// cover (personal care, meat & seafood). Not added to the shop catalog.
const MAP_EXTRA_PRODUCTS: Product[] = [
  { id: 'mp-001', sku: 'PCC-001', name: 'Herbal Shampoo 340ml', brand: 'Vatika', categoryId: 'household', priceMinor: 28900, currency: 'INR', barcode: '8902000100011', inStock: true, stockCount: 30, tags: ['personal-care'] },
  { id: 'mp-002', sku: 'PCC-002', name: 'Charcoal Face Wash', brand: 'Himalaya', categoryId: 'household', priceMinor: 19500, currency: 'INR', barcode: '8902000100028', inStock: true, stockCount: 25, tags: ['personal-care'] },
  { id: 'mp-003', sku: 'PCC-003', name: 'Sunscreen SPF 50', brand: 'Neutrogena', categoryId: 'household', priceMinor: 89900, currency: 'INR', barcode: '8902000100035', inStock: true, stockCount: 12, tags: ['personal-care', 'premium'] },
  { id: 'mp-004', sku: 'PCC-004', name: 'Dental Care Kit', brand: 'Dove', categoryId: 'household', priceMinor: 24500, currency: 'INR', barcode: '8902000100042', inStock: true, stockCount: 20, tags: ['personal-care'] },
  { id: 'mp-005', sku: 'MEA-001', name: 'Chicken Breast 500g', brand: 'FreshFarm', categoryId: 'frozen', priceMinor: 32900, currency: 'INR', barcode: '8902000200018', inStock: true, stockCount: 15, tags: ['high-protein'] },
  { id: 'mp-006', sku: 'MEA-002', name: 'Atlantic Salmon Fillet', brand: 'OceanFresh', categoryId: 'frozen', priceMinor: 54900, currency: 'INR', barcode: '8902000200025', inStock: true, stockCount: 8, tags: ['high-protein', 'premium'] },
  { id: 'mp-007', sku: 'MEA-003', name: 'Prawns Cleaned 250g', brand: 'SeaDelight', categoryId: 'frozen', priceMinor: 42500, currency: 'INR', barcode: '8902000200032', inStock: true, stockCount: 10, tags: ['high-protein'] },
  { id: 'mp-008', sku: 'MEA-004', name: 'Lamb Chops 400g', brand: 'FreshFarm', categoryId: 'frozen', priceMinor: 61500, currency: 'INR', barcode: '8902000200049', inStock: false, stockCount: 0, tags: ['high-protein', 'premium'] },
];

export const MAP_PRODUCTS: Product[] = [...MOCK_PRODUCTS, ...MAP_EXTRA_PRODUCTS];

const byCategory = (ids: string[]) =>
  MAP_PRODUCTS.filter((p) => ids.includes(p.categoryId)).map((p) => p.id);

export const DEMO_LAYOUT: StoreLayout = {
  id: 'layout-map-demo',
  storeId: MOCK_STORE_ID,
  name: 'FreshMart — Live Floor',
  dimensions: { width: 64, depth: 44 },
  aisles: [
    // Checkout lane (not a shopping section — queue corridor up front)
    { id: 'sec-checkout', name: 'Checkout Lane', orientation: 'horizontal', offset: 4.5, length: 56 },
    // Horizontal aisles (run west→east)
    { id: 'sec-produce', name: 'Fruits & Vegetables', orientation: 'horizontal', offset: 10, length: 56 },
    { id: 'sec-dairy', name: 'Dairy Products', orientation: 'horizontal', offset: 16, length: 56 },
    { id: 'sec-bakery', name: 'Bakery', orientation: 'horizontal', offset: 22, length: 56 },
    { id: 'sec-beverages', name: 'Beverages', orientation: 'horizontal', offset: 28, length: 56 },
    { id: 'sec-snacks', name: 'Snacks & Confectionery', orientation: 'horizontal', offset: 34, length: 56 },
    { id: 'sec-household', name: 'Household Essentials', orientation: 'horizontal', offset: 40, length: 56 },
    // Vertical aisles (run north→south)
    { id: 'sec-personal', name: 'Personal Care', orientation: 'vertical', offset: 12, length: 34 },
    { id: 'sec-frozen', name: 'Frozen Foods', orientation: 'vertical', offset: 24, length: 34 },
    { id: 'sec-meat', name: 'Meat & Seafood', orientation: 'vertical', offset: 48, length: 34 },
  ],
  shelves: [
    // Produce — two faces
    { id: 'sh-pro-1', aisleId: 'sec-produce', positionAlong: 14, facing: 'south', productIds: byCategory(['produce']), label: 'P1' },
    { id: 'sh-pro-2', aisleId: 'sec-produce', positionAlong: 38, facing: 'north', productIds: byCategory(['produce']).slice(0, 3), label: 'P2' },
    // Dairy
    { id: 'sh-dai-1', aisleId: 'sec-dairy', positionAlong: 18, facing: 'south', productIds: byCategory(['dairy']), label: 'D1' },
    { id: 'sh-dai-2', aisleId: 'sec-dairy', positionAlong: 42, facing: 'north', productIds: byCategory(['dairy']).slice(0, 3), label: 'D2' },
    // Bakery
    { id: 'sh-bak-1', aisleId: 'sec-bakery', positionAlong: 12, facing: 'south', productIds: byCategory(['bakery']), label: 'B1' },
    { id: 'sh-bak-2', aisleId: 'sec-bakery', positionAlong: 36, facing: 'north', productIds: byCategory(['bakery']).slice(0, 2), label: 'B2' },
    // Beverages
    { id: 'sh-bev-1', aisleId: 'sec-beverages', positionAlong: 16, facing: 'south', productIds: byCategory(['beverages']), label: 'V1' },
    { id: 'sh-bev-2', aisleId: 'sec-beverages', positionAlong: 44, facing: 'north', productIds: byCategory(['beverages']).slice(0, 3), label: 'V2' },
    // Snacks
    { id: 'sh-sna-1', aisleId: 'sec-snacks', positionAlong: 10, facing: 'south', productIds: byCategory(['snacks']), label: 'S1' },
    { id: 'sh-sna-2', aisleId: 'sec-snacks', positionAlong: 34, facing: 'north', productIds: byCategory(['snacks']).slice(0, 3), label: 'S2' },
    // Household
    { id: 'sh-hou-1', aisleId: 'sec-household', positionAlong: 14, facing: 'south', productIds: byCategory(['household', 'staples']), label: 'H1' },
    { id: 'sh-hou-2', aisleId: 'sec-household', positionAlong: 40, facing: 'north', productIds: byCategory(['staples']), label: 'H2' },
    // Personal care (vertical aisle)
    { id: 'sh-per-1', aisleId: 'sec-personal', positionAlong: 8, facing: 'west', productIds: byCategory(['household']).filter((id) => id.startsWith('mp-')), label: 'C1' },
    { id: 'sh-per-2', aisleId: 'sec-personal', positionAlong: 22, facing: 'east', productIds: byCategory(['household']).filter((id) => id.startsWith('mp-')).slice(0, 2), label: 'C2' },
    // Frozen (vertical)
    { id: 'sh-fro-1', aisleId: 'sec-frozen', positionAlong: 8, facing: 'west', productIds: byCategory(['frozen']).filter((id) => !id.startsWith('mp-')), label: 'F1' },
    { id: 'sh-fro-2', aisleId: 'sec-frozen', positionAlong: 24, facing: 'east', productIds: byCategory(['frozen']).filter((id) => id.startsWith('mp-')), label: 'F2' },
    // Meat & seafood (vertical)
    { id: 'sh-mea-1', aisleId: 'sec-meat', positionAlong: 8, facing: 'west', productIds: byCategory(['frozen']).filter((id) => id.startsWith('mp-') && !['mp-001', 'mp-002', 'mp-003', 'mp-004'].includes(id)), label: 'M1' },
    { id: 'sh-mea-2', aisleId: 'sec-meat', positionAlong: 24, facing: 'east', productIds: byCategory(['frozen']).filter((id) => id.startsWith('mp-')).slice(2), label: 'M2' },
  ],
  pointsOfInterest: [
    { id: 'poi-entrance', name: 'Main Entrance', position: { x: 32, y: 42.2 }, kind: 'entrance' },
    { id: 'poi-checkout', name: 'Self Checkout', position: { x: 32, y: 4.5 }, kind: 'checkout' },
    { id: 'poi-exit', name: 'Exit Gates', position: { x: 62.5, y: 22 }, kind: 'exit' },
  ],
  version: 1,
  published: true,
};

/** Ordered shopping sections carts visit (aisle ids). */
export const SHOPPING_SECTIONS = [
  'sec-produce',
  'sec-dairy',
  'sec-bakery',
  'sec-beverages',
  'sec-snacks',
  'sec-household',
  'sec-personal',
  'sec-frozen',
  'sec-meat',
] as const;
