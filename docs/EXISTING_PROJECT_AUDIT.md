# Existing Project Audit — Phase 00

Audit date: 2026-12-17. Scope: entire `smartcart-ai` monorepo. No
application code was modified.

## 1. Repository & environment

- npm workspaces monorepo (`apps/*`, `packages/*`), Node v26.13.1,
  npm 11.20.0 — satisfies `engines: node >=20`.
- Java **27.0.1** on PATH; **no Maven wrapper** (`mvnw` absent) and `mvn`
  not on PATH. `services/backend/target/` exists, so it was previously
  built (likely via IDE). ⚠️ Spring Boot 3.x officially supports up to
  Java 23; Java 27 may cause build/runtime issues — needs verification
  in Phase 01+ setup, or install JDK 21 + Maven.
- Docker daemon responds (`docker ps` OK), zero containers running.
  `services/backend/docker-compose.yml` provides PostgreSQL 16-alpine
  (`smartcart`/`smartcart`, port `${SMARTCART_PG_PORT:-5432}`), named
  volume `smartcart-pgdata`, healthcheck.
- Git: last commit "Phase 04 WIP: Spring Boot backend + shared API
  client foundation". **Uncommitted work in progress** across
  customer-app (navigation, TrolleyModel, sessionSync, guidance store,
  new `packages/store-sim`) and `admin-dashboard/TrolleysPage.tsx`.
  This WIP corresponds to rebuild-track Phase 05 (backend integration)
  and must be preserved and verified, not reverted.

## 2. Frontend audit

### customer-app (`apps/customer-app`)

| Area | State | Evidence |
|------|-------|----------|
| Barcode scanner | **Exists, functional** | `pages/ScanPage.tsx` — ZXing `@zxing/browser` + `@zxing/library`, continuous decode, EAN-13/8, UPC-A/E, Code128/39, ITF, Codabar, QR; 2.5 s duplicate cooldown; manual entry fallback; permission/error UI; toast feedback. Runs fully client-side. |
| Cart | **Exists** | `stores/cart.store.ts` (zustand, persisted) — merge-by-product, stock clamp, derived totals (subtotal only; **no tax**). `CartPanel` shows items/qty/subtotal. |
| Catalog | **Exists, hybrid** | `services/catalog.service.ts` — API-first via api-client, mock fallback (`@smartcart/mock-data`). `findByBarcode` already wired. |
| Session/trolley activation | **Exists** | `ActivationPage`, `session.store.ts`, `sessionSync.service.ts` — guest auth + POST /sessions with soft fallback. |
| 3D supermarket | **Exists** | `components/store-map/*` — R3F scene, `TrolleyModel` (wire basket, casters, push handle, smart display), isometric twin, simulated fleet + `attachExternalCart` for the customer's guided trolley. |
| Navigation | **Exists** | `/navigate` route, `guidance.store.ts` (A* route, 1.15 m/s kinematic sim, turn instructions, arrival), `TrolleyViewport` chase cam, `GuidanceSheet` UI, keyboard + on-screen controls in `components/navigation/`. |
| Checkout | **Partial** | Checkout review page exists; no payment/order submission UI. |
| Tests | **Exists** | `cartSimulationService.test.ts` moved to `packages/store-sim` (14 tests per PHASES.md). No scanner tests. |

### admin-dashboard

Full management UI exists (analytics, products, orders, customers,
trolleys, layout browser, QR verification console, settings). Data layer
is `admin.service.ts` over `@smartcart/mock-data` — **no real API
integration yet**; uncommitted changes to `TrolleysPage.tsx` suggest
in-progress twin work.

### store-editor

SVG floor-plan editor sharing `layout-engine`; localStorage persistence;
product↔shelf assignment. Unchanged by audit.

## 3. Backend audit (`services/backend`)

Spring Boot 3 modular monolith, ~90 Java files. All major domains exist:

- **Auth:** JWT access+refresh, register/login/refresh endpoints,
  role model (ADMIN/STAFF/CUSTOMER), admin bootstrap runner.
- **Catalog:** Product entity has `barcode` (unique), sku, brand, price,
  `discount_price`, image_url, nutrition fields, tags jsonb. **Missing
  vs Phase 02 spec:** tax category, aisle/shelf fields on product
  (locations live in `product_locations` instead — adequate),
  per-store pricing.
