import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  ReceiptText,
  ShoppingBasket,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { Card, Skeleton } from '@smartcart/ui';
import { adminService } from '../services/admin.service';
import { StatCard } from '../components/StatCard';
import { PageHeader } from '../components/PageHeader';
import { StatusBadge } from '../components/StatusBadge';
import { Td, DataTable } from '../components/DataTable';
import { PageErrorState } from '../components/PageErrorState';
import { formatCompact, formatDateTime, formatPrice } from '../lib/format';
import type { DailyRevenuePoint } from '@smartcart/types';

export function DashboardPage() {
  const {
    data: stats,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['admin-stats'],
    queryFn: () => adminService.stats(),
    refetchInterval: 15_000,
  });
  const { data: orders } = useQuery({
    queryKey: ['admin-orders'],
    queryFn: () => adminService.orders(),
    refetchInterval: 15_000,
  });

  if (isError) {
    return <PageErrorState onRetry={() => void refetch()} message="Could not load live stats." />;
  }

  const revenue7d = stats?.revenueLast7Days ?? [];
  const totalRevenue = revenue7d.reduce((s, d) => s + d.revenueMinor, 0);
  const orders7d = revenue7d.reduce((s, d) => s + d.orders, 0);
  const activeTrolleys = stats?.trolleysInUse ?? 0;
  const recentOrders = (orders ?? []).slice(0, 6);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        description="FreshMart Downtown · live backend snapshot (auto-refreshes)"
        actions={
          <span className="flex items-center gap-1.5 rounded-full bg-success-soft px-2.5 py-1 text-[11px] font-semibold text-success">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-success" />
            Live
          </span>
        }
      />

      {/* Stat cards */}
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard
          label="Revenue · 7d"
          value={isLoading ? '…' : formatCompact(totalRevenue)}
          icon={Wallet}
          hint={`${orders7d} orders · today ${formatCompact(stats?.revenueTodayMinor ?? 0)}`}
        />
        <StatCard
          label="Orders · today"
          value={isLoading ? '…' : String(stats?.ordersToday ?? 0)}
          icon={ReceiptText}
          hint={`${stats?.activeSessions ?? 0} active sessions`}
        />
        <StatCard
          label="Active trolleys"
          value={isLoading ? '…' : `${activeTrolleys} / ${stats?.trolleysTotal ?? 0}`}
          icon={ShoppingBasket}
          hint={`${stats?.trolleysOffline ?? 0} offline · ${stats?.trolleysMaintenance ?? 0} maintenance`}
        />
        <StatCard
          label="Customers online"
          value={isLoading ? '…' : String(stats?.customersShopping ?? 0)}
          icon={TrendingUp}
          hint={`${stats?.lowStockItems ?? 0} SKUs below reorder level`}
          trend={(stats?.lowStockItems ?? 0) > 0 ? { value: 'Needs restock', positive: false } : undefined}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Revenue chart */}
        <Card className="p-5 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold">Revenue — last 7 days</h2>
              <p className="text-xs text-muted">Gross merchandise value, all trolleys</p>
            </div>
            <TrendingUp className="h-4 w-4 text-primary" />
          </div>
          {isLoading || !stats ? (
            <Skeleton className="h-44" />
          ) : (
            <RevenueChart data={revenue7d} />
          )}
        </Card>

        {/* Top products */}
        <Card className="p-5">
          <h2 className="mb-1 text-sm font-semibold">Top products</h2>
          <p className="mb-4 text-xs text-muted">Units sold · last 7 days</p>
          {isLoading ? (
            <Skeleton className="h-40" />
          ) : (stats?.topProducts ?? []).length === 0 ? (
            <p className="py-8 text-center text-xs text-muted">No sales recorded yet.</p>
          ) : (
            <div className="space-y-3">
              {stats!.topProducts.slice(0, 6).map((p) => (
                <div key={p.name}>
                  <div className="mb-1 flex justify-between text-xs">
                    <span className="truncate font-medium">{p.name}</span>
                    <span className="tabular-nums text-muted">{p.quantity} sold</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Recent orders */}
      <div>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold">Recent orders</h2>
          <Link to="/orders" className="flex items-center gap-1 text-xs font-medium text-primary hover:underline">
            View all <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        <DataTable head={['Order', 'Trolley', 'Items', 'Total', 'Status', 'Time']}>
          {recentOrders.map((o) => (
            <tr key={o.id} className="transition-colors hover:bg-muted-surface/50">
              <Td className="font-medium">{o.orderNumber}</Td>
              <Td className="text-muted">{o.trolleyId}</Td>
              <Td className="tabular-nums">{o.items.reduce((s, i) => s + i.quantity, 0)}</Td>
              <Td className="font-medium tabular-nums">{formatPrice(o.totalMinor)}</Td>
              <Td><StatusBadge status={o.status} /></Td>
              <Td className="text-muted">{formatDateTime(o.createdAt)}</Td>
            </tr>
          ))}
          {recentOrders.length === 0 && !isLoading && (
            <tr>
              <Td className="py-8 text-center text-muted" >
                No orders yet — they'll appear here as customers check out.
              </Td>
            </tr>
          )}
        </DataTable>
      </div>
    </div>
  );
}

function RevenueChart({ data }: { data: DailyRevenuePoint[] }) {
  const max = Math.max(...data.map((d) => d.revenueMinor), 1);
  return (
    <div className="flex h-44 items-end gap-2">
      {data.map((d) => (
        <div key={d.date} className="flex flex-1 flex-col items-center gap-1.5">
          <span className="text-[10px] font-medium tabular-nums text-muted">
            {formatCompact(d.revenueMinor)}
          </span>
          <div
            className="w-full rounded-t-lg bg-primary/85 transition-all"
            style={{ height: `${Math.max(4, (d.revenueMinor / max) * 100)}%` }}
            title={`${d.date}: ${formatPrice(d.revenueMinor)}`}
          />
          <span className="text-[10px] text-muted">
            {new Date(`${d.date}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'short' })}
          </span>
        </div>
      ))}
    </div>
  );
}
