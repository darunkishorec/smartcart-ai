/**
 * Customer onboarding validation — pure functions, unit-tested.
 * Prototype identification only (name + mobile); NOT production auth.
 */

export interface FieldResult {
  ok: boolean;
  /** Normalized value when ok. */
  value?: string;
  error?: string;
}

const NAME_RE = /^[A-Za-z][A-Za-z .,'&()\-]{1,79}$/;

/** Full name: 2–80 chars, must start with a letter. */
export function validateName(raw: string): FieldResult {
  const name = raw.trim().replace(/\s+/g, ' ');
  if (name.length < 2) {
    return { ok: false, error: 'Please enter your full name.' };
  }
  if (!NAME_RE.test(name)) {
    return { ok: false, error: 'Name can only contain letters, spaces and basic punctuation.' };
  }
  return { ok: true, value: name };
}

/**
 * Indian mobile number: 10 digits starting 6–9, optional +91 / 91 prefix.
 * Returns the normalized 10-digit number.
 */
export function validateMobile(raw: string): FieldResult {
  let digits = raw.replace(/[^\d]/g, '');
  if (digits.startsWith('91') && digits.length === 12) digits = digits.slice(2);
  if (digits.startsWith('0') && digits.length === 11) digits = digits.slice(1);
  if (!/^[6-9]\d{9}$/.test(digits)) {
    return {
      ok: false,
      error: 'Enter a valid 10-digit Indian mobile number (e.g. 98765 43210).',
    };
  }
  return { ok: true, value: digits };
}

/** Mask a mobile for display — never show the full number in UI. */
export function maskMobile(mobile: string): string {
  const d = mobile.replace(/\D/g, '');
  return d.length >= 4 ? `•••• ${d.slice(-4)}` : '••••';
}
