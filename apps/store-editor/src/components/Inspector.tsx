import { useMemo, useState } from 'react';
import { buildGrid, findPath, layoutProductIds, shelfAnchor } from '@smartcart/layout-engine';
import { MOCK_PRODUCTS } from '@smartcart/mock-data/catalog';
import { Badge, Button, Card, Input } from '@smartcart/ui';
import { Trash2, X } from 'lucide-react';
import { useEditorStore } from '../stores/editor.store';
import type { StoreLayout } from '@smartcart/types';

const POI_KINDS = ['entrance', 'exit', 'checkout', 'other'] as const;

export function Inspector() {
  const layout = useEditorStore((s) => s.layout);
  const selection = useEditorStore((s) => s.selection);
  const tool = useEditorStore((s) => s.tool);

  if (!layout) return null;

  if (selection?.type === 'aisle') {
    const aisle = layout.aisles.find((a) => a.id === selection.id);
    if (aisle) return <AislePanel key={aisle.id} layout={layout} aisleId={aisle.id} />;
  }
  if (selection?.type === 'shelf') {
    const shelf = layout.shelves.find((s) => s.id === selection.id);
    if (shelf) return <ShelfPanel key={shelf.id} layout={layout} shelfId={shelf.id} />;
  }
  if (selection?.type === 'poi') {
    const poi = layout.pointsOfInterest.find((p) => p.id === selection.id);
    if (poi) return <PoiPanel key={poi.id} layout={layout} poiId={poi.id} />;
  }

  return <LayoutPanel layout={layout} tool={tool} />;
}

