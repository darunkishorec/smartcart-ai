import { api } from './api';
import type { ScanEventRequest } from '@smartcart/api-client';

const STORAGE_KEY = 'smartcart-offline-scan-events';
let flushing = false;
let initialized = false;

function loadQueue(): ScanEventRequest[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveQueue(events: ScanEventRequest[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(events));
  } catch {
    /* storage blocked — keep in-memory fallback empty */
  }
}

export function enqueueScanEvent(event: ScanEventRequest): void {
  const queue = loadQueue().filter((item) => item.eventId !== event.eventId);
  queue.push(event);
  saveQueue(queue);
  void flushScanEvents();
}

export async function flushScanEvents(): Promise<void> {
  if (flushing || typeof window === 'undefined') return;
  flushing = true;
  try {
    const queue = loadQueue();
    const remaining: ScanEventRequest[] = [];
    for (const event of queue) {
      try {
        await api.scanner.submitEvent(event);
      } catch {
        remaining.push(event);
      }
    }
    saveQueue(remaining);
  } finally {
    flushing = false;
  }
}

export function initOfflineSync(): void {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;
  window.addEventListener('online', () => void flushScanEvents());
  void flushScanEvents();
}
