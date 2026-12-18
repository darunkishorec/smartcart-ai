import { create } from 'zustand';
import type { DeviceUpdateInfo } from '@smartcart/api-client';

/**
 * Device software-update state for the customer trolley app (Phase 05).
 * Populated by deviceHeartbeat.service polling /devices/heartbeat.
 */

interface DeviceUpdateState {
  /** Latest update offer from the backend, if any. */
  update: DeviceUpdateInfo | null;
  /** Whether the customer dismissed the update banner this session. */
  dismissed: boolean;
  setUpdate: (update: DeviceUpdateInfo | null) => void;
  dismiss: () => void;
}

export const useDeviceUpdateStore = create<DeviceUpdateState>((set) => ({
  update: null,
  dismissed: false,
  setUpdate: (update) => set({ update, dismissed: false }),
  dismiss: () => set({ dismissed: true }),
}));
