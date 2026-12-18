# Phase status

| Phase | Scope                                        | Status      |
|-------|----------------------------------------------|-------------|
| 01    | Frontend design system + customer UI foundation | ✅ Complete |
| 02    | Customer shopping functionality              | ✅ Complete |
| 03    | Admin dashboard                              | ✅ Complete |
| 04    | 3D supermarket editor + navigation           | ✅ Complete |
| 05    | Spring Boot backend + PostgreSQL             | Not started |
| 06    | Cashierless checkout, payment, QR verification | Not started |
| 07    | AI recommendations + computer vision         | Not started |
| 08    | Full integration + real-time                 | Not started |
| 09    | Testing, security, performance               | Not started |
| 10    | Deployment + documentation                   | Not started |

## Phase 04 summary

**Real:** `@smartcart/layout-engine` package — walkable-grid rasterization
of any `StoreLayout`, A* pathfinding (8-directional, no diagonal corner
cutting, collinear simplification), world↔cell mapping, product↔shelf
indexing, and shared shelf-geometry constants (`shelfPlacement`,
`SHELF_LENGTH/DEPTH/HEIGHT/STANDOFF`). Customer `/map` page: interactive
Three.js/R3F supermarket (lazy-loaded 890 kB chunk, only fetched on that
route) with orbit/zoom, clickable shelves, POI beacons, simulated trolley
marker, tap-floor trolley movement snapped to walkable cells, product
search → destination shelf highlighting → highlighted A* route with
distance, shelf inspector with quick-add-to-cart. Store editor app
(`apps/store-editor`, port 5175): SVG floor-plan editor sharing the same
coordinate system and engine — select/drag shelves along aisles, drag POIs,
add shelves/POIs, aisle + POI + layout property editing, product↔shelf
assignment with catalog search, undo/redo (50-step), localStorage draft
autosave, save + publish (version bump).

**Simulated:** trolley position (tap-to-move; no real indoor positioning
hardware — per spec), layout persistence (localStorage + fixtures; Phase
05 swaps to API), path preview in editor.

**Not in scope (later phases):** backend layout API (Phase 05), animated
trolley movement along routes, multi-layout management UI.

## Phase 01 summary

**Real:** design tokens, Tailwind preset, shared type contracts, UI
primitive components, responsive customer app shell with navigation and a
persistent cart panel (empty state), routed placeholder pages.

**Simulated/mocked:** trolley identifier display (`Trolley A-102`), store
name, session status dot — static UI placeholders only. No cart data, no
backend calls.

**Next command:** `START PHASE 05`

## Phase 03 summary

**Real:** simulated admin auth (3 roles, persisted session), grouped
sidebar navigation, dashboard analytics (stat cards, SVG revenue chart,
category mix, recent orders), full product/category/inventory management
with dialogs and stock adjustment, order management with detail view,
customer directory, trolley fleet management, store layout browser with
SVG floor-plan preview + publish toggle, QR exit verification console
implementing the real validation rules (token/expiry/single-use/payment)
against mock passes, AI insights page, settings with working light/dark
theme persistence.

**Simulated:** all backend data via `@smartcart/mock-data` fixtures and
`admin.service.ts`; auth credentials (`demo1234`); inventory mutations
are in-memory (zustand); verification log is session-local. Dark theme
tokens added to the shared design system (`.dark` scope).

**Structural change:** catalog fixtures moved to new
`@smartcart/mock-data` workspace package, shared by customer-app and
admin-dashboard.

## Phase 02 summary

**Real:** trolley activation gate (local session), product catalog with
search + category filters, product detail page with nutrition panel,
live persisted cart (merge-by-product, stock-clamped quantities,
subtotals), ZXing camera barcode scanner with manual-entry fallback,
toast feedback, checkout review page.

**Simulated:** catalog data (`src/data/catalog.ts`, 40 products / 8
categories), session activation handshake, stock counts. All reads go
through `src/services/catalog.service.ts` — an async typed layer that
Phase 05 replaces with real API calls without touching UI code.

**Not in scope (later phases):** payment/order creation/QR pass
(Phase 06), AI recognition & recommendations (Phase 07), 3D map
(Phase 04), backend persistence (Phase 05).

## Rebuild track — Digital Twin & Smart Trolley (new phase order)

| Phase | Scope                                              | Status      |
|-------|----------------------------------------------------|-------------|
| 00    | Codebase audit + architecture plan                 | Done        |
| 01    | Realistic 3D isometric supermarket digital twin    | Done        |
| 02    | Realistic 3D shopping trolley model                | Done        |
| 03    | Customer-facing immersive trolley navigation UI    | Done        |
| 04    | Cart movement, pathfinding, shared simulation      | Done        |
| 05    | Backend, database, real-time integration           | In progress |
| 06    | Testing, optimization, deployment                  | Not started |

