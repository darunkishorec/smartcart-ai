import type {
  AdminUser,
  DailyRevenuePoint,
  Order,
  StoreCustomer,
  StoreLayout,
  Trolley,
} from '@smartcart/types';
import { MOCK_PRODUCTS, MOCK_STORE_ID } from './catalog';

/**
 * MOCK ADMIN FIXTURES — Phase 03.
 * Orders/customers/trolleys/layouts/passes are simulated until the
 * Spring Boot backend (Phase 05) and are shared read-only fixtures.
 */

// Auth ---------------------------------------------------------------------

export const MOCK_USERS: AdminUser[] = [
  { id: 'u-001', name: 'Aarav Sharma', email: 'admin@smartcart.demo', role: 'super_admin', storeId: MOCK_STORE_ID, lastLoginAt: '2026-12-15T09:12:00Z' },
  { id: 'u-002', name: 'Priya Nair', email: 'manager@smartcart.demo', role: 'store_manager', storeId: MOCK_STORE_ID, lastLoginAt: '2026-12-16T07:40:00Z' },
  { id: 'u-003', name: 'Rohan Iyer', email: 'staff@smartcart.demo', role: 'staff', storeId: MOCK_STORE_ID },
];

// Customers ---------------------------------------------------------------

export const MOCK_CUSTOMERS: StoreCustomer[] = [
  { id: 'c-001', name: 'Meera Krishnan', memberId: 'FM-1042', visits: 34, totalSpentMinor: 4825000, currency: 'INR', lastVisitAt: '2026-12-16T11:20:00Z' },
  { id: 'c-002', name: 'Arjun Patel', memberId: 'FM-0877', visits: 21, totalSpentMinor: 2960000, currency: 'INR', lastVisitAt: '2026-12-15T18:05:00Z' },
  { id: 'c-003', name: 'Sneha Reddy', visits: 12, totalSpentMinor: 1410000, currency: 'INR', lastVisitAt: '2026-12-16T09:44:00Z' },
  { id: 'c-004', name: 'Vikram Singh', memberId: 'FM-2210', visits: 47, totalSpentMinor: 6890000, currency: 'INR', lastVisitAt: '2026-12-14T20:31:00Z' },
  { id: 'c-005', name: 'Ananya Iyer', visits: 8, totalSpentMinor: 720000, currency: 'INR', lastVisitAt: '2026-12-13T13:10:00Z' },
  { id: 'c-006', name: 'Karthik Menon', memberId: 'FM-1566', visits: 29, totalSpentMinor: 4150000, currency: 'INR', lastVisitAt: '2026-12-16T08:02:00Z' },
  { id: 'c-007', name: 'Divya Nambiar', visits: 5, totalSpentMinor: 388000, currency: 'INR', lastVisitAt: '2026-12-11T17:55:00Z' },
  { id: 'c-008', name: 'Suresh Kumar', visits: 18, totalSpentMinor: 2240000, currency: 'INR', lastVisitAt: '2026-12-15T11:38:00Z' },
];

// Trolleys ------------------------------------------------------------------

export const MOCK_TROLLEYS: Trolley[] = [
  { id: 't-001', storeId: MOCK_STORE_ID, label: 'Trolley A-101', trolleyIdCode: 'A-101', status: 'active', sessionId: 'sess-a101', batteryPct: 82, lastSeenAt: '2026-12-16T12:01:00Z' },
  { id: 't-002', storeId: MOCK_STORE_ID, label: 'Trolley A-102', trolleyIdCode: 'A-102', status: 'active', sessionId: 'sess-a102', batteryPct: 76, lastSeenAt: '2026-12-16T12:04:00Z' },
  { id: 't-003', storeId: MOCK_STORE_ID, label: 'Trolley A-103', trolleyIdCode: 'A-103', status: 'idle', batteryPct: 91, lastSeenAt: '2026-12-16T11:47:00Z' },
  { id: 't-004', storeId: MOCK_STORE_ID, label: 'Trolley A-104', trolleyIdCode: 'A-104', status: 'active', sessionId: 'sess-a104', batteryPct: 64, lastSeenAt: '2026-12-16T12:00:00Z' },
  { id: 't-005', storeId: MOCK_STORE_ID, label: 'Trolley B-201', trolleyIdCode: 'B-201', status: 'charging', batteryPct: 23, lastSeenAt: '2026-12-16T10:15:00Z' },
  { id: 't-006', storeId: MOCK_STORE_ID, label: 'Trolley B-202', trolleyIdCode: 'B-202', status: 'idle', batteryPct: 88, lastSeenAt: '2026-12-16T11:30:00Z' },
  { id: 't-007', storeId: MOCK_STORE_ID, label: 'Trolley C-301', trolleyIdCode: 'C-301', status: 'maintenance', batteryPct: 45, lastSeenAt: '2026-12-15T16:20:00Z' },
  { id: 't-008', storeId: MOCK_STORE_ID, label: 'Hand Basket H-01', trolleyIdCode: 'H-01', status: 'idle', batteryPct: 95, lastSeenAt: '2026-12-16T09:58:00Z' },
];

