import { useSyncExternalStore } from 'react';
import { cartSimulation } from '../../services/cartSimulationService';
import { useStoreMapUi } from '../../stores/storeMap.store';
import { Check } from 'lucide-react';

/** Bottom floating bar: selected cart's journey timeline + live activity feed. */
export function CartTrackingTimeline() {
  const snap = useSyncExternalStore(cartSimulation.subscribe, cartSimulation.getSnapshot);
  const selectedCartId = useStoreMapUi((s) => s.selectedCartId);
  const cart = snap.carts.find((c) => c.id === selectedCartId);

  const events = snap.events.slice(0, 5);

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex flex-col items-center gap-2 p-3">
      <div className="pointer-events-auto flex w-full max-w-3xl gap-3">
        {/* Journey timeline */}
        <div className="flex-1 rounded-2xl border border-blue-100 bg-white/90 p-3.5 shadow-lg shadow-blue-900/5 backdrop-blur">
          {cart ? (
            <>
              <div className="mb-2.5 flex items-center justify-between">
                <p className="text-[11px] font-bold text-slate-700">
                  {cart.id} journey
                </p>
                <p className="text-[10px] text-slate-400">{cart.activity}</p>
              </div>
              <ol className="flex items-center">
                {cart.journey.map((stage, i) => {
                  const isLast = i === cart.journey.length - 1;
                  const dot =
                    stage.state === 'done'
                      ? 'bg-[#2563EB] text-white border-[#2563EB]'
                      : stage.state === 'current'
                        ? 'bg-white text-[#2563EB] border-[#2563EB] animate-pulse'
                        : 'bg-slate-100 text-slate-300 border-slate-200';
                  return (
                    <li key={`${stage.label}-${i}`} className={`flex items-center ${isLast ? '' : 'flex-1'}`}>
                      <div className="flex flex-col items-center">
                        <span
                          className={`flex h-5 w-5 items-center justify-center rounded-full border text-[8px] font-bold ${dot}`}
                        >
                          {stage.state === 'done' ? <Check className="h-3 w-3" /> : i + 1}
                        </span>
                        <span
                          className={`mt-1 max-w-[64px] truncate text-center text-[8px] font-medium leading-tight ${
                            stage.state === 'upcoming' ? 'text-slate-300' : 'text-slate-500'
                          }`}
                        >
                          {stage.label}
                        </span>
                      </div>
                      {!isLast && (
                        <div
                          className={`mx-1 mb-4 h-0.5 flex-1 rounded ${
                            stage.state === 'done' ? 'bg-[#2563EB]' : 'bg-slate-200'
                          }`}
                        />
                      )}
                    </li>
                  );
                })}
              </ol>
            </>
          ) : (
            <p className="py-1 text-center text-[11px] text-slate-400">
              Select a cart on the map to track its journey
            </p>
          )}
        </div>

        {/* Activity feed */}
        <div className="hidden w-64 shrink-0 rounded-2xl border border-blue-100 bg-white/90 p-3 shadow-lg shadow-blue-900/5 backdrop-blur md:block">
          <p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-slate-400">
            Live activity
          </p>
          <ul className="space-y-1.5">
            {events.map((ev) => (
              <li key={ev.id} className="flex items-start gap-2 text-[10px] leading-snug">
                <span
                  className={`mt-1 h-1.5 w-1.5 shrink-0 rounded-full ${
                    ev.kind === 'exit'
                      ? 'bg-slate-300'
                      : ev.kind === 'checkout'
                        ? 'bg-violet-500'
                        : ev.kind === 'spawn'
                          ? 'bg-emerald-500'
                          : 'bg-[#2563EB]'
                  }`}
                />
                <span className="text-slate-600">{ev.text}</span>
              </li>
            ))}
            {events.length === 0 && <li className="text-[10px] text-slate-400">Waiting for activity…</li>}
          </ul>
        </div>
      </div>
    </div>
  );
}