## Rebuild Phase 01 summary

**Real:** rebuilt `StoreEnvironment.tsx` visuals in place (same
`{ layout, onSectionClick }` contract): procedural 2 m floor-tile
canvas texture, framed glass perimeter walls with header band and
entrance/exit wall openings, aisle carpet strips with edge lines,
gondola shelving (kick plate, side/back panels, shelf boards, price
rails, canopy, hanging sign) with aisle-facing orientation computed
from geometry (fixes north/south face bug), instanced product boxes
(drei `Instances`, deterministic per-product colors), detailed
self-checkout counters (conveyor, card reader, bagging platform,
queue rails), entrance/exit gates with turnstiles, basket stacks,
promo end-caps, plants. Warmer lighting in `IsometricStore`.

**Unchanged:** layout-engine, `cartSimulationService`, all HUD
components, routes, contracts.

## Rebuild Phase 02 summary

**Real:** new shared `TrolleyModel` component
(`components/store-map/TrolleyModel.tsx`) — wire basket (corner
posts, top rim, wire grid), undercarriage frame, 4 caster wheels,
angled push handle with accent grip, smart display post + emissive
status screen. `SmartCartMarker` renders it in place of the
primitive box assembly; status ring, trail, route highlight, labels
and tooltip unchanged. Reused by the customer viewport (Phase 03).

## Rebuild Phase 03 summary

**Real:** `/navigate` route — immersive customer trolley guidance.
`guidance.store.ts` engine: product-to-shelf resolution via
`productShelfIndex`+`shelfAnchor`, A* route on the shared walkable
grid, kinematic trolley tick (1.15 m/s), turn instructions, arrival
detection, POI destinations (self-checkout). `TrolleyViewport`:
chase-cam R3F canvas rendering the same `StoreEnvironment` +
`TrolleyModel`, live route polyline and pulsing destination beacon.
`GuidanceSheet` bottom panel: instruction, remaining distance,
progress, arrived-to-add-to-cart, cart strip (tap item to re-route).
Entry points: ProductPage "Navigate" button, new "Navigate" nav
item, checkout quick action. Lazy-loaded chunk like /map.

**Simulated:** trolley kinematics (local tick; Phase 05 swaps to
backend/indoor-positioning feed).

## Rebuild Phase 04 summary

**Real:** new `@smartcart/store-sim` workspace package — canonical
home of `DEMO_LAYOUT`/`MAP_PRODUCTS`, `cartRoutes`, store-map types
and `cartSimulationService` (app files are now re-export shims; the
test suite moved with it, 14/14 pass). `attachExternalCart()` lets
externally-driven carts join the twin: the customer's guided trolley
(`YOU-<trolleyId>`) is bound from `guidance.store` and mirrored into
`/map` snapshots/HUD/selection alongside the simulated fleet.
Product destinations resolve to real shelf anchors via the layout
engine; fleet carts already pathfind with the same A*.

**Simulated:** fleet itineraries, customer kinematics, layout data
(`DEMO_LAYOUT` fixture).

**Not in scope:** admin-dashboard twin embed (components still live
in customer-app; extract to a shared UI package if needed), backend
position stream (Phase 05).

## Rebuild Phase 05 summary (in progress)

**Real:** customer-app now talks to the Spring Boot backend via
`@smartcart/api-client` with per-call mock fallback:
- `services/api.ts` — SmartCartApi singleton (`VITE_API_URL`,
  default http://localhost:8080/api/v1) + session token store.
- `catalog.service.ts` — API-first for categories/products/detail/
  barcode; mocks only when the backend is unreachable or lacks an
  endpoint (SKU lookup stays mock — no backend route yet).
- `layout.service.ts` — published layout via stores+layouts endpoints,
  mock fallback.
- `sessionSync.service.ts` — guest auth (auto register/login, creds in
  localStorage), trolley/store UUID resolution (FM-001 / trolley code),
  POST /sessions, and cart mutation mirroring
  (add/update/remove → cart API → server-cart hydration into the
  zustand store). Every path fails soft to local-only mode.
- Fixed pre-existing syntax bug in api-client types.ts doc comment
  (`**/` terminated the block comment) and a pre-existing admin
  typecheck error (missing `offline` trolley status).

**Blocked pending infra:** backend runtime verification — needs
PostgreSQL (docker-compose on :5433 or local PG credentials) to boot
Flyway + JWT. Live twin positions (trolley PUT is admin-only; no
public positions feed yet) is the remaining Phase 05 sub-phase.
