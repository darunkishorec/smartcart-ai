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
  trolleyCode?: string;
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

export interface PaymentSessionInfo {
  id: string;
  status: string;
  qrPayload: string;
  expiresAt: string;
}

export interface CheckoutResponse extends OrderResponse {
  paymentSession: PaymentSessionInfo;
}

// ---------------------------------------------------------------------------
// SmartCart Pay — QR checkout pairing
// ---------------------------------------------------------------------------

export interface PaymentPairRequest {
  token: string;
  deviceLabel?: string;
}

export interface PairedItemResponse {
  name: string;
  quantity: number;
  unitPriceMinor: number;
  lineTotalMinor: number;
}

export interface PairedCheckoutResponse {
  paymentSessionId: string;
  viewerToken: string;
  storeName: string;
  storeId: string;
  orderNumber: string;
  sessionId?: string;
  expiresAt: string;
  currency: string;
  subtotal: string;
  tax: string;
  total: string;
  subtotalMinor: number;
  taxMinor: number;
  totalMinor: number;
  status: string;
  items: PairedItemResponse[];
}

export type PaymentSessionStatus =
  | 'PENDING'
  | 'PAIRED'
  | 'COMPLETED'
  | 'FAILED'
  | 'EXPIRED'
  | 'CANCELLED';

export interface TransactionResponse {
  id: string;
  txnRef: string;
  upiTxnId: string;
  method: string;
  status: 'SUCCESS' | 'FAILED' | string;
  amountMinor: number;
  taxMinor: number;
  currency: string;
  failureReason?: string;
  createdAt: string;
  completedAt?: string;
}

export interface PaymentStatusResponse {
  paymentSessionId: string;
  status: PaymentSessionStatus | string;
  orderStatus?: string;
  orderNumber?: string;
  storeName?: string;
  totalMinor?: number;
  currency: string;
  pairedAt?: string;
  expiresAt?: string;
  completedAt?: string;
  transaction?: TransactionResponse | null;
}

export interface CustomerPaymentStatusResponse extends PaymentStatusResponse {
  qrPayload?: string;
}

export interface InvoiceItemResponse {
  name: string;
  quantity: number;
  unitPriceMinor: number;
  lineTotalMinor: number;
  gstRate?: string;
}

export interface InvoiceTransactionInfo {
  txnRef: string;
  upiTxnId?: string;
  method: string;
  paidAt: string;
}

export interface AdminPaymentResponse {
  id: string;
  txnRef: string;
  upiTxnId: string;
  method: string;
  status: 'SUCCESS' | 'FAILED' | string;
  amountMinor: number;
  taxMinor: number;
  currency: string;
  failureReason?: string;
  orderNumber?: string;
  orderStatus?: string;
  storeId?: string;
  storeName?: string;
  sessionStatus?: string;
  deviceLabel?: string;
  createdAt: string;
  completedAt?: string;
}

export interface AdminPaymentSummary {
  totalTransactions: number;
  successful: number;
  failed: number;
  cancelledSessions: number;
  pendingSessions: number;
  revenueMinor: number;
  revenueTodayMinor: number;
  successRate: number;
}

export interface InvoiceResponse {
  id: string;
  invoiceNumber: string;
  orderNumber: string;
  storeName: string;
  storeAddress?: string;
  storeGstin: string;
  issuedAt: string;
  currency: string;
  subtotalMinor: number;
  cgstMinor: number;
  sgstMinor: number;
  taxMinor: number;
  totalMinor: number;
  items: InvoiceItemResponse[];
  transaction?: InvoiceTransactionInfo | null;
  billQrPayload: string;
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
