import { motion } from 'framer-motion';
import { ArrowUpRight, Flame, Lightbulb, Search, TrendingDown, TrendingUp } from 'lucide-react';
import { Badge, Card } from '@smartcart/ui';
import { MOCK_INSIGHTS } from '@smartcart/mock-data/admin';
import { MOCK_PRODUCTS } from '@smartcart/mock-data/catalog';
import { useAdminData } from '../stores/admin.data.store';
import { PageHeader } from '../components/PageHeader';
import { formatPrice } from '../lib/format';

/**
 * AI Insights — SIMULATED. Real recommendations/forecasting arrive with
 * the FastAPI intelligence service in Phase 07; this page demonstrates
 * the UX contract and data shapes ahead of it.
 */
export function InsightsPage() {
  const categories = useAdminData((s) => s.categories);
  const catName = (id: string) => categories.find((c) => c.id === id)?.name ?? id;

  const productName = (id: string) => MOCK_PRODUCTS.find((p) => p.id === id)?.name ?? id;
  const productPrice = (id: string) => MOCK_PRODUCTS.find((p) => p.id === id)?.priceMinor ?? 0;

  const maxSearches = Math.max(...MOCK_INSIGHTS.trendingSearches.map((t) => t.searches));

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Insights"
        description="Demand signals and shopping intelligence — simulated until the AI service ships"
        actions={<Badge variant="warning">Simulated data</Badge>}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {MOCK_INSIGHTS.demandForecast.map((f, i) => (
          <motion.div
            key={f.productId}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05 }}
          >
            <Card className="p-4">
              <div className="flex items-center justify-between">
                <p className="truncate text-sm font-medium">{f.name}</p>
                {f.predictedDeltaPct >= 0 ? (
                  <TrendingUp className="h-4 w-4 shrink-0 text-success" />
                ) : (
                  <TrendingDown className="h-4 w-4 shrink-0 text-danger" />
                )}
              </div>
              <p className="mt-1 text-xs text-muted">{catName(MOCK_PRODUCTS.find((p) => p.id === f.productId)?.categoryId ?? '')}</p>
              <p className="mt-2 text-lg font-semibold tabular-nums">
                {f.predictedDeltaPct > 0 ? '+' : ''}{f.predictedDeltaPct}%
                <span className="ml-1.5 text-xs font-normal text-muted">demand forecast</span>
              </p>
            </Card>
          </motion.div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Complementary pairs */}
        <Card className="p-5">
          <div className="mb-4 flex items-center gap-2">
            <Lightbulb className="h-4 w-4 text-primary" />
            <h2 className="text-sm font-semibold">Frequently bought together</h2>
          </div>
          <ul className="space-y-3">
            {MOCK_INSIGHTS.complementaryPairs.map((pair) => (
              <li key={pair.label} className="flex items-center justify-between gap-3 rounded-xl bg-muted-surface/60 px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{pair.label}</p>
                  <p className="truncate text-xs text-muted">
                    {productName(pair.productId)} + {productName(pair.withProductId)}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Badge variant="secondary">{pair.coOccurrence}% attach</Badge>
                  <span className="text-xs tabular-nums text-muted">
                    {formatPrice(productPrice(pair.productId) + productPrice(pair.withProductId))}
                  </span>
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-[11px] text-muted">
            Powers "you may also need" prompts on the customer app.
          </p>
        </Card>

        {/* Trending searches */}
        <Card className="p-5">
          <div className="mb-4 flex items-center gap-2">
            <Search className="h-4 w-4 text-primary" />
            <h2 className="text-sm font-semibold">Trending catalog searches</h2>
          </div>
          <ul className="space-y-3">
            {MOCK_INSIGHTS.trendingSearches.map((t) => (
              <li key={t.term}>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1.5 font-medium">
                    <Flame className="h-3.5 w-3.5 text-warning" /> {t.term}
                  </span>
                  <span className="tabular-nums text-muted">{t.searches} searches</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-muted-surface">
                  <div
                    className="h-full rounded-full bg-warning"
                    style={{ width: `${(t.searches / maxSearches) * 100}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-[11px] text-muted">
            Demand gaps here are restock and planogram candidates.
          </p>
        </Card>
      </div>

      {/* Recommendation strategy cards */}
      <div>
        <h2 className="mb-3 text-sm font-semibold">Recommendation surfaces</h2>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[
            { title: 'High-protein picks', desc: 'Ranked by protein density for fitness shoppers', stat: '18 SKUs tagged' },
            { title: 'Low-sugar swaps', desc: 'Healthier alternatives at similar price points', stat: '9 swap pairs' },
            { title: 'Budget-friendly', desc: 'Value alternatives within 20% of target price', stat: '26 SKUs eligible' },
            { title: 'Dietary insights', desc: 'Nutrition summaries and allergen flags per basket', stat: '31 products profiled' },
          ].map((s, i) => (
            <motion.div key={s.title} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 + i * 0.05 }}>
              <Card className="flex h-full flex-col p-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold">{s.title}</h3>
                  <ArrowUpRight className="h-4 w-4 text-muted-subtle" />
                </div>
                <p className="mt-1.5 flex-1 text-xs leading-relaxed text-muted">{s.desc}</p>
                <Badge variant="secondary" className="mt-3 w-fit">{s.stat}</Badge>
              </Card>
            </motion.div>
          ))}
        </div>
      </div>

      <Card className="border-dashed p-4">
        <p className="text-xs leading-relaxed text-muted">
          <span className="font-medium text-foreground">Phase 07 note:</span> the FastAPI AI
          service will replace these fixtures with real recommendation and
          computer-vision pipelines. The UI contracts above are stable.
        </p>
      </Card>
    </div>
  );
}
