import { useEffect, useRef } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Radio, ScanBarcode, ShoppingBasket, Wifi, WifiOff } from 'lucide-react';
import type { AdminMonitoringResponse } from '@smartcart/api-client';
import { Badge, Card, Skeleton } from '@smartcart/ui';
import { adminService } from '../services/admin.service';
import {
  subscribeAdminRealtime,
  useAdminRealtimeStore,
} from '../services/adminRealtime.service';
import { PageHeader } from '../components/PageHeader';
import { PageErrorState } from '../components/PageErrorState';
import { StatusBadge } from '../components/StatusBadge';
import { DataTable, Td } from '../components/DataTable';
import { formatDateTime, formatPrice, formatRelative } from '../lib/format';

const SCAN_STATUS_TONE: Record<string, 'success' | 'warning' | 'danger' | 'info' | 'secondary'> = {
  PRODUCT_FOUND: 'success',
  UNKNOWN_PRODUCT: 'warning',
  INVALID_BARCODE: 'danger',
};

const TROLLEY_STATUS_VIEW: Record<string, string> = {
  IN_USE: 'active',
  AVAILABLE: 'idle',
  OFFLINE: 'offline',
  MAINTENANCE: 'maintenance',
};

export function TrolleyDetailPage() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const wsStatus = useAdminRealtimeStore((s) => s.status);
  const invalidateTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['trolley-monitoring', id],
    queryFn: () => adminService.monitoring(id!),
    enabled: !!id,
    refetchInterval: 10_000, // fallback when the realtime socket is down
  });

  // Live updates: any admin-channel event triggers a debounced refetch.
  useEffect(() => {
    if (!id) return;
    return subscribeAdminRealtime(() => {
      if (invalidateTimer.current) clearTimeout(invalidateTimer.current);
      invalidateTimer.current = setTimeout(() => {
        void queryClient.invalidateQueries({ queryKey: ['trolley-monitoring', id] });
        void queryClient.invalidateQueries({ queryKey: ['admin-trolleys'] });
        void queryClient.invalidateQueries({ queryKey: ['admin-stats'] });
      }, 400);
    });
  }, [id, queryClient]);

  const trolley = data?.trolley;
  const scans = data?.recentScans ?? [];

  const wsLive = wsStatus === 'open';

  return (
    <div className="space-y-5">
      <PageHeader
        title={trolley ? `Trolley ${trolley.trolleyCode}` : 'Trolley'}
        description={
          trolley
            ? `${trolley.storeName ?? 'Store'} · ${TROLLEY_STATUS_VIEW[trolley.status] ?? trolley.status}`
            : undefined
        }
        actions={
          <div className="flex items-center gap-2">
            <Badge
              variant={wsLive ? 'success' : 'secondary'}
              className="gap-1.5"
              title="Admin realtime feed"
            >
              {wsLive ? <Radio className="h-3 w-3 animate-pulse" /> : <WifiOff className="h-3 w-3" />}
              {wsLive ? 'Realtime live' : `Realtime ${wsStatus}`}
            </Badge>
            {data && (
              <Badge variant={data.online ? 'success' : 'secondary'} className="gap-1.5">
                {data.online ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
                {data.online ? 'Device online' : 'Device offline'}
              </Badge>
            )}
            <Link
              to="/trolleys"
              className="flex h-9 items-center gap-1.5 rounded-xl border border-border px-3 text-xs font-medium text-muted hover:text-foreground"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> All trolleys
            </Link>
          </div>
        }
      />

      {isError ? (
        <PageErrorState onRetry={() => void refetch()} message="Could not load trolley monitoring data." />
      ) : isLoading || !data ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <Skeleton className="h-56" />
          <Skeleton className="h-56" />
          <Skeleton className="h-64 lg:col-span-2" />
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <DeviceCard data={data} />
          <SessionCard data={data} />
          <CartCard data={data} />
          <ScanFeed scans={scans} />
        </div>
      )}
    </div>
  );
}

