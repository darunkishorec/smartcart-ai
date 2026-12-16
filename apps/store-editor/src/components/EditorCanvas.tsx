import { useCallback, useRef } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import type { Vec2 } from '@smartcart/types';
import { aisleSpan, shelfPlacement } from '@smartcart/layout-engine';
import { useEditorStore } from '../stores/editor.store';

const MARGIN = 4;
const AISLE_WIDTH = 3.2;

interface DragState {
  kind: 'shelf' | 'poi';
  id: string;
}

/** Convert a pointer/mouse event to layout world coordinates (meters). */
function toWorld(svg: SVGSVGElement, e: { clientX: number; clientY: number }): Vec2 {
  const pt = svg.createSVGPoint();
  pt.x = e.clientX;
  pt.y = e.clientY;
  const ctm = svg.getScreenCTM();
  if (!ctm) return { x: 0, y: 0 };
  const p = pt.matrixTransform(ctm.inverse());
  return { x: p.x, y: p.y };
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function EditorCanvas() {
  const layout = useEditorStore((s) => s.layout);
  const tool = useEditorStore((s) => s.tool);
  const selection = useEditorStore((s) => s.selection);
  const previewRoute = useEditorStore((s) => s.previewRoute);
  const { select, update, transientUpdate, beginDrag, endDrag, setPreviewRoute } = useEditorStore.getState();

  const svgRef = useRef<SVGSVGElement>(null);
  const dragRef = useRef<DragState | null>(null);

  const worldPoint = useCallback((e: { clientX: number; clientY: number }): Vec2 | null => {
    if (!svgRef.current) return null;
    const p = toWorld(svgRef.current, e);
    return {
      x: clamp(p.x, 0, layout?.dimensions.width ?? 0),
      y: clamp(p.y, 0, layout?.dimensions.depth ?? 0),
    };
  }, [layout]);

  if (!layout) return null;
  const { width, depth } = layout.dimensions;

  const onShelfPointerDown = (shelfId: string) => (e: ReactPointerEvent) => {
    if (tool !== 'select') return;
    e.stopPropagation();
    select({ type: 'shelf', id: shelfId });
    dragRef.current = { kind: 'shelf', id: shelfId };
    beginDrag();
    svgRef.current?.setPointerCapture?.(e.pointerId);
  };

  const onPoiPointerDown = (poiId: string) => (e: ReactPointerEvent) => {
    if (tool !== 'select') return;
    e.stopPropagation();
    select({ type: 'poi', id: poiId });
    dragRef.current = { kind: 'poi', id: poiId };
    beginDrag();
    svgRef.current?.setPointerCapture?.(e.pointerId);
  };

  const onAisleClick = (aisleId: string) => (e: { stopPropagation: () => void }) => {
    e.stopPropagation();
    if (tool === 'select') select({ type: 'aisle', id: aisleId });
  };

  const handlePointerMove = (e: ReactPointerEvent) => {
    const drag = dragRef.current;
    if (!drag) return;
    const p = worldPoint(e);
    if (!p) return;

    if (drag.kind === 'shelf') {
      transientUpdate((l) => {
        const shelf = l.shelves.find((s) => s.id === drag.id);
        const aisle = shelf && l.aisles.find((a) => a.id === shelf.aisleId);
        if (!shelf || !aisle) return;
        const along = aisle.orientation === 'horizontal' ? p.x - MARGIN : p.y - MARGIN;
        shelf.positionAlong = clamp(along, 0, aisle.length);
      });
    } else {
      transientUpdate((l) => {
        const poi = l.pointsOfInterest.find((q) => q.id === drag.id);
        if (poi) poi.position = { x: clamp(p.x, 1, width - 1), y: clamp(p.y, 1, depth - 1) };
      });
    }
  };

  const handlePointerUp = () => {
    if (dragRef.current) {
      dragRef.current = null;
      endDrag();
    }
  };

  const handleCanvasClick = (e: { clientX: number; clientY: number; stopPropagation?: () => void }) => {
    const p = worldPoint(e);
    if (!p) return;

    if (tool === 'addShelf') {
      const sel = selection;
      if (sel?.type !== 'aisle') return;
      const aisle = layout.aisles.find((a) => a.id === sel.id);
      if (!aisle) return;
      const along = clamp(
        (aisle.orientation === 'horizontal' ? p.x : p.y) - MARGIN,
        0,
        aisle.length,
      );
      const facing =
        aisle.orientation === 'horizontal'
          ? p.y > aisle.offset ? 'north' : 'south'
          : p.x > aisle.offset ? 'west' : 'east';
      const id = `s-${Date.now().toString(36)}`;
      update((l) => {
        l.shelves.push({
          id,
          aisleId: aisle.id,
          positionAlong: along,
          facing: facing as 'north' | 'south' | 'east' | 'west',
          productIds: [],
          label: `S${l.shelves.length + 1}`,
        });
      });
      select({ type: 'shelf', id });
      return;
    }

    if (tool === 'addPoi') {
      const id = `poi-${Date.now().toString(36)}`;
      update((l) => {
        l.pointsOfInterest.push({
          id,
          name: `Point ${l.pointsOfInterest.length + 1}`,
          position: { x: p.x, y: p.y },
          kind: 'other',
        });
      });
      select({ type: 'poi', id });
      return;
    }

    // select tool: click empty space deselects
    select(null);
    setPreviewRoute(null);
  };

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${width} ${depth}`}
      className="h-auto w-full touch-none select-none"
      style={{ aspectRatio: `${width} / ${depth}`, cursor: tool === 'select' ? 'default' : 'crosshair' }}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onClick={handleCanvasClick}
      role="application"
      aria-label="Store layout editor canvas"
    >
      {/* Background + grid */}
      <rect x={0} y={0} width={width} height={depth} fill="#fafaf9" />
      {Array.from({ length: Math.floor(width / 5) + 1 }, (_, i) => (
        <line key={`v${i}`} x1={i * 5} y1={0} x2={i * 5} y2={depth} stroke="#f0efed" strokeWidth={0.06} />
      ))}
      {Array.from({ length: Math.floor(depth / 5) + 1 }, (_, i) => (
        <line key={`h${i}`} x1={0} y1={i * 5} x2={width} y2={i * 5} stroke="#f0efed" strokeWidth={0.06} />
      ))}
      {/* Boundary */}
      <rect
        x={0.4}
        y={0.4}
        width={width - 0.8}
        height={depth - 0.8}
        fill="none"
        stroke="#d6d3d1"
        strokeWidth={0.18}
        rx={0.6}
      />

      {/* Aisles */}
      {layout.aisles.map((a) => {
        const span = aisleSpan(a);
        const selected = selection?.type === 'aisle' && selection.id === a.id;
        return (
          <g key={a.id} onClick={onAisleClick(a.id)} style={{ cursor: tool === 'select' ? 'pointer' : 'crosshair' }}>
            <line
              x1={span.from.x}
              y1={span.from.y}
              x2={span.to.x}
              y2={span.to.y}
              stroke={selected ? '#059669' : '#a8a29e'}
              strokeWidth={AISLE_WIDTH}
              strokeLinecap="round"
              opacity={0.85}
            />
            <text
              x={(span.from.x + span.to.x) / 2}
              y={(span.from.y + span.to.y) / 2 + 0.35}
              textAnchor="middle"
              fontSize={1.1}
              fill={selected ? '#047857' : '#78716c'}
              fontWeight={600}
              style={{ pointerEvents: 'none', userSelect: 'none' }}
            >
              {a.name}
            </text>
          </g>
        );
      })}

      {/* Shelves */}
      {layout.shelves.map((shelf) => {
        const pl = shelfPlacement(layout, shelf.id);
        if (!pl) return null;
        const selected = selection?.type === 'shelf' && selection.id === shelf.id;
        return (
          <g
            key={shelf.id}
            onPointerDown={onShelfPointerDown(shelf.id)}
            style={{ cursor: tool === 'select' ? 'grab' : 'crosshair' }}
          >
            <rect
              x={pl.center.x - pl.size.w / 2}
              y={pl.center.y - pl.size.d / 2}
              width={pl.size.w}
              height={pl.size.d}
              rx={0.15}
              fill={selected ? '#059669' : shelf.productIds.length ? '#78716c' : '#d6d3d1'}
              stroke={selected ? '#047857' : '#a8a29e'}
              strokeWidth={selected ? 0.14 : 0.08}
            />
            <text
              x={pl.center.x}
              y={pl.center.y - pl.size.d / 2 - 0.35}
              textAnchor="middle"
              fontSize={0.95}
              fill={selected ? '#047857' : '#57534e'}
              fontWeight={600}
              style={{ pointerEvents: 'none', userSelect: 'none' }}
            >
              {shelf.label ?? shelf.id}
            </text>
            {shelf.productIds.length > 0 && (
              <text
                x={pl.center.x}
                y={pl.center.y + 0.32}
                textAnchor="middle"
                fontSize={0.8}
                fill="#ffffff"
                style={{ pointerEvents: 'none', userSelect: 'none' }}
              >
                {shelf.productIds.length}
              </text>
            )}
          </g>
        );
      })}

      {/* Points of interest */}
      {layout.pointsOfInterest.map((p) => {
        const selected = selection?.type === 'poi' && selection.id === p.id;
        const color =
          p.kind === 'exit' ? '#f59e0b' : p.kind === 'checkout' ? '#059669' : p.kind === 'entrance' ? '#0284c7' : '#78716c';
        return (
          <g key={p.id} onPointerDown={onPoiPointerDown(p.id)} style={{ cursor: tool === 'select' ? 'grab' : 'crosshair' }}>
            <circle cx={p.position.x} cy={p.position.y} r={1.15} fill={color} opacity={0.9} />
            <circle
              cx={p.position.x}
              cy={p.position.y}
              r={selected ? 1.55 : 1.35}
              fill="none"
              stroke={selected ? '#047857' : '#ffffff'}
              strokeWidth={0.18}
            />
            <text
              x={p.position.x}
              y={p.position.y + 2.1}
              textAnchor="middle"
              fontSize={1}
              fill="#44403c"
              fontWeight={600}
              style={{ pointerEvents: 'none', userSelect: 'none' }}
            >
              {p.name}
            </text>
          </g>
        );
      })}

      {/* Route preview */}
      {previewRoute && previewRoute.length > 1 && (
        <g style={{ pointerEvents: 'none' }}>
          <polyline
            points={previewRoute.map((p) => `${p.x},${p.y}`).join(' ')}
            fill="none"
            stroke="#059669"
            strokeWidth={0.3}
            strokeDasharray="0.9 0.5"
            strokeLinecap="round"
            opacity={0.9}
          />
          <circle cx={previewRoute[0].x} cy={previewRoute[0].y} r={0.5} fill="#059669" />
          <circle
            cx={previewRoute[previewRoute.length - 1].x}
            cy={previewRoute[previewRoute.length - 1].y}
            r={0.55}
            fill="#ffffff"
            stroke="#059669"
            strokeWidth={0.22}
          />
        </g>
      )}
    </svg>
  );
}
