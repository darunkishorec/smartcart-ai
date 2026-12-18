import { useQuery } from '@tanstack/react-query';
import { Crown, Search, Users } from 'lucide-react';
import { Badge, Input, Skeleton } from '@smartcart/ui';
import { useMemo, useState } from 'react';
import { adminService } from '../services/admin.service';
import { PageHeader } from '../components/PageHeader';
import { DataTable, Td } from '../components/DataTable';
import { formatDate, formatPrice } from '../lib/format';

export function CustomersPage() {
  const { data: customers, isLoading } = useQuery({
    queryKey: ['customers'],
    queryFn: () => adminService.customers(),
  });
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (customers ?? []).filter(
      (c) => !q || c.name.toLowerCase().includes(q) || (c.memberId ?? '').toLowerCase().includes(q),
    );
  }, [customers, query]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Customers"
        description="Loyalty members and identified shoppers"
        actions={
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search customers…" className="h-10 pl-10" />
          </div>
        }
      />

      {isLoading ? (
        <div className="space-y-2">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-14" />)}</div>
      ) : (
        <DataTable head={['Customer', 'Member', 'Visits', 'Total spent', 'Last visit']}>
          {filtered.map((c) => (
            <tr key={c.id} className="transition-colors hover:bg-muted-surface/50">
              <Td>
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary-soft text-xs font-bold text-primary">
                    {c.name.split(' ').map((w) => w[0]).slice(0, 2).join('')}
                  </div>
                  <div>
                    <p className="font-medium">{c.name}</p>
                    <p className="text-xs text-muted">{c.email ?? c.id}</p>
                  </div>
                </div>
              </Td>
              <Td>
                {c.memberId ? (
                  <Badge variant="default" className="gap-1">
                    <Crown className="h-3 w-3" /> {c.memberId}
                  </Badge>
                ) : (
                  <Badge variant="secondary">Guest</Badge>
                )}
              </Td>
              <Td className="tabular-nums">{c.visits}</Td>
              <Td className="font-medium tabular-nums">{formatPrice(c.totalSpentMinor)}</Td>
              <Td className="text-muted">{c.lastVisitAt ? formatDate(c.lastVisitAt) : '—'}</Td>
            </tr>
          ))}
        </DataTable>
      )}

      {!isLoading && filtered.length === 0 && (
        <div className="flex flex-col items-center gap-2 py-12 text-center">
          <Users className="h-8 w-8 text-muted-subtle" />
          <p className="text-sm text-muted">No customers match.</p>
        </div>
      )}
    </div>
  );
}