function DeviceCard({ data }: { data: AdminMonitoringResponse }) {
  const t = data.trolley;
  const rows: [string, string][] = [
    ['Trolley ID', t.id],
    ['Code', t.trolleyCode],
    ['Store', t.storeName ?? '—'],
    ['Hardware ID', t.hardwareIdentifier ?? '—'],
    [
      'Position',
      t.positionX != null
        ? `${t.positionX.toFixed(1)}, ${t.positionY?.toFixed(1) ?? '—'}, ${t.positionZ?.toFixed(1) ?? '—'} · hdg ${t.heading?.toFixed(0) ?? '—'}°`
        : '—',
    ],
    ['Movement', t.movementStatus ?? '—'],
    ['Position updated', t.positionUpdatedAt ? formatDateTime(t.positionUpdatedAt) : '—'],
    ['Last seen', t.lastSeenAt ? formatRelative(t.lastSeenAt) : 'never'],
    ['Registered', t.createdAt ? formatDateTime(t.createdAt) : '—'],
  ];
  return (
    <Card className="p-5">
      <h2 className="mb-3 text-sm font-semibold">Device</h2>
      <dl className="space-y-2 text-sm">
        {rows.map(([k, v]) => (
          <div key={k} className="flex items-center justify-between gap-3">
            <dt className="text-muted">{k}</dt>
            <dd className="truncate text-right font-medium">{v}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-3 border-t border-border pt-3">
        <StatusBadge status={TROLLEY_STATUS_VIEW[t.status] ?? t.status} />
      </div>
    </Card>
  );
}

function SessionCard({ data }: { data: AdminMonitoringResponse }) {
  const s = data.session;
  return (
    <Card className="p-5">
      <h2 className="mb-3 text-sm font-semibold">Shopping session</h2>
      {!s ? (
        <p className="py-6 text-center text-xs text-muted">
          No active session — trolley is not in use.
        </p>
      ) : (
        <dl className="space-y-2 text-sm">
          <div className="flex items-center justify-between gap-3">
            <dt className="text-muted">Customer</dt>
            <dd className="font-medium">{s.customerName ?? 'Guest'}</dd>
          </div>
          <div className="flex items-center justify-between gap-3">
            <dt className="text-muted">Phone</dt>
            <dd className="font-mono text-xs">{s.customerPhoneMasked ?? '—'}</dd>
          </div>
          <div className="flex items-center justify-between gap-3">
            <dt className="text-muted">Session</dt>
            <dd className="font-mono text-xs">{s.id.slice(0, 8)}</dd>
          </div>
          <div className="flex items-center justify-between gap-3">
            <dt className="text-muted">Started</dt>
            <dd>{s.startedAt ? formatDateTime(s.startedAt) : '—'}</dd>
          </div>
          <div className="flex items-center justify-between gap-3">
            <dt className="text-muted">Cart</dt>
            <dd className="tabular-nums">
              {s.cartItemCount} items · {formatPrice(s.cartSubtotalMinor)}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-3">
            <dt className="text-muted">App socket</dt>
            <dd>
              <Badge variant={s.realtimeConnected ? 'success' : 'secondary'} className="gap-1">
                {s.realtimeConnected ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
                {s.realtimeConnected ? 'Connected' : 'Disconnected'}
              </Badge>
            </dd>
          </div>
        </dl>
      )}
    </Card>
  );
}

function CartCard({ data }: { data: AdminMonitoringResponse }) {
  const cart = data.cart;
  return (
    <Card className="p-5 lg:col-span-2">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <ShoppingBasket className="h-4 w-4 text-primary" /> Live cart
        </h2>
        {cart && (
          <span className="text-xs text-muted">
            {cart.itemCount} items · updated {cart.updatedAt ? formatRelative(cart.updatedAt) : '—'}
          </span>
        )}
      </div>
      {!cart || cart.items.length === 0 ? (
        <p className="py-8 text-center text-xs text-muted">
          Cart is empty{data.session ? ' — waiting for scans' : ' — no active session'}.
        </p>
      ) : (
        <>
          <DataTable head={['Product', 'Barcode', 'Qty', 'Unit price', 'Line total']}>
            {cart.items.map((i) => (
              <tr key={i.id} className="transition-colors hover:bg-muted-surface/50">
                <Td className="font-medium">{i.productName}</Td>
                <Td className="font-mono text-xs text-muted">{i.barcode ?? '—'}</Td>
                <Td className="tabular-nums">{i.quantity}</Td>
                <Td className="tabular-nums text-muted">{formatPrice(i.unitPriceMinor)}</Td>
                <Td className="font-medium tabular-nums">{formatPrice(i.lineTotalMinor)}</Td>
              </tr>
            ))}
          </DataTable>
          <div className="mt-3 flex justify-end gap-6 rounded-xl bg-muted-surface px-4 py-3 text-sm">
            <span className="text-muted">
              Subtotal <span className="ml-1 font-semibold tabular-nums text-foreground">{formatPrice(cart.subtotalMinor)}</span>
            </span>
            <span className="font-semibold">
              Est. total <span className="ml-1 tabular-nums">{formatPrice(cart.subtotalMinor)}</span>
            </span>
          </div>
        </>
      )}
    </Card>
  );
}

function ScanFeed({ scans }: { scans: AdminMonitoringResponse['recentScans'] }) {
  return (
    <Card className="p-5">
      <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold">
        <ScanBarcode className="h-4 w-4 text-primary" /> Scan history
      </h2>
      {scans.length === 0 ? (
        <p className="py-6 text-center text-xs text-muted">No scan events recorded yet.</p>
      ) : (
        <ul className="max-h-72 space-y-2 overflow-y-auto pr-1">
          {scans.map((s) => (
            <li key={s.id} className="flex items-center justify-between gap-3 rounded-xl border border-border px-3 py-2 text-sm">
              <div className="min-w-0">
                <p className="truncate font-medium">{s.productName ?? s.barcode}</p>
                <p className="font-mono text-[11px] text-muted">{s.barcode} · {formatDateTime(s.createdAt)}</p>
              </div>
              <Badge variant={SCAN_STATUS_TONE[s.status] ?? 'secondary'}>
                {s.status.replace(/_/g, ' ')}
              </Badge>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
