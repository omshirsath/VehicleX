# Testing Strategy

## Framework
Built-in Node.js test runner (`node --test`) + HTTP integration tests via Express app (ephemeral port / supertest-style HTTP client) running against the seeded in-memory repository driver (`STORAGE_DRIVER=memory`) for fast, deterministic CI execution without external daemon dependencies.

## Priority Test Suites
1. **Cross-Tenant Isolation Suite (Blocking Gate)**:
   - Every tenant endpoint called by Garage A Admin/Mechanic against Garage B IDs must return `403` and log an audit entry; Garage B records never appear in Garage A lists, searches, dashboards, or reports.
2. **Authentication & RBAC Matrix Tests**:
   - Customer registration -> OTP verification -> lockout after 5 bad OTPs -> login lockout after 5 bad passwords -> refresh token rotation & reuse revocation -> logout `jti` denylist -> staff deactivation invalidating session & preventing last Admin deactivation.
   - Customer blocked from Admin/Mechanic endpoints (`403`); Mechanic blocked from unassigned jobs, `purchasePrice`, discounts, invoices, and settings (`403`).
3. **Booking Concurrency & Idempotency Tests**:
   - Concurrent booking requests for the last bay slot: exactly 1 succeeds (`201`), 1 fails (`409` with alternative slots); double-submit with same `Idempotency-Key` creates only 1 booking.
4. **Job Workflow, Estimates & Inventory Integrity**:
   - Valid vs invalid `JOB_TRANSITIONS` (`422`); stale `version` optimistic lock (`409`).
   - Part line add deducts stock + writes `job_use` ledger; insufficient stock blocked without Admin override; remove line / cancel job restores stock once (`return` ledger).
   - Estimate request (`Awaiting Approval`) -> customer approval merges lines & deducts part stock -> rejection returns to `Inspection` without billing rejected items.
5. **Billing, PDF, Payments & Delivery Rule**:
   - Sequential atomic `invoiceNumber`; idempotent invoice per `jobId`; discount > subtotal rejected; immutable issued invoice + credit note cancel; A4 PDF binary validity (`%PDF-1.4`).
   - Partial/full payments recalculate `paymentStatus`; non-cash requires reference; payment > outstanding rejected; reversal creates negative compensating entry; `Delivered` blocked unless `Paid` or Admin override with reason.
6. **Reporting & Audit Verification**:
   - Dashboard and monthly report totals reconcile strictly with issued invoices and payments (excluding cancelled invoices).