// Orders --------------------------------------------------------------------

function orderItems(entries: [string, number][]) {
  return entries.map(([productId, quantity]) => {
    const p = MOCK_PRODUCTS.find((x) => x.id === productId)!;
    return { productId, quantity, unitPriceMinor: p.priceMinor };
  });
}

function orderTotal(items: ReturnType<typeof orderItems>) {
  return items.reduce((s, i) => s + i.quantity * i.unitPriceMinor, 0);
}

function makeOrder(
  id: string,
  orderNumber: string,
  trolleyId: string,
  sessionId: string,
  items: ReturnType<typeof orderItems>,
  status: Order['status'],
  createdAt: string,
): Order {
  const subtotal = orderTotal(items);
  const tax = Math.round(subtotal * 0.05); // 5% GST demo
  return {
    id,
    orderNumber,
    sessionId,
    trolleyId,
    items,
    subtotalMinor: subtotal,
    taxMinor: tax,
    totalMinor: subtotal + tax,
    currency: 'INR',
    status,
    createdAt,
  };
}

export const MOCK_ORDERS: Order[] = [
  makeOrder('o-001', 'SC-241216-001', 'A-102', 'sess-a102', orderItems([['p-001', 2], ['p-026', 1], ['p-021', 3]]), 'verified_exit', '2026-12-16T10:14:00Z'),
  makeOrder('o-002', 'SC-241216-002', 'A-101', 'sess-a101', orderItems([['p-016', 2], ['p-018', 4], ['p-022', 1]]), 'paid', '2026-12-16T10:48:00Z'),
  makeOrder('o-003', 'SC-241216-003', 'B-202', 'sess-b202', orderItems([['p-027', 1], ['p-028', 2], ['p-030', 1]]), 'paid', '2026-12-16T11:05:00Z'),
  makeOrder('o-004', 'SC-241216-004', 'A-104', 'sess-a104', orderItems([['p-011', 1], ['p-012', 2], ['p-017', 1]]), 'pending', '2026-12-16T11:58:00Z'),
  makeOrder('o-005', 'SC-241215-018', 'A-103', 'sess-a103', orderItems([['p-007', 2], ['p-008', 2], ['p-004', 1]]), 'verified_exit', '2026-12-15T19:22:00Z'),
  makeOrder('o-006', 'SC-241215-017', 'H-01', 'sess-h01', orderItems([['p-037', 4], ['p-040', 2]]), 'verified_exit', '2026-12-15T18:40:00Z'),
  makeOrder('o-007', 'SC-241215-016', 'B-201', 'sess-b201', orderItems([['p-031', 2], ['p-032', 1]]), 'payment_failed', '2026-12-15T17:11:00Z'),
  makeOrder('o-008', 'SC-241215-015', 'A-102', 'sess-a102b', orderItems([['p-026', 2], ['p-029', 1], ['p-015', 2]]), 'verified_exit', '2026-12-15T16:02:00Z'),
  makeOrder('o-009', 'SC-241215-014', 'A-101', 'sess-a101b', orderItems([['p-036', 1], ['p-038', 2], ['p-039', 1]]), 'paid', '2026-12-15T15:26:00Z'),
  makeOrder('o-010', 'SC-241215-013', 'B-202', 'sess-b202b', orderItems([['p-023', 1], ['p-024', 3], ['p-025', 1]]), 'voided', '2026-12-15T14:48:00Z'),
  makeOrder('o-011', 'SC-241214-031', 'A-104', 'sess-a104b', orderItems([['p-003', 1], ['p-005', 2], ['p-013', 1]]), 'verified_exit', '2026-12-14T20:15:00Z'),
  makeOrder('o-012', 'SC-241214-030', 'H-01', 'sess-h01b', orderItems([['p-018', 6], ['p-030', 2]]), 'verified_exit', '2026-12-14T19:02:00Z'),
];

// Revenue series (last 7 days) ----------------------------------------------

export const MOCK_REVENUE_SERIES: DailyRevenuePoint[] = [
  { date: '2026-12-10', revenueMinor: 4820000, orders: 41 },
  { date: '2026-12-11', revenueMinor: 5160000, orders: 44 },
  { date: '2026-12-12', revenueMinor: 4390000, orders: 38 },
  { date: '2026-12-13', revenueMinor: 5980000, orders: 52 },
  { date: '2026-12-14', revenueMinor: 6740000, orders: 57 },
  { date: '2026-12-15', revenueMinor: 7210000, orders: 61 },
  { date: '2026-12-16', revenueMinor: 3840000, orders: 33 },
];

// Store layouts --------------------------------------------------------------

