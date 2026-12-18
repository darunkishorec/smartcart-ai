import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, LayoutGrid, Map, Navigation, ScanLine, Sparkles } from 'lucide-react';
import { Badge, Card, Skeleton } from '@smartcart/ui';
import { NAV_ITEMS } from '../lib/nav';
import { MOCK_TROLLEY, STORE_INFO } from '../lib/constants';
import { useSessionStore } from '../stores/session.store';
import { useCustomerStore } from '../stores/customer.store';
import { cartTotals, useCartStore } from '../stores/cart.store';
import { formatPrice } from '../lib/constants';
import { useCategories, useProducts } from '../hooks/useCatalog';
import { ProductCard } from '../components/ProductCard';
import { categoryMeta } from '../lib/category-meta';

const ACTION_ICONS = {
  '/shop': LayoutGrid,
  '/scan': ScanLine,
  '/map': Map,
  '/navigate': Navigation,
} as const;

const container = {
  hidden: {},
  show: { transition: { staggerChildren: 0.06 } },
};
const item = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { duration: 0.3, ease: 'easeOut' as const } },
};

export function HomePage() {
  const session = useSessionStore((s) => s.session);
  const customer = useCustomerStore((s) => s.customer);
  const cartItems = useCartStore((s) => s.items);
  const { data: products, isLoading } = useProducts();
  const { data: categories } = useCategories();

  const actions = NAV_ITEMS.filter((n) => n.to !== '/');
  const itemCount = cartItems.reduce((s, i) => s + i.quantity, 0);
  const { subtotalMinor } = cartTotals(cartItems);
  const featured = products?.filter((p) => p.inStock).slice(0, 8) ?? [];

  return (
    <motion.div variants={container} initial="hidden" animate="show" className="space-y-8">
      {/* Greeting */}
      <motion.header variants={item}>
        <p className="text-sm font-medium text-primary">
          {STORE_INFO.name}
          {customer ? ` · Hi, ${customer.name.split(' ')[0]}` : ''}
        </p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight">
          Ready when you are.
        </h1>
        <p className="mt-1.5 text-sm text-muted">
          Scan, shop and check out — no queues, no cashier.
        </p>
      </motion.header>

      {/* Session summary */}
      <motion.div variants={item}>
        <Card className="flex flex-wrap items-center justify-between gap-4 p-5">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-soft">
              <Sparkles className="h-6 w-6 text-primary" strokeWidth={1.7} />
            </div>
            <div>
              <p className="text-sm font-semibold">Shopping session active</p>
              <p className="text-xs text-muted">
                Trolley {session?.trolleyId ?? MOCK_TROLLEY.id} · {itemCount} item{itemCount === 1 ? '' : 's'} · {formatPrice(subtotalMinor)}
              </p>
            </div>
          </div>
          <Badge variant="success" className="gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-success" />
            Live
          </Badge>
        </Card>
      </motion.div>

      {/* Quick actions */}
      <motion.section variants={item}>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted">
          Quick actions
        </h2>
        <div className="grid gap-4 sm:grid-cols-3">
          {actions.map((action) => {
            const Icon = ACTION_ICONS[action.to as keyof typeof ACTION_ICONS];
            return (
              <Link key={action.to} to={action.to} className="group">
                <Card className="flex h-full flex-col gap-3 p-5 transition-shadow duration-normal group-hover:shadow-raised">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-soft text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                    <Icon className="h-5 w-5" strokeWidth={1.8} />
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-semibold">{action.label}</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-muted">
                      {action.description}
                    </p>
                  </div>
                  <ArrowRight className="h-4 w-4 text-muted-subtle transition-transform duration-fast group-hover:translate-x-1 group-hover:text-primary" />
                </Card>
              </Link>
            );
          })}
        </div>
      </motion.section>

      {/* Categories */}
      {categories && categories.length > 0 && (
        <motion.section variants={item}>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">
              Departments
            </h2>
            <Link to="/shop" className="text-xs font-medium text-primary hover:underline">
              View all
            </Link>
          </div>
          <div className="scrollbar-thin -mx-4 flex gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
            {categories.map((c) => {
              const meta = categoryMeta(c.id);
              const Icon = meta.icon;
              return (
                <Link
                  key={c.id}
                  to={`/shop?cat=${c.id}`}
                  className="flex w-24 shrink-0 flex-col items-center gap-2 rounded-2xl border border-border bg-surface p-3 text-center transition-shadow hover:shadow-raised"
                >
                  <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${meta.bg}`}>
                    <Icon className={`h-5 w-5 ${meta.fg}`} strokeWidth={1.7} />
                  </div>
                  <span className="text-[11px] font-medium leading-tight text-foreground">
                    {c.name}
                  </span>
                </Link>
              );
            })}
          </div>
        </motion.section>
      )}

      {/* Featured products */}
      <motion.section variants={item}>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted">
          Popular right now
        </h2>
        {isLoading ? (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-52" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {featured.map((p, i) => (
              <ProductCard key={p.id} product={p} index={i} />
            ))}
          </div>
        )}
      </motion.section>
    </motion.div>
  );
}
