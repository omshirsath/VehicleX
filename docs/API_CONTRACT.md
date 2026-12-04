# API Contract (`/api/v1`)

All responses use standard JSON envelope:
- Success: `{ "success": true, "data": ..., "message"?: string }`
- Error: `{ "success": false, "message": string, "code": string, "errors"?: [], "requestId": string }`

## 1. Health & Realtime
- `GET /health` — Public. Returns service health, uptime, storage driver status.
- `GET /api/v1/realtime/stream` — Auth (`Bearer` or `?token=` for SSE). Streams `job.status_changed`, `estimate.requested`, `notification.created` scoped to `userId` and `garageId`.

## 2. Authentication (`/api/v1/auth`)
- `POST /api/v1/auth/register` — Public. Body: `{ name, mobile, email, password }`. Creates `Pending Verification` customer + OTP (10m). Returns `201 { userId, customerId, expiresInSeconds, devOtpPreview? }`.
- `POST /api/v1/auth/verify-otp` — Public. Body: `{ userId, otp }`. Verifies OTP (5-attempt lock 15m), links walk-in customer if matching mobile, issues access token + refresh cookie.
- `POST /api/v1/auth/resend-otp` — Public. Body: `{ userId }`. 60s cooldown.
- `POST /api/v1/auth/login` — Public. Body: `{ identifier, password }`. 5-failure 15m lockout. Returns `200 { accessToken, user, expiresIn }` + `refreshToken` `httpOnly` cookie.
- `POST /api/v1/auth/refresh` — Cookie `refreshToken`. Rotates refresh token (reuse revokes family); returns new `accessToken`.
- `POST /api/v1/auth/forgot-password` — Public. Body: `{ identifier }`. Neutral `200` response; issues single-use 30m reset token.
- `POST /api/v1/auth/reset-password` — Public. Body: `{ token, newPassword }`. Invalidates all sessions.
- `POST /api/v1/auth/accept-invite` — Public. Body: `{ token, password }`. Activates invited staff/admin account.
- `POST /api/v1/auth/logout` — Authenticated. Denylists current `jti`, clears refresh cookie.
- `GET /api/v1/auth/me` — Authenticated. Returns current user & active garage summary.

## 3. Platform & Super Admin (`/api/v1/platform`)
- `GET /api/v1/platform/garages` — Public/Customer (active garages only) or Super Admin (all garages).
- `POST /api/v1/platform/garages` — `super_admin`. Body: `{ name, city, address, contactNumber, ownerName, ownerEmail, ownerMobile, subscriptionPlan }`. Creates garage + Trial subscription + first Admin invite. `201`.
- `PATCH /api/v1/platform/garages/:garageId/subscription` — `super_admin`. Body: `{ subscriptionPlan, subscriptionStatus, reason }`. Audited.
- `GET /api/v1/platform/dashboard` — `super_admin`. Platform-level garage counts by status, active garages, total jobs & billed invoices.
- `GET /api/v1/platform/audit-logs` — `super_admin`. Platform audit trail.

## 4. Garage Settings & Staff (`/api/v1/garages/:garageId`)
- `GET /api/v1/garages/:garageId` — `admin`, `mechanic`, or `customer` (active garage info).
- `PATCH /api/v1/garages/:garageId/settings` — `admin` (own garage). Updates `workingHours`, `baysCapacity`, `holidays`, `gstin`, `serviceTaxRate`, `partsTaxRate`, `invoicePrefix`, `invoiceFooter`, `upiId`. Audited.
- `GET /api/v1/garages/:garageId/staff` — `admin`. Lists staff in garage.
- `POST /api/v1/garages/:garageId/staff` — `admin`. Body: `{ name, email, mobile, role: 'admin' | 'mechanic' }`. Audited.
- `PATCH /api/v1/garages/:garageId/staff/:userId/status` — `admin`. Toggles `Active`/`Deactivated`; prevents deactivating last active Admin; unassigns mechanic's open jobs. Audited.

