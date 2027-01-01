import type {
  AdminPaymentResponse,
  AdminPaymentSummary,
  ApiEnvelope,
  CartResponse,
  CategoryRequest,
  CategoryResponse,
  CheckoutResponse,
  CustomerPaymentStatusResponse,
  InventoryAdjustmentRequest,
  InventoryRequest,
  InventoryResponse,
  InvoiceResponse,
  LayoutDocumentRequest,
  LayoutViewResponse,
  LoginRequest,
  OrderResponse,
  Page,
  PairedCheckoutResponse,
  PaymentPairRequest,
  PaymentStatusResponse,
  ProductRequest,
  ProductResponse,
  RegisterRequest,
  ScanEventRequest,
  ScanEventResponse,
  SessionResponse,
  StartSessionRequest,
  StoreResponse,
  TokenResponse,
  TrolleyRequest,
  TrolleyResponse,
  TrolleyUpdateRequest,
  UserResponse,
} from './types';

// ---------------------------------------------------------------------------
// Errors
// ---------------------------------------------------------------------------

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: Record<string, string>;

  constructor(status: number, code: string, message: string, details?: Record<string, string>) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }

  get isUnauthorized() {
    return this.status === 401;
  }
  get isForbidden() {
    return this.status === 403;
  }
  get isNotFound() {
    return this.status === 404;
  }
  get isNetworkError() {
    return this.status === 0;
  }
}

// ---------------------------------------------------------------------------
// Token storage
// ---------------------------------------------------------------------------

/**
 * Access tokens live in memory only (never persisted to disk).
 * The refresh token is kept in sessionStorage — per-tab, cleared on close.
 * The backend issues bearer tokens in the JSON body (no HttpOnly cookie),
 * so this is the strongest storage the contract allows without XSS-safe
 * server changes. JWT secrets never appear in frontend code.
 */
export interface TokenStore {
  getAccessToken(): string | null;
  getRefreshToken(): string | null;
  setTokens(tokens: TokenResponse): void;
  clear(): void;
}

export function createSessionTokenStore(storageKey = 'smartcart-auth'): TokenStore {
  let accessToken: string | null = null;

  const read = (): { refreshToken?: string; user?: TokenResponse['user'] } => {
    try {
      const raw = sessionStorage.getItem(storageKey);
      return raw ? (JSON.parse(raw) as { refreshToken?: string; user?: TokenResponse['user'] }) : {};
    } catch {
      return {};
    }
  };

  return {
    getAccessToken: () => accessToken,
    getRefreshToken: () => read().refreshToken ?? null,
    setTokens(tokens) {
      accessToken = tokens.accessToken;
      try {
        sessionStorage.setItem(storageKey, JSON.stringify({ refreshToken: tokens.refreshToken, user: tokens.user }));
      } catch {
        /* storage blocked — session just won't survive reload */
      }
    },
    clear() {
      accessToken = null;
      try {
        sessionStorage.removeItem(storageKey);
      } catch {
        /* ignore */
      }
    },
  };
}

