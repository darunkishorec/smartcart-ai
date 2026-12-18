# SmartCart AI — Architecture

> Migration baseline. Updated during Phase 01 to reflect the Python/FastAPI
> backend migration; the prior Spring Boot implementation is preserved on the
> `backup/python-fastapi-pre-migration` branch.

## System overview

SmartCart AI is a cashierless supermarket prototype: customers activate a
virtual smart trolley, scan real product barcodes with the laptop webcam,
build a cart backed by PostgreSQL, navigate a 3D supermarket to shelf
destinations, check out with a simulated payment, and the management
digital twin shows live cart activity.

```
┌──────────────────────────┐   ┌──────────────────────────┐
│  apps/customer-app       │   │  apps/admin-dashboard    │
│  React 19 + Vite + TS    │   │  React + Vite + TS       │
│  (customer experience)   │   │  (management twin UI)    │
└───────────┬──────────────┘   └───────────┬──────────────┘
            │  REST (api-client)           │  REST (mock service)
            ▼                              ▼
┌──────────────────────────────────────────────────────────┐
│  services/backend — Python FastAPI modular monolith         │
│  auth(JWT), catalog, cart, sessions, orders, inventory,     │
│  layout, trolleys, stores, admin                             │
└───────┬──────────────────────────────┬───────────────────┘
        ▼                              ▼
 ┌──────────────┐              ┌──────────────────┐
 │ PostgreSQL16 │              │ services/ai-svc  │
 │ + Alembic    │              │ (future)         │
 └──────────────┘              └──────────────────┘

Browser-only barcode decoding (ZXing) — no image uploads.
Shared frontend packages: types, ui, design-system, api-client,
layout-engine (walkable grid + A*), store-sim (demo twin data),
mock-data (fixtures).
```

## Repository layout

```
apps/
  customer-app/     Customer app — scan, cart, product, /map twin,
                    /navigate guided trolley (React Three Fiber)
  admin-dashboard/  Management dashboard — analytics, catalog, orders,
                    trolleys, layout browser, QR verification
  store-editor/     3D store layout editor (SVG plan, port 5175)
services/
  backend/          Python FastAPI backend (services/backend/app)
  ai-service/       Reserved for future AI services
packages/
  design-system/    CSS tokens + Tailwind preset
  types/            Shared domain types & API contracts
  ui/               Shared shadcn-style primitives
  api-client/       Typed fetch client (SmartCartApi)
  mock-data/        Catalog + admin fixtures
  layout-engine/    Walkable grid rasterization, A*, shelf geometry
  store-sim/        DEMO_LAYOUT, MAP_PRODUCTS, cart simulation service
infrastructure/
  docker/           (empty — compose lives in services/backend)
  database/         (empty — Alembic lives in backend/alembic)
docs/               ARCHITECTURE, PHASES, audit + roadmap (this audit)
```

## Backend module map (`app`)

| Module          | Contents                                                        |
|-----------------|-----------------------------------------------------------------|
| `api/v1`        | FastAPI routers for auth, catalog, cart, sessions, orders, admin|
| `core`          | Settings, database engine/session, logging, exception handlers  |
| `models`        | SQLAlchemy models for users, products, inventory, sessions, etc.|
| `schemas`       | Pydantic request/response schemas                               |
| `repositories`  | Database access layer                                           |
| `services`      | Business logic services                                         |
| `scanner`       | Barcode decode/validation/scan-state helpers                    |
| `websocket`     | FastAPI WebSocket connection manager                            |
| `ai`            | Recommendation and assistant modules                            |

Database: Alembic migrations under `services/backend/alembic/versions`
will define the schema and seed data in Phase 02+. The prior Flyway SQL is
recoverable from `backup/python-fastapi-pre-migration`.

## Frontend architecture

- **State:** Zustand stores (`cart`, `session`, `guidance`,
  `storeMap`, `toast`, `ui`), TanStack Query via `api-client`.
- **API access:** `services/api.ts` singleton (`VITE_API_URL`,
  default `http://localhost:8080/api/v1`) + `sessionSync.service.ts`
  (guest auth, trolley/store resolution, session create, cart
  mirroring). Catalog/layout services are API-first with mock fallback.
- **Barcode scanning:** `pages/ScanPage.tsx` — ZXing
  `BrowserQRCodeReader.decodeFromConstraints`, continuous decode
  callback, 2.5 s same-code cooldown, manual-entry fallback, permission
  error states. Runs entirely in-browser.
- **Navigation:** `packages/layout-engine` rasterizes `StoreLayout` to a
  walkable grid; `findPath` (A*, no corner cutting) returns world
  waypoints. `guidance.store.ts` runs kinematic trolley simulation
  (1.15 m/s), turn instructions, arrival detection. `TrolleyViewport`
  renders chase-cam R3F view; `/map` shows the digital twin with
  simulated fleet + externally-attached customer cart
  (`attachExternalCart`).
- **3D:** React Three Fiber + drei; heavy chunks lazy-loaded per route.

## Data contracts

Money is integer minor units (paise) in the frontend (`priceMinor`),
`numeric(12,2)` in the backend, converted at the DTO boundary.
Coordinates: meters, origin at store corner, x→east, y→south — shared
verbatim by layout-engine, store-editor, and 3D scenes.

## Known architectural gaps (to be closed by later phases)

- No tax model: `orders.tax` is hardcoded `0`; products have no tax
  category; frontend `types` already defines `taxMinor`.
- No WebSocket/STOMP anywhere — twin updates are local simulation only.
- Product→shelf linkage exists (`product_locations`) but the customer
  catalog path uses mock `store-sim` data; backend layout API exists but
  the frontend falls back to `DEMO_LAYOUT`.
- No checkout/payment/QR flow in the customer app; order creation is
  backend-only and untested end-to-end from the UI.
- Backend unverified at runtime (needs PostgreSQL + JWT secret).
- `services/ai-service` is a README stub.
