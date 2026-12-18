/**
 * Backend DTO contracts — mirror the FastAPI response schemas under
 * services/backend/app/schemas. Field names match the JSON contract.
 */

// ---------------------------------------------------------------------------
// Envelope & pagination
// ---------------------------------------------------------------------------

export interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data: T;
  timestamp: string;
}

export interface Page<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface ErrorBody {
  success: false;
  message: string;
  errorCode: string;
  details?: Record<string, string>;
  timestamp: string;
}

// ---------------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------------

export interface TokenResponse {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  expiresInSeconds: number;
  user: {
    id: string;
    name: string;
    email: string;
    roles: string[];
  };
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  name: string;
  email: string;
  password: string;
  phone?: string;
}

// ---------------------------------------------------------------------------
// Catalog
// ---------------------------------------------------------------------------

export interface CategoryResponse {
  id: string;
  name: string;
  description?: string;
  imageUrl?: string;
  icon?: string;
  sortOrder: number;
  status: 'ACTIVE' | 'INACTIVE';
  createdAt?: string;
  updatedAt?: string;
}

export interface CategoryRequest {
  name: string;
  description?: string;
  imageUrl?: string;
  icon?: string;
  sortOrder?: number;
  status?: 'ACTIVE' | 'INACTIVE';
}