/** Persisted (non-secret) user info for restoring the UI after reload. */
export function readStoredUser(storageKey = 'smartcart-auth'): TokenResponse['user'] | null {
  try {
    const raw = sessionStorage.getItem(storageKey);
    if (!raw) return null;
    return (JSON.parse(raw) as { user?: TokenResponse['user'] }).user ?? null;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// HTTP client
// ---------------------------------------------------------------------------

export interface ApiClientOptions {
  baseUrl: string;
  tokenStore: TokenStore;
  /** Called when the session can no longer be refreshed (hard logout). */
  onSessionExpired?: () => void;
  /** Injectable fetch for tests. */
  fetchImpl?: typeof fetch;
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: unknown;
  params?: Record<string, string | number | boolean | undefined>;
  /** Attach the bearer token (default true). */
  auth?: boolean;
  signal?: AbortSignal;
  /** Internal: prevents refresh-retry loops. */
  _retried?: boolean;
}

export class ApiClient {
  private readonly baseUrl: string;
  private readonly tokenStore: TokenStore;
  private readonly onSessionExpired?: () => void;
  private readonly fetchImpl: typeof fetch;
  private refreshPromise: Promise<boolean> | null = null;

  constructor(options: ApiClientOptions) {
    this.baseUrl = options.baseUrl.replace(/\/+$/, '');
    this.tokenStore = options.tokenStore;
    this.onSessionExpired = options.onSessionExpired;
    this.fetchImpl = options.fetchImpl ?? fetch.bind(globalThis);
  }

  get<T>(path: string, params?: RequestOptions['params'], signal?: AbortSignal) {
    return this.request<T>('GET', path, { params, signal });
  }

  post<T>(path: string, body?: unknown, signal?: AbortSignal) {
    return this.request<T>('POST', path, { body, signal });
  }

  put<T>(path: string, body?: unknown, signal?: AbortSignal) {
    return this.request<T>('PUT', path, { body, signal });
  }

  delete<T>(path: string, signal?: AbortSignal) {
    return this.request<T>('DELETE', path, { signal });
  }

  /** Unauthenticated request helper (login/register/refresh). */
  publicPost<T>(path: string, body?: unknown, signal?: AbortSignal) {
    return this.request<T>('POST', path, { body, signal, auth: false });
  }

  async request<T>(method: string, path: string, opts: RequestOptions = {}): Promise<T> {
    const { params, body, signal, auth = true } = opts;
    const url = new URL(`${this.baseUrl}${path}`);
    if (params) {
      for (const [k, v] of Object.entries(params)) {
        if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v));
      }
    }

    const headers: Record<string, string> = { Accept: 'application/json' };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (auth) {
      const token = this.tokenStore.getAccessToken();
      if (token) headers.Authorization = `Bearer ${token}`;
    }

    let res: Response;
    try {
      res = await this.fetchImpl(url.toString(), {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
        signal,
      });
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') throw e;
      throw new ApiError(0, 'NETWORK_ERROR', 'Network request failed — check your connection');
    }

    // Attempt one silent refresh on 401 before surfacing the error.
    if (res.status === 401 && auth && !opts._retried) {
      const refreshed = await this.tryRefresh();
      if (refreshed) {
        return this.request<T>(method, path, { ...opts, _retried: true });
      }
      this.tokenStore.clear();
      this.onSessionExpired?.();
    }

    const text = await res.text();
    let json: unknown = null;
    if (text) {
      try {
        json = JSON.parse(text);
      } catch {
        throw new ApiError(res.status, 'BAD_RESPONSE', `Unexpected response (${res.status})`);
      }
    }

    const envelope = json as ApiEnvelope<T> | { success: false; message: string; errorCode?: string; details?: Record<string, string> } | null;

    if (!res.ok || (envelope && typeof envelope === 'object' && 'success' in envelope && envelope.success === false)) {
      const err = envelope as { message?: string; errorCode?: string; details?: Record<string, string> } | null;
      throw new ApiError(
        res.status,
        err?.errorCode ?? 'HTTP_' + res.status,
        err?.message ?? `Request failed (${res.status})`,
        err?.details,
      );
    }

    if (envelope && typeof envelope === 'object' && 'data' in envelope) {
      return (envelope as ApiEnvelope<T>).data;
    }
    return json as T;
  }

  /** Single-flight refresh so concurrent 401s share one refresh call. */
  private tryRefresh(): Promise<boolean> {
    if (!this.refreshPromise) {
      this.refreshPromise = (async () => {
        const refreshToken = this.tokenStore.getRefreshToken();
        if (!refreshToken) return false;
        try {
          const data = await this.request<TokenResponse>('POST', '/auth/refresh', {
            body: { refreshToken },
            auth: false,
            _retried: true,
          });
          this.tokenStore.setTokens(data);
          return true;
        } catch {
          return false;
        } finally {
          this.refreshPromise = null;
        }
      })();
    }
    return this.refreshPromise;
  }
}

// ---------------------------------------------------------------------------
// Typed service facade
// ---------------------------------------------------------------------------

export interface SmartCartApiOptions extends ApiClientOptions {}

/**
 * Domain service layer over ApiClient. All methods return the unwrapped
 * `data` payload (or `Page<T>` for paginated endpoints).
 */
/** Convert the REST base URL (…/api/v1) into a WebSocket base URL. */
function wsUrl(baseUrl: string, path: string): string {
  const wsBase = baseUrl.replace(/^http/, 'ws');
  return `${wsBase}${path}`;
}

export class SmartCartApi {
  private readonly http: ApiClient;
  private readonly baseUrl: string;

  constructor(options: SmartCartApiOptions) {
    this.http = new ApiClient(options);
    this.baseUrl = options.baseUrl.replace(/\/+$/, '');
  }

