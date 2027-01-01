import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CreditCard, ReceiptText, TrendingUp, Wallet, XCircle } from 'lucide-react';
import { Badge, Skeleton } from '@smartcart/ui';
import type { AdminPaymentResponse } from '@smartcart/api-client';
import { adminService } from '../services/admin.service';
import { PageHeader } from '../components/PageHeader';
import { StatusBadge } from '../components/StatusBadge';
import { StatCard } from '../components/StatCard';
import { DataTable, Td } from '../components/DataTable';
import { formatCompact, formatDateTime, formatPrice } from '../lib/format';

const STATUS_FILTERS = ['all', 'SUCCESS', 'FAILED'] as const;

export function PaymentsPage() {
  const { data: payments, isLoading } = useQuery({
    queryKey: ['admin-payments'],
    queryFn: () => adminService.payments(),
    refetchInterval: 15_000,
  });
  const { data: summary } = useQuery({
    queryKey: ['admin-payments-summary'],
    queryFn: () => adminService.paymentSummary(),
    refetchInterval: 15_000,
  });
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const filtered = useMemo(
    () => (payments ?? []).filter((p) => statusFilter === 'all' || p.status === statusFilter),
    [payments, statusFilter],
  );

  const live = (payments?.length ?? 0) > 0 || summary != null;

  return (
    <div className="space-y-5">
      <PageHeader
        title="SmartCart Pay — Payments"
        description={
          live
            ? 'Live simulated payment transactions across all stores'
            : 'No backend data — start the API and sign in to see live payments'
        }
      />

      {/* Summary */}
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard
          label="Revenue today"
          value={summary ? formatCompact(summary.revenueTodayMinor) : '—'}
          icon={Wallet}
          hint={summary ? `${summary.successful} successful payments` : undefined}
        />
        <StatCard
          label="Transactions"
          value={summary ? String(summary.totalTransactions) : '—'}
          icon={ReceiptText}
          hint={summary ? `${summary.pendingSessions} sessions open` : undefined}
        />
        <StatCard
          label="Success rate"
          value={summary ? `${summary.successRate}%` : '—'}
          icon={TrendingUp}
        />
        <StatCard
          label="Failed"
          value={summary ? String(summary.failed) : '—'}
          icon={XCircle}
          hint={summary ? `${summary.cancelledSessions} cancelled sessions` : undefined}
        />
      </div>

      {/* Filters */}
      <div className="scrollbar-thin -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
        {STATUS_FILTERS.map((s) => (
          <button
            key={s}
            onClick={() => setStatusFilter(s)}
            className={
              'h-9 shrink-0 rounded-full border px-3.5 text-xs font-medium capitalize transition-colors ' +
              (statusFilter === s
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-border bg-surface text-muted hover:text-foreground')
            }
          >
            {s === 'all' ? 'All' : s.charAt(0) + s.slice(1).toLowerCase()}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-14" />)}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border p-10 text-center">
          <CreditCard className="mx-auto h-8 w-8 text-muted-subtle" strokeWidth={1.5} />
          <p className="mt-3 text-sm font-medium">No payment transactions yet</p>
          <p className="mt-1 text-xs text-muted">
            Transactions appear here once customers pay via SmartCart Pay.
          </p>
        </div>
      ) : (
        <DataTable
          head={['Transaction', 'Order', 'Store', 'Amount', 'Method', 'Status', 'Device', 'Time']}
        >
          {filtered.map((p) => (
            <PaymentRow key={p.id} payment={p} />
          ))}
        </DataTable>
      )}
    </div>
  );
}

function PaymentRow({ payment: p }: { payment: AdminPaymentResponse }) {
  return (
    <tr className="transition-colors hover:bg-muted-surface/50">
      <Td>
        <p className="font-mono text-xs font-medium">{p.txnRef}</p>
        <p className="font-mono text-[11px] text-muted">UPI {p.upiTxnId}</p>
      </Td>
      <Td className="font-medium">{p.orderNumber ?? '—'}</Td>
      <Td className="text-muted">{p.storeName ?? '—'}</Td>
      <Td className="font-medium tabular-nums">{formatPrice(p.amountMinor)}</Td>
      <Td><Badge variant="secondary">{p.method}</Badge></Td>
      <Td>
        <StatusBadge status={p.status} />
        {p.failureReason && (
          <p className="mt-0.5 max-w-[180px] truncate text-[11px] text-muted" title={p.failureReason}>
            {p.failureReason}
          </p>
        )}
      </Td>
      <Td className="max-w-[160px]">
        <span className="block truncate text-muted" title={p.deviceLabel}>
          {p.deviceLabel ?? '—'}
        </span>
      </Td>
      <Td className="text-muted">{formatDateTime(p.completedAt ?? p.createdAt)}</Td>
    </tr>
  );
}