export const MOCK_LAYOUTS: StoreLayout[] = [
  {
    id: 'layout-001',
    storeId: MOCK_STORE_ID,
    name: 'FreshMart Downtown — Floor Plan',
    dimensions: { width: 60, depth: 40 },
    aisles: [
      { id: 'a-1', name: 'Aisle 1 — Dairy', orientation: 'horizontal', offset: 8, length: 48 },
      { id: 'a-2', name: 'Aisle 2 — Bakery', orientation: 'horizontal', offset: 16, length: 48 },
      { id: 'a-3', name: 'Aisle 3 — Produce', orientation: 'horizontal', offset: 24, length: 48 },
      { id: 'a-4', name: 'Aisle 4 — Beverages', orientation: 'horizontal', offset: 32, length: 48 },
    ],
    shelves: [
      { id: 's-101', aisleId: 'a-1', positionAlong: 6, facing: 'south', productIds: ['p-001', 'p-002', 'p-003', 'p-004', 'p-005'], label: 'A1-S1' },
      { id: 's-102', aisleId: 'a-2', positionAlong: 10, facing: 'south', productIds: ['p-007', 'p-008', 'p-009'], label: 'A2-S1' },
      { id: 's-103', aisleId: 'a-3', positionAlong: 14, facing: 'north', productIds: ['p-011', 'p-012', 'p-013'], label: 'A3-S1' },
      { id: 's-104', aisleId: 'a-4', positionAlong: 8, facing: 'south', productIds: ['p-016', 'p-017', 'p-018'], label: 'A4-S1' },
    ],
    pointsOfInterest: [
      { id: 'poi-entrance', name: 'Main Entrance', position: { x: 30, y: 38 }, kind: 'entrance' },
      { id: 'poi-checkout', name: 'Self Checkout', position: { x: 30, y: 4 }, kind: 'checkout' },
      { id: 'poi-exit', name: 'Exit Gates', position: { x: 52, y: 20 }, kind: 'exit' },
    ],
    version: 3,
    published: true,
  },
  {
    id: 'layout-002',
    storeId: 'store-freshmart-002',
    name: 'FreshMart Airport — Draft Layout',
    dimensions: { width: 45, depth: 30 },
    aisles: [
      { id: 'a-1', name: 'Aisle 1', orientation: 'horizontal', offset: 8, length: 36 },
      { id: 'a-2', name: 'Aisle 2', orientation: 'horizontal', offset: 16, length: 36 },
    ],
    shelves: [],
    pointsOfInterest: [
      { id: 'poi-entrance', name: 'Entrance', position: { x: 22, y: 28 }, kind: 'entrance' },
    ],
    version: 1,
    published: false,
  },
];

// Exit passes (for QR verification page) ------------------------------------

export interface MockExitPass {
  token: string;
  orderNumber: string;
  orderId: string;
  expiresAt: string;
  used: boolean;
  usedAt?: string;
  paymentStatus: 'paid' | 'pending' | 'failed';
}

export const MOCK_EXIT_PASSES: MockExitPass[] = [
  { token: 'demo-pass-valid-001', orderNumber: 'SC-241216-001', orderId: 'o-001', expiresAt: '2026-12-16T18:00:00Z', used: false, paymentStatus: 'paid' },
  { token: 'demo-pass-used-002', orderNumber: 'SC-241215-018', orderId: 'o-005', expiresAt: '2026-12-15T23:59:00Z', used: true, usedAt: '2026-12-15T19:40:00Z', paymentStatus: 'paid' },
  { token: 'demo-pass-expired-003', orderNumber: 'SC-241210-009', orderId: 'o-x1', expiresAt: '2026-12-10T20:00:00Z', used: false, paymentStatus: 'paid' },
  { token: 'demo-pass-unpaid-004', orderNumber: 'SC-241216-004', orderId: 'o-004', expiresAt: '2026-12-16T19:00:00Z', used: false, paymentStatus: 'pending' },
];

// AI insights (simulated until Phase 07) -------------------------------------

export const MOCK_INSIGHTS = {
  complementaryPairs: [
    { productId: 'p-001', withProductId: 'p-007', coOccurrence: 68, label: 'Milk + Bread' },
    { productId: 'p-026', withProductId: 'p-028', coOccurrence: 54, label: 'Rice + Dal' },
    { productId: 'p-016', withProductId: 'p-018', coOccurrence: 71, label: 'Cola + Water' },
    { productId: 'p-021', withProductId: 'p-022', coOccurrence: 49, label: 'Chips + Chocolate' },
  ],
  trendingSearches: [
    { term: 'oat milk', searches: 142 },
    { term: 'protein bars', searches: 118 },
    { term: 'sourdough', searches: 96 },
    { term: 'cold brew', searches: 84 },
  ],
  demandForecast: [
    { productId: 'p-001', name: 'Amul Taaza Milk', predictedDeltaPct: 12 },
    { productId: 'p-023', name: 'Roasted Almonds', predictedDeltaPct: 24 },
    { productId: 'p-017', name: 'Orange Juice', predictedDeltaPct: -8 },
  ],
};