## 5. Customers & Vehicles
- `GET /api/v1/customers/me` — `customer`. Own profile.
- `PATCH /api/v1/customers/me` — `customer`. Update name, address, `notifyReminders`, `notifyBookingAlerts`.
- `GET /api/v1/vehicles` — `customer`. Own vehicles.
- `POST /api/v1/vehicles` — `customer` (or `admin` via garage check-in). Body: `{ customerId?, type, registrationNumber, make, model, year, fuelType, odometer }`.
- `PATCH /api/v1/vehicles/:vehicleId` — `customer` (own; plate change blocked if job exists) or `admin`.
- `PATCH /api/v1/vehicles/:vehicleId/default` — `customer` (own). Sets default vehicle.
- `GET /api/v1/vehicles/:vehicleId/history` — `customer` (own across garages) or `admin`/`mechanic` (with `garageId`, scoped to that garage & assigned jobs for mechanic).
- `GET /api/v1/garages/:garageId/customers` — `admin`, `mechanic`. Query: `q` (>=3 chars partial match on name, mobile, registrationNumber).
- `POST /api/v1/garages/:garageId/customers` — `admin`. Walk-in customer creation (deduplicates by mobile).
- `PATCH /api/v1/garages/:garageId/customers/:customerId` — `admin`. Edit customer details / internal notes. Audited.

## 6. Service Catalogue (`/api/v1/garages/:garageId/services`)
- `GET /api/v1/garages/:garageId/services` — All roles (Customer sees `active: true` only).
- `POST /api/v1/garages/:garageId/services` — `admin`. Create service type.
- `PATCH /api/v1/garages/:garageId/services/:serviceId` — `admin`. Update service / toggle `active`. Price changes audited.

## 7. Bookings & Slots (`/api/v1/garages/:garageId/bookings`)
- `GET /api/v1/garages/:garageId/bookings/slots?date=YYYY-MM-DD&serviceIds=...` — All roles. Returns slot availability against `baysCapacity` & `holidays`.
- `GET /api/v1/garages/:garageId/bookings` — `admin` (garage bookings) or `customer` (own bookings at garage, or `GET /api/v1/bookings/me`).
- `POST /api/v1/garages/:garageId/bookings` — `customer` (verified) or `admin`. Supports `Idempotency-Key` header. Atomic slot reservation. `201` or `409` with alternative slots.
- `PATCH /api/v1/garages/:garageId/bookings/:bookingId/reschedule` — `customer` (own, cutoff enforced) or `admin` (override reason supported).
- `POST /api/v1/garages/:garageId/bookings/:bookingId/cancel` — `customer` (own) or `admin`. Body: `{ reason }`. Idempotent.
- `POST /api/v1/garages/:garageId/bookings/:bookingId/no-show` — `admin`. Body: `{ reason? }`.

## 8. Job Cards, Estimates & Tracking (`/api/v1/garages/:garageId/jobs`)
- `GET /api/v1/garages/:garageId/jobs` — `admin` (all garage jobs), `mechanic` (assigned jobs only), `customer` (own jobs).
- `GET /api/v1/garages/:garageId/jobs/:jobId` — `admin`, assigned `mechanic`, or owning `customer`.
- `POST /api/v1/garages/:garageId/jobs/check-in` — `admin`. From `bookingId` or walk-in. Odometer check + override reason.
- `PATCH /api/v1/garages/:garageId/jobs/:jobId/assign` — `admin`. Body: `{ mechanicId }`.
- `PATCH /api/v1/garages/:garageId/jobs/:jobId/status` — `admin` or assigned `mechanic` (`Delivered` Admin-only + Paid/override check). Supports `expectedVersion` optimistic lock (`409` on mismatch).
- `PATCH /api/v1/garages/:garageId/jobs/:jobId/notes` — `admin` or assigned `mechanic`. Body: `{ notes, expectedVersion? }`.
- `POST /api/v1/garages/:garageId/jobs/:jobId/lines` — `admin` or assigned `mechanic`. Deducts part stock atomically; blocks after invoice issued.
- `DELETE /api/v1/garages/:garageId/jobs/:jobId/lines/:lineId` — `admin` or assigned `mechanic`. Restores part stock once.
- `POST /api/v1/garages/:garageId/jobs/:jobId/estimates` — `admin` or assigned `mechanic`. Moves job to `Awaiting Approval`.
- `POST /api/v1/garages/:garageId/jobs/:jobId/estimates/:estimateId/decision` — `customer` (own, `Portal`) or `admin` (`Phone`/`In-person` with `actorNameOverride`).
- `POST /api/v1/garages/:garageId/jobs/:jobId/hold` — `admin`. Body: `{ reason }`.
- `POST /api/v1/garages/:garageId/jobs/:jobId/cancel` — `admin`. Body: `{ reason }`. Restores reserved parts.

