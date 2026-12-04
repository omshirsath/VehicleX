# PROJECT MEMORY

## Current State
- **Backend status**: Production-oriented Node.js/Express modular monolith implemented and verified in `backend/` (`14/14` unit & integration tests passing).
- **Current module**: All P0 modules + P1 AI Support Assistant implemented; live server smoke-tested.
- **Current implementation phase**: Phase 1 (MVP complete on backend; `zip/` frontend runs standalone with `VsmsContext` demo state).

## Completed
- `/docs` persistent AI context system (`CONTEXT.md`, `REQUIREMENTS.md`, `ARCHITECTURE.md`, `API_CONTRACT.md`, `DATABASE.md`, `DECISIONS.md`, `BUSINESS_RULES.md`, `SECURITY.md`, `ERROR_HANDLING.md`, `VALIDATION.md`, `TESTING.md`, `DEPLOYMENT.md`, `CHANGELOG.md`, `TODO.md`, `MEMORY.md`).
- Core infrastructure: `env.js`, structured `logger.js` (PII-scrubbed), dual-driver `database.js` (`memory` + `mongodb`), `redisAdapter.js` (Redis + memory fallback), `errorHandler.js`, `rateLimiter.js`, `securityHeaders.js`, `requestId.js`.
- Tenant isolation: `TenantScopedRepository` auto-injecting `garageId` on all reads/writes + `resolveTenantContext` + `requireWritableSubscription` + blocking cross-tenant test suite.
- Auth & RBAC: `scrypt` password hashing, JWT access (`15m`) + rotating `httpOnly` refresh cookie (`7d` with reuse family revocation), `jti` denylist, 5-try 15m lockouts, 30m inactivity timeout, OTP verification, staff invite/deactivation (with last-admin guard & mechanic job unassignment).
- Domain modules: Tenancy & Super Admin onboarding, Customers & Vehicles (walk-in dedup/linking, plate uniqueness, garage-scoped history), Service Catalogue, Atomic Bookings & Slots (`DEFAULT_SLOTS` aligned with frontend), Job Cards & Estimates (state machine, optimistic locking `version`, SSE `/api/v1/realtime/stream`), Parts Inventory & Stock Ledger (mechanic `purchasePrice` masking), Billing & A4 PDF (`pdfInvoice.js`), Payments & Compensating Reversals, Notifications & Outbox Worker (`outboxWorker.js`), Dashboard & Monthly CSV/JSON Reports, Append-only Audit Logs, P1 AI Support Chat (`geminiAdapter.js` + grounded FAQ/status fallback).

## In Progress
- None (all known backend requirements implemented and verified).

## Important Decisions
- `DEC-001`: Node.js ESM + Express + dual-driver (`mongodb` + `memory`) repository layer.
- `DEC-002`: Invoice discount capped at pre-tax `subtotal` per PRD `FR-BILL-03`.
- `DEC-003`: JWT (`15m`) + rotating opaque refresh cookie (`7d`) + `jti` denylist + 30m inactivity timeout.
- `DEC-004`: Pure-JS deterministic A4 PDF generator (`pdfInvoice.js`).
- `DEC-005`: `devOtpPreview` / `devInviteTokenPreview` exposed only when `NODE_ENV !== 'production'` and `EXPOSE_DEV_OTP=true`.
- `DEC-006`: SSE at `/api/v1/realtime/stream` for `<= 5s` live tracking.
- `DEC-007`: Feature-flagged P1 AI Chat (`FEATURE_AI_CHATBOT=true`) with grounded fallback.
- `DEC-008`: Standard `{ success, data, message }` / `{ success: false, message, code, errors, requestId }` envelopes.

## Important Constraints
- Currency: `INR` (2 decimals, `roundInr`); Timezone: `IST` (`Asia/Kolkata`).
- Financial records (`invoices`, `payments`, `stock_movements`, `audit_logs`) are never hard-deleted.
- No card numbers, CVV, or UPI PINs stored.
- `C:\Program Files\nodejs` requires `BypassSandbox: true` when running `node`/`npm` commands on this Windows machine.

## Known Issues
- `zip/` frontend currently uses standalone in-memory `VsmsContext` (`seedData.ts`) and has not yet been switched to live `fetch` calls against `/api/v1`.
- Local `mongod` / `redis` daemons were not started in this environment; MongoDB/Redis paths are wired via Mongoose/node-redis while automated tests run against `STORAGE_DRIVER=memory`.

## Next Actions
- Wire `zip/` frontend `VsmsContext` to `backend/` `/api/v1` endpoints if integrated UI mode is requested.
- Run `npm run seed` and smoke-test against live MongoDB + Redis in staging/docker-compose.

## Important Files
- `backend/src/app.js` / `backend/src/server.js` — Express app & `api|realtime|worker|all` entrypoint.
- `backend/src/repositories/tenantScopedRepository.js` — Strict `garageId` tenant-isolation boundary, atomic slot/sequence/invoice counters, optimistic job locking.
- `backend/src/repositories/platformRepository.js` — Indexed platform queries (`users`, `garages`, `customers`, `vehicles`, `refreshTokens`, `otpChallenges`).
- `backend/src/routes/index.js` & `backend/src/routes/garageRoutes.js` — Full `/api/v1` router with auth, tenant context, RBAC, and validation middleware.
- `backend/tests/` — Unit & integration tests (`npm test`).
