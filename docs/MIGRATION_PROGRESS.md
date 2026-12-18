# Migration Progress

## Current phase

Phase 03 — Authentication and product management. Status: implemented and verified; awaiting explicit user approval before Phase 04.

## Completed phases

- Phase 01 — Repository audit and complete backend migration. Approved by user; old Spring Boot backend removed from active tree and Python skeleton created.
- Phase 02 — Python backend foundation and PostgreSQL. Approved by user; models, Alembic migration, public catalog endpoints, seed data, and tests implemented.

## Pending phases

- Phase 04 Continuous automatic barcode scanning.
- Phase 05 Automatic cart management and real-time billing.
- Phase 06 Frontend integration and intelligence.
- Phase 07 Security, performance, testing and deployment.

## User approval status

- Phase 01 approved.
- Phase 02 approved by user on 2026-12-18.
- Phase 03 approved by user on 2026-12-18 ("start Phase 03") and implemented in this run.
- Explicit approval is required after each phase before continuing.

## Files modified

### Phase 03 backend files

- `services/backend/requirements.txt` — added `argon2-cffi`, `PyJWT`, `email-validator`.
- `services/backend/app/core/security.py` — Argon2 password hashing, JWT access tokens, opaque refresh tokens with SHA-256 hashes.
- `services/backend/app/api/deps.py` — Bearer auth dependency, current-user loading, role guard.
- `services/backend/app/schemas/{auth,user,store,inventory}.py` — auth/user/store/inventory DTOs.
- `services/backend/app/schemas/{product,category}.py` — added create/update request DTOs.
- `services/backend/app/repositories/{user,store,inventory}.py` — new repositories; extended category/product repositories.
- `services/backend/app/services/{auth,user,store,inventory}.py` — new services; extended product service with admin catalog operations.
- `services/backend/app/api/v1/{auth,users,stores,admin}.py` — new routers; updated `router.py`.
- `services/backend/scripts/seed_dev.py` — seeds admin/customer demo users.
- `services/backend/app/tests/{conftest,test_auth,test_admin_catalog}.py` — auth/RBAC/catalog/inventory tests.
- `services/backend/README.md` — documented auth/admin endpoints and demo credentials.

### Runtime artifacts

- Backend running on `http://localhost:8000`.
- Customer frontend running on `http://localhost:5173` with `VITE_API_URL=http://localhost:8000/api/v1`.
- Local PostgreSQL cluster remains on `localhost:5433`.

## Tests executed

- `./.venv/Scripts/python.exe -m compileall app alembic scripts` — passed.
- `./.venv/Scripts/python.exe -m pytest app/tests -q` — **10 passed**.
- `./.venv/Scripts/python.exe scripts/seed_dev.py` — passed; demo users created.
- Manual API verification:
  - `POST /api/v1/auth/register` — 200, CUSTOMER role.
  - `POST /api/v1/auth/login` — 200 for admin/customer.
  - `GET /api/v1/users/me` — 200 with Bearer token; 401 without token.
  - `POST /api/v1/auth/refresh` — 200 with rotation; reused refresh token rejected.
  - `POST /api/v1/auth/logout` — 200.
  - `GET /api/v1/admin/products` as CUSTOMER — 403; as ADMIN — 200.
  - Admin product create/update/delete lifecycle — passed; public product returns 404 after deactivation.
  - Admin inventory create/adjust — passed; negative-stock adjustment rejected with 422.

## Known issues

- Frontend apps still use mock/simulated auth and admin data stores; wiring them to these endpoints is Phase 06 work.
- Scanner, cart, billing, WebSocket, store layout, trolley, and order endpoints remain for later phases.
- Product delete is a soft deactivation (`status=INACTIVE`), not a hard delete.
- Rate limiting is not implemented yet (planned for Phase 07).

## Next authorized action

- Stop here. Request explicit user approval before starting Phase 04 — Continuous automatic barcode scanning.
