import { useSyncExternalStore } from 'react';
import { cartSimulation } from '../../services/cartSimulationService';
import { ShoppingCart, Users, Route, Building2, Timer, ReceiptText, Flag } from 'lucide-react';

/** Floating live-stat cards across the top of the map. */
export function StoreMapStats() {
  const snap = useSyncExternalStore(cartSimulation.subscribe, cartSimulation.getSnapshot);
  const s = snap.stats;

  const items = [
    { icon: ShoppingCart, label: 'Active Smart Carts', value: s.activeCarts, suffix: '' },
    { icon: Users, label: 'Customers Shopping', value: s.customersShopping, suffix: '' },
    { icon: Route, label: 'Busy AIsles', value: s.busyAisles, suffix: '' },
    { icon: Building2, label: 'Store Occupancy', value: s.occupancyPct, suffix: '%' },
    { icon: Timer, label: 'Avg Shopping Time', value: s.avgShoppingMinutes, suffix: ' min' },
    { icon: ReceiptText, label: 'Checkouts', value: s.checkoutCount, suffix: '' },
    { icon: Flag, label: 'Trips Completed', value: s.completedCount, suffix: '' },
  ];

  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex flex-col items-center gap-2 p-3">
      <div className="flex items-center gap-2 rounded-full border border-emerald-200 bg-white/90 px-3 py-1 shadow-sm backdrop-blur">
        <span className="relative flex h-2 w-2">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
        </span>
        <span className="text-[11px] font-bold tracking-widest text-emerald-600">LIVE</span>
        <span className="text-[10px] text-slate-400">· simulated feed</span>
      </div>
      <div className="flex max-w-full gap-2 overflow-x-auto rounded-2xl border border-blue-100 bg-white/85 p-2 shadow-lg shadow-blue-900/5 backdrop-blur">
        {items.map((it) => (
          <div key={it.label} className="flex min-w-[118px] items-center gap-2.5 rounded-xl px-3 py-2">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-[#2563EB]">
              <it.icon className="h-4 w-4" />
            </div>
            <div className="leading-tight">
              <p className="text-base font-bold tabular-nums text-slate-800">
                {it.value}
                <span className="text-[10px] font-medium text-slate-400">{it.suffix}</span>
              </p>
              <p className="whitespace-nowrap text-[10px] font-medium text-slate-500">
                {it.label}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
