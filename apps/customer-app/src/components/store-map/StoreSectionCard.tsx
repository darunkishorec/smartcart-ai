import { useSyncExternalStore } from 'react';
import { X, ShoppingBasket } from 'lucide-react';
import { cartSimulation } from '../../services/cartSimulationService';
import { useStoreMapUi } from '../../stores/storeMap.store';
import { sectionLabel } from '../../data/cartRoutes';

/** Small floating card shown when a store section/aisle is clicked. */
export function StoreSectionCard() {
  const snap = useSyncExternalStore(cartSimulation.subscribe, cartSimulation.getSnapshot);
  const selectedSectionId = useStoreMapUi((s) => s.selectedSectionId);
  const selectSection = useStoreMapUi((s) => s.selectSection);

  if (!selectedSectionId) return null;

  const aisle = cartSimulation.layout.aisles.find((a) => a.id === selectedSectionId);
  if (!aisle) return null;

  const productCount = cartSimulation.layout.shelves
    .filter((s) => s.aisleId === aisle.id)
    .reduce((n, s) => n + s.productIds.length, 0);
  const cartsHere = snap.carts.filter(
    (c) => c.aisleId === aisle.id || c.locationLabel === sectionLabel(aisle.id),
  ).length;

  return (
    <div className="absolute left-3 top-3 z-10 w-60 rounded-2xl border border-blue-100 bg-white/90 p-3.5 shadow-xl shadow-blue-900/10 backdrop-blur">
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-[#2563EB]">
            <ShoppingBasket className="h-4 w-4" />
          </div>
          <div>
            <p className="text-xs font-bold text-slate-800">{aisle.name}</p>
            <p className="text-[10px] text-slate-400">Aisle section</p>
          </div>
        </div>
        <button
          onClick={() => selectSection(null)}
          className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          aria-label="Close section info"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
      <dl className="mt-3 space-y-1.5 text-[11px]">
        <div className="flex justify-between">
          <dt className="text-slate-500">Products ranged</dt>
          <dd className="font-semibold text-slate-700">{productCount} SKUs</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-slate-500">Carts nearby now</dt>
          <dd className="font-semibold text-[#2563EB]">{cartsHere}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-slate-500">Aisle length</dt>
          <dd className="font-semibold text-slate-700">{aisle.length} m</dd>
        </div>
      </dl>
      <p className="mt-2.5 rounded-lg bg-blue-50 px-2 py-1 text-[9px] text-[#2563EB]">
        Click a cart marker to track a shopper live.
      </p>
    </div>
  );
}
