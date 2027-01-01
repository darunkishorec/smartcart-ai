import { useMemo, useState } from 'react';
import { useSyncExternalStore } from 'react';
import {
  Eye, EyeOff, Pause, Play, Plus, Minus, RotateCcw, Search, Crosshair, Warehouse,
  Route, Tag, RefreshCcw, Gauge,
} from 'lucide-react';
import { cartSimulation } from '../../services/cartSimulationService';
import { rigReset, rigZoom } from './cameraRig';
import { useStoreMapUi } from '../../stores/storeMap.store';
import type { CartStatusFilter } from '../../types/storeMap';

const FILTERS: { id: CartStatusFilter; label: string }[] = [
  { id: 'all', label: 'All carts' },
  { id: 'shopping', label: 'Shopping' },
  { id: 'moving', label: 'Moving' },
  { id: 'checkout', label: 'Checkout' },
];

/** Top-right floating controls: search, filter, camera, sim toggles. */
export function StoreMapControls() {
  const snap = useSyncExternalStore(cartSimulation.subscribe, cartSimulation.getSnapshot);
  const ui = useStoreMapUi();
  const [searchOpen, setSearchOpen] = useState(false);

  const results = useMemo(() => {
    const q = ui.cartSearch.trim().toLowerCase();
    if (!q) return [];
    return snap.carts.filter((c) => c.id.toLowerCase().includes(q)).slice(0, 6);
  }, [ui.cartSearch, snap.carts]);

  const hasSelection = !!ui.selectedCartId;

  return (
    <div className="absolute right-3 top-3 z-20 flex flex-col items-end gap-2">
      {/* Search */}
      <div className="relative">
        {searchOpen ? (
          <div className="w-56 rounded-2xl border border-blue-100 bg-white/95 p-2 shadow-xl backdrop-blur">
            <div className="flex items-center gap-2 rounded-xl bg-slate-50 px-2.5 py-1.5">
              <Search className="h-3.5 w-3.5 text-slate-400" />
              <input
                autoFocus
                value={ui.cartSearch}
                onChange={(e) => ui.setCartSearch(e.target.value)}
                placeholder="Find cart, e.g. SC-003"
                className="w-full bg-transparent text-xs outline-none placeholder:text-slate-400"
              />
            </div>
            {results.length > 0 && (
              <ul className="mt-1.5 space-y-0.5">
                {results.map((c) => (
                  <li key={c.id}>
                    <button
                      className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-xs hover:bg-blue-50"
                      onClick={() => {
                        ui.selectCart(c.id);
                        ui.setFollowCam(true);
                        setSearchOpen(false);
                        ui.setCartSearch('');
                      }}
                    >
                      <span className="font-semibold text-slate-700">{c.id}</span>
                      <span className="text-[10px] text-slate-400">{c.locationLabel}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {ui.cartSearch && results.length === 0 && (
              <p className="px-2 py-2 text-[10px] text-slate-400">No carts match.</p>
            )}
          </div>
        ) : (
          <ToolButton onClick={() => setSearchOpen(true)} label="Find cart">
            <Search className="h-4 w-4" />
          </ToolButton>
        )}
      </div>

      {/* Filter */}
      <div className="flex rounded-xl border border-blue-100 bg-white/90 p-1 shadow-sm backdrop-blur">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            onClick={() => ui.setFilter(f.id)}
            aria-pressed={ui.filter === f.id}
            className={`rounded-lg px-2.5 py-1.5 text-[10px] font-bold transition-colors ${
              ui.filter === f.id ? 'bg-[#2563EB] text-white' : 'text-slate-500 hover:bg-slate-100'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Camera + sim controls — wraps horizontally so the column never
          collides with the cart details panel on the right edge. */}
      <div className="flex max-w-[22rem] flex-wrap justify-end gap-1.5 rounded-2xl border border-blue-100 bg-white/90 p-1.5 shadow-lg backdrop-blur">
        <ToolButton onClick={() => rigZoom(0.78)} label="Zoom in"><Plus className="h-4 w-4" /></ToolButton>
        <ToolButton onClick={() => rigZoom(1.28)} label="Zoom out"><Minus className="h-4 w-4" /></ToolButton>
        <ToolButton onClick={rigReset} label="Reset camera"><RotateCcw className="h-4 w-4" /></ToolButton>
        <span className="mx-0.5 w-px self-stretch bg-slate-200" aria-hidden />
        <ToolButton
          onClick={() => cartSimulation.setPaused(!snap.paused)}
          label={snap.paused ? 'Resume simulation' : 'Pause simulation'}
          active={snap.paused}
        >
          {snap.paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
        </ToolButton>
        <ToolButton
          onClick={() => {
            cartSimulation.reset();
            ui.selectCart(null);
            ui.setFollowCam(false);
          }}
          label="Reset simulation"
        >
          <RefreshCcw className="h-4 w-4" />
        </ToolButton>
        <span className="mx-0.5 w-px self-stretch bg-slate-200" aria-hidden />
        <ToolButton
          onClick={() => ui.setShowCarts(!ui.showCarts)}
          label={ui.showCarts ? 'Hide cart markers' : 'Show cart markers'}
          active={!ui.showCarts}
        >
          {ui.showCarts ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
        </ToolButton>
        <ToolButton
          onClick={() => ui.setShowRoof(!ui.showRoof)}
          label={ui.showRoof ? 'Hide roof (open view)' : 'Show roof'}
          active={ui.showRoof}
        >
          <Warehouse className="h-4 w-4" />
        </ToolButton>
        <ToolButton
          onClick={() => ui.setShowRoutes(!ui.showRoutes)}
          label={ui.showRoutes ? 'Hide route lines' : 'Show route lines'}
          active={!ui.showRoutes}
        >
          <Route className="h-4 w-4" />
        </ToolButton>
        <ToolButton
          onClick={() => ui.setShowLabels(!ui.showLabels)}
          label={ui.showLabels ? 'Hide cart labels' : 'Show cart labels'}
          active={!ui.showLabels}
        >
          <Tag className="h-4 w-4" />
        </ToolButton>
        <ToolButton
          onClick={() => ui.setShowPerf(!ui.showPerf)}
          label={ui.showPerf ? 'Hide perf overlay' : 'Show perf overlay'}
          active={ui.showPerf}
        >
          <Gauge className="h-4 w-4" />
        </ToolButton>
        {hasSelection && (
          <>
            <span className="mx-0.5 w-px self-stretch bg-slate-200" aria-hidden />
            <ToolButton
              onClick={() => ui.setFollowCam(!ui.followCam)}
              label={ui.followCam ? 'Stop following' : 'Follow selected cart'}
              active={ui.followCam}
            >
              <Crosshair className="h-4 w-4" />
            </ToolButton>
          </>
        )}
      </div>
    </div>
  );
}

function ToolButton({
  children, onClick, label, active,
}: {
  children: React.ReactNode;
  onClick: () => void;
  label: string;
  active?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      title={label}
      aria-label={label}
      aria-pressed={active === undefined ? undefined : active}
      className={`flex h-9 w-9 items-center justify-center rounded-xl transition-colors ${
        active ? 'bg-[#2563EB] text-white' : 'text-slate-500 hover:bg-blue-50 hover:text-[#2563EB]'
      }`}
    >
      {children}
    </button>
  );
}
