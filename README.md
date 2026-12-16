# SmartCart AI 2.0

AI-powered cashierless smart shopping system — a premium smart-trolley
supermarket experience with live cart, AI product recognition,
recommendations, 3D store navigation, digital checkout and QR exit passes.

## Repository layout

```
apps/
  customer-app/        Customer smart-trolley application (Phase 01+)
  admin-dashboard/     Supermarket admin dashboard (Phase 03)
  store-editor/        3D supermarket layout editor (Phase 04)
services/
  backend/             Spring Boot 3 modular monolith (Phase 05)
  ai-service/          Python FastAPI AI service (Phase 07)
packages/
  design-system/       Design tokens + Tailwind preset (Phase 01)
  types/               Shared domain types & API contracts
  ui/                  Shared shadcn-style UI primitives
  api-client/          Typed API client (Phase 02)
infrastructure/
  docker/              Container definitions (Phase 10)
  database/            Database migrations/seeds (Phase 05)
docs/                  Architecture, decisions, phase status
```

## Quick start (Phase 01 scope)

Requirements: Node.js >= 20, npm >= 10.

```bash
npm install
npm run dev:customer   # customer app → http://localhost:5173
npm run dev:admin      # admin dashboard → http://localhost:5174
npm run dev:editor     # 3D store editor → http://localhost:5175
```

Admin demo login: `admin@smartcart.demo` / `demo1234` (see the login
page for all demo roles).

Other scripts:

```bash
npm run build:customer      # production build
npm run typecheck:customer  # TypeScript check
```

## Documentation

- [Architecture & decisions](docs/ARCHITECTURE.md)
- [Phase status](docs/PHASES.md)

## Status

Phases 01–04 complete (design system, customer shopping, admin dashboard,
3D store editor + navigation) — see docs/PHASES.md for the current phase
and what is real vs. simulated.
