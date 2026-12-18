import { api, API_BASE_URL, customerTokenStore } from './api';
import { refreshCart } from './sessionSync.service';
import { useScannerDiagnostics } from '../stores/scannerDiagnostics.store';

/**
 * Session WebSocket client (Phase 02).
 *
 * Connects to /api/v1/ws/sessions/{id}?token=<access-token>. Backend events
 * arrive as { event, sessionId, data, timestamp }; cart-affecting events
 * trigger a debounced authoritative cart refetch.
 *
 * Reconnect policy:
 *  - close 4401 (bad/expired token) → silent refresh-token exchange, retry
 *  - close 4403 (forbidden) → fatal for this socket, stop reconnecting
 *  - anything else → exponential backoff 3s → 30s cap
 */

let socket: WebSocket | null = null;
let connectedSessionId: string | null = null;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
let reconnectAttempts = 0;
let disposed = true;
let refreshTimer: ReturnType<typeof setTimeout> | null = null;

const CART_EVENTS = new Set([
  'cart_updated',
  'bill_updated',
  'checkout_completed',
  'product_added',
  'cart.item_added',
  'cart.item_removed',
  'cart.quantity_updated',
  'cart.updated',
]);

function wsUrl(sessionId: string, token: string): string {
  const base = API_BASE_URL.replace(/^http/, 'ws').replace(/\/+$/, '');
  return `${base}/ws/sessions/${sessionId}?token=${encodeURIComponent(token)}`;
}

/** Coalesce bursts of cart events into a single refetch. */
function scheduleCartRefresh(): void {
  if (refreshTimer) clearTimeout(refreshTimer);
  refreshTimer = setTimeout(() => {
    refreshTimer = null;
    void refreshCart();
  }, 75);
}

async function tryRefreshToken(): Promise<boolean> {
  const refreshToken = customerTokenStore.getRefreshToken();
  if (!refreshToken) return false;
  try {
    const tokens = await api.auth.refresh(refreshToken);
    customerTokenStore.setTokens(tokens);
    return true;
  } catch {
    return false;
  }
}

function scheduleReconnect(sessionId: string, code: number): void {
  if (reconnectTimer) clearTimeout(reconnectTimer);
  if (code === 4403) {
    // Session belongs to another customer or user lost staff rights —
    // reconnecting cannot fix this.
    useScannerDiagnostics.getState().set({ wsStatus: 'error' });
    return;
  }
  const attempt = ++reconnectAttempts;
  const delay = Math.min(3000 * 2 ** (attempt - 1), 30_000);
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    if (disposed || connectedSessionId !== sessionId) return;
    void (async () => {
      if (code === 4401) {
        if (!(await tryRefreshToken())) {
          useScannerDiagnostics.getState().set({ wsStatus: 'error' });
          return;
        }
      }
      connectSessionRealtime(sessionId);
    })();
  }, delay);
}

export function connectSessionRealtime(sessionId: string): void {
  if (socket && connectedSessionId === sessionId) return;
  disconnectRealtime();
  disposed = false;

  const token = customerTokenStore.getAccessToken();
  if (!token) {
    useScannerDiagnostics.getState().set({ wsStatus: 'idle' });
    return;
  }
  useScannerDiagnostics.getState().set({ wsStatus: 'connecting' });

  connectedSessionId = sessionId;
  const ws = new WebSocket(wsUrl(sessionId, token));
  socket = ws;

  ws.onopen = () => {
    reconnectAttempts = 0;
    useScannerDiagnostics.getState().set({ wsStatus: 'open' });
  };

  ws.onmessage = (event) => {
    try {
      const payload = JSON.parse(String(event.data)) as {
        type?: string;
        event?: string;
      };
      const name = payload.event ?? payload.type;
      if (name && CART_EVENTS.has(name)) scheduleCartRefresh();
    } catch {
      /* ignore malformed realtime payloads */
    }
  };

  ws.onclose = (ev) => {
    if (socket === ws) socket = null;
    useScannerDiagnostics.getState().set({ wsStatus: 'closed' });
    if (!disposed) scheduleReconnect(sessionId, ev.code);
  };

  ws.onerror = () => {
    useScannerDiagnostics.getState().set({ wsStatus: 'error' });
    ws.close();
  };
}

export function disconnectRealtime(): void {
  disposed = true;
  connectedSessionId = null;
  reconnectAttempts = 0;
  useScannerDiagnostics.getState().set({ wsStatus: 'idle' });
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  if (refreshTimer) {
    clearTimeout(refreshTimer);
    refreshTimer = null;
  }
  if (socket) {
    const ws = socket;
    socket = null;
    ws.onclose = null;
    ws.close();
  }
}
