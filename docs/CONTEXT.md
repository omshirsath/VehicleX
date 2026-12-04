# Project Context

## Project Name
Vehicle Service Management System (VSMS)

## Project Purpose
Multi-garage, subscription-based SaaS platform that digitizes vehicle service bookings, check-in job cards, mechanic workflows, customer estimate approvals, spare-parts inventory, tax invoicing, manual payment recording, service history, notifications, and reporting.

## Target Users
- **Customer (`customer`)**: Vehicle owners (cars & bikes) booking slots, tracking live job progress, approving estimates, viewing invoices and service history.
- **Mechanic (`mechanic`)**: Workshop technicians viewing assigned jobs, updating status, adding findings/parts, and requesting customer estimate approval.
- **Garage Admin (`admin`)**: Workshop owners/managers overseeing bookings, job check-ins, mechanic assignment, inventory, invoicing, payments, staff, settings, and reports.
- **Super Admin (`super_admin`)**: Platform operators onboarding garages, managing subscription statuses/plans, and viewing platform health & audit logs.

## Core Modules (Modular Monolith)
1. Identity & Access (`FR-AUTH`)
2. Tenancy & Subscription (`FR-TEN`)
3. Customer & Vehicle Management (`FR-CUST`, `FR-VEH`)
4. Service Catalogue (`FR-SVC`)
5. Booking & Slots (`FR-BKG`)
6. Job Cards & Live Tracking (`FR-JOB`)
7. Spare Parts & Inventory (`FR-PART`)
8. Billing & Payments (`FR-BILL`, `FR-PAY`)
9. Service History (`FR-HIST`)
10. Notifications (`FR-NOTIF`)
11. Reporting & Dashboard (`FR-DASH`, `FR-RPT`)
12. Append-Only Audit Log (`PRD Sec 18`)
13. AI Support Assistant (`FR-CHAT`, P1 feature-flagged)

## Technology Stack
- **Frontend**: React 19 + TypeScript + Vite + Tailwind CSS v4 (in `zip/`)
- **Backend**: Node.js + Express.js (Modular Monolith with `api`, `realtime`, and `worker` entrypoints in `backend/`)
- **Database**: MongoDB (logical `platform` and `tenant` databases with `garageId` isolation; in-memory repository driver supported for local/CI tests)
- **Cache / Messaging**: Redis (rate limits, token denylist, slot locks, BullMQ queues, pub/sub; in-memory fallback for local dev/tests)
- **Realtime**: Server-Sent Events (SSE) / WebSocket + Redis pub/sub for <= 5s live job tracking

## Backend Architecture
Modular monolith with strict layered separation: `Route -> Middleware (RequestID, RateLimit, AuthN, TenantContext, AuthZ/RBAC, Validation) -> Service -> Tenant-Scoped Repository -> Database + Transactional Outbox`.

## Database
Two logical MongoDB databases:
- `platform`: `garages`, `subscriptions`, `users`, `refresh_tokens`, `otp_challenges`, `customers`, `vehicles`, `garage_customer_links`, `platform_audit_logs`
- `tenant` (every document carries `garageId`): `services`, `bookings`, `slot_counters`, `jobs`, `parts`, `stock_movements`, `invoices`, `invoice_counters`, `payments`, `notifications`, `audit_logs`, `outbox_events`, `chat_conversations`

## Authentication Strategy
- Email/mobile + password login with salted adaptive hashing (`crypto.scrypt`), 5-failure 15-minute lockout.
- Short-lived JWT access token (`15m`) with `{ sub, role, garageId, jti }` + rotating opaque refresh token (`7d`, `httpOnly` cookie, hashed in DB, reuse detection revoking family).
- Redis/store `jti` denylist for immediate logout & staff deactivation (< 1 min), plus 30-min inactivity tracking.
- Customer mobile/email OTP verification (10-min TTL, 5-attempt lockout, 60s resend cooldown).

## Authorization Strategy
- Deny-by-default RBAC permission matrix (PRD Section 15) checked in route middleware.
- Tenant isolation enforced at both middleware (`req.tenantContext`) and repository (`TenantScopedRepository` auto-injecting `garageId` on all reads/writes).
- Customers only access their own profile, vehicles, bookings, jobs, estimates, invoices, and chat sessions.

## Important Integrations
- Transactional Email provider (SMTP / pluggable adapter with console/mock fallback in dev)
- Gemini AI (`GEMINI_API_KEY`) for P1 Customer Support Assistant with rule-based FAQ fallback
- Server-side A4 PDF invoice generator (deterministic binary PDF output)

## Current Implementation Status
- Frontend prototype in `zip/` uses in-memory `VsmsContext` and `seedData.ts`.
- Production-oriented backend modular monolith is implemented and verified in `backend/` (14/14 unit & integration tests passing, cross-tenant isolation verified).

## Current Development Phase
Phase 1 (MVP: P0 core modules + P1 AI support endpoint).

## Important Constraints
- Currency: `INR` (two decimals); Timezone: `IST` (`Asia/Kolkata`); Dates stored UTC, formatted IST.
- Financial records (`invoices`, `payments`, `stock_movements`, `audit_logs`) are never hard-deleted.
- No card numbers, CVV, or UPI PINs stored.
- Single-city launch assumptions and open questions logged in `DECISIONS.md`.
