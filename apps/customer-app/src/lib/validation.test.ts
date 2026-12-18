import { describe, expect, it } from 'vitest';
import { maskMobile, validateMobile, validateName } from './validation';

describe('validateName', () => {
  it('accepts normal names', () => {
    expect(validateName('Karthik Sharma').ok).toBe(true);
    expect(validateName("  Mary O'Neil  ").value).toBe("Mary O'Neil");
    expect(validateName('Asha-Rani').ok).toBe(true);
  });

  it('rejects empty, single-char and non-letter input', () => {
    expect(validateName('').ok).toBe(false);
    expect(validateName('K').ok).toBe(false);
    expect(validateName('12345').ok).toBe(false);
    expect(validateName('   ').ok).toBe(false);
  });
});

describe('validateMobile', () => {
  it('accepts valid 10-digit Indian mobiles', () => {
    for (const m of ['9876543210', '6123456789', '7000000000']) {
      expect(validateMobile(m).ok).toBe(true);
    }
  });

  it('accepts +91 / 91 prefixes and formatting', () => {
    expect(validateMobile('+91 98765 43210').value).toBe('9876543210');
    expect(validateMobile('919876543210').value).toBe('9876543210');
    expect(validateMobile('09876543210').value).toBe('9876543210');
  });

  it('rejects invalid numbers', () => {
    expect(validateMobile('').ok).toBe(false);
    expect(validateMobile('1234567890').ok).toBe(false); // starts with 1
    expect(validateMobile('987654321').ok).toBe(false); // 9 digits
    expect(validateMobile('98765432101').ok).toBe(false); // 11 digits
    expect(validateMobile('abcdefghij').ok).toBe(false);
  });
});

describe('maskMobile', () => {
  it('shows only the last 4 digits', () => {
    expect(maskMobile('9876543210')).toBe('•••• 3210');
    expect(maskMobile('+91 98765 43210')).toBe('•••• 3210');
  });
});
