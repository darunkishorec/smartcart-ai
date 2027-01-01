import { useSyncExternalStore } from 'react';
import { X, Crosshair, IndianRupee, Package, MapPin, Clock } from 'lucide-react';
import { cartSimulation, CART_STATUS_COLORS } from '../../services/cartSimulationService';
import { useStoreMapUi } from '../../stores/storeMap.store';
import { formatPrice } from '../../lib/constants';

/** Right-side floating details card for the selected cart. */
export function CartDetailsPanel() {
  const snap = useSyncExternalStore(cartSimulation.subscribe, cartSimulation.getSnapshot);
  const selectedCartId = useStoreMapUi((s) => s.selectedCartId);
  const selectCart = useStoreMapUi((s) => s.selectCart);
  const followCam = useStoreMapUi((s) => s.followCam);
  const setFollowCam = useStoreMapUi((s) => s.setFollowCam);

  const cart = snap.carts.find((c) => c.id === selectedCartId);
  if (!cart) return null;

  const color = CART_STATUS_COLORS[cart.status] ?? '#64748b';
  const totalStops = cart.journey.length;
  const doneStops = cart.journey.filter((j) => j.state === 'done').length;
  // This cart's own event history (newest first) — same feed as Live activity.
  const cartEvents = snap.events.filter((e) => e.cartId === cart.id).slice(0, 4);

  return (
    <div className="absolute right-3 top-36 z-10 w-72 rounded-2xl border border-blue-100 bg-white/90 shadow-xl shadow-blue-900/10 backdrop-blur">
      <div className="flex items-start justify-between border-b border-slate-100 p-3.5">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#2563EB]">
            Smart Cart
          </p>
          <p className="text-lg font-bold leading-tight text-slate-800">{cart.id}</p>
          <p className="text-[10px] text-slate-400">{cart.customerId} · simulated</p>
        </div>
        <button
          onClick={() => selectCart(null)}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          aria-label="Close cart details"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="space-y-2.5 p-3.5 text-xs">
        <div className="flex items-center justify-between">
          <span className="text-slate-500">Status</span>
          <span
            className="flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-bold capitalize"
            style={{ background: `${color}1a`, color }}
          >
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: color }} />
            {cart.status}
          </span>
        </div>
        <Row icon={MapPin} label="Current Location" value={cart.locationLabel} />
        <Row icon={Package} label="Activity" value={cart.activity} />
        <Row icon={IndianRupee} label="Est. Cart Value" value={formatPrice(cart.cartValueMinor)} />
        <Row icon={Package} label="Products Scanned" value={String(cart.productsScanned)} />
        <Row icon={Clock} label="Shopping Duration" value={`${cart.shoppingMinutes} min`} />
        <Row
          icon={MapPin}
          label="Next Destination"
          value={cart.nextDestination ?? '—'}
        />

        {/* route progress */}
        <div className="pt-1">
          <div className="mb-1 flex justify-between text-[10px] text-slate-400">
            <span>Route progress</span>
            <span className="font-semibold text-slate-600">{cart.progressPct}%</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-[#2563EB] transition-all duration-500"
              style={{ width: `${cart.progressPct}%` }}
            />
          </div>
          <p className="mt-1 text-[9px] text-slate-400">
            {doneStops}/{totalStops} journey stages
          </p>
        </div>

        {/* movement history — events this cart generated */}
        {cartEvents.length > 0 && (
          <div className="rounded-xl bg-slate-50 p-2.5">
            <p className="mb-1.5 text-[9px] font-bold uppercase tracking-widest text-slate-400">
              Recent activity
            </p>
            <ul className="space-y-1">
              {cartEvents.map((ev) => (
                <li key={ev.id} className="flex items-baseline justify-between gap-2 text-[10px]">
                  <span className="text-slate-600">{ev.text.replace(`${cart.id} `, '')}</span>
                  <span className="shrink-0 tabular-nums text-slate-400">
                    {new Date(ev.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <button
          onClick={() => setFollowCam(!followCam)}
          className={`mt-1 flex w-full items-center justify-center gap-1.5 rounded-xl py-2 text-[11px] font-bold transition-colors ${
            followCam ? 'bg-blue-600 text-white' : 'bg-blue-50 text-[#2563EB] hover:bg-blue-100'
          }`}
        >
          <Crosshair className="h-3.5 w-3.5" />
          {followCam ? 'Following — tap to stop' : 'Follow this cart'}
        </button>
      </div>
    </div>
  );
}

function Row({ icon: Icon, label, value }: { icon: typeof MapPin; label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-2">
      <span className="flex items-center gap-1.5 text-slate-500">
        <Icon className="h-3 w-3 shrink-0" />
        {label}
      </span>
      <span className="text-right font-medium text-slate-700">{value}</span>
    </div>
  );
}