  // -- auth ---------------------------------------------------------------
  auth = {
    register: (req: RegisterRequest, signal?: AbortSignal) =>
      this.http.publicPost<TokenResponse>('/auth/register', req, signal),
    login: (req: LoginRequest, signal?: AbortSignal) =>
      this.http.publicPost<TokenResponse>('/auth/login', req, signal),
    refresh: (refreshToken: string, signal?: AbortSignal) =>
      this.http.publicPost<TokenResponse>('/auth/refresh', { refreshToken }, signal),
    logout: (refreshToken?: string | null, signal?: AbortSignal) =>
      this.http.post<null>('/auth/logout', refreshToken ? { refreshToken } : {}, signal),
  };

  // -- catalog --------------------------------------------------------------
  products = {
    list: (params: { q?: string; categoryId?: string; status?: string; page?: number; size?: number; sort?: string }, signal?: AbortSignal) =>
      this.http.get<Page<ProductResponse>>('/products', { ...params, sort: params.sort ?? 'productName,asc' }, signal),
    search: (q: string, params: { categoryId?: string; page?: number; size?: number }, signal?: AbortSignal) =>
      this.http.get<Page<ProductResponse>>('/products/search', { q, ...params }, signal),
    byBarcode: (barcode: string, signal?: AbortSignal) =>
      this.http.get<ProductResponse>(`/products/barcode/${encodeURIComponent(barcode)}`, undefined, signal),
    get: (id: string, signal?: AbortSignal) =>
      this.http.get<ProductResponse>(`/products/${id}`, undefined, signal),
    adminList: (params: { q?: string; categoryId?: string; page?: number; size?: number }, signal?: AbortSignal) =>
      this.http.get<Page<ProductResponse>>('/admin/products', params, signal),
    create: (req: ProductRequest, signal?: AbortSignal) =>
      this.http.post<ProductResponse>('/admin/products', req, signal),
    update: (id: string, req: ProductRequest, signal?: AbortSignal) =>
      this.http.put<ProductResponse>(`/admin/products/${id}`, req, signal),
    remove: (id: string, signal?: AbortSignal) =>
      this.http.delete<null>(`/admin/products/${id}`, signal),
  };

  categories = {
    list: (signal?: AbortSignal) => this.http.get<CategoryResponse[]>('/categories', undefined, signal),
    adminList: (params: { page?: number; size?: number }, signal?: AbortSignal) =>
      this.http.get<Page<CategoryResponse>>('/admin/categories', params, signal),
    get: (id: string, signal?: AbortSignal) =>
      this.http.get<CategoryResponse>(`/categories/${id}`, undefined, signal),
    create: (req: CategoryRequest, signal?: AbortSignal) =>
      this.http.post<CategoryResponse>('/admin/categories', req, signal),
    update: (id: string, req: CategoryRequest, signal?: AbortSignal) =>
      this.http.put<CategoryResponse>(`/admin/categories/${id}`, req, signal),
    remove: (id: string, signal?: AbortSignal) =>
      this.http.delete<null>(`/admin/categories/${id}`, signal),
  };

  // -- stores & inventory -----------------------------------------------------
  stores = {
    list: (params: { page?: number; size?: number }, signal?: AbortSignal) =>
      this.http.get<Page<StoreResponse>>('/stores', params, signal),
    get: (id: string, signal?: AbortSignal) =>
      this.http.get<StoreResponse>(`/stores/${id}`, undefined, signal),
  };

  inventory = {
    adminList: (params: { storeId?: string; page?: number; size?: number }, signal?: AbortSignal) =>
      this.http.get<Page<InventoryResponse>>('/admin/inventory', params, signal),
    lowStock: (storeId?: string, signal?: AbortSignal) =>
      this.http.get<InventoryResponse[]>('/admin/inventory/low-stock', storeId ? { storeId } : undefined, signal),
    adjust: (id: string, req: InventoryAdjustmentRequest, signal?: AbortSignal) =>
      this.http.post<InventoryResponse>(`/admin/inventory/${id}/adjust`, req, signal),
    upsert: (id: string, req: InventoryRequest, signal?: AbortSignal) =>
      this.http.put<InventoryResponse>(`/admin/inventory/${id}`, req, signal),
    create: (req: InventoryRequest, signal?: AbortSignal) =>
      this.http.post<InventoryResponse>('/admin/inventory', req, signal),
    /** Public per-store stock levels for the customer app. */
    forStore: (storeId: string, signal?: AbortSignal) =>
      this.http.get<InventoryResponse[]>(`/stores/${storeId}/inventory`, undefined, signal),
  };