- **Barcode lookup:** `GET /products/barcode/{barcode}` exists
  (`ProductController:52`).
- **Cart/session:** `shopping_sessions` ↔ `shopping_carts` ↔
  `cart_items` (unique cart+product → quantity semantics supported).
  `CartService` computes subtotal server-side; **no tax**.
- **Orders:** `OrderService` snapshots items/prices at order time,
  server-computed totals — but `tax` hardcoded `0`, `discount` `0`.
  Order creation exists; **no payment/QR endpoints** (Phase 06 scope).
- **Layout:** full `store_layouts`/`aisles`/`shelves`/
  `product_locations` schema + controllers; published-layout lookup
  used by customer `layout.service.ts`.
- **Trolleys:** registry + position fields (`position_x/y/z`, `heading`,
  `movement_status`, `position_updated_at`); position update endpoint is
  **admin-scoped** — no public/customer feed yet (Phase 07 blocker).
- **WebSocket:** **none** — no spring-websocket dependency, no STOMP
  config. Digital-twin live feed must be built.
- **Tests:** 5 integration test classes (`AbstractPostgresIT`,
  `AdminIT`, `AuthFlowIT`, `CatalogIT`, `ShoppingFlowIT`) — require a
  real PostgreSQL (Testcontainers or compose).
- **Config:** env-driven DB/JWT/CORS; `JWT_SECRET` empty by default —
  backend will not boot securely without it set.
- **Flyway:** V1 schema (complete: users/roles, stores, trolleys,
  sessions, carts, products, inventory, orders, layout, tokens) +
  V2 seed (1 store FM-001, 8 categories, **8 products**, 3 trolleys).

### Seed data caveat

V2 product barcodes (`8901000000017` … `8901000000086`) are synthetic
EAN-13-shaped values — plausible but **not verifiable real-product
mappings**. Phase 02 must either source verifiable barcodes or clearly
label these as demonstration seed data (per spec).

## 4. Gap analysis vs the Phase 00–08 roadmap

| Roadmap phase | Existing coverage | Gap |
|---------------|-------------------|-----|
| 01 Scanner | ~80% done in `ScanPage.tsx` | Not a reusable component; no re-arm-on-disappear logic, no sound, no disconnect handling, no tests; inline in page |
| 02 Catalog/PG | Schema+seed+lookup API exist | Only 8 products; no tax category; barcode realism; thin seed for demo |
| 03 Cart/session | Backend complete-ish; frontend mirrors via sessionSync | Totals lack tax; session recovery after refresh partial; quantity-on-rescan semantics need verification |
| 04 Customer UX | Largely built | Integration unverified end-to-end; search/recommendations thin |
| 05 Trolley/nav | layout-engine + /navigate + twin done | Kinematics simulated locally; positions not persisted to backend; collision is grid-based (acceptable); admin twin embed pending |
| 06 Billing | Order entity/service exist | No checkout UI→API flow, no payment sim, no receipt, no tax |
| 07 Digital twin | `/map` + store-sim + attachExternalCart | No backend position feed, no WebSocket, admin twin uses mocks |
| 08 E2E/QA | Tests exist (FE sim + BE ITs) | Nothing run against live stack yet; docs missing |

## 5. Risks

1. **Java 27 / no Maven** — backend build may fail; resolve toolchain
   first (Phase 01 pre-flight).
2. **Uncommitted WIP** — large diff in flight; verify it builds before
   building on it.
3. **Backend never verified running** — Flyway validate + JWT + PG
   connectivity unproven in this environment.
4. **Barcode seed realism** — demo barcodes must be honest.
5. **Tax model absent everywhere** — needs schema + logic + UI.
6. **Two parallel phase tracks** in `docs/PHASES.md` (original 01–10 and
   "rebuild" 00–06) — roadmap doc reconciles them.

## 6. Reusable assets (do not rebuild)

- ZXing scanner pipeline in `ScanPage.tsx`
- `layout-engine` A*/grid — production-grade, shared by 3 apps
- `TrolleyModel`, `StoreEnvironment`, `TrolleyViewport`, `GuidanceSheet`
- `cart.store`, `sessionSync.service`, `catalog.service`, `api.ts`
- Entire backend domain layer + Flyway migrations
- `packages/store-sim` twin simulation
