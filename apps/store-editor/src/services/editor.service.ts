import type { StoreLayout } from '@smartcart/types';
import { MOCK_LAYOUTS } from '@smartcart/mock-data/admin';

/**
 * Store editor service — Phase 04 mock implementation.
 * Drafts persist to localStorage so edits survive reloads; publish returns
 * an updated layout contract. Phase 05+ swaps internals for the backend API
 * (same StoreLayout shape the customer app consumes).
 */

const delay = <T>(value: T, ms = 200): Promise<T> =>
  new Promise((r) => setTimeout(() => r(value), ms));

const draftKey = (id: string) => `smartcart-editor-draft:${id}`;

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

export const editorService = {
  layouts(): Promise<StoreLayout[]> {
    return delay(clone(MOCK_LAYOUTS));
  },

  async loadDraft(id: string): Promise<StoreLayout | null> {
    try {
      const raw = localStorage.getItem(draftKey(id));
      if (raw) return clone(JSON.parse(raw) as StoreLayout);
    } catch {
      /* corrupted draft — fall through to fixture */
    }
    const fixture = MOCK_LAYOUTS.find((l) => l.id === id);
    return fixture ? clone(fixture) : null;
  },

  saveDraft(layout: StoreLayout): Promise<StoreLayout> {
    try {
      localStorage.setItem(draftKey(layout.id), JSON.stringify(layout));
    } catch {
      /* storage full/blocked — draft stays in memory */
    }
    return delay(clone(layout));
  },

  publish(layout: StoreLayout): Promise<StoreLayout> {
    const published = { ...clone(layout), published: true, version: layout.version + 1 };
    try {
      localStorage.setItem(draftKey(layout.id), JSON.stringify(published));
    } catch {
      /* ignore */
    }
    return delay(published, 350);
  },
};
