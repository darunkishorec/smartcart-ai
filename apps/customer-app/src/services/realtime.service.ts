import { API_BASE_URL, customerTokenStore } from './api';
import { refreshCart } from './sessionSync.service';
import { useScannerDiagnostics } from '../stores/scannerDiagnostics.store';

let socket: WebSocket | null = null;
let connectedSessionId: string | null = null;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

function wsUrl(sessionId: string, token: string): string {
  const base = API_BASE_URL.replace(/^http/, 'ws').replace(/\/+$/, '');
  return `${base}/ws/sessions/${sessionId}?token=${encodeURIComponent(token)}`;
}

function scheduleReconnect(sessionId: string): void {
  if (reconnectTimer) clearTimeout(reconnectTimer);
  reconnectTimer = setTimeout(() => {
    if (connectedSessionId === sessionId) connectSessionRealtime(sessionId);
  }, 3000);
}

export function connectSessionRealtime(sessionId: string): void {
  if (socket && connectedSessionId === sessionId) return;
  disconnectRealtime();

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
    useScannerDiagnostics.getState().set({ wsStatus: 'open' });
  };

  ws.onmessage = (event) => {
    try {
      const payload = JSON.parse(String(event.data)) as { type?: string };
      if (payload.type === 'cart_updated' || payload.type === 'bill_updated' || payload.type === 'checkout_completed') {
        void refreshCart();
      }
    } catch {
      /* ignore malformed realtime payloads */
    }
  };

  ws.onclose = () => {
    if (socket === ws) socket = null;
    useScannerDiagnostics.getState().set({ wsStatus: 'closed' });
    scheduleReconnect(sessionId);
  };

  ws.onerror = () => {
    useScannerDiagnostics.getState().set({ wsStatus: 'error' });
    ws.close();
  };
}

export function disconnectRealtime(): void {
  connectedSessionId = null;
  useScannerDiagnostics.getState().set({ wsStatus: 'idle' });
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  if (socket) {
    const ws = socket;
    socket = null;
    ws.onclose = null;
    ws.close();
  }
}
