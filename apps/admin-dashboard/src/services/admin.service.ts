import type {
  AdminUser,
  DailyRevenuePoint,
  Order,
  OrderStatus,
  StoreCustomer,
  StoreLayout,
  Trolley,
} from '@smartcart/types';
import type {
  AdminPaymentResponse,
  AdminPaymentSummary,
  OrderResponse,
} from '@smartcart/api-client';
import {
  MOCK_CUSTOMERS,
  MOCK_LAYOUTS,
  MOCK_ORDERS,
  MOCK_REVENUE_SERIES,
  MOCK_TROLLEYS,
  MOCK_USERS,
} from '@smartcart/mock-data/admin';
import { api } from './api';

/**
 * Admin service — real backend data with mock fallback.
 * Orders and SmartCart Pay transactions come from the FastAPI backend
 * when reachable + authenticated; fixtures are used otherwise so the
 * dashboard remains demoable offline.
 */

const delay = <T>(value: T, ms = 180): Promise<T> =>
  new Promise((r) => setTimeout(() => r(value), ms));

const toMinor = (decimal: string) => Math.round(parseFloat(decimal) * 100);

const ORDER_STATUS_MAP: Record<string, OrderStatus> = {
  PENDING: 'pending',
  PAID: 'paid',
  PAYMENT_FAILED: 'payment_failed',
  VOIDED: 'voided',
  VERIFIED_EXIT: 'verified_exit',
};

function toAdminOrder(o: OrderResponse): Order {
  return {
    id: o.id,
    orderNumber: o.orderNumber,
    sessionId: o.sessionId ?? '',
    trolleyId: o.trolleyCode ?? o.storeName ?? '—',
    items: o.items.map((i) => ({
      productId: i.productId ?? i.productName ?? '',
      productName: i.productName,
      quantity: i.quantity,
      unitPriceMinor: i.unitPriceMinor,
    })),
    subtotalMinor: toMinor(o.subtotal),
    taxMinor: toMinor(o.tax),
    totalMinor: o.totalMinor,
    currency: o.currency,
    status: ORDER_STATUS_MAP[o.status] ?? 'pending',
    createdAt: o.createdAt,
  };
}

export const adminService = {
  users(): Promise<AdminUser[]> {
    return delay(MOCK_USERS);
  },

  customers(): Promise<StoreCustomer[]> {
    return delay(MOCK_CUSTOMERS);
  },

  /** Real orders from GET /admin/orders; falls back to fixtures. */
  async orders(): Promise<Order[]> {
    try {
      const page = await api.orders.adminList({ page: 1, size: 100 });
      if (page.content.length > 0) return page.content.map(toAdminOrder);
      return [];
    } catch {
      return delay(MOCK_ORDERS);
    }
  },

  order(orderId: string): Promise<Order | null> {
    return delay(MOCK_ORDERS.find((o) => o.id === orderId) ?? null, 100);
  },

  /** SmartCart Pay transactions from GET /admin/payments; [] when offline. */
  async payments(): Promise<AdminPaymentResponse[]> {
    try {
      const page = await api.payments.adminList({ page: 1, size: 100 });
      return page.content;
    } catch {
      return [];
    }
  },

  /** Aggregate payment stats from GET /admin/payments/summary. */
  async paymentSummary(): Promise<AdminPaymentSummary | null> {
    try {
      return await api.payments.adminSummary();
    } catch {
      return null;
    }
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
