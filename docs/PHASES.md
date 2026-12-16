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
