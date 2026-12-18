/**
 * Barcode format classification and validation utilities.
 *
 * Runs entirely in the browser — no image data leaves the device, only the
 * decoded string is passed to the backend.
 */

export type RetailFormat =
  | 'EAN13'
  | 'EAN8'
  | 'UPCA'
  | 'UPCE'
  | 'CODE128'
  | 'CODE39'
  | 'ITF'
  | 'CODABAR'
  | 'QR'
  | 'UNKNOWN';

const DIGITS_ONLY = /^\d+$/;

/** EAN-13 / UPC-A check digit (mod-10, weights 1,3 from the left). */
export function eanCheckDigit(body12: string): number {
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    sum += Number(body12[i]) * (i % 2 === 0 ? 1 : 3);
  }
  return (10 - (sum % 10)) % 10;
}

/** EAN-8 check digit — same algorithm over 7 digits. */
export function ean8CheckDigit(body7: string): number {
  let sum = 0;
  for (let i = 0; i < 7; i++) {
    sum += Number(body7[i]) * (i % 2 === 0 ? 3 : 1);
  }
  return (10 - (sum % 10)) % 10;
}

/** Classify a decoded string into a retail symbology, or UNKNOWN. */
export function detectFormat(code: string): RetailFormat {
  const c = code.trim();
  if (!c) return 'UNKNOWN';
  if (c.length === 13 && DIGITS_ONLY.test(c)) return 'EAN13';
  if (c.length === 8 && DIGITS_ONLY.test(c)) return 'EAN8';
  if (c.length === 12 && DIGITS_ONLY.test(c)) return 'UPCA';
  if (c.length === 6 && DIGITS_ONLY.test(c)) return 'UPCE';
  if (!DIGITS_ONLY.test(c)) {
    // CODE128: printable ASCII without spaces, reasonably long.
    if (/^[!-~]{8,}$/.test(c)) return 'CODE128';
    // CODE39: restricted charset (digits, uppercase, few symbols).
    if (/^[0-9A-Z .\-$/+%]{4,}$/.test(c)) return 'CODE39';
  }
  return 'UNKNOWN';
}

export interface BarcodeValidation {
  format: RetailFormat;
  /** True when the symbology has a verifiable check digit and it passes. */
  checksumValid: boolean | null;
  /** Human-readable issue, if any. */
  issue?: string;
}

/**
 * Validate a decoded barcode. Checksum failures are *reported* but the code
 * is still usable — seed/demo catalogs may carry non-checksummed values.
 */
export function validateBarcode(code: string): BarcodeValidation {
  const format = detectFormat(code);
  const c = code.trim();

  switch (format) {
    case 'EAN13':
    case 'UPCA': {
      const body = c.slice(0, 12);
      const expected = eanCheckDigit(body);
      const actual = Number(c[12]);
      return {
        format,
        checksumValid: expected === actual,
        issue: expected === actual ? undefined : 'Check digit mismatch',
      };
    }
    case 'EAN8': {
      const expected = ean8CheckDigit(c.slice(0, 7));
      const actual = Number(c[7]);
      return {
        format,
        checksumValid: expected === actual,
        issue: expected === actual ? undefined : 'Check digit mismatch',
      };
    }
    default:
      // UPCE, Code 128/39, ITF, Codabar, QR — shape-only validation.
      return { format, checksumValid: null };
  }
}

/** Normalize scanner input before lookup (trim only — keep leading zeros). */
export function normalizeBarcode(raw: string): string {
  return raw.trim();
}
