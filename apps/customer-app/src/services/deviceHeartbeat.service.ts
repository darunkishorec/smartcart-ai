import { api } from './api';
import { useSessionStore } from '../stores/session.store';
import { useDeviceUpdateStore } from '../stores/deviceUpdate.store';

/**
 * Device heartbeat (Phase 05).
 *
 * The trolley app reports its code + app version every HEARTBEAT_MS while a
 * session is active. The backend responds with any pending signed update
 * (version, notes, artifact URL, SHA-256, signature) which we surface as an
 * update-available banner. Actual download/install is OS-specific and out of
 * scope — the app only *reports* availability and install status.
 */

export const APP_VERSION = import.meta.env.VITE_APP_VERSION ?? '0.1.0';
const HEARTBEAT_MS = 60_000;

let timer: ReturnType<typeof setInterval> | null = null;
let inFlight = false;

async function beat(): Promise<void> {
  const trolleyCode = useSessionStore.getState().session?.trolleyId;
  if (!trolleyCode || inFlight) return;
  inFlight = true;
  try {
    const res = await api.devices.heartbeat({
      trolleyCode,
      appVersion: APP_VERSION,
      platform: 'web',
    });
    useDeviceUpdateStore.getState().setUpdate(res.update.available ? res.update : null);
  } catch {
    // Offline / backend down — keep previous state, retry next interval.
  } finally {
    inFlight = false;
  }
}

/** Report an in-flight update status back to the backend (deployment tracking). */
export async function reportUpdateStatus(
  deploymentId: string,
  status: 'DOWNLOADING' | 'INSTALLED' | 'FAILED',
  error?: string,
): Promise<void> {
  const trolleyCode = useSessionStore.getState().session?.trolleyId;
  if (!trolleyCode) return;
  try {
    await api.devices.heartbeat({
      trolleyCode,
      appVersion: APP_VERSION,
      platform: 'web',
      deploymentId,
      updateStatus: status,
      updateError: error,
    });
  } catch {
    /* best effort */
  }
}

/** Start periodic heartbeats; call once from the app shell. */
export function startDeviceHeartbeat(): void {
  if (timer) return;
  void beat();
  timer = setInterval(() => void beat(), HEARTBEAT_MS);
}

export function stopDeviceHeartbeat(): void {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
}
