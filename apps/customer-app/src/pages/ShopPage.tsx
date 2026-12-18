import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, SearchX, X } from 'lucide-react';
import { Input, Skeleton } from '@smartcart/ui';
import { useCategories, useProducts } from '../hooks/useCatalog';
import { ProductCard } from '../components/ProductCard';
import { cn } from '@smartcart/ui';

/** Debounce so we don't filter on every keystroke (touchscreen typing). */
function useDebouncedValue<T>(value: T, delayMs = 250): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(t);
  }, [value, delayMs]);
  return debounced;
}

export function ShopPage() {
  const { data: products, isLoading, isError, refetch } = useProducts();
  const { data: categories } = useCategories();
  const [searchParams, setSearchParams] = useSearchParams();

  const activeCategory = searchParams.get('cat') ?? 'all';
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebouncedValue(query);

  const setCategory = (id: string) => {
    if (id === 'all') searchParams.delete('cat');
    else searchParams.set('cat', id);
    setSearchParams(searchParams, { replace: true });
  };

  const filtered = useMemo(() => {
    if (!products) return [];
    const q = debouncedQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (activeCategory !== 'all' && p.categoryId !== activeCategory) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.brand ?? '').toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q)
      );
    });
  }, [products, activeCategory, debouncedQuery]);

  const activeCategoryName =
    categories?.find((c) => c.id === activeCategory)?.name ?? 'All products';

  return (
    <div className="space-y-5">
      {/* Sticky search + category toolbar */}
      <div className="sticky top-0 z-20 -mx-4 space-y-3 bg-background/90 px-4 py-3 backdrop-blur-md sm:-mx-6 sm:px-6">
        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search products, brands or SKU…"
            className="h-12 pl-11 pr-11 text-base"
            aria-label="Search products"
          />
          {query && (
            <button
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-muted transition-colors hover:bg-muted-surface hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Category chips */}
        <div className="scrollbar-thin -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
          <CategoryChip
            label="All"
            active={activeCategory === 'all'}
            onClick={() => setCategory('all')}
          />
          {categories?.map((c) => (
            <CategoryChip
              key={c.id}
              label={c.name}
              active={activeCategory === c.id}
              onClick={() => setCategory(c.id)}
            />
          ))}
        </div>
      </div>

      {/* Result header */}
      <div className="flex items-baseline justify-between">
        <h1 className="text-lg font-semibold tracking-tight">{activeCategoryName}</h1>
        <span className="text-xs tabular-nums text-muted">
          {isLoading ? '…' : `${filtered.length} items`}
        </span>
      </div>

      {/* Grid */}
      {isLoading ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-56" />
          ))}
        </div>
      ) : isError ? (
        <div className="flex flex-col items-center gap-3 py-16 text-center">
          <p className="text-sm font-medium">Couldn't load the catalog</p>
          <p className="text-xs text-muted">Check your connection and try again.</p>
          <button
            onClick={() => refetch()}
            className="text-sm font-medium text-primary hover:underline"
          >
            Retry
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center gap-3 py-16 text-center">
          <SearchX className="h-10 w-10 text-muted-subtle" strokeWidth={1.5} />
          <div>
            <p className="text-sm font-medium">No products found</p>
            <p className="mt-1 text-xs text-muted">
              Try a different search or category.
            </p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
          {filtered.map((p, i) => (
            <ProductCard key={p.id} product={p} index={i} />
          ))}
        </div>
      )}
    </div>
  );
}

function CategoryChip({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'h-10 shrink-0 rounded-full border px-4 text-sm font-medium transition-colors duration-fast',
        active
          ? 'border-primary bg-primary text-primary-foreground'
          : 'border-border bg-surface text-muted hover:border-border-strong hover:text-foreground',
      )}
    >
      {label}
    </button>
  );
}