  // -- sessions & cart ---------------------------------------------------------
  sessions = {
    start: (req: StartSessionRequest, signal?: AbortSignal) =>
      this.http.post<SessionResponse>('/sessions', req, signal),
    active: (signal?: AbortSignal) => this.http.get<SessionResponse>('/sessions/active', undefined, signal),
    get: (id: string, signal?: AbortSignal) =>
      this.http.get<SessionResponse>(`/sessions/${id}`, undefined, signal),
    end: (id: string, signal?: AbortSignal) =>
      this.http.post<SessionResponse>(`/sessions/${id}/end`, {}, signal),
  };

  cart = {
    get: (sessionId: string, signal?: AbortSignal) =>
      this.http.get<CartResponse>(`/sessions/${sessionId}/cart`, undefined, signal),
    addItem: (sessionId: string, productId: string, quantity: number, signal?: AbortSignal) =>
      this.http.post<CartResponse>(`/sessions/${sessionId}/cart/items`, { productId, quantity }, signal),
    updateItem: (itemId: string, quantity: number, signal?: AbortSignal) =>
      this.http.put<CartResponse>(`/cart/items/${itemId}`, { quantity }, signal),
    removeItem: (itemId: string, signal?: AbortSignal) =>
      this.http.delete<CartResponse>(`/cart/items/${itemId}`, signal),
  };

  orders = {
    mine: (params: { page?: number; size?: number }, signal?: AbortSignal) =>
      this.http.get<Page<OrderResponse>>('/orders', params, signal),
    get: (id: string, signal?: AbortSignal) =>
      this.http.get<OrderResponse>(`/orders/${id}`, undefined, signal),
    adminList: (params: { page?: number; size?: number; status?: string; storeId?: string }, signal?: AbortSignal) =>
      this.http.get<Page<OrderResponse>>('/admin/orders', { ...params, store_id: params.storeId }, signal),
    checkout: (sessionId: string, signal?: AbortSignal) =>
      this.http.post<CheckoutResponse>(`/sessions/${sessionId}/checkout`, {}, signal),
  };

  // -- SmartCart Pay QR pairing ------------------------------------------------
  payments = {
    /** Mobile app: exchange a scanned QR token for server-authoritative checkout details. */
    pair: (req: PaymentPairRequest, signal?: AbortSignal) =>
      this.http.publicPost<PairedCheckoutResponse>('/payments/pair', req, signal),
    /** Mobile app: poll pairing/payment status with the viewer token (unauthenticated). */
    viewerStatus: (viewerToken: string, signal?: AbortSignal) =>
      this.http.get<PaymentStatusResponse>(`/payments/viewer/${encodeURIComponent(viewerToken)}`, undefined, signal),
    /** Customer: status + QR payload for their checkout (authenticated). */
    status: (paymentSessionId: string, signal?: AbortSignal) =>
      this.http.get<CustomerPaymentStatusResponse>(`/payments/${paymentSessionId}`, undefined, signal),
    /** Customer: GST invoice for their checkout (authenticated, issued after payment). */
    invoice: (paymentSessionId: string, signal?: AbortSignal) =>
      this.http.get<InvoiceResponse>(`/payments/${paymentSessionId}/invoice`, undefined, signal),
    /** Paired device: GST invoice via viewer token (issued after payment). */
    viewerInvoice: (viewerToken: string, signal?: AbortSignal) =>
      this.http.get<InvoiceResponse>(`/payments/viewer/${encodeURIComponent(viewerToken)}/invoice`, undefined, signal),
    /** Paired device: report a simulated payment outcome (Phase 04 demo path). */
    outcome: (viewerToken: string, result: 'SUCCESS' | 'FAILED' | 'CANCELLED', reason?: string, signal?: AbortSignal) =>
      this.http.publicPost<PaymentStatusResponse>(
        `/payments/viewer/${encodeURIComponent(viewerToken)}/outcome`,
        { result, reason },
        signal,
      ),
    /** Admin: paginated payment transactions across all stores. */
    adminList: (params: { page?: number; size?: number; status?: string; storeId?: string }, signal?: AbortSignal) =>
      this.http.get<Page<AdminPaymentResponse>>('/admin/payments', { ...params, store_id: params.storeId }, signal),
    /** Admin: aggregate payment stats for dashboards. */
    adminSummary: (signal?: AbortSignal) =>
      this.http.get<AdminPaymentSummary>('/admin/payments/summary', undefined, signal),
    /** WebSocket URL for the paired mobile device (viewer token auth). */
    viewerSocketUrl: (viewerToken: string): string =>
      wsUrl(this.baseUrl, `/payments/ws/viewer?token=${encodeURIComponent(viewerToken)}`),
    /** WebSocket URL for the customer checkout screen (JWT auth). */
    customerSocketUrl: (paymentSessionId: string, accessToken: string): string =>
      wsUrl(this.baseUrl, `/payments/ws/${paymentSessionId}?token=${encodeURIComponent(accessToken)}`),
  };

