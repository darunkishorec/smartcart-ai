import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { ArrowLeft, MapPin, PackageX, Plus, ScanBarcode, ShieldCheck } from 'lucide-react';
import { Badge, Button, Card, Skeleton } from '@smartcart/ui';
import type { NutritionInfo } from '@smartcart/types';
import { catalogService } from '../services/catalog.service';
import { formatPrice } from '../lib/constants';
import { useCartStore } from '../stores/cart.store';
import { guidance } from '../stores/guidance.store';
import { useToastStore } from '../stores/toast.store';
import { ProductVisual } from '../components/ProductVisual';
import { QuantityStepper } from '../components/QuantityStepper';
import { categoryMeta } from '../lib/category-meta';

const NUTRITION_ROWS: { key: keyof NutritionInfo; label: string; unit: string }[] = [
  { key: 'calories', label: 'Energy', unit: 'kcal' },
  { key: 'proteinG', label: 'Protein', unit: 'g' },
  { key: 'carbsG', label: 'Carbohydrates', unit: 'g' },
  { key: 'fatG', label: 'Fat', unit: 'g' },
  { key: 'sugarG', label: 'Sugar', unit: 'g' },
  { key: 'fiberG', label: 'Fiber', unit: 'g' },
  { key: 'sodiumMg', label: 'Sodium', unit: 'mg' },
];