## 9. Spare Parts & Inventory (`/api/v1/garages/:garageId/parts`)
- `GET /api/v1/garages/:garageId/parts` — `admin`, `mechanic` (`purchasePrice` omitted for `mechanic`). Query: `q`, `category`, `lowStock`.
- `POST /api/v1/garages/:garageId/parts` — `admin`. Creates part + opening `receipt` stock movement.
- `POST /api/v1/garages/:garageId/parts/:partId/movements` — `admin`. Body: `{ type: 'receipt' | 'correction', qtyDelta, reason }`.
- `GET /api/v1/garages/:garageId/parts/:partId/movements` — `admin`. Ledger history.

## 10. Billing, Invoices & Payments (`/api/v1/garages/:garageId/invoices`, `/payments`)
- `GET /api/v1/garages/:garageId/invoices` — `admin` (garage) or `customer` (own).
- `POST /api/v1/garages/:garageId/invoices` — `admin`. Body: `{ jobId, discountAmount?, discountReason? }`. Idempotent per `jobId`; atomic sequential `invoiceNumber`.
- `GET /api/v1/garages/:garageId/invoices/:invoiceId` — `admin` or owning `customer`.
- `GET /api/v1/garages/:garageId/invoices/:invoiceId/pdf` — `admin` or owning `customer`. Returns `application/pdf` (A4).
- `POST /api/v1/garages/:garageId/invoices/:invoiceId/cancel` — `admin`. Body: `{ reason }`. Issues `CN-...` credit note ref; audited.
- `GET /api/v1/garages/:garageId/payments` — `admin` (supports `?ageing=true`) or `customer` (own).
- `POST /api/v1/garages/:garageId/payments` — `admin`. Body: `{ invoiceId, amount, mode, reference }`. Idempotency-Key + 10s duplicate guard.
- `POST /api/v1/garages/:garageId/payments/:paymentId/reverse` — `admin`. Body: `{ reason }`. Appends compensating negative entry.

## 11. Notifications, Dashboard, Reports, Audit & Chat
- `GET /api/v1/notifications` — Authenticated. Own notifications (`read`, `unreadCount`).
- `POST /api/v1/notifications/read-all` — Authenticated. Marks own notifications read.
- `GET /api/v1/garages/:garageId/dashboard` — `admin`. Today/7d/month revenue, pending dues, jobs by status, mechanic workload, overdue & low-stock alerts.
- `GET /api/v1/garages/:garageId/reports/monthly` — `admin`. Query: `month` (e.g., `Dec 2026` or `All Time`), `format` (`json` | `csv`).
- `GET /api/v1/garages/:garageId/audit-logs` — `admin`. Own garage append-only audit logs.
- `POST /api/v1/garages/:garageId/chat` — `customer` (P1 feature flag). Body: `{ message, sessionId? }`. Grounded FAQ + own booking/job status + safety guardrails.
- `POST /api/v1/garages/:garageId/chat/handover` — `customer`. Logs callback request.
