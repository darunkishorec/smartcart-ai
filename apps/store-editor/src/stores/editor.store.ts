import { create } from 'zustand';
import type { StoreLayout, Vec2 } from '@smartcart/types';
import { editorService } from '../services/editor.service';

export type EditorTool = 'select' | 'addShelf' | 'addPoi';

export type Selection =
  | { type: 'aisle'; id: string }
  | { type: 'shelf'; id: string }
  | { type: 'poi'; id: string }
  | null;

const HISTORY_LIMIT = 50;
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

interface EditorState {
  layout: StoreLayout | null;
  loading: boolean;
  dirty: boolean;
  saving: boolean;
  publishing: boolean;
  tool: EditorTool;
  selection: Selection;
  /** Preview route world-points (null = hidden). */
  previewRoute: Vec2[] | null;
  past: StoreLayout[];
  future: StoreLayout[];

  load: () => Promise<void>;
  setTool: (t: EditorTool) => void;
  select: (s: Selection) => void;
  /** Commit a mutation with undo history. */
  update: (mutator: (l: StoreLayout) => void) => void;
  /** Mutation without history push (used mid-drag after beginDrag). */
  transientUpdate: (mutator: (l: StoreLayout) => void) => void;
  beginDrag: () => void;
  endDrag: () => void;
  undo: () => void;
  redo: () => void;
  save: () => Promise<void>;
  publish: () => Promise<void>;
  setPreviewRoute: (r: Vec2[] | null) => void;
}

export const useEditorStore = create<EditorState>((set, get) => ({
  layout: null,
  loading: true,
  dirty: false,
  saving: false,
  publishing: false,
  tool: 'select',
  selection: null,
  previewRoute: null,
  past: [],
  future: [],

  load: async () => {
    set({ loading: true });
    // Primary layout is the editable one; others are read-only fixtures.
    const layout = await editorService.loadDraft('layout-001');
    set({ layout, loading: false, dirty: false, past: [], future: [], selection: null });
  },

  setTool: (tool) => set({ tool, previewRoute: null }),
  select: (selection) => set({ selection, previewRoute: null }),

  update: (mutator) => {
    const { layout, past } = get();
    if (!layout) return;
    set({
      past: [...past.slice(-(HISTORY_LIMIT - 1)), clone(layout)],
      future: [],
      layout: produce(layout, mutator),
      dirty: true,
    });
  },

  transientUpdate: (mutator) => {
    const { layout } = get();
    if (!layout) return;
    set({ layout: produce(layout, mutator), dirty: true });
  },

  beginDrag: () => {
    const { layout, past } = get();
    if (!layout) return;
    set({ past: [...past.slice(-(HISTORY_LIMIT - 1)), clone(layout)], future: [] });
  },

  endDrag: () => set({ dirty: true }),

  undo: () => {
    const { past, layout, future } = get();
    if (!past.length || !layout) return;
    const prev = past[past.length - 1];
    set({
      past: past.slice(0, -1),
      future: [clone(layout), ...future],
      layout: prev,
      dirty: true,
      selection: null,
      previewRoute: null,
    });
  },

  redo: () => {
    const { past, layout, future } = get();
    if (!future.length || !layout) return;
    const next = future[0];
    set({
      past: [...past, clone(layout)].slice(-HISTORY_LIMIT),
      future: future.slice(1),
      layout: next,
      dirty: true,
      selection: null,
      previewRoute: null,
    });
  },

  save: async () => {
    const { layout } = get();
    if (!layout) return;
    set({ saving: true });
    await editorService.saveDraft(layout);
    set({ saving: false, dirty: false });
  },

  publish: async () => {
    const { layout, save } = get();
    if (!layout) return;
    set({ publishing: true });
    await save();
    const published = await editorService.publish(layout);
    set({ layout: published, publishing: false, dirty: false });
  },

  setPreviewRoute: (previewRoute) => set({ previewRoute }),
}));

function produce(layout: StoreLayout, mutator: (l: StoreLayout) => void): StoreLayout {
  const draft = clone(layout);
  mutator(draft);
  return draft;
}
