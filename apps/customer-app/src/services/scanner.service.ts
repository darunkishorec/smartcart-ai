import type { Product } from '@smartcart/types';
import { ApiError, toProduct } from '@smartcart/api-client';
import { api } from './api';
import { catalogService } from './catalog.service';
import {
  ensureBackendSession,
  getBackendSessionId,
  invalidateBackendSession,
} from './sessionSync.service';
import { enqueueScanEvent, initOfflineSync } from './offlineQueue.service';
import { useScannerDiagnostics } from '../stores/scannerDiagnostics.store';

initOfflineSync();

/**
 * Scanner ingestion service (Phase 04).
 *
 * The camera/ScanArbiter emits one confirmed barcode per presentation. This
 * service posts that event to the FastAPI scanner endpoint so the backend can
 * validate the payload, enforce event idempotency and resolve the product.
 * If the backend is unreachable it falls back to the catalog barcode lookup
 * so the existing demo flow keeps working.
 */
export interface ScanResult {
  product: Product | null;
  status: string;
  eventId: string;
  backend: boolean;
}

let scanCounter = 0;

function nextEventId(): string {
  scanCounter += 1;
  return `scan-${Date.now()}-${scanCounter}`;
}

function submitScanEvent(code: string, eventId: string) {
  return api.scanner.submitEvent({
    eventId,
    barcode: code,
    frameConfirmations: 2,
    // Backend schema alias is `sessionId` — `shoppingSessionId` is ignored.
    sessionId: getBackendSessionId() ?? undefined,
    payload: { source: 'customer-app' },
  });
}

export async function scanBarcode(rawCode: string): Promise<ScanResult> {
  const code = rawCode.trim();
  const eventId = nextEventId();
  if (!code) {
    return { product: null, status: 'INVALID_BARCODE', eventId, backend: false };
  }

  useScannerDiagnostics.getState().set({
    lastBarcode: code,
    lastApiStatus: null,
    lastApiError: null,
    lastScanError: null,
  });

  try {
    let res;
    try {
      res = await submitScanEvent(code, eventId);
    } catch (err) {
      // Stale/expired backend session — drop the cached id, re-resolve
      // auth + active session once, then retry the scan.
      if (err instanceof ApiError && err.status === 404 && err.code === 'SESSION_NOT_FOUND') {
        invalidateBackendSession();
        await ensureBackendSession();
        res = await submitScanEvent(code, eventId);
      } else {
        throw err;
      }
    }
    useScannerDiagnostics.getState().set({ lastApiStatus: res.status, lastApiError: null });
    if (res.status === 'PRODUCT_FOUND' && res.product) {
      return { product: toProduct(res.product), status: res.status, eventId, backend: true };
    }
    // Backend is authoritative for unknown/invalid payloads — do not fall back
    // to mock data for a barcode the server explicitly rejected.
    return { product: null, status: res.status, eventId, backend: true };
  } catch (err) {
    if (err instanceof ApiError && err.status !== 0) {
      // Backend reachable and rejected the event — report the real status
      // instead of masking it as a network failure.
      useScannerDiagnostics.getState().set({
        lastApiStatus: `HTTP_${err.status}`,
        lastApiError: `${err.code}: ${err.message}`,
      });
      return { product: null, status: err.code, eventId, backend: true };
    }
    useScannerDiagnostics.getState().set({
      lastApiStatus: 'NETWORK_ERROR',
      lastApiError: 'Backend unreachable — queued for offline replay',
    });
    enqueueScanEvent({
      eventId,
      barcode: code,
      frameConfirmations: 2,
      payload: { source: 'customer-app', queuedOffline: true },
    });
    // Backend unreachable — preserve the previous catalog-first behavior.
  }

  const product = await catalogService.findByBarcode(code);
  useScannerDiagnostics.getState().set({
    lastApiStatus: product ? 'CATALOG_FALLBACK_FOUND' : 'CATALOG_FALLBACK_MISS',
    lastApiError: null,
  });
  return {
    product,
    status: product ? 'PRODUCT_FOUND' : 'UNKNOWN_PRODUCT',
    eventId,
    backend: false,
  };
}
