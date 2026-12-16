# Architecture

## System overview

SmartCart AI 2.0 is a cashierless supermarket shopping platform. Customers
shop with a smart trolley: products are identified by barcode scan or AI
camera recognition, the cart updates live, checkout is digital, and a secure
expiring QR pass authorizes exit after verification.

```
┌────────────────────┐   ┌────────────────────┐   ┌────────────────────┐
│  customer-app      │   │  admin-dashboard   │   │  store-editor      │
│  (React/Vite)      │   │  (React/Vite)      │   │  (React/Vite + 3D) │
└─────────┬──────────┘   └─────────┬──────────┘   └─────────┬──────────┘
          │  REST + WebSocket      │  REST                  │  REST
          ▼                        ▼                        ▼
┌──────────────────────────────────────────────────────────────────┐
│  services/backend — Spring Boot 3 modular monolith              │
│  (sessions, catalog, cart, orders, payments, QR, admin, layout)  │
└───────────┬──────────────────────────────────┬───────────────────┘
            │                                  │
            ▼                                  ▼
   ┌─────────────────┐              ┌──────────────────────┐
   │  PostgreSQL     │              │  services/ai-service │
   │  + Flyway       │              │  FastAPI (CV/rec.)   │
   └─────────────────┘              └──────────────────────┘
```

## Monorepo

npm workspaces. Shared code lives in `packages/`:

| Package            | Purpose                                                        |
|--------------------|----------------------------------------------------------------|
| `@smartcart/design-system` | Design tokens (CSS vars) + Tailwind preset. Single source of truth for the hybrid Apple-minimal × premium-retail look. |
| `@smartcart/types` | Shared domain types and API contracts consumed by all apps and (mirrored in) the backend DTOs. |
| `@smartcart/ui`    | shadcn-style React primitives built on the design tokens.     |
| `@smartcart/api-client` | Typed fetch client for the backend (introduced in Phase 02). |
| `@smartcart/mock-data` | Shared fixtures (catalog + admin) until the backend exists. |
| `@smartcart/layout-engine` | Store-layout math: walkable grid, A* pathfinding, shelf↔product indexing. Shared verbatim by customer map and store editor. |

Workspace packages export TypeScript source directly; Vite transpiles it.
This keeps a single source of truth without a package build step.

## Key decisions (Phase 01)

- **npm workspaces** over pnpm/Turborepo: simplest tooling on Windows with
  zero extra binaries; can be revisited if build orchestration is needed.
- **Tailwind CSS v3 + hand-rolled shadcn-style components** in
  `@smartcart/ui` rather than adding Radix dependencies: the design is
  token-driven and the component surface is small; Radix can be introduced
  per-component later if accessibility requirements demand it.
- **CSS-variable design tokens** (`packages/design-system/tokens.css`)
  mapped through a Tailwind preset: one token source serves light/dark
  themes (admin dark mode, Phase 03) and future brand changes.
- **Zustand + TanStack Query** installed now as the mandated state/data
  stack; only UI-scoped state exists in Phase 01. Cart/session business
  logic arrives in Phase 02.
- **Customer app is light-theme only** for now; dark theme is an admin
  requirement (Phase 03). Token structure already supports `.dark` vars.
- **Rollup → `@rollup/wasm-node` alias** (root `devDependencies`): this
  Windows machine enforces an Application Control policy that blocks
  Rollup's native `.node` binary (`ERR_DLOPEN_FAILED`). The WASM build is
  API-identical and slightly slower at build time only; dev is unaffected.
  Revisit if the policy is relaxed or we move builds to CI/Linux.

## Phase 01 scope boundaries

Implemented in Phase 01: design tokens, Tailwind preset, shared types
contracts, UI primitives, customer app shell (responsive sidebar/
bottom-nav layout, persistent cart panel, routed pages).

Deliberately NOT implemented in Phase 01: cart state logic, product
catalog data, scanning, 3D map, checkout/payment, backend, AI service.

## Phase 02 additions

- **`src/services/catalog.service.ts`** — async service layer over the
  shared `@smartcart/mock-data` fixtures. This is the single seam where
  Phase 05 swaps mock calls for `@smartcart/api-client` endpoints; UI
  never imports fixtures directly.
- **Zustand + persist**: `session.store` (trolley activation),
  `cart.store` (merge-by-product lines, stock-clamped), `toast.store`.
  Session/cart persist to localStorage so refresh doesn't lose state.
