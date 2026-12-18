import { useState } from 'react';
import { BatteryMedium, ShoppingBasket } from 'lucide-react';
import { Badge, Button } from '@smartcart/ui';
import type { TrolleyStatus } from '@smartcart/types';
import { useAdminData } from '../stores/admin.data.store';
import { useToast } from '../stores/toast.store';
import { PageHeader } from '../components/PageHeader';
import { StatusBadge } from '../components/StatusBadge';
import { DataTable, Td } from '../components/DataTable';
import { formatRelative } from '../lib/format';

const NEXT_STATUS: Record<TrolleyStatus, { label: string; to: TrolleyStatus } | null> = {
  active: { label: 'End session', to: 'idle' },
  idle: { label: 'Activate', to: 'active' },
  charging: { label: 'Mark ready', to: 'idle' },
  maintenance: { label: 'Return to service', to: 'idle' },
  offline: { label: 'Mark available', to: 'idle' },
};

export function TrolleysPage() {
  const trolleys = useAdminData((s) => s.trolleys);
  const setTrolleyStatus = useAdminData((s) => s.setTrolleyStatus);
  const toast = useToast();
  const [filter, setFilter] = useState<'all' | TrolleyStatus>('all');

  const filtered = trolleys.filter((t) => filter === 'all' || t.status === filter);
  const counts = {
    active: trolleys.filter((t) => t.status === 'active').length,
    idle: trolleys.filter((t) => t.status === 'idle').length,
    charging: trolleys.filter((t) => t.status === 'charging').length,
    maintenance: trolleys.filter((t) => t.status === 'maintenance').length,
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Trolleys"
        description={`${trolleys.length} devices · ${counts.active} in active sessions`}
      />

      <div className="scrollbar-thin -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
        {(['all', 'active', 'idle', 'charging', 'maintenance'] as const).map((s) => (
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
            <span className="tabular-nums opacity-70">
              {s === 'all' ? trolleys.length : counts[s]}
            </span>
          </button>
        ))}
      </div>

      <DataTable head={['Device', 'Code', 'Status', 'Session', 'Battery', 'Last seen', 'Action']}>
        {filtered.map((t) => {
          const next = NEXT_STATUS[t.status];
          return (
            <tr key={t.id} className="transition-colors hover:bg-muted-surface/50">
              <Td>
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-soft text-primary">
                    <ShoppingBasket className="h-[18px] w-[18px]" strokeWidth={1.7} />
                  </div>
                  <div>
                    <p className="font-medium">{t.label}</p>
                    <p className="text-xs text-muted">{t.id}</p>
                  </div>
                </div>
              </Td>
              <Td><Badge variant="secondary" className="font-mono">{t.trolleyIdCode}</Badge></Td>
              <Td><StatusBadge status={t.status} /></Td>
              <Td className="font-mono text-xs text-muted">{t.sessionId ? t.sessionId.slice(0, 8) : '—'}</Td>
              <Td>
                {t.batteryPct !== undefined ? (
                  <span className="flex items-center gap-1.5 text-xs tabular-nums">
                    <BatteryMedium className="h-4 w-4 text-muted" />
                    {t.batteryPct}%
                  </span>
                ) : '—'}
              </Td>
              <Td className="text-muted">{formatRelative(t.lastSeenAt)}</Td>
              <Td>
                {next && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setTrolleyStatus(t.id, next.to);
                      toast(`${t.label}: ${next.to}`, undefined, next.to === 'maintenance' ? 'warning' : 'success');
                    }}
                  >
                    {next.label}
                  </Button>
                )}
              </Td>
            </tr>
          );
        })}
      </DataTable>
    </div>
  );
}
