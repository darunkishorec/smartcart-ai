# Phase 00 — SmartCart `/map` Performance Audit

Date: 2026-12-16 · Scope: `apps/customer-app` `/map` route (isometric supermarket digital twin)

## Verdict

**Root cause (verified by reproduction): an infinite loop in the cart
simulation tick, not Three.js.**

`CartSimulation.updateCart()` contains a `while (remaining > 0 && cart.leg)`
loop that can fail to terminate. Once a cart's `legTraveled` lands on (or
within 1e-6 of) an interior path-vertex boundary, `segmentIndex()` keeps
returning the same segment, `segRemain` becomes `0`/negative, `step <= 0`,
and `remaining` never decreases — the `setInterval` tick callback spins
forever on the browser main thread. Chrome shows "Page Unresponsive" and
the entire tab (WebGL render loop included) freezes.

### Reproduction evidence

The simulation service was bundled with esbuild and executed under Node
with `window.setInterval/setTimeout` shimmed:

- Manual `tick(100)` calls hung permanently between tick 25 and tick 50
  (~2.5–5 s of simulated time) — matching the reported freeze shortly
  after `/map` loads.
- An isolated replica of the movement loop, driven over each live cart's
  real `leg`/`legLengths`/`legOffsets`, returned `STUCK` for **8/8 carts**,
  all at `legTraveled = 5.6569` (= `4√2`, the first interior waypoint —
  a diagonal grid step). 100% deterministic, not probabilistic.

### The bug, precisely

`packages`-side math lives in `apps/customer-app/src/services/cartSimulationService.ts`:

- `segmentIndex()` (lines ~458–464) returns the first segment where
  `legTraveled < legOffsets[i] + legLengths[i] + 1e-6`. The `+1e-6`
  epsilon means that when `legTraveled` reaches a vertex boundary exactly
  (which happens routinely: `step = segRemain` lands `legTraveled` on
  `offset + len` in floating point), the *same* segment is returned again
  instead of the next one.
- In `updateCart()` (lines ~419–455): `segDone = legTraveled - offset`
  then equals `segLen`, so `segRemain = 0`, `step = min(remaining, 0) = 0`,
  `legTraveled` and `remaining` never change → infinite loop. If FP lands
  slightly *past* the boundary, `segRemain` goes negative, `step` is
  negative, `remaining` actually *grows* — also non-terminating.
- The loop only escapes via `legTraveled >= legTotal - 1e-6`, i.e. only at
  the *final* waypoint. Every interior vertex is a hang point.

Because `tick()` runs inside `window.setInterval(..., 100)`, one stuck
cart freezes the whole page permanently — the R3F render loop, HUD, and
all input. This fully explains "Page Unresponsive" within seconds of
opening `/map`, independent of GPU/Three.js load.

## Secondary findings (real, but not the freeze)

| # | Finding | File | Severity |
|---|---------|------|----------|
| S1 | `findPath` A* uses a `Map<string, node>` open set with a **linear min-scan per pop** → O(n²) on the 128×88 grid (~11k cells). Called ~5–7× per cart in `buildFullRoute()` at spawn, plus once per `planLeg()` on every stop arrival — all synchronous on the main thread. Measured ~122 ms for the initial 8-cart spawn batch in Node; browser will be similar or worse. Causes periodic jank/hitching even after the freeze fix. | `packages/layout-engine/src/index.ts:107-177`, `cartSimulationService.ts:256-269, 289` | Medium |
| S2 | `IsometricStore` subscribes to the 4 Hz snapshot, so the **entire `<Canvas>` subtree reconciles ~4×/s** — `StoreEnvironment` re-renders ~18 `ShelfUnit`s ≈ 250–300 meshes plus all `<Html>` labels. Moderate React churn; drei `Html` components also do per-frame DOM matrix updates (~30 labels: aisle labels, POI labels, cart labels, tooltips). | `IsometricStore.tsx:27`, `StoreEnvironment.tsx`, `SmartCartMarker.tsx:146` | Low–Medium |
| S3 | Each `SmartCartMarker` uses drei `<Trail>` (per-cart trail geometry) — 12 concurrent trails. Acceptable, but adds draw calls. | `SmartCartMarker.tsx:82` | Low |
| S4 | `dpr={[1, 1.75]}` + `shadows` + 2048² shadow map on a 64×44 m scene — GPU cost is real but typical; not implicated in the main-thread freeze. | `IsometricStore.tsx:47-67` | Low |
| S5 | `components/map/StoreScene.tsx` is dead code in customer-app (no importers); it is a second, unused R3F scene. No runtime cost, but confusing. | `components/map/StoreScene.tsx` | Info |

