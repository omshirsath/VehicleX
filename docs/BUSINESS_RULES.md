# Business Rules

All business rules below are enforced on the backend. Frontend checks are UX convenience only.

- **BR-001 (Account Verification)**: Unverified customers (`Pending Verification`) cannot create bookings (`FR-AUTH-02`).
- **BR-002 (Account Lockout)**: 5 consecutive failed logins or 5 wrong OTP attempts lock the operation for 15 minutes (`FR-AUTH-02`, `FR-AUTH-03`).
- **BR-003 (Staff Management)**: Only Garage Admin can invite/deactivate `admin` or `mechanic` within their own garage; cannot deactivate the last active `admin` of a garage; deactivating a mechanic unassigns their open jobs (`FR-AUTH-06`, `FR-AUTH-07`).
- **BR-004 (Tenant Isolation)**: Every tenant record carries `garageId`. Any request targeting another garage's `garageId` or resource returns `403 Forbidden` (or `404` where appropriate) and writes a security audit event (`FR-TEN-02`).
- **BR-005 (Subscription Enforcement)**: `Suspended` and `Archived` garages block new bookings, check-ins, and mutations; read-only & export remain accessible during retention (`FR-TEN-04`, `FR-TEN-05`).
- **BR-006 (Walk-in Customer Deduplication & Linking)**: Creating a customer with an existing mobile returns the existing customer record rather than duplicating; self-registration links to a matching verified walk-in customer (`FR-CUST-01`, `FR-CUST-05`).
- **BR-007 (Vehicle Registration Uniqueness)**: Active vehicle registration numbers are unique across the platform and match the configured Indian plate pattern; customers cannot alter registration number once a job exists (`FR-VEH-01`, `FR-VEH-03`).
- **BR-008 (Service Catalogue Snapshot)**: Updating or deactivating a service affects future bookings/jobs only; existing jobs and issued invoices retain their original prices (`FR-SVC-02`).
- **BR-009 (Booking Capacity & Double Booking)**: Slot reservation is atomic against `garage.baysCapacity`; holidays block slots; same vehicle cannot have overlapping active bookings; reschedule respects cutoff (default 2h) unless Admin overrides with reason; cancellation is idempotent and blocked after check-in (`FR-BKG-01..06`).
- **BR-010 (Check-in Odometer Guard)**: Check-in odometer must be numeric and >= vehicle's last recorded odometer unless Admin provides an override reason (`FR-JOB-01`).
- **BR-011 (Job Workflow & Optimistic Locking)**: Job status transitions must obey `JOB_TRANSITIONS`; `Delivered` requires `admin` role + `Issued` invoice + `Paid` status (or Admin override reason); concurrent edits with stale `version` return `409 Conflict` (`FR-JOB-04`, `FR-JOB-05`, `FR-JOB-12`, `FR-JOB-13`, `FR-PAY-07`).
- **BR-012 (Estimate Approval Gate)**: Mechanic or Admin can request an estimate (`Awaiting Approval`). Only approved estimate items are merged into billable job lines; rejected estimates return job to `Inspection` for Admin review; phone/in-person approvals by Admin are audited (`FR-JOB-06`).
- **BR-013 (Stock Reservation & Ledger)**: Adding a part line to a job atomically deducts `stock` and writes a `job_use` ledger entry; removing a line or cancelling a job restores stock once (`return` entry); insufficient stock blocks non-Admin and requires Admin override reason + sets `Awaiting Parts` (`FR-PART-02..04`).
- **BR-014 (Mechanic Price Masking)**: `purchasePrice` is stripped from all part responses for `mechanic` role (`FR-PART-07`).
- **BR-015 (Invoice Calculation & Immutability)**: Invoices require >= 1 approved line and zero pending (`Sent`) estimates; sequential per-garage `invoiceNumber` is atomic; invoice generation is idempotent per `jobId`; discount requires `admin` + reason and cannot exceed `subtotal`; issued invoices are immutable and corrected only via cancellation + credit note (`FR-BILL-01..04`).
- **BR-016 (Payments & Reversal)**: Payment amount > 0 and <= outstanding balance; non-cash modes require `reference`; payment status auto-recalculates (`Unpaid` / `Partially Paid` / `Paid`); reversals append a negative compensating entry with mandatory reason (`FR-PAY-01..04`).
- **BR-017 (Audit Immutability)**: All sensitive actions (PRD Sec 18) append to `audit_logs` / `platform_audit_logs`; entries cannot be modified or deleted by any role.
- **BR-018 (Resilient Notifications)**: Notification failures retry up to 3 times with backoff and never roll back the originating business transaction (`FR-NOTIF-04`).
