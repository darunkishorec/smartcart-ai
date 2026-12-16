import { useState } from 'react';
import { motion } from 'framer-motion';
import { Pencil, Rocket } from 'lucide-react';
import { Button, Card } from '@smartcart/ui';
import type { StoreLayout } from '@smartcart/types';
import { useAdminData } from '../stores/admin.data.store';
import { useToast } from '../stores/toast.store';
import { PageHeader } from '../components/PageHeader';
import { StatusBadge } from '../components/StatusBadge';

export function LayoutsPage() {
  const layouts = useAdminData((s) => s.layouts);
  const publishLayout = useAdminData((s) => s.publishLayout);
  const toast = useToast();
  const [selectedId, setSelectedId] = useState(layouts[0]?.id ?? '');
  const selected = layouts.find((l) => l.id === selectedId) ?? layouts[0];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Store Layouts"
        description="Floor plans shared by the customer 3D map and the store editor"
        actions={
          <Button variant="outline" disabled title="Editor ships in Phase 04">
            <Pencil className="h-4 w-4" /> Open editor
          </Button>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Layout list */}
        <div className="space-y-3">
          {layouts.map((l) => (
            <button
              key={l.id}
              onClick={() => setSelectedId(l.id)}
              className={
                'w-full rounded-2xl border p-4 text-left transition-all ' +
                (selected?.id === l.id
                  ? 'border-primary bg-primary-soft/50 shadow-card'
                  : 'border-border bg-surface hover:border-border-strong')
              }
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold">{l.name}</p>
                  <p className="mt-0.5 text-xs text-muted">
                    v{l.version} · {l.dimensions.width}×{l.dimensions.depth}m ·{' '}
                    {l.aisles.length} aisles · {l.shelves.length} shelves
                  </p>
                </div>
                <StatusBadge status={l.published ? 'published' : 'draft'} />
              </div>
            </button>
          ))}
        </div>

        {/* Floor plan preview */}
        <Card className="p-5 lg:col-span-2">
          {selected ? (
            <>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold">{selected.name}</h2>
                  <p className="text-xs text-muted">
                    Schematic preview — the interactive 3D view ships in Phase 04
                  </p>
                </div>
                <Button
                  variant={selected.published ? 'outline' : 'default'}
                  size="sm"
                  onClick={() => {
                    publishLayout(selected.id, !selected.published);
                    toast(
                      selected.published ? 'Layout unpublished' : 'Layout published',
                      selected.name,
                    );
                  }}
                >
                  <Rocket className="h-3.5 w-3.5" />
                  {selected.published ? 'Unpublish' : 'Publish'}
                </Button>
              </div>
              <FloorPlan layout={selected} />
              <div className="mt-4 flex flex-wrap gap-4 text-xs text-muted">
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-primary/70" /> Aisle
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-info/60" /> Shelf
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-warning" /> Point of interest
                </span>
              </div>
            </>
          ) : (
            <p className="py-10 text-center text-sm text-muted">No layouts yet.</p>
          )}
        </Card>
      </div>
    </div>
  );
}

/** 2D SVG schematic of the layout — same coordinate system as the 3D map. */
function FloorPlan({ layout }: { layout: StoreLayout }) {
  const { width, depth } = layout.dimensions;
  const aisleById = new Map(layout.aisles.map((a) => [a.id, a]));

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-muted-surface/40">
      <svg
        viewBox={`0 0 ${width} ${depth}`}
        className="h-auto w-full"
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={`Floor plan of ${layout.name}`}
      >
        {/* Store boundary */}
        <rect x="0" y="0" width={width} height={depth} fill="var(--color-surface)" stroke="var(--color-border-strong)" strokeWidth="0.4" />

        {/* Aisles */}
        {layout.aisles.map((a) => (
          <rect
            key={a.id}
            x={a.orientation === 'horizontal' ? 4 : a.offset - 1.2}
            y={a.orientation === 'horizontal' ? a.offset - 1.2 : 4}
            width={a.orientation === 'horizontal' ? a.length : 2.4}
            height={a.orientation === 'horizontal' ? 2.4 : a.length}
            rx="0.4"
            fill="var(--color-primary)"
            opacity="0.75"
          />
        ))}

        {/* Shelves */}
        {layout.shelves.map((s) => {
          const aisle = aisleById.get(s.aisleId);
          if (!aisle) return null;
          const isH = aisle.orientation === 'horizontal';
          const x = isH ? 4 + s.positionAlong : aisle.offset + (s.facing === 'east' ? 1.4 : -2.6);
          const y = isH ? aisle.offset + (s.facing === 'south' ? 1.6 : -2.6) : 4 + s.positionAlong;
          return (
            <motion.rect
              key={s.id}
              x={x}
              y={y}
              width={isH ? 2.2 : 1.2}
              height={isH ? 1.2 : 2.2}
              rx="0.25"
              fill="var(--color-info)"
              opacity="0.65"
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.65 }}
            >
              <title>{s.label ?? s.id} — {s.productIds.length} products</title>
            </motion.rect>
          );
        })}

        {/* Points of interest */}
        {layout.pointsOfInterest.map((p) => (
          <g key={p.id}>
            <circle cx={p.position.x} cy={p.position.y} r="1.1" fill="var(--color-warning)" />
            <text
              x={p.position.x}
              y={p.position.y - 1.8}
              textAnchor="middle"
              fontSize="2.2"
              fill="var(--color-foreground)"
              fontWeight="600"
            >
              {p.name}
            </text>
          </g>
        ))}

        {/* Dimensions label */}
        <text x={width / 2} y={depth - 1} textAnchor="middle" fontSize="2" fill="var(--color-muted)">
          {width}m × {depth}m
        </text>
      </svg>
    </div>
  );
}
