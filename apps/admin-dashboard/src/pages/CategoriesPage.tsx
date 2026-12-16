import { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { Button, Dialog, Input } from '@smartcart/ui';
import { useAdminData } from '../stores/admin.data.store';
import { useToast } from '../stores/toast.store';
import { PageHeader } from '../components/PageHeader';
import { DataTable, Td } from '../components/DataTable';
import type { Category } from '@smartcart/types';

export function CategoriesPage() {
  const categories = useAdminData((s) => s.categories);
  const products = useAdminData((s) => s.products);
  const addCategory = useAdminData((s) => s.addCategory);
  const updateCategory = useAdminData((s) => s.updateCategory);
  const deleteCategory = useAdminData((s) => s.deleteCategory);
  const toast = useToast();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [name, setName] = useState('');

  const productCount = (id: string) => products.filter((p) => p.categoryId === id).length;

  const openAdd = () => {
    setEditing(null);
    setName('');
    setDialogOpen(true);
  };
  const openEdit = (c: Category) => {
    setEditing(c);
    setName(c.name);
    setDialogOpen(true);
  };

  const save = () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    if (editing) {
      updateCategory(editing.id, { name: trimmed });
      toast('Category updated', trimmed);
    } else {
      const id = trimmed.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
      addCategory({
        id: `${id}-${Date.now().toString(36)}`,
        name: trimmed,
        sortOrder: categories.length + 1,
      });
      toast('Category added', trimmed);
    }
    setDialogOpen(false);
  };

  const remove = (c: Category) => {
    const count = productCount(c.id);
    if (count > 0) {
      toast('Cannot delete', `${count} product(s) still use "${c.name}"`, 'warning');
      return;
    }
    deleteCategory(c.id);
    toast('Category deleted', c.name);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Categories"
        description="Product departments shown to customers"
        actions={
          <Button onClick={openAdd}>
            <Plus className="h-4 w-4" /> New category
          </Button>
        }
      />

      <DataTable head={['Name', 'ID', 'Products', 'Order', 'Actions']}>
        {[...categories]
          .sort((a, b) => a.sortOrder - b.sortOrder)
          .map((c) => (
            <tr key={c.id} className="transition-colors hover:bg-muted-surface/50">
              <Td className="font-medium">{c.name}</Td>
              <Td className="font-mono text-xs text-muted">{c.id}</Td>
              <Td className="tabular-nums">{productCount(c.id)}</Td>
              <Td className="tabular-nums text-muted">{c.sortOrder}</Td>
              <Td>
                <div className="flex gap-1">
                  <Button variant="ghost" size="sm" onClick={() => openEdit(c)}>
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => remove(c)}
                    className="text-muted hover:text-danger"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </Td>
            </tr>
          ))}
      </DataTable>

      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title={editing ? 'Edit category' : 'New category'}
      >
        <div className="space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-muted">Name</span>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Organic Foods"
              autoFocus
            />
          </label>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button onClick={save} disabled={!name.trim()}>
              {editing ? 'Save' : 'Create'}
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
