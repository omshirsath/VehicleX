# Implementation TODO

## Foundations & Architecture
- [x] Inspect PRD, Architecture PDF, and AI Studio frontend
- [x] Create `/docs` persistent AI context system
- [x] Backend project scaffold (`package.json`, `env.js`, `logger.js`, `database.js`, `app.js`, `server.js`)
- [x] Error handling, rate limiter, request ID, sanitization & security middleware
- [x] Dual-driver repository layer (MongoDB/Mongoose models + In-Memory adapter) & `TenantScopedRepository`

## Core Backend Modules (P0)
- [x] Identity & Access (`FR-AUTH-01..08`: register, OTP, login, lockout, refresh rotation, reset, staff invite/deactivate)
- [x] Tenancy & Subscription (`FR-TEN-01..06`: Super Admin onboarding, subscription status enforcement, garage settings)
- [x] Customers & Vehicles (`FR-CUST-01..05`, `FR-VEH-01..04`: walk-in dedup/linking, search, vehicles, history)
- [x] Service Catalogue (`FR-SVC-01..03, 05`)
- [x] Booking & Slots (`FR-BKG-01..07`: availability, atomic slot reservation, idempotency, reschedule, cancel, no-show)
- [x] Job Cards, Estimates & Live Tracking (`FR-JOB-01..08, 11..13`: check-in, assign, state machine, optimistic lock, estimates, SSE stream)
- [x] Spare Parts & Inventory (`FR-PART-01..07`: SKU uniqueness, ledger, job deduction/return, mechanic price masking)
- [x] Billing, Invoices, PDF & Payments (`FR-BILL-01..06`, `FR-PAY-01..04, 07`: calculation, sequential numbers, A4 PDF, payments, reversal, delivery rule)
- [x] Notifications, Outbox Worker, Dashboard, Monthly Reports & Audit Log (`FR-NOTIF-01..04`, `FR-DASH-01..02`, `FR-RPT-01..03`, `PRD Sec 18`)

## P1 / Integration & Verification
- [x] P1 AI Support Assistant (`FR-CHAT-01..05` with Gemini adapter + safe fallback)
- [x] Automated unit & integration tests (cross-tenant, auth/RBAC, booking concurrency, billing/inventory)
- [ ] Frontend API client integration (`zip/` currently uses standalone `VsmsContext` demo state; API contracts verified in sync)
