import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, LayoutGrid, Map, ScanLine, Sparkles } from 'lucide-react';
import { Badge, Card } from '@smartcart/ui';
import { NAV_ITEMS } from '../lib/nav';
import { MOCK_TROLLEY, STORE_INFO } from '../lib/constants';

const ACTION_ICONS = {
  '/shop': LayoutGrid,
  '/scan': ScanLine,
  '/map': Map,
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
  const actions = NAV_ITEMS.filter((n) => n.to !== '/');

  return (
    <motion.div variants={container} initial="hidden" animate="show" className="space-y-8">
      {/* Greeting */}
      <motion.header variants={item}>
        <p className="text-sm font-medium text-primary">{STORE_INFO.name}</p>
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
                Trolley {MOCK_TROLLEY.id} · 0 items · Simulated session (Phase 02 wires real data)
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

      {/* Feature strip */}
      <motion.section variants={item}>
        <div className="flex flex-wrap gap-2">
          {['Barcode scanning', 'AI product recognition', 'Live billing', '3D store navigation', 'Digital checkout', 'QR exit pass'].map(
            (feature) => (
              <Badge key={feature} variant="secondary" className="px-3 py-1.5 text-xs">
                {feature}
              </Badge>
            ),
          )}
        </div>
      </motion.section>
    </motion.div>
  );
}