export interface ProductResponse {
  id: string;
  productName: string;
  name: string;
  description?: string;
  sku: string;
  barcode?: string;
  categoryId: string;
  categoryName?: string;
  brand?: string;
  price: string;
  discountPrice?: string;
  effectivePrice: string;
  priceMinor: number;
  effectivePriceMinor: number;
  currency: string;
  imageUrl?: string;
  calories?: string;
  protein?: string;
  carbohydrates?: string;
  sugar?: string;
  fat?: string;
  servingSize?: string;
  nutrition?: {
    calories?: string;
    proteinG?: string;
    carbsG?: string;
    fatG?: string;
    sugarG?: string;
  } | null;
  tags: string[];
  status: 'ACTIVE' | 'INACTIVE';
  inStock: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface ProductRequest {
  productName: string;
  description?: string;
  sku: string;
  barcode?: string;
  categoryId: string;
  brand?: string;
  price: number;
  discountPrice?: number;
  imageUrl?: string;
  calories?: number;
  protein?: number;
  carbohydrates?: number;
  sugar?: number;
  fat?: number;
  servingSize?: string;
  tags?: string[];
  status?: 'ACTIVE' | 'INACTIVE';
}

// ---------------------------------------------------------------------------
// Stores & inventory
// ---------------------------------------------------------------------------

export interface StoreResponse {
  id: string;
  storeCode: string;
  storeName: string;
  address?: string;
  status: 'ACTIVE' | 'INACTIVE';
  createdAt?: string;
  updatedAt?: string;
}

export interface InventoryResponse {
  id: string;
  storeId?: string;
  storeName?: string;
  storeCode?: string;
  productId?: string;
  productName?: string;
  sku?: string;
  availableQuantity: number;
  reservedQuantity: number;
  reorderLevel: number;
  lowStock: boolean;
  updatedAt?: string;
}

export interface InventoryRequest {
  storeId: string;
  productId: string;
  availableQuantity?: number;
  reservedQuantity?: number;
  reorderLevel?: number;
}

export interface InventoryAdjustmentRequest {
  delta: number;
  reason: string;
}

// ---------------------------------------------------------------------------
// Sessions, cart, orders
// ---------------------------------------------------------------------------

export interface SessionResponse {
  id: string;
  trolleyId?: string;
  trolleyCode?: string;
  storeId?: string;
  storeName?: string;
  customerId?: string;
  status: 'ACTIVE' | 'CHECKOUT' | 'COMPLETED' | 'CANCELLED';
  startedAt: string;
  endedAt?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface StartSessionRequest {
  trolleyId: string;
  storeId: string;
}

export interface CartItemResponse {
  id: string;
  productId: string;
  productName: string;
  sku: string;
  barcode?: string;
  imageUrl?: string;
  categoryId?: string;
  categoryName?: string;
  quantity: number;
  unitPrice: string;
  lineTotal: string;
  unitPriceMinor: number;
  lineTotalMinor: number;
}

export interface CartResponse {
  id: string;
  sessionId: string;
  status: string;
  items: CartItemResponse[];
  itemCount: number;
  subtotal: string;
  subtotalMinor: number;
  currency: string;
  updatedAt?: string;
}

export interface OrderItemResponse {
  id: string;
  productId?: string;
  productName?: string;
  unitPrice: string;
  quantity: number;
  lineTotal: string;
  unitPriceMinor: number;
  lineTotalMinor: number;
}

export interface OrderResponse {
  id: string;
  orderNumber: string;
  sessionId?: string;
  customerId?: string;
  storeId?: string;
  storeName?: string;
  subtotal: string;
  discount: string;
  tax: string;
  total: string;
  totalMinor: number;
  currency: string;
  status: 'PENDING' | 'PAID' | 'PAYMENT_FAILED' | 'VOIDED' | 'VERIFIED_EXIT';
  items: OrderItemResponse[];
  createdAt: string;
}

// ---------------------------------------------------------------------------
// Scanner
// ---------------------------------------------------------------------------

export type ScanEventStatus =
  | 'PRODUCT_FOUND'
  | 'UNKNOWN_PRODUCT'
  | 'INVALID_BARCODE'
  | 'DUPLICATE_IGNORED'
  | 'ERROR';

export interface ScanEventRequest {
  eventId: string;
  barcode: string;
  barcodeFormat?: string;
  sessionId?: string;
  shoppingSessionId?: string;
  trolleyId?: string;
  confidence?: number;
  frameConfirmations?: number;
  payload?: Record<string, unknown>;
}

export interface ScanEventResponse {
  eventId: string;
  barcode: string;
  barcodeFormat?: string;
  status: ScanEventStatus | string;
  product?: ProductResponse | null;
  duplicate: boolean;
  confidence?: number;
  frameConfirmations: number;
  sessionId?: string;
  trolleyId?: string;
  createdAt?: string;
}

// ---------------------------------------------------------------------------
// Trolleys & users
// ---------------------------------------------------------------------------

export type TrolleyStatusDto = 'AVAILABLE' | 'IN_USE' | 'OFFLINE' | 'MAINTENANCE';

export interface TrolleyResponse {
  id: string;
  trolleyCode: string;
  storeId?: string;
  storeName?: string;
  status: TrolleyStatusDto;
  hardwareIdentifier?: string;
  lastSeenAt?: string;
  positionX?: number;
  positionY?: number;
  positionZ?: number;
  heading?: number;
  movementStatus?: string;
  positionUpdatedAt?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface TrolleyRequest {
  trolleyCode: string;
  storeId: string;
  status?: TrolleyStatusDto;
  hardwareIdentifier?: string;
}

export interface TrolleyUpdateRequest {
  status?: TrolleyStatusDto;
  hardwareIdentifier?: string;
}

export interface UserResponse {
  id: string;
  name: string;
  email: string;
  phone?: string;
  accountStatus: 'ACTIVE' | 'SUSPENDED' | 'DISABLED';
  roles: string[];
  createdAt?: string;
}

// ---------------------------------------------------------------------------
// Layouts (store editor + customer map)
// ---------------------------------------------------------------------------

export interface LayoutDocumentRequest {
  layoutName: string;
  width: number;
  length: number;
  pointsOfInterest?: {
    id: string;
    name: string;
    position: { x: number; y: number };
    kind: string;
  }[];
  aisles?: {
    aisleCode: string;
    name: string;
    orientation: 'HORIZONTAL' | 'VERTICAL';
    offset?: number;
    length?: number;
  }[];
  shelves?: {
    shelfCode: string;
    name?: string;
    aisleCode: string;
    positionAlong?: number;
    facing: 'NORTH' | 'SOUTH' | 'EAST' | 'WEST';
    productIds?: string[];
  }[];
}

export interface LayoutViewResponse {
  id: string;
  storeId: string;
  name: string;
  dimensions: { width: number; depth: number };
  aisles: {
    id: string;
    aisleCode?: string;
    name: string;
    orientation: 'horizontal' | 'vertical';
    offset: number;
    length: number;
  }[];
  shelves: {
    id: string;
    shelfCode?: string;
    aisleId: string;
    aisleCode?: string;
    positionAlong: number;
    facing: 'north' | 'south' | 'east' | 'west';
    productIds: string[];
    name?: string;
    label?: string;
  }[];
  pointsOfInterest: {
    id: string;
    name: string;
    position: { x: number; y: number };
    kind: string;
  }[];
  version: number;
  published: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface ProductLocationResponse {
  id: string;
  productId?: string;
  productName?: string;
  shelfId?: string;
  aisleId?: string;
  layoutId?: string;
  shelfPosition: number;
  positionX?: number;
  positionY?: number;
  positionZ?: number;
}

export interface ProductRecommendation {
  product: ProductResponse;
  reason: string;
  score: number;
}

export interface AssistantChatRequest {
  message: string;
  sessionId?: string;
}

export interface AssistantChatResponse {
  reply: string;
  model?: string;
}

// ---------------------------------------------------------------------------
// Admin operations (live monitoring)
// ---------------------------------------------------------------------------

export interface AdminSessionInfo {
  id: string;
  customerId?: string;
  customerName?: string;
  customerPhoneMasked?: string;
  cartItemCount: number;
  cartSubtotalMinor: number;
  startedAt?: string;
  realtimeConnected: boolean;
}

export interface AdminTrolleyResponse {
  id: string;
  trolleyCode: string;
  storeId?: string;
  storeName?: string;
  status: string;
  hardwareIdentifier?: string;
  lastSeenAt?: string;
  positionX?: number;
  positionY?: number;
  positionZ?: number;
  heading?: number;
  movementStatus?: string;
  positionUpdatedAt?: string;
  createdAt?: string;
  updatedAt?: string;
  activeSession?: AdminSessionInfo | null;
}

export interface RevenueDay {
  date: string;
  revenueMinor: number;
  orders: number;
}

export interface TopProduct {
  name: string;
  quantity: number;
}

export interface AdminStatsResponse {
  trolleysTotal: number;
  trolleysInUse: number;
  trolleysAvailable: number;
  trolleysOffline: number;
  trolleysMaintenance: number;
  activeSessions: number;
  customersShopping: number;
  ordersToday: number;
  revenueTodayMinor: number;
  revenueLast7Days: RevenueDay[];
  lowStockItems: number;
  topProducts: TopProduct[];
}

export interface AdminOrderItemResponse {
  id: string;
  productId?: string;
  productName: string;
  unitPrice: string;
  quantity: number;
  lineTotal: string;
  unitPriceMinor: number;
  lineTotalMinor: number;
}

export interface AdminOrderResponse {
  id: string;
  orderNumber: string;
  sessionId?: string;
  trolleyCode?: string;
  customerId?: string;
  customerName?: string;
  storeId?: string;
  storeName?: string;
  subtotal: string;
  discount: string;
  tax: string;
  total: string;
  subtotalMinor: number;
  taxMinor: number;
  totalMinor: number;
  currency: string;
  status: string;
  items: AdminOrderItemResponse[];
  createdAt: string;
}

export interface AdminCustomerResponse {
  id: string;
  name: string;
  email: string;
  phoneMasked?: string;
  accountStatus: string;
  roles: string[];
  ordersCount: number;
  totalSpentMinor: number;
  lastOrderAt?: string;
  createdAt?: string;
}

export interface AdminScanEventResponse {
  id: string;
  barcode: string;
  status: string;
  productName?: string;
  productBarcode?: string;
  createdAt: string;
}

export interface AdminMonitoringResponse {
  trolley: AdminTrolleyResponse;
  session?: AdminSessionInfo | null;
  cart?: CartResponse | null;
  recentScans: AdminScanEventResponse[];
  online: boolean;
  apiReachable: boolean;
}

// -- software releases & device updates (Phase 05) ----------------------------

export type ReleaseStatus = 'DRAFT' | 'PUBLISHED' | 'ROLLED_BACK' | 'DEPRECATED';
export type DeploymentStatus =
  | 'PENDING'
  | 'NOTIFIED'
  | 'DOWNLOADING'
  | 'INSTALLED'
  | 'FAILED'
  | 'ROLLED_BACK';

export interface SoftwareReleaseRequest {
  version: string;
  channel?: string;
  releaseNotes?: string;
  artifactUrl: string;
  artifactSha256: string;
  artifactSignature?: string;
  minAppVersion?: string;
}

export interface SoftwareReleaseUpdateRequest {
  releaseNotes?: string;
  artifactUrl?: string;
  artifactSha256?: string;
  artifactSignature?: string;
  channel?: string;
}

export interface SoftwareReleaseResponse {
  id: string;
  version: string;
  channel: string;
  releaseNotes?: string;
  artifactUrl: string;
  artifactSha256: string;
  artifactSignature?: string;
  minAppVersion?: string;
  status: ReleaseStatus | string;
  createdBy?: string;
  publishedAt?: string;
  createdAt?: string;
  updatedAt?: string;
  deploymentCount: number;
  installedCount: number;
  failedCount: number;
}

export interface DeploymentCreateRequest {
  releaseId: string;
  trolleyIds?: string[];
  storeId?: string;
  allTrolleys?: boolean;
}

export interface DeploymentResponse {
  id: string;
  releaseId: string;
  releaseVersion: string;
  trolleyId: string;
  trolleyCode: string;
  status: DeploymentStatus | string;
  lastError?: string;
  attempts: number;
  notifiedAt?: string;
  acknowledgedAt?: string;
  installedAt?: string;
  createdAt?: string;
}

export interface DeviceUpdateInfo {
  available: boolean;
  deploymentId?: string;
  version?: string;
  releaseNotes?: string;
  artifactUrl?: string;
  artifactSha256?: string;
  artifactSignature?: string;
  mandatory: boolean;
}

export interface DeviceHeartbeatRequest {
  trolleyCode: string;
  appVersion: string;
  platform?: string;
  storeCode?: string;
  deploymentId?: string;
  updateStatus?: 'DOWNLOADING' | 'INSTALLED' | 'FAILED';
  updateError?: string;
}

export interface DeviceHeartbeatResponse {
  trolleyId: string;
  trolleyCode: string;
  serverTime: string;
  update: DeviceUpdateInfo;
}
