import type {
  AdminCustomerResponse,
  AdminMonitoringResponse,
  AdminOrderResponse,
  AdminStatsResponse,
  AdminTrolleyResponse,
  TrolleyStatusDto,
} from '@smartcart/api-client';
import type {
  CartItem,
  DailyRevenuePoint,
  Order,
  OrderStatus,
  StoreCustomer,
  StoreLayout,
  Trolley,
  TrolleyStatus,
} from '@smartcart/types';
import { MOCK_LAYOUTS } from '@smartcart/mock-data/admin';
import { api } from './api';

/**
 * Admin service — Phase 03 live backend.
 *
 * Monitoring domains (stats, trolleys, orders, customers) read the same
 * FastAPI backend + PostgreSQL as the customer app — no mock data.
 * Catalog/layout fixtures remain for pages not yet migrated.
 */

const delay = <T>(value: T, ms = 120): Promise<T> =>
  new Promise((r) => setTimeout(() => r(value), ms));

// -- DTO → view-model mappers ------------------------------------------------

const TROLLEY_STATUS: Record<string, TrolleyStatus> = {
  IN_USE: 'active',
  AVAILABLE: 'idle',
  OFFLINE: 'offline',
  MAINTENANCE: 'maintenance',
};

function toTrolley(dto: AdminTrolleyResponse): Trolley {
  const s = dto.activeSession ?? undefined;
  return {
    id: dto.id,
    storeId: dto.storeId ?? '',
    label: dto.trolleyCode,
    status: TROLLEY_STATUS[dto.status] ?? 'offline',
    sessionId: s?.id,
    trolleyIdCode: dto.trolleyCode,
    lastSeenAt: dto.lastSeenAt ?? dto.updatedAt ?? new Date(0).toISOString(),
    sessionCustomer: s?.customerName,
    sessionCartCount: s?.cartItemCount,
    sessionCartTotalMinor: s?.cartSubtotalMinor,
    realtimeConnected: s?.realtimeConnected,
  };
}

const ORDER_STATUS: Record<string, OrderStatus> = {
  PAID: 'paid',
  PENDING: 'pending',
  PAYMENT_FAILED: 'payment_failed',
  VOIDED: 'voided',
  VERIFIED_EXIT: 'verified_exit',
};

function toOrderItem(i: AdminOrderResponse['items'][number]): CartItem {
  return {
    productId: i.productId ?? '',
    productName: i.productName,
    sku: '',
    quantity: i.quantity,
    unitPriceMinor: i.unitPriceMinor,
  };
}

function toOrder(dto: AdminOrderResponse): Order {
  return {
    id: dto.id,
    orderNumber: dto.orderNumber,
    sessionId: dto.sessionId ?? '',
    trolleyId: dto.trolleyCode ?? '—',
    items: dto.items.map(toOrderItem),
    subtotalMinor: dto.subtotalMinor,
    taxMinor: dto.taxMinor,
    totalMinor: dto.totalMinor,
    currency: dto.currency,
    status: ORDER_STATUS[dto.status] ?? 'pending',
    createdAt: dto.createdAt,
  };
}

function toCustomer(dto: AdminCustomerResponse): StoreCustomer {
  return {
    id: dto.id,
    name: dto.name,
    email: dto.email,
    memberId: dto.phoneMasked,
    visits: dto.ordersCount,
    totalSpentMinor: dto.totalSpentMinor,
    currency: 'INR',
    lastVisitAt: dto.lastOrderAt ?? dto.createdAt ?? '',
  };
}

// -- service ------------------------------------------------------------------

export const adminService = {
  /** Live overview stats (GET /admin/stats). */
  stats(): Promise<AdminStatsResponse> {
    return api.admin.stats();
  },

  /** 7-day revenue series derived from live stats. */
  async revenueSeries(): Promise<DailyRevenuePoint[]> {
    const stats = await api.admin.stats();
    return stats.revenueLast7Days.map((d) => ({
      date: d.date,
      revenueMinor: d.revenueMinor,
      orders: d.orders,
    }));
  },

  /** Live trolley registry enriched with active sessions. */
  async trolleys(): Promise<Trolley[]> {
    const page = await api.admin.trolleys({ size: 200 });
    return page.content.map(toTrolley);
  },

  /** Full live monitoring view for one trolley (Phase 04). */
  monitoring(trolleyId: string): Promise<AdminMonitoringResponse> {
    return api.admin.monitoring(trolleyId);
  },

  /** Live orders across all customers (GET /admin/orders). */
  async orders(): Promise<Order[]> {
    const page = await api.orders.adminList({ size: 100 });
    return page.content.map(toOrder);
  },

  async order(orderId: string): Promise<Order | null> {
    try {
      return toOrder(await api.admin.order(orderId));
    } catch {
      return null;
    }
  },

  /** Live customer list with order aggregates (GET /admin/customers). */
  async customers(): Promise<StoreCustomer[]> {
    const page = await api.admin.customers({ size: 100 });
    return page.content.map(toCustomer);
  },

  /** No backend layouts endpoint yet — fixture until store-editor syncs. */
  layouts(): Promise<StoreLayout[]> {
    return delay(MOCK_LAYOUTS);
  },

  /** Update a trolley's backend status (admin override). */
  async setTrolleyStatus(trolleyId: string, status: TrolleyStatus): Promise<void> {
    const backendStatus = VIEW_TO_BACKEND_STATUS[status];
    if (!backendStatus) return;
    await api.trolleys.update(trolleyId, { status: backendStatus });
  },
};

const VIEW_TO_BACKEND_STATUS: Record<TrolleyStatus, TrolleyStatusDto | null> = {
  active: null, // IN_USE is driven by customer sessions — never set manually
  idle: 'AVAILABLE',
  charging: null,
  maintenance: 'MAINTENANCE',
  offline: 'OFFLINE',
};
