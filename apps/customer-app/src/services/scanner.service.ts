import type { Product } from '@smartcart/types';
import { toProduct } from '@smartcart/api-client';
import { api } from './api';
import { catalogService } from './catalog.service';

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

export async function scanBarcode(rawCode: string): Promise<ScanResult> {
  const code = rawCode.trim();
  const eventId = nextEventId();
  if (!code) {
    return { product: null, status: 'INVALID_BARCODE', eventId, backend: false };
  }

  try {
    const res = await api.scanner.submitEvent({
      eventId,
      barcode: code,
      frameConfirmations: 2,
      payload: { source: 'customer-app' },
    });
    if (res.status === 'PRODUCT_FOUND' && res.product) {
      return { product: toProduct(res.product), status: res.status, eventId, backend: true };
    }
    // Backend is authoritative for unknown/invalid payloads — do not fall back
    // to mock data for a barcode the server explicitly rejected.
    return { product: null, status: res.status, eventId, backend: true };
  } catch {
    // Backend unreachable — preserve the previous catalog-first behavior.
  }

  const product = await catalogService.findByBarcode(code);
  return {
    product,
    status: product ? 'PRODUCT_FOUND' : 'UNKNOWN_PRODUCT',
    eventId,
    backend: false,
  };
}
