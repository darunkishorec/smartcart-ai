import { useState } from 'react';
import { motion } from 'framer-motion';
import { CheckCircle2, QrCode, ScanLine, XCircle } from 'lucide-react';
import { Badge, Button, Card, Input } from '@smartcart/ui';
import type { ExitVerificationResult } from '@smartcart/types';
import { MOCK_EXIT_PASSES, type MockExitPass } from '@smartcart/mock-data/admin';
import { PageHeader } from '../components/PageHeader';
import { formatDateTime } from '../lib/format';

interface LogEntry {
  token: string;
  result: ExitVerificationResult;
  at: string;
}

/**
 * Exit gate QR verification — mirrors the backend rules that Phase 06
 * implements for real: token authenticity, expiry, single-use and
 * payment status are all validated server-side. Here the same decision
 * tree runs against mock passes so gate staff can practice the flow.
 */
export function VerifyPage() {
  const [passes, setPasses] = useState<MockExitPass[]>(MOCK_EXIT_PASSES);
  const [token, setToken] = useState('');
  const [result, setResult] = useState<ExitVerificationResult | null>(null);
  const [log, setLog] = useState<LogEntry[]>([]);

  const verify = (raw: string) => {
    const t = raw.trim();
    if (!t) return;

    const pass = passes.find((p) => p.token === t);
    let res: ExitVerificationResult;

    if (!pass) {
      res = { valid: false, reason: 'not_found' };
    } else if (pass.paymentStatus !== 'paid') {
      res = { valid: false, reason: 'unpaid', orderNumber: pass.orderNumber };
    } else if (pass.used) {
      res = { valid: false, reason: 'already_used', orderNumber: pass.orderNumber };
    } else if (new Date(pass.expiresAt).getTime() < Date.now()) {
      res = { valid: false, reason: 'expired', orderNumber: pass.orderNumber };
    } else {
      // Valid — consume the pass (single-use).
      res = { valid: true, orderNumber: pass.orderNumber };
      setPasses((ps) =>
        ps.map((p) => (p.token === t ? { ...p, used: true, usedAt: new Date().toISOString() } : p)),
      );
    }

    setResult(res);
    setLog((l) => [{ token: t, result: res, at: new Date().toISOString() }, ...l].slice(0, 8));
    setToken('');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Exit Verification"
        description="Validate QR exit passes at the gate — token, expiry, single-use and payment status"
      />

      <div className="grid gap-6 lg:grid-cols-5">
        {/* Scanner input */}
        <Card className="p-6 lg:col-span-2">
          <div className="mb-4 flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-soft">
              <ScanLine className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h2 className="text-sm font-semibold">Scan or enter pass token</h2>
              <p className="text-xs text-muted">Hardware scanner input supported</p>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              verify(token);
            }}
            className="flex gap-2"
          >
            <Input
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="Paste QR token…"
              className="font-mono text-sm"
            />
            <Button type="submit" disabled={!token.trim()}>
              Verify
            </Button>
          </form>

          {/* Demo tokens for testing */}
          <div className="mt-5">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted">
              Demo passes — tap to verify
            </p>
            <div className="flex flex-wrap gap-2">
              {passes.map((p) => (
                <button
                  key={p.token}
                  onClick={() => {
                    setToken(p.token);
                    verify(p.token);
                  }}
                  className="rounded-lg border border-border bg-muted-surface px-2.5 py-1.5 font-mono text-[10px] text-muted transition-colors hover:border-primary hover:text-primary"
                  title={p.token}
                >
                  {p.token.replace('demo-pass-', '')}
                  {p.used ? ' ✓' : p.paymentStatus !== 'paid' ? ' (unpaid)' : ''}
                </button>
              ))}
            </div>
          </div>
        </Card>

        {/* Result */}
        <Card className="p-6 lg:col-span-3">
          <h2 className="mb-4 text-sm font-semibold">Verification result</h2>
          {!result ? (
            <div className="flex h-48 flex-col items-center justify-center gap-2 text-center">
              <QrCode className="h-10 w-10 text-muted-subtle" strokeWidth={1.4} />
              <p className="text-sm text-muted">Awaiting scan…</p>
            </div>
          ) : (
            <motion.div
              key={result.orderNumber ?? 'invalid'}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-4"
            >
              <div
                className={
                  'flex items-center gap-3 rounded-2xl border p-4 ' +
                  (result.valid
                    ? 'border-success/40 bg-success-soft/60'
                    : 'border-danger/40 bg-danger-soft/60')
                }
              >
                {result.valid ? (
                  <CheckCircle2 className="h-8 w-8 shrink-0 text-success" />
                ) : (
                  <XCircle className="h-8 w-8 shrink-0 text-danger" />
                )}
                <div>
                  <p className="text-lg font-semibold">
                    {result.valid ? 'PASS VALID — EXIT APPROVED' : 'PASS REJECTED'}
                  </p>
                  <p className="text-sm text-muted">
                    {result.valid
                      ? `Order ${result.orderNumber} verified and pass consumed.`
                      : reasonText(result.reason)}
                  </p>
                </div>
              </div>

              {result.valid && result.orderNumber && (
                <div className="rounded-xl border border-border p-4 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted">Order</span>
                    <span className="font-mono font-medium">{result.orderNumber}</span>
                  </div>
                  <div className="mt-1.5 flex justify-between">
                    <span className="text-muted">Verified at</span>
                    <span>{formatDateTime(new Date().toISOString())}</span>
                  </div>
                  <Badge variant="success" className="mt-3">Pass marked as used</Badge>
                </div>
              )}
            </motion.div>
          )}
        </Card>
      </div>

      {/* Verification log */}
      {log.length > 0 && (
        <Card className="p-5">
          <h2 className="mb-3 text-sm font-semibold">Recent verifications</h2>
          <ul className="divide-y divide-border">
            {log.map((l, i) => (
              <li key={i} className="flex items-center justify-between py-2.5 text-sm">
                <span className="font-mono text-xs text-muted">{l.token.slice(0, 28)}…</span>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-muted">{formatDateTime(l.at)}</span>
                  <Badge variant={l.result.valid ? 'success' : 'danger'}>
                    {l.result.valid ? 'approved' : l.result.reason?.replace(/_/g, ' ')}
                  </Badge>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <p className="text-xs text-muted">
        Gate rule: a QR code is never proof of payment by itself — the backend
        re-validates token, order status, expiry and single-use on every scan.
      </p>
    </div>
  );
}

function reasonText(reason?: string): string {
  switch (reason) {
    case 'expired': return 'Pass expired — ask customer to re-issue from checkout.';
    case 'already_used': return 'Pass already used at another gate.';
    case 'unpaid': return 'Order payment not confirmed — do not release goods.';
    case 'not_found': return 'Unknown token — possible forgery or scan error.';
    default: return 'Verification failed.';
  }
}
