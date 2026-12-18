import type { Product } from '@smartcart/types';
import { categoryMeta } from '../lib/category-meta';
import { cn } from '@smartcart/ui';

interface ProductVisualProps {
  product: Product;
  className?: string;
  iconClassName?: string;
}

/**
 * Category-tinted "packshot" tile for products.
 *
 * No real product photography is bundled yet (catalog `imageUrl` is unused
 * by current fixtures), so this renders a consistent product-tile
 * treatment: soft category tint, a white label card and the category icon —
 * reads as packaged grocery imagery rather than a bare placeholder.
 * Swap for <img src={product.imageUrl}> when catalog assets arrive.
 */
export function ProductVisual({ product, className, iconClassName }: ProductVisualProps) {
  const meta = categoryMeta(product.categoryId);
  const Icon = meta.icon;
  return (
    <div
      className={cn(
        'relative flex items-center justify-center overflow-hidden',
        meta.bg,
        className,
      )}
      aria-hidden
    >
      {/* soft top-light + bottom shade for depth */}
      <div className="absolute inset-0 bg-gradient-to-b from-white/50 via-transparent to-black/[0.04]" />
      {/* white "packaging" label */}
      <div className="relative flex h-[68%] w-[62%] flex-col items-center justify-center gap-1.5 rounded-2xl border border-black/[0.04] bg-white/90 shadow-[0_2px_10px_rgb(28_25_23/0.08)] backdrop-blur-sm">
        <Icon className={cn('h-8 w-8', meta.fg, iconClassName)} strokeWidth={1.6} />
        {product.brand && (
          <span className="max-w-full truncate px-2 text-[9px] font-semibold uppercase tracking-wider text-muted">
            {product.brand}
          </span>
        )}
      </div>
    </div>
  );
}