### Checked and cleared

- Multiple animation loops: only one `useFrame` per marker + `CameraRig`; fine.
- Unthrottled live updates: snapshot publishes at 4 Hz by design; positions
  are read imperatively per frame (correct pattern).
- Memory leaks: no obvious leaks; `Trail`/geometries are R3F-managed.
- Data generation: `randomItinerary`, `rng` are cheap; `buildGrid` runs
  once (11k cells).
- Event listeners: standard R3F pointer events; no leaks found.
- Three.js draw calls / geometry creation: static env is declared
  declaratively; R3F caches geometries by args. Not the bottleneck.

## Recommended fixes (for Phase 01 — pending approval)

1. **Fix the movement loop (required).** Replace the
   `while (remaining > 0)` re-scan approach with an explicit segment cursor
   or a bounded `for` loop over `legLengths`, guaranteeing `legTraveled`
   strictly increases each iteration and `step > 0`. Minimal-risk change:
   keep the structure but (a) drop the `+1e-6` epsilon from
   `segmentIndex` (use strict `<`), and (b) when `segRemain <= 1e-9`,
   advance to the next segment instead of stepping. Add a defensive
   iteration cap as a belt-and-suspenders guard.
2. **De-jank pathfinding (recommended).** Replace the linear-scan open set
   in `findPath` with a binary heap (or precompute/cache aisle routes).
   Optionally chunk `buildFullRoute` across ticks. Keeps spawn/arrival
   spikes off the critical path.
3. **Reduce React churn (optional, low risk).** `React.memo` the
   `StoreEnvironment` subtree (props are stable: `layout` + stable-ish
   callback) so 4 Hz publishes don't reconcile ~300 meshes; consider
   lowering `Html` label count or `zIndexRange` cost. Verify visually.
4. **Do NOT** touch trolley movement visuals, live tracking, or the
   simulation's external contract (`subscribe`/`getSnapshot`/`getCart`).

## Expected impact

- Fix #1 eliminates the freeze entirely — page stays responsive
  indefinitely (verified mechanism, deterministic repro).
- Fix #2 removes residual multi-hundred-ms hitches during cart
  spawn/arrival bursts.
- Fix #3 shaves steady-state CPU; modest FPS gain on low-end devices.

## Risks

- Movement fix must preserve waypoint-following behavior exactly
  (positions, dwell timing, trail). Mitigated by keeping the same
  leg/offset math and only changing loop control flow.
- A* heap rewrite must produce identical paths (same grid, same
  neighbors, same tie-breaking ideally) to avoid changing simulated
  routes; add/keep a regression check.
- Memoizing `StoreEnvironment` requires the `onSectionClick` callback to
  be stable (currently an inline arrow — wrap in `useCallback` or
  `useStoreMapUi.getState()` selector as already partially done).

## Files inspected

- `apps/customer-app/src/services/cartSimulationService.ts` — **bug site**
- `packages/layout-engine/src/index.ts` — A* implementation
- `apps/customer-app/src/components/store-map/{IsometricStore,StoreMap,SmartCartMarker,StoreEnvironment,StoreMapControls,StoreMapStats,CartDetailsPanel,CartTrackingTimeline,StoreSectionCard,cameraRig}.tsx/ts`
- `apps/customer-app/src/data/{storeMapLayout,cartRoutes}.ts`
- `apps/customer-app/src/types/storeMap.ts`, `stores/storeMap.store.ts`, `pages/MapPage.tsx`, `App.tsx`
- `apps/customer-app/package.json` — R3F 8.18, drei 9.122, three 0.180

---

# Phase 01 — Resolution Report (2026-12-16)

## Root cause resolution

**Fixed.** `updateCart()` / `segmentIndex()` in
`apps/customer-app/src/services/cartSimulationService.ts`.

### Algorithm changes

- `segmentIndex()` now uses a **strict `<`** comparison — a boundary
  distance belongs to the *next* segment (the `+1e-6` epsilon that
  re-selected the finished segment is gone).