function PanelShell({ title, children, onClose }: { title: string; children: React.ReactNode; onClose?: () => void }) {
  return (
    <Card className="flex h-full flex-col p-4">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-semibold">{title}</h2>
        {onClose && (
          <button onClick={onClose} className="rounded-lg p-1 text-muted hover:bg-muted-surface" aria-label="Close panel">
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
      <div className="flex-1 space-y-4 overflow-y-auto">{children}</div>
    </Card>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-muted">{label}</span>
      {children}
    </label>
  );
}

// ---------------------------------------------------------------------------

function LayoutPanel({ layout, tool }: { layout: StoreLayout; tool: string }) {
  const update = useEditorStore((s) => s.update);
  const placed = layoutProductIds(layout).size;
  const unassigned = MOCK_PRODUCTS.length - placed;

  return (
    <PanelShell title="Layout settings">
      <Field label="Layout name">
        <Input
          value={layout.name}
          onChange={(e) => update((l) => { l.name = e.target.value; })}
        />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Width (m)">
          <Input
            type="number"
            min={20}
            max={200}
            value={layout.dimensions.width}
            onChange={(e) =>
              update((l) => { l.dimensions.width = Math.max(10, Number(e.target.value) || l.dimensions.width); })
            }
          />
        </Field>
        <Field label="Depth (m)">
          <Input
            type="number"
            min={15}
            max={200}
            value={layout.dimensions.depth}
            onChange={(e) =>
              update((l) => { l.dimensions.depth = Math.max(10, Number(e.target.value) || l.dimensions.depth); })
            }
          />
        </Field>
      </div>

      <div className="grid grid-cols-3 gap-2 text-center">
        {[
          ['Aisles', layout.aisles.length],
          ['Shelves', layout.shelves.length],
          ['POIs', layout.pointsOfInterest.length],
        ].map(([label, n]) => (
          <div key={label as string} className="rounded-xl bg-muted-surface px-2 py-2.5">
            <p className="text-lg font-semibold tabular-nums">{n}</p>
            <p className="text-[10px] font-medium uppercase tracking-wide text-muted">{label}</p>
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-border bg-muted-surface/50 p-3 text-xs leading-relaxed text-muted">
        <p>
          <span className="font-semibold text-foreground">{placed}</span> catalog products placed ·{' '}
          <span className={unassigned > 0 ? 'font-semibold text-warning' : 'font-semibold text-foreground'}>
            {unassigned}
          </span>{' '}
          unassigned.
        </p>
        <p className="mt-1.5">
          Select an aisle, then use <em>Add shelf</em> and click the aisle to place one. Drag shelves along
          aisles and POIs anywhere. Ctrl+Z / Ctrl+Y undo &amp; redo.
        </p>
        {tool === 'addShelf' && (
          <p className="mt-1.5 font-medium text-primary">Add-shelf mode: select an aisle first.</p>
        )}
      </div>
    </PanelShell>
  );
}

function AislePanel({ layout, aisleId }: { layout: StoreLayout; aisleId: string }) {
  const update = useEditorStore((s) => s.update);
  const select = useEditorStore((s) => s.select);
  const aisle = layout.aisles.find((a) => a.id === aisleId);
  if (!aisle) return null;
  const shelfCount = layout.shelves.filter((s) => s.aisleId === aisleId).length;

  return (
    <PanelShell title="Aisle" onClose={() => select(null)}>
      <Field label="Name">
        <Input value={aisle.name} onChange={(e) => update((l) => { l.aisles.find((a) => a.id === aisleId)!.name = e.target.value; })} />
      </Field>
      <Field label="Orientation">
        <select
          className="h-10 w-full rounded-xl border border-border bg-surface px-3 text-sm"
          value={aisle.orientation}
          onChange={(e) => update((l) => { l.aisles.find((a) => a.id === aisleId)!.orientation = e.target.value as 'horizontal' | 'vertical'; })}
        >
          <option value="horizontal">Horizontal</option>
          <option value="vertical">Vertical</option>
        </select>
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Offset (m)">
          <Input
            type="number"
            step={0.5}
            value={aisle.offset}
            onChange={(e) => update((l) => { l.aisles.find((a) => a.id === aisleId)!.offset = Number(e.target.value) || 0; })}
          />
        </Field>
        <Field label="Length (m)">
          <Input
            type="number"
            step={0.5}
            min={4}
            value={aisle.length}
            onChange={(e) => update((l) => {
              const a = l.aisles.find((x) => x.id === aisleId)!;
              a.length = Math.max(4, Number(e.target.value) || a.length);
            })}
          />
        </Field>
      </div>
      <p className="text-xs text-muted">{shelfCount} shelf{shelfCount === 1 ? '' : 's'} attached.</p>
      <Button
        variant="outline"
        className="w-full text-danger"
        onClick={() =>
          update((l) => {
            l.aisles = l.aisles.filter((a) => a.id !== aisleId);
            l.shelves = l.shelves.filter((s) => s.aisleId !== aisleId);
          })
        }
      >
        <Trash2 className="h-4 w-4" /> Delete aisle &amp; shelves
      </Button>
    </PanelShell>
  );
}

function ShelfPanel({ layout, shelfId }: { layout: StoreLayout; shelfId: string }) {
  const update = useEditorStore((s) => s.update);
  const select = useEditorStore((s) => s.select);
  const setPreviewRoute = useEditorStore((s) => s.setPreviewRoute);
  const [productQuery, setProductQuery] = useState('');

  const shelf = layout.shelves.find((s) => s.id === shelfId);
  const aisle = shelf && layout.aisles.find((a) => a.id === shelf.aisleId);
  const facingOptions = aisle?.orientation === 'vertical' ? (['east', 'west'] as const) : (['north', 'south'] as const);

  const assigned = useMemo(
    () => shelf?.productIds.map((id) => MOCK_PRODUCTS.find((p) => p.id === id)).filter(Boolean) ?? [],
    [shelf],
  );

  const candidates = useMemo(() => {
    const q = productQuery.trim().toLowerCase();
    return MOCK_PRODUCTS.filter(
      (p) =>
        !shelf?.productIds.includes(p.id) &&
        (!q || p.name.toLowerCase().includes(q) || (p.brand ?? '').toLowerCase().includes(q)),
    ).slice(0, 30);
  }, [productQuery, shelf]);

  if (!shelf || !aisle) return null;

  const previewRoute = () => {
    const entrance = layout.pointsOfInterest.find((p) => p.kind === 'entrance');
    const anchor = shelfAnchor(layout, shelfId);
    if (!entrance || !anchor) return;
    const route = findPath(buildGrid(layout), entrance.position, anchor);
    setPreviewRoute(route);
  };

  return (
    <PanelShell title={shelf.label ?? 'Shelf'} onClose={() => select(null)}>
      <Field label="Label">
        <Input value={shelf.label ?? ''} onChange={(e) => update((l) => { l.shelves.find((s) => s.id === shelfId)!.label = e.target.value; })} />
      </Field>
      <p className="text-xs text-muted">Aisle: {aisle.name}</p>

      <Field label={`Position along aisle — ${shelf.positionAlong.toFixed(1)}m`}>
        <input
          type="range"
          min={0}
          max={aisle.length}
          step={0.5}
          value={shelf.positionAlong}
          onChange={(e) =>
            update((l) => { l.shelves.find((s) => s.id === shelfId)!.positionAlong = Number(e.target.value); })
          }
          className="w-full accent-primary"
        />
      </Field>

      <Field label="Facing">
        <select
          className="h-10 w-full rounded-xl border border-border bg-surface px-3 text-sm"
          value={shelf.facing}
          onChange={(e) => update((l) => { l.shelves.find((s) => s.id === shelfId)!.facing = e.target.value as typeof shelf.facing; })}
        >
          {facingOptions.map((f) => (
            <option key={f} value={f}>{f[0].toUpperCase() + f.slice(1)}</option>
          ))}
        </select>
      </Field>

      <Button variant="secondary" className="w-full" onClick={previewRoute}>
        Preview customer route
      </Button>

      {/* Product assignment */}
      <div>
        <div className="mb-2 flex items-center justify-between">
          <span className="text-xs font-semibold">Products on shelf ({assigned.length})</span>
        </div>
        {assigned.length === 0 ? (
          <p className="rounded-xl bg-muted-surface p-3 text-xs text-muted">No products assigned yet.</p>
        ) : (
          <ul className="max-h-44 space-y-1 overflow-y-auto">
            {assigned.map((p) => p && (
              <li key={p.id} className="flex items-center gap-2 rounded-lg bg-muted-surface px-2 py-1.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-medium">{p.name}</p>
                  <p className="text-[10px] text-muted">{p.sku}</p>
                </div>
                <button
                  className="rounded-md p-1 text-muted hover:bg-danger/10 hover:text-danger"
                  onClick={() => update((l) => { l.shelves.find((s) => s.id === shelfId)!.productIds = l.shelves.find((s) => s.id === shelfId)!.productIds.filter((id) => id !== p.id); })}
                  aria-label={`Remove ${p.name}`}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}

        <Input
          value={productQuery}
          onChange={(e) => setProductQuery(e.target.value)}
          placeholder="Search catalog to add…"
          className="mt-2 h-9 text-xs"
        />
        <ul className="mt-1 max-h-40 space-y-1 overflow-y-auto">
          {candidates.map((p) => (
            <li key={p.id}>
              <button
                className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left hover:bg-muted-surface"
                onClick={() => update((l) => { l.shelves.find((s) => s.id === shelfId)!.productIds.push(p.id); })}
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-medium">{p.name}</p>
                  <p className="text-[10px] text-muted">{p.brand}</p>
                </div>
                <Badge variant="secondary" className="shrink-0">add</Badge>
              </button>
            </li>
          ))}
          {candidates.length === 0 && <li className="px-2 py-1.5 text-xs text-muted">No matching products.</li>}
        </ul>
      </div>

      <Button
        variant="outline"
        className="w-full text-danger"
        onClick={() => update((l) => { l.shelves = l.shelves.filter((s) => s.id !== shelfId); })}
      >
        <Trash2 className="h-4 w-4" /> Delete shelf
      </Button>
    </PanelShell>
  );
}

function PoiPanel({ layout, poiId }: { layout: StoreLayout; poiId: string }) {
  const update = useEditorStore((s) => s.update);
  const select = useEditorStore((s) => s.select);
  const poi = layout.pointsOfInterest.find((p) => p.id === poiId);
  if (!poi) return null;

  return (
    <PanelShell title="Point of interest" onClose={() => select(null)}>
      <Field label="Name">
        <Input value={poi.name} onChange={(e) => update((l) => { l.pointsOfInterest.find((p) => p.id === poiId)!.name = e.target.value; })} />
      </Field>
      <Field label="Kind">
        <select
          className="h-10 w-full rounded-xl border border-border bg-surface px-3 text-sm capitalize"
          value={poi.kind}
          onChange={(e) => update((l) => { l.pointsOfInterest.find((p) => p.id === poiId)!.kind = e.target.value; })}
        >
          {POI_KINDS.map((k) => (
            <option key={k} value={k}>{k}</option>
          ))}
        </select>
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="X (m)">
          <Input type="number" step={0.5} value={poi.position.x} onChange={(e) => update((l) => { l.pointsOfInterest.find((p) => p.id === poiId)!.position.x = Number(e.target.value) || 0; })} />
        </Field>
        <Field label="Y (m)">
          <Input type="number" step={0.5} value={poi.position.y} onChange={(e) => update((l) => { l.pointsOfInterest.find((p) => p.id === poiId)!.position.y = Number(e.target.value) || 0; })} />
        </Field>
      </div>
      <Button
        variant="outline"
        className="w-full text-danger"
        onClick={() => update((l) => { l.pointsOfInterest = l.pointsOfInterest.filter((p) => p.id !== poiId); })}
      >
        <Trash2 className="h-4 w-4" /> Delete POI
      </Button>
    </PanelShell>
  );
}
