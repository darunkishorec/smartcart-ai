import { useMemo, useState } from 'react';
import { AlertTriangle, Minus, Plus } from 'lucide-react';
import { Button, Input } from '@smartcart/ui';
import { useAdminData } from '../stores/admin.data.store';
import { useToast } from '../stores/toast.store';
import { PageHeader } from '../components/PageHeader';
import { StatusBadge } from '../components/StatusBadge';
import { DataTable, Td } from '../components/DataTable';

export function InventoryPage() {
  const products = useAdminData((s) => s.products);
  const categories = useAdminData((s) => s.categories);
  const inventory = useAdminData((s) => s.inventory);
  const adjustStock = useAdminData((s) => s.adjustStock);
  const toast = useToast();

  const [query, setQuery] = useState('');
  const [lowOnly, setLowOnly] = useState(false);

  const catName = (id: string) => categories.find((c) => c.id === id)?.name ?? id;

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products
      .map((p) => ({ product: p, inv: inventory[p.id] }))
      .filter(({ product: p, inv }) => {
        if (lowOnly && (!inv || inv.onHand > inv.reorderLevel)) return false;
        if (!q) return true;
        return p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q);
      })
      .sort((a, b) => (a.inv?.onHand ?? 99) - (b.inv?.onHand ?? 99));
  }, [products, inventory, query, lowOnly]);

  const lowCount = Object.values(inventory).filter((i) => i.onHand <= i.reorderLevel).length;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Inventory"
        description={`${lowCount} SKU${lowCount === 1 ? '' : 's'} at or below reorder level`}
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant={lowOnly ? 'default' : 'outline'}
              size="sm"
              onClick={() => setLowOnly((v) => !v)}
            >
              <AlertTriangle className="h-3.5 w-3.5" /> Low stock only
            </Button>
            <div className="relative w-full sm:w-64">
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search SKU or name…"
                className="h-10"
              />
            </div>
          </div>
        }
      />

      <DataTable head={['Product', 'Category', 'On hand', 'Reserved', 'Reorder at', 'Status', 'Adjust']}>
        {rows.map(({ product: p, inv }) => {
          const onHand = inv?.onHand ?? 0;
          const reserved = inv?.reserved ?? 0;
          const reorder = inv?.reorderLevel ?? 10;
          const status = onHand === 0 ? 'out_of_stock' : onHand <= reorder ? 'low_stock' : 'in_stock';
          return (
            <tr key={p.id} className="transition-colors hover:bg-muted-surface/50">
              <Td>
                <div>
                  <p className="font-medium">{p.name}</p>
                  <p className="text-xs text-muted">{p.sku}</p>
                </div>
              </Td>
              <Td className="text-muted">{catName(p.categoryId)}</Td>
              <Td className="font-semibold tabular-nums">{onHand}</Td>
              <Td className="tabular-nums text-muted">{reserved}</Td>
              <Td className="tabular-nums text-muted">{reorder}</Td>
              <Td><StatusBadge status={status} /></Td>
              <Td>
                <div className="flex items-center gap-1">
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-8 w-8"
                    onClick={() => {
                      adjustStock(p.id, -1);
                      toast('Stock adjusted', `${p.name}: -1`);
                    }}
                    aria-label="Decrease stock"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-8 w-8"
                    onClick={() => {
                      adjustStock(p.id, 1);
                      toast('Stock adjusted', `${p.name}: +1`);
                    }}
                    aria-label="Increase stock"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </Td>
            </tr>
          );
        })}
      </DataTable>

      {rows.length === 0 && (
        <p className="py-10 text-center text-sm text-muted">No SKUs match.</p>
      )}
    </div>
  );
}
