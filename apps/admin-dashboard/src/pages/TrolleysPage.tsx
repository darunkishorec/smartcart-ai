import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ShoppingBasket, Wifi, WifiOff } from 'lucide-react';
import { Badge, Button, Skeleton } from '@smartcart/ui';
import type { Trolley, TrolleyStatus } from '@smartcart/types';
import { adminService } from '../services/admin.service';
import { useToast } from '../stores/toast.store';
import { PageHeader } from '../components/PageHeader';
import { PageErrorState } from '../components/PageErrorState';
import { StatusBadge } from '../components/StatusBadge';
import { DataTable, Td } from '../components/DataTable';
import { formatPrice, formatRelative } from '../lib/format';

const FILTERS = ['all', 'active', 'idle', 'offline', 'maintenance'] as const;
type Filter = (typeof FILTERS)[number];

/** Admin-initiated status transitions (IN_USE is session-driven, not manual). */
const ACTIONS: Partial<Record<TrolleyStatus, { label: string; to: TrolleyStatus }[]>> = {
  active: [{ label: 'Flag maintenance', to: 'maintenance' }],
  idle: [
    { label: 'Take offline', to: 'offline' },
    { label: 'Flag maintenance', to: 'maintenance' },
  ],
  maintenance: [{ label: 'Return to service', to: 'idle' }],
  offline: [{ label: 'Mark available', to: 'idle' }],
};

export function TrolleysPage() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [filter, setFilter] = useState<Filter>('all');

  const { data: trolleys, isLoading, isError, refetch } = useQuery({
    queryKey: ['admin-trolleys'],
    queryFn: () => adminService.trolleys(),
    refetchInterval: 10_000,
  });

  const mutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: TrolleyStatus }) =>
      adminService.setTrolleyStatus(id, status),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin-trolleys'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-stats'] });
    },
    onError: () => toast('Status update failed', 'Could not reach the backend.', 'error'),
  });

  const all = trolleys ?? [];
  const counts: Record<Filter, number> = {
    all: all.length,
    active: all.filter((t) => t.status === 'active').length,
    idle: all.filter((t) => t.status === 'idle').length,
    offline: all.filter((t) => t.status === 'offline').length,
    maintenance: all.filter((t) => t.status === 'maintenance').length,
  };
  const filtered = all.filter((t) => filter === 'all' || t.status === filter);

  if (isError) {
    return <PageErrorState onRetry={() => void refetch()} message="Could not load the trolley registry." />;
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Trolleys"
        description={`${all.length} registered devices · ${counts.active} in active sessions · auto-refreshes`}
      />

      <div className="scrollbar-thin -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
        {FILTERS.map((s) => (
          <button
            key={s}
            onClick={() => setFilter(s)}
            className={
              'flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium capitalize transition-colors ' +
              (filter === s
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-border bg-surface text-muted hover:text-foreground')
            }
          >
            {s === 'all' ? 'All' : s}
            <span className="tabular-nums opacity-70">{counts[s]}</span>
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-14" />)}
        </div>
      ) : (
        <DataTable head={['Device', 'Code', 'Status', 'Customer / session', 'Cart', 'Connectivity', 'Last seen', 'Actions']}>
          {filtered.map((t) => (
            <TrolleyRow
              key={t.id}
              trolley={t}
              busy={mutation.isPending}
              onAction={(status) => mutation.mutate({ id: t.id, status })}
            />
          ))}
          {filtered.length === 0 && (
            <tr>
              <Td className="py-8 text-center text-muted">No trolleys match this filter.</Td>
            </tr>
          )}
        </DataTable>
      )}
    </div>
  );
}

function TrolleyRow({
  trolley: t,
  busy,
  onAction,
}: {
  trolley: Trolley;
  busy: boolean;
  onAction: (status: TrolleyStatus) => void;
}) {
  const navigate = useNavigate();
  const actions = ACTIONS[t.status] ?? [];
  return (
    <tr
      className="cursor-pointer transition-colors hover:bg-muted-surface/50"
      onClick={() => navigate(`/trolleys/${t.id}`)}
    >
      <Td>
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-soft text-primary">
            <ShoppingBasket className="h-[18px] w-[18px]" strokeWidth={1.7} />
          </div>
          <div>
            <Link to={`/trolleys/${t.id}`} className="font-medium hover:underline" onClick={(e) => e.stopPropagation()}>
              {t.label}
            </Link>
            <p className="font-mono text-xs text-muted">{t.id.slice(0, 8)}</p>
          </div>
        </div>
      </Td>
      <Td><Badge variant="secondary" className="font-mono">{t.trolleyIdCode}</Badge></Td>
      <Td><StatusBadge status={t.status} /></Td>
      <Td>
        {t.sessionCustomer ? (
          <div>
            <p className="text-sm font-medium">{t.sessionCustomer}</p>
            <p className="font-mono text-xs text-muted">
              {(t.sessionId ?? '').slice(0, 8)} · live
            </p>
          </div>
        ) : (
          <span className="text-xs text-muted">—</span>
        )}
      </Td>
      <Td className="tabular-nums text-sm">
        {t.sessionCartCount !== undefined
          ? `${t.sessionCartCount} · ${formatPrice(t.sessionCartTotalMinor ?? 0)}`
          : '—'}
      </Td>
      <Td>
        <span
          className={
            'flex items-center gap-1.5 text-xs ' +
            (t.realtimeConnected ? 'text-success' : 'text-muted')
          }
          title={t.realtimeConnected ? 'WebSocket connected' : 'No realtime connection'}
        >
          {t.realtimeConnected ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
          {t.realtimeConnected ? 'Live' : 'Offline'}
        </span>
      </Td>
      <Td className="text-muted">{formatRelative(t.lastSeenAt)}</Td>
      <Td>
        <div className="flex gap-1.5">
          {actions.map((a) => (
            <Button
              key={a.to}
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={(e) => {
                e.stopPropagation();
                onAction(a.to);
              }}
            >
              {a.label}
            </Button>
          ))}
        </div>
      </Td>
    </tr>
  );
}
