# Phase Progress

## Phase 01.5 — UI modernization + onboarding (IN PROGRESS, paused)

Done so far:
- Global: `MotionConfig reducedMotion="user"`, keyed page transitions in AppShell.
- `ProductVisual` → packshot-style tile; `ProductCard` → 4:3 media, in-cart stepper, hover lift; ShopPage sticky toolbar + clear search; CartPanel totals footer; Sidebar/Header live session+customer info; ScanPage confirmation flash + wider layout.
- **Root cause of blank Home found & fixed:** `HomePage.ACTION_ICONS` lacked `/navigate` → undefined icon crashed render (pre-existing since rebuild Phase 03).
- Onboarding: `WelcomePage` (name + Indian mobile + optional trolley), `lib/validation.ts` (+tests), `stores/customer.store.ts`, `services/onboarding.service.ts` (real backend register/login via mobile-derived email + session bootstrap, fail-soft local mode), `endBackendSession()` in sessionSync, Header end-session (two-tap), customer name in header/Home.
- Verified: typecheck clean, `vite build` OK, vitest 21/21, Home renders, welcome gate verified in browser.

Pending when resumed:
- Finish interactive verification of onboarding submit → /shop (was mid-test when paused).
- Responsive pass at 1366/1440/1280/1024 + mobile.
- Write `docs/PHASE_01_5_UI_REPORT.md`, final report.
- NOTE: two stale Vite dev servers still occupy :5173/:5174 serving an outdated/broken module graph — restart or kill them; current code verified on :5175.

## Current phase: 01 — Continuous webcam barcode scanner

### Phase 00 recap (completed, approved)
- Audit + architecture + roadmap docs produced; no code changed.

### Phase 01 completed tasks
- **Pre-flight (backend toolchain + DB):**
  - Maven located via IntelliJ-bundled `maven3`; `mvn compile` passes on
    Java 27 (Lombok 1.18.48 already JDK27-ready per pom comment).
  - PostgreSQL 16 started via `services/backend/docker-compose.yml`
    (host port 5433).
  - **Fixed 3 pre-existing backend bugs** that prevented boot:
    1. `V1__init.sql`: `aisles.offset` is a PostgreSQL reserved word →
       renamed column to `aisle_offset` (+ `Aisle.java` mapping).
    2. Schema drift: `inventory.created_at` and
       `inventory_adjustments.updated_at` missing → new
       `V3__schema_drift_fixes.sql`.
    3. `OrderRepository.findWithDetails` was an invalid derived query
       (no `@Query`) → added explicit `@Query` + `@Param`.
  - Backend now boots clean: Flyway validates V1–V3, Hibernate
    `ddl-auto=validate` passes, admin bootstrap runs.
  - Verified live: `GET /actuator/health` → UP;
    `GET /api/v1/products/barcode/8901000000017` → Fuji Apples;
    unknown barcode → `NOT_FOUND` error envelope.
- **Scanner refactor (customer-app):**
  - `src/lib/barcode/formats.ts` — format detection (EAN-13/8, UPC-A/E,
    Code128/39) + check-digit validation (checksum reported, never
    rejects — seed barcodes are synthetic).
  - `src/lib/barcode/scanArbiter.ts` — pure dedupe/re-arm state machine:
    confirm-before-accept (≥2 frames + 60 ms), suppress while in view,
    re-arm after 900 ms absence.
  - `src/services/barcodeScanner.service.ts` — ZXing wrapper: start/stop,
    camera track `ended` → disconnect callback, WebAudio beep
    (live-toggleable via `setSound`), typed error classification.
  - `src/components/scanner/BarcodeScanner.tsx` — reusable viewfinder
    (video, reticle, phase overlays, start/stop, `toolbar` slot).
  - `ScanPage.tsx` — refactored onto the component; manual-entry path
    kept with its own resubmit guard; sound toggle added.
- **Tests:** `formats.test.ts` + `scanArbiter.test.ts` — 15 tests.

### Files modified / added
- `services/backend/.../V1__init.sql` (reserved-word fix)
- `services/backend/.../V3__schema_drift_fixes.sql` (new)
- `services/backend/.../layout/Aisle.java` (`aisle_offset` mapping)
- `services/backend/.../order/OrderRepository.java` (`@Query` fix)
- `apps/customer-app/src/lib/barcode/{formats,scanArbiter}{,.test}.ts` (new)
- `apps/customer-app/src/services/barcodeScanner.service.ts` (new)
- `apps/customer-app/src/components/scanner/BarcodeScanner.tsx` (new)
- `apps/customer-app/src/pages/ScanPage.tsx` (refactored)

### Tests executed
- `vitest run` (customer-app): **15/15 pass**
- `tsc --noEmit`: clean; `vite build`: success
- Backend: `mvn compile` clean; live boot + Flyway + JPA validate +
  barcode API verified against real PostgreSQL.

### Known limitations
- Real-webcam scan not yet exercised manually (needs a physical barcode
  + camera permission prompt in browser).
- Seed barcodes are synthetic EAN-13s (checksum-invalid by design);
  validation reports but doesn't reject — flagged for Phase 02.
- Backend run used dev-only env secrets; not committed anywhere.
- Backend ITs (`*IT`) not run this phase.

### Remaining / next
- **Phase 02 — Product catalog & PostgreSQL integration** (broaden seed
  catalog honestly, tax category field, verify persistence). Awaiting
  explicit approval.
