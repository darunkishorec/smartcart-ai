import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Plus } from 'lucide-react';
import type { Product } from '@smartcart/types';
import { Badge, Button } from '@smartcart/ui';
import { formatPrice } from '../lib/constants';
import { useCartStore } from '../stores/cart.store';
import { useToastStore } from '../stores/toast.store';
import { ProductVisual } from './ProductVisual';

interface ProductCardProps {
  product: Product;
  index?: number;
}

export function ProductCard({ product, index = 0 }: ProductCardProps) {
  const addProduct = useCartStore((s) => s.addProduct);
  const pushToast = useToastStore((s) => s.push);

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
      <Link to={`/product/${product.id}`} className="group block">
        <div className="flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-card transition-shadow duration-normal group-hover:shadow-raised">
          <div className="relative">
            <ProductVisual product={product} className="h-36 w-full" iconClassName="h-10 w-10" />
            {!product.inStock && (
              <Badge variant="secondary" className="absolute left-2 top-2">
                Out of stock
              </Badge>
            )}
            {product.inStock && product.stockCount !== undefined && product.stockCount <= 10 && (
              <Badge variant="warning" className="absolute left-2 top-2">
                Only {product.stockCount} left
              </Badge>
            )}
          </div>
          <div className="flex flex-1 flex-col gap-1 p-4">
            <p className="line-clamp-2 text-sm font-medium leading-snug">{product.name}</p>
            {product.brand && (
              <p className="text-xs text-muted">{product.brand}</p>
            )}
            <div className="mt-auto flex items-center justify-between pt-2">
              <span className="text-sm font-semibold tabular-nums">
                {formatPrice(product.priceMinor)}
              </span>
              <Button
                size="icon"
                className="h-9 w-9 rounded-lg"
                onClick={handleAdd}
                disabled={!product.inStock}
                aria-label={`Add ${product.name} to cart`}
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      </Link>
    </motion.div>
  );
}
