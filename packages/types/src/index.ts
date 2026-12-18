/**
 * Shared domain types for SmartCart AI.
 *
 * These are the canonical contracts shared by the customer app, admin
 * dashboard, store editor and mirrored by backend DTOs. Fields marked
 * with dates correspond to the phase that implements them; types may be
 * declared ahead of implementation as integration contracts.
 */

// ---------------------------------------------------------------------------
// Catalog (Phase 02)
// ---------------------------------------------------------------------------

export interface Category {
  id: string;
  name: string;
  /** Lucide icon name or emoji-free slug used by UI. */
  icon?: string;
  parentId?: string;
  sortOrder: number;
}

export interface NutritionInfo {
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  sugarG: number;
  fiberG?: number;
  sodiumMg?: number;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  brand?: string;
  categoryId: string;
  /** Price in minor currency units (paise/cents) to avoid float drift. */
  priceMinor: number;
  currency: string;
  /** EAN/UPC barcode — primary scan identifier. */
  barcode?: string;
  imageUrl?: string;
  /** Shelf placement for 3D navigation (Phase 04). */
  defaultShelfId?: string;
  inStock: boolean;
  stockCount?: number;
  nutrition?: NutritionInfo;
  /** Dietary / marketing tags, e.g. "high-protein", "low-sugar". */
  tags: string[];
}

// ---------------------------------------------------------------------------
// Shopping session & cart (Phase 02)
// ---------------------------------------------------------------------------

export type SessionStatus = 'idle' | 'active' | 'checkout' | 'completed' | 'cancelled' | 'expired';

export interface ShoppingSession {
  id: string;
  trolleyId: string;
  storeId: string;
  status: SessionStatus;
  startedAt: string; // ISO-8601
  expiresAt?: string;
}

export interface CartItem {
  /** Server-side cart item UUID (present once synced with the backend). */
  id?: string;
  productId: string;
  quantity: number;
  /** Price snapshot at add-time; server re-validates at checkout. */
  unitPriceMinor: number;
  /** Display fields mirrored from the backend cart response. */
  productName?: string;
  sku?: string;
  barcode?: string;
  imageUrl?: string;
  categoryId?: string;
  categoryName?: string;
}

export interface CartSummary {
  items: CartItem[];
  itemCount: number;
  subtotalMinor: number;
  currency: string;
}

// ---------------------------------------------------------------------------
// Store layout & 3D navigation (Phase 04)
// ---------------------------------------------------------------------------

export interface Vec2 {
  x: number;
  y: number;
}

export interface StoreDimensions {
  width: number; // meters
  depth: number; // meters
}

export interface Aisle {
  id: string;
  name: string;
  /** Axis the aisle runs along. */
  orientation: 'horizontal' | 'vertical';
  /** Offset position of the aisle centerline. */
  offset: number;
  length: number;
}

export interface Shelf {
  id: string;
  aisleId: string;
  /** Position along the aisle, meters from aisle start. */
  positionAlong: number;
  /** Facing direction products are viewed from. */
  facing: 'north' | 'south' | 'east' | 'west';
  /** Ordered product ids assigned to this shelf face. */
  productIds: string[];
  label?: string;
}

export interface StoreLayout {
  id: string;
  storeId: string;
  name: string;
  dimensions: StoreDimensions;
  aisles: Aisle[];
  shelves: Shelf[];
  /** Named navigation targets, e.g. entrance, checkout, exit gates. */
  pointsOfInterest: { id: string; name: string; position: Vec2; kind: string }[];
  version: number;
  published: boolean;
}

export interface NavigationRoute {
  /** Ordered waypoints from trolley position to destination shelf. */
  waypoints: Vec2[];
  distanceMeters: number;
  destinationShelfId: string;
}

// ---------------------------------------------------------------------------
// Checkout, payment & exit pass (Phase 06)
// ---------------------------------------------------------------------------

export type OrderStatus =
  | 'pending'
  | 'paid'
  | 'payment_failed'
  | 'voided'
  | 'verified_exit';

export interface Order {
  id: string;
  orderNumber: string;
  sessionId: string;
  trolleyId: string;
  items: CartItem[];
  subtotalMinor: number;
  taxMinor: number;
  totalMinor: number;
  currency: string;
  status: OrderStatus;
  createdAt: string;
}

export interface PaymentResult {
  orderId: string;
  status: 'succeeded' | 'failed' | 'pending';
  /** PSP reference — never a raw card credential. */
  providerRef?: string;
  failureReason?: string;
}

export interface ExitPass {
  token: string; // secure, unique, expiring — verified server-side
  orderId: string;
  expiresAt: string;
  used: boolean;
  usedAt?: string;
}

export interface ExitVerificationResult {
  valid: boolean;
  reason?: 'invalid_token' | 'expired' | 'already_used' | 'unpaid' | 'not_found';
  orderNumber?: string;
  totalMinor?: number;
}

// ---------------------------------------------------------------------------
// Admin domain (Phase 03)
// ---------------------------------------------------------------------------

export type AdminRole = 'super_admin' | 'store_manager' | 'staff' | 'viewer';

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
  storeId: string;
  lastLoginAt?: string;
}

export interface StoreCustomer {
  id: string;
  name: string;
  email?: string;
  /** Loyalty/member identifier, if enrolled. */
  memberId?: string;
  visits: number;
  totalSpentMinor: number;
  currency: string;
  lastVisitAt: string;
}

export type TrolleyStatus = 'active' | 'idle' | 'charging' | 'maintenance' | 'offline';

export interface Trolley {
  id: string;
  storeId: string;
  label: string;
  status: TrolleyStatus;
  /** Current shopping session, if any. */
  sessionId?: string;
  trolleyIdCode: string; // e.g. "A-102" shown to customers
  batteryPct?: number;
  lastSeenAt: string;
  /** Live session summary (backend-enriched admin view). */
  sessionCustomer?: string;
  sessionCartCount?: number;
  sessionCartTotalMinor?: number;
  /** True when the trolley holds an open realtime socket. */
  realtimeConnected?: boolean;
}

export interface InventoryItem {
  productId: string;
  /** Sellable units on shelf. */
  onHand: number;
  /** Units reserved by in-progress sessions/carts. */
  reserved: number;
  /** Reorder threshold — below triggers restock alert. */
  reorderLevel: number;
}

export interface DailyRevenuePoint {
  date: string; // ISO date
  revenueMinor: number;
  orders: number;
}
