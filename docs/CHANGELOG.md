# Changelog

## [2026-12-04]
### Added
- Created persistent AI engineering context in `/docs` derived from PRD v0.1, SaaS Architecture v0.1, and `zip/` frontend.
- Implemented full Node.js/Express modular monolith in `/backend` (`api`, `realtime`, and `worker` modes) with `platform` + `tenant` MongoDB/in-memory repositories and strict `TenantScopedRepository` isolation.
- Implemented all P0 modules: Auth & RBAC (`scrypt`, JWT + rotating refresh cookie, `jti` denylist, 5-try lockouts, 30m inactivity), Super Admin Tenancy & Subscription guards, Customers & Vehicles, Service Catalogue, Atomic Booking & Slots, Job Cards/Estimates/SSE Live Tracking, Parts Inventory & Ledger, Billing/Invoices/A4 PDF/Payments/Reversals, Outbox Email Worker, Dashboard, Monthly Reports (JSON/CSV), and Audit Logs.
- Implemented P1 feature-flagged AI Customer Support Chat (`Gemini` adapter + grounded FAQ/status fallback & prompt-injection guardrails).
- Added unit and integration test suites (14/14 passing) covering cross-tenant isolation, RBAC, booking concurrency, inventory, invoicing, PDF binary output, and payment reversals.
- Added atomic `sequence_counters` for booking codes and job numbers (`TenantScopedRepository.nextNamedSequence`), indexed MongoDB query helpers in `platformRepository.js`, garage-link enforcement on customer/vehicle updates, pending-invite staff login guard, and request validators for service updates, vehicle updates, walk-in customers, and mandatory reasons.

### Changed
- Aligned `DEFAULT_SLOTS` in `backend/src/constants/statuses.js` with frontend `SLOTS` (`12:30 PM IST`, `05:00 PM IST`).
