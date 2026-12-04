# System Architecture

## High-Level Topology
VSMS follows a **Modular Monolith** architecture deployed across three runtime entrypoints built from one codebase (`backend/`):
1. **API Service (`api`)**: Stateless HTTP REST `/api/v1` server (Node.js + Express).
2. **Realtime Gateway (`realtime`)**: Authenticated SSE / WebSocket event broadcaster pushing job & notification updates within <= 5s (`NFR-PERF-05`).
3. **Worker Service (`worker`)**: Asynchronous outbox relay, notification dispatcher (retries + DLQ), and scheduled/background jobs.

## Request Pipeline
Every protected API request executes this strict pipeline before any domain code runs:
```text
Client (React SPA in zip/)
   ↓
[1] Request ID & Structured Access Log (correlationId, no PII)
   ↓
[2] Rate Limiter (Auth/OTP: 10 req/min/IP; Global API throttle -> 429)
   ↓
[3] Authentication (Verify JWT access token + denylist check + inactivity check -> 401)
   ↓
[4] Tenant Context Resolution (garageId from token for staff; validated path/param + link for customer; none for super_admin)
   ↓
[5] Authorization (Deny-by-default RBAC matrix + subscription status check -> 403)
   ↓
[6] Input Validation & Sanitization (Schema check, size limits, NoSQL injection guard -> 400/422)
   ↓
[7] Domain Service (Business rules, idempotency check, optimistic lock version check)
   ↓
[8] Scoped Repository (Auto-injects garageId on every tenant DB read/write; raw handles unexported)
   ↓
[9] Database Commit + Audit Log + Transactional Outbox Event
   ↓
Async Worker / Realtime PubSub (Email/In-App Notifications, Live Job Timeline)
```

## Data & Isolation Layers
- **Platform Database (`platform`)**: `garages`, `subscriptions`, `users`, `refresh_tokens`, `otp_challenges`, `customers`, `vehicles`, `garage_customer_links`, `platform_audit_logs`.
- **Tenant Database (`tenant`)**: Shared collections where **every document requires `garageId`**: `services`, `bookings`, `slot_counters`, `jobs`, `parts`, `stock_movements`, `invoices`, `invoice_counters`, `payments`, `notifications`, `audit_logs`, `outbox_events`, `chat_conversations`.
- **Tenant-Isolation Boundary**: Domain services never call database drivers directly; they call `TenantScopedRepository` initialized with `req.tenantContext.garageId`.
- **Cache & Messaging**: Redis (or in-memory adapter in local dev/test) handles rate limits, `jti` denylist, idempotency keys, pub/sub realtime events, and notification retry queues.

## Synchronous vs Asynchronous Paths
- **Synchronous**: Auth, booking slot reservation, job check-in/status/lines/estimates, stock deductions, invoice creation, payment recording, audit insertion. Zero third-party API calls sit on these paths.
- **Asynchronous (Outbox -> Worker)**: Email dispatch (3 retries with exponential backoff + DLQ), realtime job status fan-out, AI chatbot optional LLM call.
