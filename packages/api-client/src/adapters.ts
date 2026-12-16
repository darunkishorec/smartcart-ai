import type {
  CartItem,
  Category,
  InventoryItem,
  Order,
  Product,
  StoreLayout,
  Trolley,
  TrolleyStatus,
} from '@smartcart/types';
import type {
  CartResponse,
  CategoryResponse,
  InventoryResponse,
  LayoutViewResponse,
  OrderResponse,
  ProductResponse,
  SessionResponse,
  TrolleyResponse,
  TrolleyStatusDto,
} from './types';

/**
 * DTO → shared-domain adapters. These are the ONLY place backend field
 * names are translated; UI code keeps working with @smartcart/types.
 */

const num = (v: string | number | null | undefined): number | undefined => {
  if (v === null || v === undefined || v === '') return undefined;
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? n : undefined;
};

const minor = (v: string | number | null | undefined): number =>
  Math.round((num(v) ?? 0) * 100);

export function toCategory(dto: CategoryResponse): Category {
  return {
    id: dto.id,
    name: dto.name,
    icon: dto.icon,
    sortOrder: dto.sortOrder,
  };
}

export function toProduct(dto: ProductResponse): Product {
  const nutrition =
    dto.nutrition &&
    (dto.nutrition.calories !== undefined ||
      dto.nutrition.proteinG !== undefined ||
      dto.nutrition.carbsG !== undefined ||
      dto.nutrition.fatG !== undefined ||
      dto.nutrition.sugarG !== undefined)
      ? {
          calories: num(dto.nutrition.calories) ?? 0,
          proteinG: num(dto.nutrition.proteinG) ?? 0,
          carbsG: num(dto.nutrition.carbsG) ?? 0,
          fatG: num(dto.nutrition.fatG) ?? 0,
          sugarG: num(dto.nutrition.sugarG) ?? 0,
        }
      : undefined;

  return {
    id: dto.id,
    sku: dto.sku,
    name: dto.productName || dto.name,
    brand: dto.brand,
    categoryId: dto.categoryId,
    priceMinor: dto.effectivePriceMinor ?? minor(dto.effectivePrice),
    currency: dto.currency || 'INR',
    barcode: dto.barcode,
    imageUrl: dto.imageUrl,
    inStock: dto.status === 'ACTIVE' && dto.inStock !== false,
    nutrition,
    tags: dto.tags ?? [],
  };
}

export function toStoreLayout(dto: LayoutViewResponse): StoreLayout {
  return {
    id: dto.id,
    storeId: dto.storeId,
    name: dto.name,
    dimensions: { width: dto.dimensions.width, depth: dto.dimensions.depth },
    aisles: dto.aisles.map((a) => ({
      id: a.id,
      name: a.name,
      orientation: a.orientation,
      offset: a.offset,
      length: a.length,
    })),
    shelves: dto.shelves.map((s) => ({
      id: s.id,
      aisleId: s.aisleId,
      positionAlong: s.positionAlong,
      facing: s.facing,
      productIds: s.productIds ?? [],
      label: s.label,
    })),
    pointsOfInterest: dto.pointsOfInterest.map((p) => ({
      id: p.id,
      name: p.name,
      position: { x: p.position.x, y: p.position.y },
      kind: p.kind,
    })),
    version: dto.version,
    published: dto.published,
  };
}

const TROLLEY_STATUS_MAP: Record<TrolleyStatusDto, TrolleyStatus> = {
  IN_USE: 'active',
  AVAILABLE: 'idle',
  OFFLINE: 'offline',
  MAINTENANCE: 'maintenance',
};

const TROLLEY_STATUS_REVERSE: Record<TrolleyStatus, TrolleyStatusDto> = {
  active: 'IN_USE',
  idle: 'AVAILABLE',
  offline: 'OFFLINE',
  charging: 'OFFLINE', // no backend equivalent — treated as offline
  maintenance: 'MAINTENANCE',
};

export function toTrolley(dto: TrolleyResponse): Trolley {
  return {
    id: dto.id,
    storeId: dto.storeId ?? '',
    label: dto.trolleyCode,
    status: TROLLEY_STATUS_MAP[dto.status] ?? 'idle',
    trolleyIdCode: dto.trolleyCode,
    lastSeenAt: dto.lastSeenAt ?? dto.updatedAt ?? new Date(0).toISOString(),
  };
}

export function trolleyStatusToDto(status: TrolleyStatus): TrolleyStatusDto {
  return TROLLEY_STATUS_REVERSE[status] ?? 'AVAILABLE';
}

const ORDER_STATUS_MAP: Record<OrderResponse['status'], Order['status']> = {
  PENDING: 'pending',
  PAID: 'paid',
  PAYMENT_FAILED: 'payment_failed',
  VOIDED: 'voided',
  VERIFIED_EXIT: 'verified_exit',
};

export function toOrder(dto: OrderResponse): Order {
  return {
    id: dto.id,
    orderNumber: dto.orderNumber,
    sessionId: dto.sessionId ?? '',
    trolleyId: '', // backend does not expose trolley on OrderResponse yet
    items: (dto.items ?? []).map((i) => ({
      id: i.id,
      productId: i.productId ?? '',
      productName: i.productName,
      quantity: i.quantity,
      unitPriceMinor: i.unitPriceMinor,
    })),
    subtotalMinor: minor(dto.subtotal),
    taxMinor: minor(dto.tax),
    totalMinor: dto.totalMinor,
    currency: dto.currency || 'INR',
    status: ORDER_STATUS_MAP[dto.status] ?? 'pending',
    createdAt: dto.createdAt,
  };
}

export interface CartSnapshotData {
  items: CartItem[];
  itemCount: number;
  subtotalMinor: number;
  currency: string;
  cartId: string;
  sessionId: string;
}

export function toCartSnapshot(dto: CartResponse): CartSnapshotData {
  return {
    cartId: dto.id,
    sessionId: dto.sessionId,
    itemCount: dto.itemCount,
    subtotalMinor: dto.subtotalMinor,
    currency: dto.currency || 'INR',
    items: (dto.items ?? []).map((i) => ({
      id: i.id,
      productId: i.productId,
      productName: i.productName,
      imageUrl: i.imageUrl,
      sku: i.sku,
      barcode: i.barcode,
      quantity: i.quantity,
      unitPriceMinor: i.unitPriceMinor,
    })),
  };
}

export function toInventoryItem(dto: InventoryResponse): InventoryItem & {
  id: string;
  productName?: string;
  sku?: string;
  storeId?: string;
} {
  return {
    id: dto.id,
    productId: dto.productId ?? '',
    productName: dto.productName,
    sku: dto.sku,
    storeId: dto.storeId,
    onHand: dto.availableQuantity,
    reserved: dto.reservedQuantity,
    reorderLevel: dto.reorderLevel,
  };
}

export function sessionStatusToFrontend(status: SessionResponse['status']): 'active' | 'checkout' | 'completed' | 'cancelled' {
  switch (status) {
    case 'ACTIVE':
      return 'active';
    case 'CHECKOUT':
      return 'checkout';
    case 'COMPLETED':
      return 'completed';
    default:
      return 'cancelled';
  }
}
