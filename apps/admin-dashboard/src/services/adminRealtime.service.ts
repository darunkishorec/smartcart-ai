import { create } from 'zustand';
import { api, adminTokenStore, API_BASE_URL } from './api';

/**
 * Admin realtime client (Phase 04).
 *
 * Connects to /api/v1/ws/admin?token=<access-token> — a staff-only
 * store-wide feed mirroring every session event (cart updates, scans,
 * session lifecycle, trolley status/position). Single shared socket
 * refcounted across subscribers, with backoff reconnect and silent
 * token refresh on auth-close (4401).
 */

export interface AdminRealtimeEvent {
  event: string;
  sessionId?: string | null;
  data: Record<string, unknown>;
  timestamp: string;
}

type Status = 'idle' | 'connecting' | 'open' | 'closed' | 'error';

interface AdminRealtimeState {
  status: Status;
  lastEventAt: string | null;
  set: (patch: Partial<AdminRealtimeState>) => void;
}

export const useAdminRealtimeStore = create<AdminRealtimeState>((set) => ({
  status: 'idle',
  lastEventAt: null,
  set: (patch) => set(patch),
}));

type Handler = (event: AdminRealtimeEvent) => void;

const handlers = new Set<Handler>();
let socket: WebSocket | null = null;
let retryTimer: ReturnType<typeof setTimeout> | null = null;
let backoffMs = 3000;
let stopped = true;

function wsUrl(token: string): string {
  const base = API_BASE_URL.replace(/^http/, 'ws').replace(/\/+$/, '');
  return `${base}/ws/admin?token=${encodeURIComponent(token)}`;
}

/** Validate/refresh the session, then return a usable access token. */
async function ensureAccessToken(): Promise<string | null> {
  try {
    // users.me() uses the stored access token; on 401 the client silently
    // exchanges the refresh token, leaving a fresh access token in memory.
    await api.users.me();
  } catch {
    /* fall through — connect attempt will fail and back off */
  }
  return adminTokenStore.getAccessToken();
}

async function connect(): Promise<void> {
  if (!stopped) return;
  stopped = false;
  useAdminRealtimeStore.getState().set({ status: 'connecting' });

  const token = await ensureAccessToken();
  if (stopped) return;
  if (!token) {
    scheduleReconnect();
    return;
  }

  const ws = new WebSocket(wsUrl(token));
  socket = ws;

  ws.onopen = () => {
    backoffMs = 3000;
    useAdminRealtimeStore.getState().set({ status: 'open' });
  };

  ws.onmessage = (msg) => {
    try {
      const event = JSON.parse(msg.data as string) as AdminRealtimeEvent;
      if (event.event === 'heartbeat') return;
      useAdminRealtimeStore.getState().set({ lastEventAt: event.timestamp });
      for (const h of handlers) h(event);
    } catch {
      /* ignore malformed frames */
    }
  };

  ws.onclose = (ev) => {
    if (socket === ws) socket = null;
    if (stopped) return;
    if (ev.code === 4403) {
      // Not staff / forbidden — do not retry.
      stopped = true;
      useAdminRealtimeStore.getState().set({ status: 'error' });
      return;
    }
    if (ev.code === 4401) {
      // Expired token — next connect() re-validates via users.me() and
      // picks up the silently-refreshed access token.
    }
    useAdminRealtimeStore.getState().set({ status: 'closed' });
    scheduleReconnect();
  };

  ws.onerror = () => {
    ws.close();
  };
}

function scheduleReconnect(): void {
  if (stopped || retryTimer) return;
  const delay = backoffMs;
  backoffMs = Math.min(backoffMs * 2, 30_000);
  retryTimer = setTimeout(() => {
    retryTimer = null;
    void connect();
  }, delay);
}

function teardown(): void {
  stopped = true;
  if (retryTimer) {
    clearTimeout(retryTimer);
    retryTimer = null;
  }
  socket?.close();
  socket = null;
  useAdminRealtimeStore.getState().set({ status: 'idle', lastEventAt: null });
}

/**
 * Subscribe to the admin realtime feed. The socket opens on the first
 * subscriber and closes when the last one unsubscribes.
 */
export function subscribeAdminRealtime(handler: Handler): () => void {
  handlers.add(handler);
  if (handlers.size === 1) void connect();
  return () => {
    handlers.delete(handler);
    if (handlers.size === 0) teardown();
  };
}
