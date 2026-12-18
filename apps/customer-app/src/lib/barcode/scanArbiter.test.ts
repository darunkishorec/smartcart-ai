import { describe, expect, it } from 'vitest';
import { ScanArbiter } from './scanArbiter';

/** Deterministic clock for tests. */
function clock(start = 0) {
  let t = start;
  return {
    now: () => t,
    advance: (ms: number) => {
      t += ms;
    },
  };
}

const FAST = { rearmMs: 900, confirmMs: 60, minFrames: 2 };

describe('ScanArbiter', () => {
  it('accepts a confirmed code exactly once while it stays in view', () => {
    const c = clock();
    const a = new ScanArbiter({ ...FAST, now: c.now });

    c.advance(16);
    expect(a.ingest('1234567890128')).toBeNull(); // frame 1 — pending
    c.advance(80);
    expect(a.ingest('1234567890128')).toBe('1234567890128'); // confirmed
    c.advance(16);
    expect(a.ingest('1234567890128')).toBeNull(); // held — suppressed
    c.advance(16);
    expect(a.ingest('1234567890128')).toBeNull();
    expect(a.current).toBe('1234567890128');
  });

  it('re-arms after the code leaves view for rearmMs', () => {
    const c = clock();
    const a = new ScanArbiter({ ...FAST, now: c.now });

    a.ingest('1111111111116');
    c.advance(80);
    expect(a.ingest('1111111111116')).toBe('1111111111116');

    // Barcode removed from view.
    c.advance(950);
    a.ingest(null);
    expect(a.current).toBeNull();

    // Scanning the same barcode again fires a second time.
    c.advance(16);
    a.ingest('1111111111116');
    c.advance(80);
    expect(a.ingest('1111111111116')).toBe('1111111111116');
  });

  it('does not re-arm if the same code never fully left view', () => {
    const c = clock();
    const a = new ScanArbiter({ ...FAST, now: c.now });

    a.ingest('2222222222222');
    c.advance(80);
    a.ingest('2222222222222'); // accepted

    // Brief dropout shorter than rearmMs keeps it suppressed.
    c.advance(400);
    a.ingest(null);
    a.ingest('2222222222222');
    c.advance(500);
    expect(a.ingest('2222222222222')).toBeNull();
  });

  it('rejects single-frame flicker misreads', () => {
    const c = clock();
    const a = new ScanArbiter({ ...FAST, now: c.now });

    expect(a.ingest('9999999999999')).toBeNull();
    c.advance(16);
    expect(a.ingest('8888888888888')).toBeNull(); // different code resets pending
    c.advance(16);
    expect(a.ingest('8888888888888')).toBeNull(); // only 2nd frame, needs time too
    c.advance(80);
    expect(a.ingest('8888888888888')).toBe('8888888888888');
  });

  it('handles a code swap: old held expires, new code accepted', () => {
    const c = clock();
    const a = new ScanArbiter({ ...FAST, now: c.now });

    a.ingest('AAAAAAAAAAAA');
    c.advance(80);
    expect(a.ingest('AAAAAAAAAAAA')).toBe('AAAAAAAAAAAA');

    // Swap to a different barcode; old one is gone.
    c.advance(1000);
    a.ingest('BBBBBBBBBBBB');
    c.advance(80);
    expect(a.ingest('BBBBBBBBBBBB')).toBe('BBBBBBBBBBBB');
  });

  it('trims whitespace and ignores empty decodes', () => {
    const c = clock();
    const a = new ScanArbiter({ ...FAST, now: c.now });
    a.ingest('   ');
    c.advance(80);
    expect(a.ingest('  5901234123457  ')).toBeNull();
    c.advance(80);
    expect(a.ingest('5901234123457')).toBe('5901234123457');
  });
});
