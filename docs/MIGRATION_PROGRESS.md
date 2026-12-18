# Migration Progress

## Current phase

Phase 04 — Continuous automatic barcode scanning. Status: implemented and verified; awaiting explicit user approval before Phase 05.

## Completed phases

- Phase 01 — Repository audit and complete backend migration. Approved by user; old Spring Boot backend removed from active tree and Python skeleton created.
- Phase 02 — Python backend foundation and PostgreSQL. Approved by user; models, Alembic migration, public catalog endpoints, seed data, and tests implemented.
- Phase 03 — Authentication and product management. Approved by user; JWT auth, refresh tokens, RBAC guards, `/users/me`, admin product/category/inventory/user endpoints implemented.

## Pending phases

- Phase 05 Automatic cart management and real-time billing.
- Phase 06 Frontend integration and intelligence.
- Phase 07 Security, performance, testing and deployment.

## User approval status

- Phase 01 approved.
- Phase 02 approved by user on 2026-12-18.
- Phase 03 approved by user on 2026-12-18 ("start Phase 03").
- Phase 04 started after user requested GitHub push; push completed to `origin/migration/python-fastapi-phase-01` before Phase 04 implementation.
- Explicit approval is required after each phase before continuing.

## Files modified

### Phase 04 backend files

- `services/backend/app/scanner/barcode_validator.py` — EAN-13/EAN-8/UPC-A/UPC-E/Code128 payload validation and format detection.
- `services/backend/app/schemas/scan.py` — scan-event request/response DTOs.
- `services/backend/app/repositories/scan.py` — scan-event persistence/idempotency lookup.
- `services/backend/app/services/scan.py` — validation, session/trolley checks, product lookup, ScanEvent status transitions, duplicate handling.
- `services/backend/app/api/v1/scanner.py` — `POST /api/v1/scanner/events`.
- `services/backend/app/api/v1/router.py` — scanner router registration.
- `services/backend/app/tests/test_scanner.py` — scan acceptance/unknown/invalid/idempotency/repeat/Code128 tests.
- `services/backend/app/tests/conftest.py` — clears scan events per test session and keeps the seeded product barcode valid.
- `services/backend/scripts/seed_dev.py` — corrected invalid EAN-13 check digits for seeded product barcodes.

### Phase 04 frontend/api-client files

- `packages/api-client/src/types.ts` — `ScanEventRequest`, `ScanEventResponse`, `ScanEventStatus`.
- `packages/api-client/src/client.ts` — `api.scanner.submitEvent`.
- `apps/customer-app/src/services/scanner.service.ts` — posts confirmed scan events to the backend, falls back to catalog lookup when unreachable.
- `apps/customer-app/src/pages/ScanPage.tsx` — uses `scanBarcode` so scanned barcodes go through backend validation while preserving the existing UI.

## Tests executed

- `./.venv/Scripts/python.exe -m pytest app/tests -q` — **16 passed**.
- `npm run typecheck:customer` — passed.
- Dev database barcode check-digit corrections applied to seeded products.

## Known issues

- Scanner endpoint is currently public for prototype integration; session/cart authorization hardening belongs with Phase 05/07.
- Backend scan processing records `PRODUCT_FOUND`/`UNKNOWN_PRODUCT`/`INVALID_BARCODE`; automatic cart addition and WebSocket billing events are Phase 05.
- Frontend still falls back to catalog/mock lookup if the backend is unreachable.
- Rate limiting, WebSocket auth, and production deployment remain for later phases.

## Next authorized action

- Stop here. Request explicit user approval before starting Phase 05 — Automatic cart management and real-time billing.