- **ZXing** (`@zxing/browser`) powers real camera barcode decoding on
  `/scan`, lazy-loaded (461 kB chunk only fetched on that route).
- Cart lines store `{productId, quantity, unitPriceMinor}` snapshots;
  prices are re-validated server-side at checkout (Phase 06 rule).

## Phase 03 additions

- **`@smartcart/mock-data`** — shared fixture package (catalog + admin
  fixtures) consumed by both apps until the backend exists.
- **`apps/admin-dashboard`** — second Vite workspace on port 5174,
  reusing `@smartcart/ui`, design-system preset and `darkMode: 'class'`.
- **Dark theme** — `.dark` token overrides in `tokens.css`; admin theme
  store persists to localStorage with a pre-paint script in index.html.
- **`Dialog` primitive** added to `@smartcart/ui` (framer-motion, no
  Radix) for admin forms/details.
- Admin mutations (product edits, stock, categories, trolleys, layouts)
  live in `admin.data.store` (zustand, seeded from fixtures) — the seam
  where Phase 05 replaces them with API calls + query invalidation.

## Phase 04 additions

- **`@smartcart/layout-engine`** — single source of truth for layout
  geometry. `buildGrid` rasterizes aisles + perimeter into a 0.5 m
  walkable grid; `findPath` runs A* (8-dir, corner-cut prevention,
  waypoint simplification); `productShelfIndex`/`shelfPlacement` give
  product→shelf and shelf→world mapping used identically by the customer
  3D scene, the editor SVG canvas, and future backend route APIs.
- **Customer `/map`** — R3F + drei scene (`StoreScene`) lazy-loaded so
  Three.js (~240 kB gzip) is only fetched on the map route. World mapping:
  layout `(x, y-meters)` → scene `(x, z)`. Simulated trolley position is
  tap-to-move snapped via `nearestWalkable`; routes render as dashed
  polylines; shelves highlight on product search.
- **`apps/store-editor`** (port 5175) — 2D SVG editor (no Three.js needed
  for editing; same `StoreLayout` contract). Zustand store with 50-step
  undo/redo, drag transactions (`beginDrag`/`transientUpdate`/`endDrag`),
  localStorage draft autosave, publish bumps `version`.
- **Shared shelf convention** — a shelf "facing" a direction sits on the
  opposite side of its aisle centerline (`SHELF_STANDOFF = 2.1 m`);
  encoded once in `shelfPlacement` so editor, scene, and pathfinding
  can never disagree.

## Store Map live-tracking upgrade (post-Phase 04)

The customer `/map` route was upgraded to a simulated smart-cart digital
twin. Everything lives under `apps/customer-app/src/`:

- `services/cartSimulationService.ts` — framework-free simulation engine.
  Mutable `SimCart` objects tick on a 100 ms interval (dt-based, pausable),
  route along A* legs between section/checkout/exit stops, dwell with
  realistic activities, emit events, spawn/despawn carts. R3F markers read
  positions per animation frame; a ~4 Hz snapshot feeds HUD components via
  `useSyncExternalStore`. Swap seam for Phase 05+: replace tick/spawn
  sources with REST + WS feeds; scene and HUD are unchanged.
- `data/storeMapLayout.ts` — dedicated 64×44 m demo `StoreLayout` (9 shopping
  sections + checkout lane, 18 shelves, entrance/checkout/exit POIs) plus
  map-only demo products for personal-care/meat sections.
- `data/cartRoutes.ts` — itineraries (3–5 random sections → checkout →
  exit), seeded PRNG, stop→world-anchor resolution.
- `components/store-map/` — `IsometricStore` (R3F scene: glass perimeter,
  aisle corridors, shelved product blocks, checkout counters, gates,
  plants, section labels), `SmartCartMarker` (trolley mesh, status ring,
  movement trail, route highlight, HTML label/tooltip), HUD: `StoreMapStats`,
  `CartDetailsPanel`, `CartTrackingTimeline` (+ activity feed),
  `StoreMapControls` (zoom/reset/pause/carts-toggle/follow/filter/search),
  `StoreSectionCard`, `cameraRig` bridge for DOM→canvas camera control.
- `stores/storeMap.store.ts` — UI-only state (selection, filter, follow).
- Status colors per spec: blue shopping, green moving, orange paused,
  purple checkout, grey inactive; royal-blue `#2563EB` accent theme scoped
  to this module only.