export function ProductPage() {
  const { id } = useParams<{ id: string }>();
  const { data: product, isLoading, isError } = useQuery({
    queryKey: ['product', id],
    queryFn: () => catalogService.getProduct(id!),
    enabled: !!id,
  });
  const { data: categories } = useQuery({
    queryKey: ['categories'],
    queryFn: () => catalogService.listCategories(),
    staleTime: 60_000,
  });

  const addProduct = useCartStore((s) => s.addProduct);
  const navigate = useNavigate();
  const items = useCartStore((s) => s.items);
  const pushToast = useToastStore((s) => s.push);
  const [qty, setQty] = useState(1);

  const inCart = useMemo(
    () => items.find((i) => i.productId === id)?.quantity ?? 0,
    [items, id],
  );

  if (isLoading) {
    return (
      <div className="grid gap-8 lg:grid-cols-2">
        <Skeleton className="h-72 rounded-3xl" />
        <div className="space-y-4">
          <Skeleton className="h-7 w-3/4" />
          <Skeleton className="h-4 w-1/3" />
          <Skeleton className="h-12 w-40" />
          <Skeleton className="h-24 w-full" />
        </div>
      </div>
    );
  }

  if (isError || !product) {
    return (
      <div className="flex flex-col items-center gap-4 py-24 text-center">
        <PackageX className="h-12 w-12 text-muted-subtle" strokeWidth={1.4} />
        <div>
          <p className="font-medium">Product not found</p>
          <p className="mt-1 text-sm text-muted">It may have been removed from the catalog.</p>
        </div>
        <Link to="/shop">
          <Button variant="outline">Back to catalog</Button>
        </Link>
      </div>
    );
  }

  const meta = categoryMeta(product.categoryId);
  const CategoryIcon = meta.icon;
  const categoryName = categories?.find((c) => c.id === product.categoryId)?.name;
  const maxQty = product.stockCount ?? 99;

  const handleAdd = () => {
    const added = addProduct(product, qty);
    if (added <= 0) {
      pushToast({ kind: 'warning', title: 'Out of stock', description: product.name });
      return;
    }
    pushToast({
      kind: 'success',
      title: `Added ${added} × ${product.name}`,
      description: formatPrice(product.priceMinor * added),
    });
    setQty(1);
  };

  const handleNavigate = () => {
    if (!guidance.setDestinationForProduct(product)) {
      pushToast({
        kind: 'warning',
        title: 'No shelf location',
        description: `${product.name} isn't mapped to a shelf in the store layout yet.`,
      });
      return;
    }
    navigate('/navigate');
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="space-y-6"
    >
      <Link
        to="/shop"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-muted transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" /> Catalog
      </Link>

      <div className="grid gap-8 lg:grid-cols-2">
        {/* Visual */}
        <div className="relative">
          <ProductVisual
            product={product}
            className="h-72 w-full rounded-3xl sm:h-96"
            iconClassName="h-20 w-20"
          />
          <Badge className="absolute left-4 top-4 gap-1.5 bg-surface/90 text-foreground backdrop-blur">
            <CategoryIcon className="h-3.5 w-3.5" />
            {categoryName ?? product.categoryId}
          </Badge>
        </div>

        {/* Details */}
        <div className="flex flex-col">
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            {product.name}
          </h1>
          {product.brand && <p className="mt-1 text-sm text-muted">{product.brand}</p>}

          <div className="mt-4 flex items-baseline gap-3">
            <span className="text-3xl font-semibold tabular-nums">
              {formatPrice(product.priceMinor)}
            </span>
            <span className="text-xs text-muted">incl. all taxes</span>
          </div>

          {/* Stock */}
          <div className="mt-3">
            {product.inStock ? (
              <Badge variant={product.stockCount !== undefined && product.stockCount <= 10 ? 'warning' : 'success'} className="gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-current" />
                {product.stockCount !== undefined && product.stockCount <= 10
                  ? `Only ${product.stockCount} left in store`
                  : 'In stock'}
              </Badge>
            ) : (
              <Badge variant="secondary">Currently out of stock</Badge>
            )}
          </div>

          {/* Tags */}
          {product.tags.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {product.tags.map((t) => (
                <Badge key={t} variant="secondary" className="capitalize">
                  {t.replace(/-/g, ' ')}
                </Badge>
              ))}
            </div>
          )}

          {/* Barcode */}
          {product.barcode && (
            <p className="mt-4 flex items-center gap-1.5 text-xs text-muted">
              <ScanBarcode className="h-3.5 w-3.5" />
              Barcode {product.barcode}
              {inCart > 0 && (
                <span className="ml-2 font-medium text-primary">· {inCart} in your cart</span>
              )}
            </p>
          )}

          {/* Actions */}
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <QuantityStepper
              value={qty}
              onChange={setQty}
              min={1}
              max={Math.max(1, Math.min(maxQty - inCart, 99))}
            />
            <Button size="lg" onClick={handleAdd} disabled={!product.inStock} className="flex-1 sm:flex-none">
              <Plus className="h-4 w-4" /> Add to Cart
            </Button>
            <Button size="lg" variant="outline" onClick={handleNavigate}>
              <MapPin className="h-4 w-4" /> Navigate
            </Button>
          </div>
          {!product.inStock && (
            <p className="mt-2 text-xs text-muted">This item is unavailable right now.</p>
          )}
        </div>
      </div>

      {/* Nutrition */}
      <Card className="p-5">
        <div className="mb-4 flex items-center gap-2">
          <h2 className="text-sm font-semibold">Nutrition</h2>
          <Badge variant="secondary" className="text-[10px]">per 100g</Badge>
        </div>
        {product.nutrition ? (
          <dl className="grid grid-cols-2 gap-x-8 gap-y-3 sm:grid-cols-3 lg:grid-cols-4">
            {NUTRITION_ROWS.map(({ key, label, unit }) => {
              const value = product.nutrition?.[key];
              if (value === undefined) return null;
              return (
                <div key={key} className="flex items-baseline justify-between border-b border-border pb-2">
                  <dt className="text-xs text-muted">{label}</dt>
                  <dd className="text-sm font-semibold tabular-nums">
                    {value}
                    <span className="ml-0.5 text-[10px] font-normal text-muted">{unit}</span>
                  </dd>
                </div>
              );
            })}
          </dl>
        ) : (
          <p className="text-sm text-muted">Nutrition information not available for this item.</p>
        )}
        <p className="mt-4 flex items-center gap-1.5 text-[11px] text-muted-subtle">
          <ShieldCheck className="h-3.5 w-3.5" />
          Nutrition data is indicative. AI-powered dietary insights arrive with the intelligence module.
        </p>
      </Card>
    </motion.div>
  );
}