- The movement `while` loop now:
  - skips segments with `segRemain <= 1e-9` by advancing
    `legTraveled` to the next vertex boundary (no distance consumed,
    monotone progress guaranteed);
  - uses `remaining > 1e-9` and a defensive iteration cap
    (`legLengths.length * 2 + 4`) — every iteration provably consumes
    distance, crosses a vertex, or terminates;
  - snaps + `arriveAtStop()` when `legTraveled >= legTotal - 1e-9`,
    including a post-loop completion check so a cart can never stall
    mid-route;
  - handles degenerate legs (`legTotal <= 1e-9` or non-finite) by
    arriving immediately.
- Waypoint interpolation, heading, speed, dwell timing, trail, and
  route contracts are unchanged.

### A* optimization (`packages/layout-engine/src/index.ts`)

- Replaced the `Map` open set + linear min-scan (O(n²)) with a **binary
  min-heap** ordered by `f`, tie-broken by deeper `g`.
- Stale entries handled via `gScore` map + `closed` set; skipped on pop.
- Same grid, neighbors, costs, heuristic, and `simplifyCells` —
  path contract unchanged.
- **Path cache** in `CartSimulation` (`findPathCached`): keyed by
  start/goal grid cells; safe because the layout/grid is immutable for
  the service lifetime. Cap 512 entries.

### React/render optimizations

- `StoreEnvironment` wrapped in `React.memo`; `onSectionClick` is now a
  stable `useCallback` — the ~300-mesh static environment no longer
  reconciles on each 4 Hz cart snapshot.
- New `GatedHtml` component: distance-gulls drei `<Html>` labels with
  hysteresis (hide >130 m, show <115 m). Applied to all 10 aisle labels
  and the 3 POI labels (entrance/exit/checkout).
- `SmartCartMarker` labels moved **inside** the moving cart group — they
  previously rendered at the world origin (latent bug: all cart labels
  were stacked at the store corner). Now they follow each trolley and
  are distance-gated per-cart (hide >115 m, show <100 m).

### Cleanup

- Deleted `apps/customer-app/src/components/map/StoreScene.tsx` —
  confirmed zero importers (dead duplicate R3F scene).

## Regression tests

`apps/customer-app/src/services/cartSimulationService.test.ts` — 14 tests,
all passing (`npm run test --workspace apps/customer-app`). Covers:
exact/just-before/just-after interior boundaries, consecutive waypoints,
zero dt, huge dt crossing a whole leg, speed/heading preservation,
1200-tick hang check, all live carts advancing, journey completion.

**Verified against the old implementation**: restoring the pre-fix
service makes the boundary test hang the vitest worker *indefinitely*
(synchronous infinite loop cannot be preempted by test timeouts) —
the test cannot pass on the buggy code.

## Measurements

| Metric | Before | After |
|--------|--------|-------|
| A* single path (60 random pairs, 128×88 grid) | avg 2.05 ms, max 13.7 ms | avg 1.29 ms, max 9.8 ms |
| Path equivalence old vs new (80 pairs) | — | 79 identical, 1 valid variant, 0 mismatches |
| Simulation 30,000 ticks (50 sim-min) | hung at ~tick 25–50 | 0.3 s total, max tick 3.6 ms |
| Spawn/path CPU (164 spawn callbacks) | ~122 ms for first 8 spawns | 44.3 ms total incl. cache misses |
| Browser `/map` | Page Unresponsive | ~90 fps, max frame gap ~49 ms, no console errors |

## Files modified

- `apps/customer-app/src/services/cartSimulationService.ts` — loop fix + path cache
- `packages/layout-engine/src/index.ts` — binary-heap A*
- `apps/customer-app/src/components/store-map/IsometricStore.tsx` — stable callback
- `apps/customer-app/src/components/store-map/StoreEnvironment.tsx` — memo + GatedHtml
- `apps/customer-app/src/components/store-map/SmartCartMarker.tsx` — label fix + gating
- `apps/customer-app/src/components/store-map/GatedHtml.tsx` — **new**
- `apps/customer-app/src/services/cartSimulationService.test.ts` — **new**
- `apps/customer-app/package.json` + `package-lock.json` — vitest devDep, `test` script
- `apps/customer-app/src/components/map/StoreScene.tsx` — **deleted** (dead code)

## Remaining bottlenecks / notes

- One ~50–100 ms frame gap observed on Canvas **remount** (shader
  recompile) — one-time cost per `/map` visit, not a leak.
- drei `<Trail>` per cart and 2048² shadow map remain; acceptable at
  current scale (≤12 carts).
- Snapshot still publishes 4 Hz; now cheap because the static scene is
  memoized. HUD panels still re-render at 4 Hz (intended for live data).

**Phase 01 complete — awaiting START PHASE 02.**
