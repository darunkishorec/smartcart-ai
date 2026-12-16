import {
  Apple,
  Cookie,
  Croissant,
  CupSoda,
  Milk,
  Snowflake,
  SprayCan,
  Wheat,
  type LucideIcon,
} from 'lucide-react';

/**
 * Visual identity per catalog category — used for product placeholders
 * (no real product photography yet) and category chips.
 */
export interface CategoryMeta {
  icon: LucideIcon;
  /** Soft tinted background + readable foreground. */
  bg: string;
  fg: string;
}

export const CATEGORY_META: Record<string, CategoryMeta> = {
  dairy: { icon: Milk, bg: 'bg-sky-100', fg: 'text-sky-700' },
  bakery: { icon: Croissant, bg: 'bg-amber-100', fg: 'text-amber-700' },
  produce: { icon: Apple, bg: 'bg-emerald-100', fg: 'text-emerald-700' },
  beverages: { icon: CupSoda, bg: 'bg-indigo-100', fg: 'text-indigo-700' },
  snacks: { icon: Cookie, bg: 'bg-orange-100', fg: 'text-orange-700' },
  staples: { icon: Wheat, bg: 'bg-yellow-100', fg: 'text-yellow-700' },
  frozen: { icon: Snowflake, bg: 'bg-cyan-100', fg: 'text-cyan-700' },
  household: { icon: SprayCan, bg: 'bg-violet-100', fg: 'text-violet-700' },
};

export const FALLBACK_META: CategoryMeta = {
  icon: Cookie,
  bg: 'bg-muted-surface',
  fg: 'text-muted',
};

export function categoryMeta(categoryId: string): CategoryMeta {
  return CATEGORY_META[categoryId] ?? FALLBACK_META;
}
