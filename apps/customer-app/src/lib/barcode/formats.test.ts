import { describe, expect, it } from 'vitest';
import {
  detectFormat,
  eanCheckDigit,
  ean8CheckDigit,
  normalizeBarcode,
  validateBarcode,
} from './formats';

describe('detectFormat', () => {
  it('classifies retail formats by shape', () => {
    expect(detectFormat('8901000000017')).toBe('EAN13');
    expect(detectFormat('12345670')).toBe('EAN8');
    expect(detectFormat('012345678905')).toBe('UPCA');
    expect(detectFormat('012345')).toBe('UPCE');
    expect(detectFormat('ABC1234567890')).toBe('CODE128');
    expect(detectFormat('A1B2C3')).toBe('CODE39');
    expect(detectFormat('')).toBe('UNKNOWN');
    expect(detectFormat('not a barcode!')).toBe('UNKNOWN');
  });
});

describe('check digits', () => {
  it('round-trips: appended check digit validates', () => {
    const body = '400638133393';
    const code = body + eanCheckDigit(body);
    expect(validateBarcode(code).checksumValid).toBe(true);
  });

  it('detects a wrong check digit', () => {
    const body = '400638133393';
    const good = Number(eanCheckDigit(body));
    const bad = String((good + 1) % 10);
    expect(validateBarcode(body + bad).checksumValid).toBe(false);
  });

  it('EAN-8 round-trips too', () => {
    const body = '9638507';
    const code = body + ean8CheckDigit(body);
    const v = validateBarcode(code);
    expect(v.format).toBe('EAN8');
    expect(v.checksumValid).toBe(true);
  });
});

describe('validateBarcode', () => {
  it('accepts a valid EAN-13', () => {
    const code = '400638133393' + eanCheckDigit('400638133393');
    const v = validateBarcode(code);
    expect(v.format).toBe('EAN13');
    expect(v.checksumValid).toBe(true);
  });

  it('flags a bad check digit but keeps the format', () => {
    const body = '400638133393';
    const good = Number(eanCheckDigit(body));
    const v = validateBarcode(body + String((good + 1) % 10));
    expect(v.format).toBe('EAN13');
    expect(v.checksumValid).toBe(false);
    expect(v.issue).toBe('Check digit mismatch');
  });

  it('reports null checksum for non-checksummed formats', () => {
    expect(validateBarcode('ABC1234567890').checksumValid).toBeNull();
  });

  it('seed-style codes classify as EAN13 regardless of checksum', () => {
    // Demo seed barcodes are synthetic; validation must not reject them.
    const v = validateBarcode('8901000000017');
    expect(v.format).toBe('EAN13');
  });
});

describe('normalizeBarcode', () => {
  it('trims without stripping leading zeros', () => {
    expect(normalizeBarcode('  08901000000017  ')).toBe('08901000000017');
  });
});
