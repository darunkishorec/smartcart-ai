import { useMemo, useState } from 'react';
import { Pencil, Search } from 'lucide-react';
import { Button, Dialog, Input } from '@smartcart/ui';
import type { Product } from '@smartcart/types';
import { useAdminData } from '../stores/admin.data.store';
import { PageHeader } from '../components/PageHeader';
import { StatusBadge } from '../components/StatusBadge';
import { DataTable, Td } from '../components/DataTable';
import { formatPrice } from '../lib/format';

export function ProductsPage() {
  const products = useAdminData((s) => s.products);
  const categories = useAdminData((s) => s.categories);
  const inventory = useAdminData((s) => s.inventory);
  const updateProduct = useAdminData((s) => s.updateProduct);

  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [editing, setEditing] = useState<Product | null>(null);

  const catName = (id: string) => categories.find((c) => c.id === id)?.name ?? id;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== 'all' && p.categoryId !== categoryFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.brand ?? '').toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        (p.barcode ?? '').includes(q)
      );
    });
  }, [products, query, categoryFilter]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Products"
        description={`${products.length} SKUs across ${categories.length} categories`}
        actions={
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, SKU, barcode…"
              className="h-10 pl-10"
            />
          </div>
        }
      />

      {/* Category filter */}
      <div className="scrollbar-thin -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
        <FilterChip label="All" active={categoryFilter === 'all'} onClick={() => setCategoryFilter('all')} />
        {categories.map((c) => (
          <FilterChip
            key={c.id}
            label={c.name}
            active={categoryFilter === c.id}
            onClick={() => setCategoryFilter(c.id)}
          />
        ))}
      </div>

      <DataTable
        head={['Product', 'Category', 'Price', 'Stock', 'Barcode', 'Status', '']}
      >
        {filtered.map((p) => {
          const inv = inventory[p.id];
          const stock = inv?.onHand ?? p.stockCount ?? 0;
          const stockStatus = !p.inStock || stock === 0 ? 'out_of_stock' : stock <= (inv?.reorderLevel ?? 10) ? 'low_stock' : 'in_stock';
          return (
            <tr key={p.id} className="transition-colors hover:bg-muted-surface/50">
              <Td>
                <div>
                  <p className="font-medium">{p.name}</p>
                  <p className="text-xs text-muted">
                    {p.sku}
                    {p.brand ? ` · ${p.brand}` : ''}
                  </p>
                </div>
              </Td>
              <Td className="text-muted">{catName(p.categoryId)}</Td>
              <Td className="font-medium tabular-nums">{formatPrice(p.priceMinor)}</Td>
              <Td className="tabular-nums">
                {stock}
                {inv?.reserved ? <span className="text-xs text-muted"> (+{inv.reserved} rsv)</span> : null}
              </Td>
              <Td className="font-mono text-xs text-muted">{p.barcode ?? '—'}</Td>
              <Td><StatusBadge status={stockStatus} /></Td>
              <Td>
                <Button variant="ghost" size="sm" onClick={() => setEditing(p)}>
                  <Pencil className="h-3.5 w-3.5" /> Edit
                </Button>
              </Td>
            </tr>
          );
        })}
      </DataTable>

      {filtered.length === 0 && (
        <p className="py-10 text-center text-sm text-muted">No products match your filters.</p>
      )}

      <ProductEditDialog
        product={editing}
        categories={categories}
        onClose={() => setEditing(null)}
        onSave={(patch) => {
          if (editing) updateProduct(editing.id, patch);
          setEditing(null);
        }}
      />
    </div>
  );
}

function FilterChip({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={
        'h-9 shrink-0 rounded-full border px-3.5 text-xs font-medium transition-colors ' +
        (active
          ? 'border-primary bg-primary text-primary-foreground'
          : 'border-border bg-surface text-muted hover:text-foreground')
      }
    >
      {label}
    </button>
  );
}

function ProductEditDialog({
  product,
  categories,
  onClose,
  onSave,
}: {
  product: Product | null;
  categories: { id: string; name: string }[];
  onClose: () => void;
  onSave: (patch: Partial<Product>) => void;
}) {
  const [form, setForm] = useState({
    name: '',
    brand: '',
    categoryId: '',
    priceRupees: '',
    stock: '',
    inStock: true,
  });
  const [loadedFor, setLoadedFor] = useState<string | null>(null);

  // Hydrate form when a product is selected.
  if (product && loadedFor !== product.id) {
    setLoadedFor(product.id);
    setForm({
      name: product.name,
      brand: product.brand ?? '',
      categoryId: product.categoryId,
      priceRupees: String(product.priceMinor / 100),
      stock: String(product.stockCount ?? 0),
      inStock: product.inStock,
    });
  }

  const save = () => {
    const priceMinor = Math.round(parseFloat(form.priceRupees || '0') * 100);
    const stockCount = Math.max(0, parseInt(form.stock || '0', 10));
    onSave({
      name: form.name.trim() || product!.name,
      brand: form.brand.trim() || undefined,
      categoryId: form.categoryId || product!.categoryId,
      priceMinor: Number.isFinite(priceMinor) ? priceMinor : product!.priceMinor,
      stockCount,
      inStock: form.inStock && stockCount > 0,
    });
  };

  return (
    <Dialog
      open={!!product}
      onClose={onClose}
      title={product?.name ?? 'Edit product'}
      description={product ? `${product.sku} · ${product.barcode ?? 'no barcode'}` : undefined}
    >
      <div className="space-y-4">
        <Field label="Product name">
          <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Brand">
            <Input value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} />
          </Field>
          <Field label="Category">
            <select
              value={form.categoryId}
              onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
              className="flex h-11 w-full rounded-xl border border-border bg-surface px-4 text-sm"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Price (₹)">
            <Input
              type="number"
              min="0"
              step="0.01"
              value={form.priceRupees}
              onChange={(e) => setForm({ ...form, priceRupees: e.target.value })}
            />
          </Field>
          <Field label="Stock on hand">
            <Input
              type="number"
              min="0"
              value={form.stock}
              onChange={(e) => setForm({ ...form, stock: e.target.value })}
            />
          </Field>
        </div>
        <label className="flex items-center gap-2.5 text-sm">
          <input
            type="checkbox"
            checked={form.inStock}
            onChange={(e) => setForm({ ...form, inStock: e.target.checked })}
            className="h-4 w-4 rounded border-border text-primary focus:ring-primary/40"
          />
          Available for sale
        </label>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={save}>Save changes</Button>
        </div>
      </div>
    </Dialog>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-medium text-muted">{label}</span>
      {children}
    </label>
  );
}
