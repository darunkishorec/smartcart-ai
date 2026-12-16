import { useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  CheckCircle2,
  CircleDot,
  Loader2,
  MousePointer2,
  Package,
  Redo2,
  Save,
  Send,
  Undo2,
} from 'lucide-react';
import { Badge, Button } from '@smartcart/ui';
import { useEditorStore } from './stores/editor.store';
import { EditorCanvas } from './components/EditorCanvas';
import { Inspector } from './components/Inspector';
import type { EditorTool } from './stores/editor.store';

const TOOLS: { id: EditorTool; label: string; icon: typeof MousePointer2; hint: string }[] = [
  { id: 'select', label: 'Select / move', icon: MousePointer2, hint: 'Click entities, drag to move' },
  { id: 'addShelf', label: 'Add shelf', icon: Package, hint: 'Select an aisle, then click it' },
  { id: 'addPoi', label: 'Add POI', icon: CircleDot, hint: 'Click anywhere to place' },
];

export default function App() {
  const {
    layout, loading, dirty, saving, publishing,
    tool, past, future,
    load, setTool, undo, redo, save, publish,
  } = useEditorStore();

  useEffect(() => {
    void load();
  }, [load]);

  // Keyboard shortcuts: undo/redo + tool switching.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'SELECT' || target.tagName === 'TEXTAREA') return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo(); else undo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        redo();
      } else if (e.key === 'v') setTool('select');
      else if (e.key === 's' && !e.ctrlKey && !e.metaKey) setTool('addShelf');
      else if (e.key === 'p' && !e.ctrlKey && !e.metaKey) setTool('addPoi');
      else if (e.key === 'Delete' || e.key === 'Backspace') {
        // Deletion is handled via inspector buttons (safer than canvas keys).
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [undo, redo, setTool]);

  if (loading || !layout) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="flex h-screen flex-col bg-background">
      {/* Toolbar */}
      <header className="flex h-14 shrink-0 items-center gap-3 border-b border-border bg-surface px-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Package className="h-4 w-4" />
          </div>
          <div className="leading-tight">
            <p className="text-sm font-semibold">Store Editor</p>
            <p className="text-[10px] text-muted">{layout.name}</p>
          </div>
        </div>

        <div className="mx-2 h-6 w-px bg-border" />

        {/* Tools */}
        <div className="flex items-center gap-1 rounded-xl bg-muted-surface p-1">
          {TOOLS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTool(t.id)}
              title={`${t.label} (${t.id === 'select' ? 'V' : t.id === 'addShelf' ? 'S' : 'P'})`}
              className={`flex h-9 items-center gap-2 rounded-lg px-3 text-xs font-semibold transition-colors ${
                tool === t.id ? 'bg-surface text-foreground shadow-card' : 'text-muted hover:text-foreground'
              }`}
            >
              <t.icon className="h-4 w-4" />
              <span className="hidden xl:inline">{t.label}</span>
            </button>
          ))}
        </div>

        <div className="mx-2 h-6 w-px bg-border" />

        {/* History */}
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" className="h-9 w-9" onClick={undo} disabled={!past.length} aria-label="Undo">
            <Undo2 className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="icon" className="h-9 w-9" onClick={redo} disabled={!future.length} aria-label="Redo">
            <Redo2 className="h-4 w-4" />
          </Button>
        </div>

        <div className="flex-1" />

        {/* Status + actions */}
        <div className="flex items-center gap-2">
          {dirty ? (
            <Badge variant="warning">Unsaved changes</Badge>
          ) : layout.published ? (
            <Badge variant="success">
              <CheckCircle2 className="mr-1 h-3 w-3" /> Published v{layout.version}
            </Badge>
          ) : (
            <Badge variant="secondary">Draft v{layout.version}</Badge>
          )}
          <Button variant="secondary" size="sm" onClick={() => void save()} disabled={saving || !dirty}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Save
          </Button>
          <Button size="sm" onClick={() => void publish()} disabled={publishing}>
            {publishing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            Publish
          </Button>
        </div>
      </header>

      {/* Workspace */}
      <div className="flex min-h-0 flex-1">
        <main className="flex min-w-0 flex-1 flex-col p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.99 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.25 }}
            className="flex min-h-0 flex-1 items-center justify-center rounded-3xl border border-border bg-surface p-4 shadow-card"
          >
            <div className="w-full" style={{ maxWidth: 'min(100%, calc((100vh - 180px) * ' + (layout.dimensions.width / layout.dimensions.depth) + '))' }}>
              <EditorCanvas />
            </div>
          </motion.div>
          <p className="mt-2 text-center text-[11px] text-muted">
            {TOOLS.find((t) => t.id === tool)?.hint} · {layout.dimensions.width}m × {layout.dimensions.depth}m
          </p>
        </main>

        <aside className="hidden w-80 shrink-0 border-l border-border bg-surface/60 p-4 lg:block">
          <Inspector />
        </aside>
      </div>
    </div>
  );
}
