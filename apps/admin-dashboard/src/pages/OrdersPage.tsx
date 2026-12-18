import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ReceiptText } from 'lucide-react';
import { Badge, Button, Dialog, Skeleton } from '@smartcart/ui';
import type { Order } from '@smartcart/types';
import { adminService } from '../services/admin.service';
import { useAdminData } from '../stores/admin.data.store';
import { PageHeader } from '../components/PageHeader';
import { PageErrorState } from '../components/PageErrorState';
import { StatusBadge } from '../components/StatusBadge';
import { DataTable, Td } from '../components/DataTable';
import { formatDateTime, formatPrice } from '../lib/format';

const STATUS_FILTERS = ['all', 'paid', 'pending', 'verified_exit', 'payment_failed', 'voided'] as const;

export function OrdersPage() {
  const { data: orders, isLoading, isError, refetch } = useQuery({
    queryKey: ['orders'],
    queryFn: () => adminService.orders(),
    refetchInterval: 15_000,
  });
  const products = useAdminData((s) => s.products);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [selected, setSelected] = useState<Order | null>(null);

  const productName = (id: string) => products.find((p) => p.id === id)?.name ?? id;

  const filtered = useMemo(
    () => (orders ?? []).filter((o) => statusFilter === 'all' || o.status === statusFilter),
    [orders, statusFilter],
  );

  return (
    <div className="space-y-5">
      <PageHeader title="Orders" description="Cashierless orders across all trolleys" />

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
            {s.replace(/_/g, ' ')}
          </button>
        ))}
      </div>

      {isError ? (
        <PageErrorState onRetry={() => void refetch()} message="Could not load orders." />
      ) : isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-14" />)}
        </div>
      ) : (
        <DataTable head={['Order', 'Trolley', 'Session', 'Items', 'Total', 'Status', 'Placed', '']}>
          {filtered.map((o) => (
            <tr
              key={o.id}
              className="cursor-pointer transition-colors hover:bg-muted-surface/50"
              onClick={() => setSelected(o)}
            >
              <Td className="font-medium">{o.orderNumber}</Td>
              <Td className="text-muted">{o.trolleyId}</Td>
              <Td className="font-mono text-xs text-muted">{o.sessionId ? o.sessionId.slice(0, 8) : '—'}</Td>
              <Td className="tabular-nums">{o.items.reduce((s, i) => s + i.quantity, 0)}</Td>
              <Td className="font-medium tabular-nums">{formatPrice(o.totalMinor)}</Td>
              <Td><StatusBadge status={o.status} /></Td>
              <Td className="text-muted">{formatDateTime(o.createdAt)}</Td>
              <Td><Button variant="ghost" size="sm">View</Button></Td>
            </tr>
          ))}
        </DataTable>
      )}

      <OrderDetailDialog order={selected} productName={productName} onClose={() => setSelected(null)} />
    </div>
  );
}

function OrderDetailDialog({
  order,
  productName,
  onClose,
}: {
  order: Order | null;
  productName: (id: string) => string;
  onClose: () => void;
}) {
  return (
    <Dialog
      open={!!order}
      onClose={onClose}
      title={order?.orderNumber ?? 'Order'}
      description={order ? `Placed ${formatDateTime(order.createdAt)}` : undefined}
    >
      {order && (
        <div className="space-y-5">
          <div className="flex flex-wrap gap-2">
            <StatusBadge status={order.status} />
            <Badge variant="secondary">Trolley {order.trolleyId}</Badge>
            <Badge variant="secondary">{order.currency}</Badge>
          </div>

          <div>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">Items</h3>
            <ul className="divide-y divide-border rounded-xl border border-border">
              {order.items.map((i) => (
                <li key={i.productId} className="flex items-center justify-between px-4 py-2.5 text-sm">
                  <span>
                    <span className="font-medium">{i.productName ?? productName(i.productId)}</span>
                    <span className="ml-2 text-xs text-muted">× {i.quantity}</span>
                  </span>
                  <span className="tabular-nums">{formatPrice(i.unitPriceMinor * i.quantity)}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-1.5 rounded-xl bg-muted-surface p-4 text-sm">
            <div className="flex justify-between">
              <span className="text-muted">Subtotal</span>
              <span className="tabular-nums">{formatPrice(order.subtotalMinor)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted">Tax</span>
              <span className="tabular-nums">{formatPrice(order.taxMinor)}</span>
            </div>
            <div className="flex justify-between border-t border-border pt-2 font-semibold">
              <span>Total</span>
              <span className="tabular-nums">{formatPrice(order.totalMinor)}</span>
            </div>
          </div>

          <div className="rounded-xl border border-dashed border-border p-4 text-xs text-muted">
            <p className="flex items-center gap-1.5 font-medium text-foreground">
              <ReceiptText className="h-3.5 w-3.5" /> Payment & exit pass
            </p>
            <p className="mt-1.5 leading-relaxed">
              {order.status === 'verified_exit'
                ? 'Paid and exit-verified. QR pass consumed at gate.'
                : order.status === 'paid'
                  ? 'Payment confirmed — QR exit pass issued, awaiting gate scan.'
                  : order.status === 'payment_failed'
                    ? 'Payment failed — no exit pass issued.'
                    : order.status === 'voided'
                      ? 'Order voided — items returned to sellable stock.'
                      : 'Awaiting payment confirmation.'}
            </p>
          </div>
        </div>
      )}
    </Dialog>
  );
}
