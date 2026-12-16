import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  ReceiptText,
  ShoppingBasket,
  TrendingUp,
  Wallet,
  Warehouse,
} from 'lucide-react';
import { Card, Skeleton } from '@smartcart/ui';
import { adminService } from '../services/admin.service';
import { useAdminData } from '../stores/admin.data.store';
import { StatCard } from '../components/StatCard';
import { PageHeader } from '../components/PageHeader';
import { StatusBadge } from '../components/StatusBadge';
import { Td, DataTable } from '../components/DataTable';
import { formatCompact, formatDateTime, formatPrice } from '../lib/format';
import type { DailyRevenuePoint } from '@smartcart/types';

export function DashboardPage() {
  const { data: revenue, isLoading } = useQuery({
    queryKey: ['revenue'],
    queryFn: () => adminService.revenueSeries(),
  });
  const { data: orders } = useQuery({
    queryKey: ['orders'],
    queryFn: () => adminService.orders(),
  });
  const products = useAdminData((s) => s.products);
  const categories = useAdminData((s) => s.categories);
  const inventory = useAdminData((s) => s.inventory);
  const trolleys = useAdminData((s) => s.trolleys);

  const totalRevenue = revenue?.reduce((s, d) => s + d.revenueMinor, 0) ?? 0;
  const totalOrders = orders?.length ?? 0;
  const activeTrolleys = trolleys.filter((t) => t.status === 'active').length;
  const lowStock = Object.values(inventory).filter(
    (i) => i.onHand <= i.reorderLevel,
  ).length;
  const recentOrders = orders?.slice(0, 6) ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        description="FreshMart Downtown · live snapshot (simulated data)"
      />

      {/* Stat cards */}
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard
          label="Revenue · 7d"
          value={isLoading ? '…' : formatCompact(totalRevenue)}
          icon={Wallet}
          trend={{ value: '+12.4% vs last week', positive: true }}
        />
        <StatCard
          label="Orders · 7d"
          value={isLoading ? '…' : String(orders?.length ?? 0)}
          icon={ReceiptText}
          hint={`${totalOrders} sessions processed`}
        />
        <StatCard
          label="Active trolleys"
          value={String(activeTrolleys)}
          icon={ShoppingBasket}
          hint={`${trolleys.length} devices registered`}
        />
        <StatCard
          label="Low stock SKUs"
          value={String(lowStock)}
          icon={Warehouse}
          hint="At or below reorder level"
          trend={lowStock > 0 ? { value: 'Needs restock', positive: false } : undefined}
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
          {isLoading || !revenue ? (
            <Skeleton className="h-44" />
          ) : (
            <RevenueChart data={revenue} />
          )}
        </Card>

        {/* Category mix */}
        <Card className="p-5">
          <h2 className="mb-1 text-sm font-semibold">Top categories</h2>
          <p className="mb-4 text-xs text-muted">Share of items scanned today</p>
          <CategoryMix products={products} categories={categories} />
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
        <DataTable
          head={['Order', 'Trolley', 'Items', 'Total', 'Status', 'Time']}
        >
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
        </DataTable>
      </div>
    </div>
  );
}

function RevenueChart({ data }: { data: DailyRevenuePoint[] }) {
  const max = Math.max(...data.map((d) => d.revenueMinor));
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
            {new Date(d.date).toLocaleDateString('en-IN', { weekday: 'short' })}
          </span>
        </div>
      ))}
    </div>
  );
}

function CategoryMix({
  products,
  categories,
}: {
  products: { categoryId: string }[];
  categories: { id: string; name: string }[];
}) {
  // Mock "today's scans" distribution derived deterministically from catalog.
  const counts = new Map<string, number>();
  products.forEach((p, i) =>
    counts.set(p.categoryId, (counts.get(p.categoryId) ?? 0) + ((i * 7) % 13) + 3),
  );
  const total = [...counts.values()].reduce((a, b) => a + b, 0);
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
  const catName = (id: string) => categories.find((c) => c.id === id)?.name ?? id;

  return (
    <div className="space-y-3">
      {top.map(([catId, count]) => {
        const pct = Math.round((count / total) * 100);
        return (
          <div key={catId}>
            <div className="mb-1 flex justify-between text-xs">
              <span className="font-medium">{catName(catId)}</span>
              <span className="tabular-nums text-muted">{pct}%</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-muted-surface">
              <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}
