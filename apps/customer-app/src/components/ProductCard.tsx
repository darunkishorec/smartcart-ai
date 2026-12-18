import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Plus } from 'lucide-react';
import type { Product } from '@smartcart/types';
import { Badge, Button } from '@smartcart/ui';
import { formatPrice } from '../lib/constants';
import { useCartStore } from '../stores/cart.store';
import { useToastStore } from '../stores/toast.store';
import { ProductVisual } from './ProductVisual';
import { QuantityStepper } from './QuantityStepper';

interface ProductCardProps {
  product: Product;
  index?: number;
}

export function ProductCard({ product, index = 0 }: ProductCardProps) {
  const addProduct = useCartStore((s) => s.addProduct);
  const setQuantity = useCartStore((s) => s.setQuantity);
  const pushToast = useToastStore((s) => s.push);
  const inCartQty = useCartStore(
    (s) => s.items.find((i) => i.productId === product.id)?.quantity ?? 0,
  );

  const handleAdd = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const added = addProduct(product, 1);
    if (added <= 0) {
      pushToast({
        kind: 'warning',
        title: 'Out of stock',
        description: product.name,
      });
      return;
    }
    pushToast({
      kind: 'success',
      title: `Added ${product.name}`,
      description: `Qty ${added} · ${formatPrice(product.priceMinor * added)}`,
    });
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, delay: Math.min(index * 0.03, 0.3) }}
    >
      <Link to={`/product/${product.id}`} className="group block h-full">
        <div className="flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-card transition-all duration-normal group-hover:-translate-y-0.5 group-hover:border-border-strong group-hover:shadow-raised">
          <div className="relative aspect-[4/3] w-full overflow-hidden">
            <ProductVisual
              product={product}
              className="h-full w-full transition-transform duration-normal group-hover:scale-[1.03]"
              iconClassName="h-10 w-10"
            />
            {!product.inStock ? (
              <Badge variant="secondary" className="absolute left-2 top-2">
                Out of stock
              </Badge>
            ) : product.stockCount !== undefined && product.stockCount <= 10 ? (
              <Badge variant="warning" className="absolute left-2 top-2">
                Only {product.stockCount} left
              </Badge>
            ) : null}
          </div>
          <div className="flex flex-1 flex-col gap-1 p-3.5">
            <p className="line-clamp-2 min-h-[2.5em] text-sm font-medium leading-snug">
              {product.name}
            </p>
            {product.brand && (
              <p className="truncate text-xs text-muted">{product.brand}</p>
            )}
            <div className="mt-auto flex items-center justify-between gap-2 pt-2">
              <div className="min-w-0">
                <span className="block truncate text-sm font-semibold tabular-nums">
                  {formatPrice(product.priceMinor)}
                </span>
                {product.priceMinor > 0 && (
                  <span className="text-[10px] text-muted-subtle">incl. taxes</span>
                )}
              </div>
              {inCartQty > 0 ? (
                // preventDefault keeps stepper clicks from triggering the card link
                <span
                  className="inline-flex shrink-0"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                  }}
                >
                  <QuantityStepper
                    size="sm"
                    value={inCartQty}
                    min={1}
                    max={Math.min(product.stockCount ?? 99, 99)}
                    onChange={(q) => setQuantity(product.id, q)}
                  />
                </span>
              ) : (
                <Button
                  size="icon"
                  className="h-9 w-9 shrink-0 rounded-lg"
                  onClick={handleAdd}
                  disabled={!product.inStock}
                  aria-label={`Add ${product.name} to cart`}
                >
                  <Plus className="h-4 w-4" />
                </Button>
              )}
            </div>
          </div>
        </div>
      </Link>
    </motion.div>
  );
}
