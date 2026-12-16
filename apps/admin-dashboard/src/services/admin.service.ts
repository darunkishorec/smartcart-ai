import type {
  AdminUser,
  DailyRevenuePoint,
  Order,
  StoreCustomer,
  StoreLayout,
  Trolley,
} from '@smartcart/types';
import {
  MOCK_CUSTOMERS,
  MOCK_LAYOUTS,
  MOCK_ORDERS,
  MOCK_REVENUE_SERIES,
  MOCK_TROLLEYS,
  MOCK_USERS,
} from '@smartcart/mock-data/admin';

/**
 * Admin service — Phase 03 mock implementation.
 * Async + delayed like a real API; Phase 05+ swaps internals for
 * @smartcart/api-client calls. Read-only fixtures for orders/customers;
 * mutable collections live in admin.data.store.
 */

const delay = <T>(value: T, ms = 180): Promise<T> =>
  new Promise((r) => setTimeout(() => r(value), ms));

export const adminService = {
  users(): Promise<AdminUser[]> {
    return delay(MOCK_USERS);
  },

  customers(): Promise<StoreCustomer[]> {
    return delay(MOCK_CUSTOMERS);
  },

  orders(): Promise<Order[]> {
    return delay(MOCK_ORDERS);
  },

  order(orderId: string): Promise<Order | null> {
    return delay(MOCK_ORDERS.find((o) => o.id === orderId) ?? null, 100);
  },

  trolleys(): Promise<Trolley[]> {
    return delay(MOCK_TROLLEYS);
  },

  layouts(): Promise<StoreLayout[]> {
    return delay(MOCK_LAYOUTS);
  },

  revenueSeries(): Promise<DailyRevenuePoint[]> {
    return delay(MOCK_REVENUE_SERIES);
  },
};
