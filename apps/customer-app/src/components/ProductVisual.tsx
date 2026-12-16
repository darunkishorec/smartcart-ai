import type { Product } from '@smartcart/types';
import { categoryMeta } from '../lib/category-meta';
import { cn } from '@smartcart/ui';

interface ProductVisualProps {
  product: Product;
  className?: string;
  iconClassName?: string;
}

/**
 * Category-tinted placeholder visual for products.
 * Replaced by real imagery when catalog assets are available.
 */
export function ProductVisual({ product, className, iconClassName }: ProductVisualProps) {
  const meta = categoryMeta(product.categoryId);
  const Icon = meta.icon;
  return (
    <div
      className={cn(
        'flex items-center justify-center',
        meta.bg,
        className,
      )}
      aria-hidden
    >
      <Icon className={cn('h-8 w-8', meta.fg, iconClassName)} strokeWidth={1.5} />
    </div>
  );
}
