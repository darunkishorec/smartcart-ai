# Development Roadmap — Phase 00 → 08

Reconciles the controller roadmap (00–08) with the repo's existing
"rebuild track" phases in `docs/PHASES.md`. Each phase ends with an
explicit user approval gate — no automatic transitions.

| Phase | Scope | Existing base | Key deliverables |
|-------|-------|---------------|------------------|
| **00** | Audit + env verification | — | This audit; SMARTCART_ARCHITECTURE.md; DEVELOPMENT_ROADMAP.md; PHASE_PROGRESS.md |
| **01** | Continuous webcam barcode scanner | `ScanPage.tsx` ZXing pipeline (~80%) | Extract reusable `BarcodeScanner` component + service + utils; add re-arm-on-disappear, disconnect handling, optional sound, tests; verify EAN-13/8 + UPC-A |
| **02** | Product catalog + PostgreSQL | Schema, seed, `/products/barcode/{bc}` | Broaden seed catalog w/ honest demo labeling; tax category field; verify persistence + unknown-barcode errors |
| **03** | Cart + session management | Cart/session backend + frontend mirror | Server-side totals incl. tax; session recovery after refresh; quantity-on-rescan semantics; transactional validation |
| **04** | Complete customer experience | Scan/cart/nav UIs exist | End-to-end wiring: session → scan → cart → search → navigate; polish states; optional reliable recommendations only |
| **05** | Virtual trolley + 3D navigation | layout-engine A*, /navigate, TrolleyModel | Persist trolley positions to backend; verify collision-free routes; arrival → add-to-cart loop |
| **06** | Billing + checkout | Order entity/service | Checkout UI→API, simulated payment, digital receipt, tax, double-bill protection |
| **07** | Digital twin integration | /map twin, store-sim, attachExternalCart | WebSocket/STOMP broadcast, real session positions, multi-session, admin twin live data, sim/live toggle |
| **08** | E2E testing + demo | FE tests + BE ITs | Full QA matrix, FINAL_QA_REPORT, DEMO_GUIDE, DEPLOYMENT_GUIDE, KNOWN_LIMITATIONS |

## Pre-flight items surfaced by the audit (resolve inside Phase 01)

1. Backend toolchain: Java 27 on PATH, no `mvn`/`mvnw` — install JDK 21 +
   Maven wrapper or verify the IDE build path; Spring Boot 3 support for
   Java 27 is unproven.
2. Boot PostgreSQL via `services/backend/docker-compose.yml` and verify
   Flyway V1/V2 apply cleanly.
3. `JWT_SECRET` and `SMARTCART_ADMIN_PASSWORD` must come from env — never
   commit them.

## Explicitly out of scope (per spec)

- Physical trolley / Raspberry Pi / ESP32 hardware.
- Autonomous self-driving trolley — movement stays manual-push simulation.
- Real payment provider — simulation only until a provider is chosen.
- `services/ai-service` CV/recognition — stub remains until a reliable
  implementation is justified.