  // -- invoices ---------------------------------------------------------------
  invoices = {
    /** Public bill-QR verification lookup by invoice number. */
    get: (invoiceNumber: string, signal?: AbortSignal) =>
      this.http.get<InvoiceResponse>(`/invoices/${encodeURIComponent(invoiceNumber)}`, undefined, signal),
  };

  // -- trolleys & users ---------------------------------------------------------
  trolleys = {
    list: (params: { storeId?: string; page?: number; size?: number }, signal?: AbortSignal) =>
      this.http.get<Page<TrolleyResponse>>('/trolleys', params, signal),
    get: (id: string, signal?: AbortSignal) =>
      this.http.get<TrolleyResponse>(`/trolleys/${id}`, undefined, signal),
    create: (req: TrolleyRequest, signal?: AbortSignal) =>
      this.http.post<TrolleyResponse>('/admin/trolleys', req, signal),
    update: (id: string, req: TrolleyUpdateRequest, signal?: AbortSignal) =>
      this.http.put<TrolleyResponse>(`/admin/trolleys/${id}`, req, signal),
    updatePosition: (id: string, req: { x: number; y: number; z?: number; heading?: number; movementStatus?: string }, signal?: AbortSignal) =>
      this.http.put<TrolleyResponse>(`/admin/trolleys/${id}/position`, req, signal),
  };

  users = {
    me: (signal?: AbortSignal) => this.http.get<UserResponse>('/users/me', undefined, signal),
    adminList: (params: { page?: number; size?: number }, signal?: AbortSignal) =>
      this.http.get<Page<UserResponse>>('/admin/users', params, signal),
    updateStatus: (id: string, status: string, signal?: AbortSignal) =>
      this.http.put<UserResponse>(`/admin/users/${id}/status`, { status }, signal),
  };

  // -- scanner -----------------------------------------------------------------
  scanner = {
    submitEvent: (req: ScanEventRequest, signal?: AbortSignal) =>
      this.http.post<ScanEventResponse>('/scanner/events', req, signal),
  };

  // -- layouts -------------------------------------------------------------------
  layouts = {
    publishedForStore: (storeId: string, signal?: AbortSignal) =>
      this.http.get<LayoutViewResponse>(`/stores/${storeId}/layout`, undefined, signal),
    get: (layoutId: string, signal?: AbortSignal) =>
      this.http.get<LayoutViewResponse>(`/layouts/${layoutId}`, undefined, signal),
    listForStore: (storeId: string, signal?: AbortSignal) =>
      this.http.get<LayoutViewResponse[]>(`/stores/${storeId}/layouts`, undefined, signal),
    create: (storeId: string, doc: LayoutDocumentRequest, signal?: AbortSignal) =>
      this.http.post<LayoutViewResponse>(`/admin/layouts?storeId=${encodeURIComponent(storeId)}`, doc, signal),
    update: (layoutId: string, doc: LayoutDocumentRequest, signal?: AbortSignal) =>
      this.http.put<LayoutViewResponse>(`/admin/layouts/${layoutId}`, doc, signal),
    publish: (layoutId: string, signal?: AbortSignal) =>
      this.http.post<LayoutViewResponse>(`/admin/layouts/${layoutId}/publish`, {}, signal),
    unpublish: (layoutId: string, signal?: AbortSignal) =>
      this.http.post<LayoutViewResponse>(`/admin/layouts/${layoutId}/unpublish`, {}, signal),
  };
}

export function createApi(options: SmartCartApiOptions): SmartCartApi {
  return new SmartCartApi(options);
}
