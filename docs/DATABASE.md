# Database Design

Two logical MongoDB databases enforce structural separation between platform identity/tenancy and per-garage operational records (`VSMS_SaaS_Architecture.pdf` p.3).

## Logical DB 1: `platform`
1. **`garages`**
   - `_id` / `id` (string), `name`, `city`, `address`, `contactNumber`, `ownerName`, `subscriptionPlan` (`Starter|Growth|Enterprise`), `subscriptionStatus` (`Trial|Active|Past Due|Suspended|Archived`), `workingHours`, `baysCapacity`, `holidays[]`, `gstin`, `serviceTaxRate`, `partsTaxRate`, `invoicePrefix`, `invoiceFooter`, `upiId`, `createdAt`, `updatedAt`.
   - Index: `{ name: 1, address: 1, contactNumber: 1 }` for duplicate detection.
2. **`users`**
   - `id`, `name`, `email` (unique lowercase), `mobile` (unique normalized), `passwordHash` (`scrypt`), `role` (`customer|mechanic|admin|super_admin`), `garageId` (required for `admin|mechanic`), `status` (`Pending Verification|Active|Deactivated`), `initials`, `customerId`, `failedLoginAttempts`, `lockUntil`, `lastActivityAt`, `createdAt`.
   - Indexes: `{ email: 1 }` unique, `{ mobile: 1 }` unique, `{ garageId: 1, role: 1, status: 1 }`.
3. **`refresh_tokens`**
   - `id`, `userId`, `familyId`, `tokenHash` (SHA-256), `expiresAt`, `revokedAt`, `replacedByHash`, `createdAt`.
   - Indexes: `{ tokenHash: 1 }` unique, `{ familyId: 1 }`, `{ expiresAt: 1 }` TTL.
4. **`otp_challenges`**
   - `id`, `userId`, `channel` (`mobile|email`), `codeHash`, `attempts`, `lockUntil`, `lastSentAt`, `expiresAt`, `consumedAt`.
   - Index: `{ userId: 1, expiresAt: 1 }`.
5. **`customers`**
   - `id`, `name`, `mobile` (unique normalized), `email`, `address`, `verified`, `internalNotesByGarage` (Map), `notifyReminders`, `notifyBookingAlerts`, `anonymizedAt`, `createdAt`.
   - Indexes: `{ mobile: 1 }` unique, `{ name: 1 }`.
6. **`vehicles`**
   - `id`, `customerId`, `type` (`car|bike`), `registrationNumber` (normalized uppercase), `make`, `model`, `year`, `fuelType`, `odometer`, `isDefault`, `archived`, `lastServiceDate`, `nextServiceDueDate`.
   - Indexes: `{ customerId: 1, archived: 1 }`, partial unique `{ registrationNormalized: 1 }` where `archived: false`.
7. **`garage_customer_links`**
   - `garageId`, `customerId`, `linkedAt`, `source` (`walk_in|booking|job`).
   - Index: `{ garageId: 1, customerId: 1 }` unique.
8. **`platform_audit_logs`** (append-only)
   - `id`, `actorId`, `actorName`, `actorRole`, `action`, `entityType`, `entityId`, `details`, `reason`, `source`, `ipSummary`, `timestamp`.

## Logical DB 2: `tenant` (EVERY document carries `garageId` + leading `garageId` indexes)
1. **`services`**: `id`, `garageId`, `name`, `vehicleType`, `description`, `basePrice`, `durationMins`, `intervalDays`, `intervalKm`, `taxRate`, `active`.
   - Index: `{ garageId: 1, name: 1, vehicleType: 1 }` unique.
2. **`bookings`**: `id`, `garageId`, `bookingCode`, `customerId`, `vehicleId`, `serviceIds[]`, `date`, `slotTime`, `notes`, `source`, `status`, `cancelReason`, `idempotencyKey`, `createdAt`.
   - Indexes: `{ garageId: 1, date: 1, slotTime: 1, status: 1 }`, `{ garageId: 1, bookingCode: 1 }` unique, `{ garageId: 1, idempotencyKey: 1 }` sparse unique.
3. **`slot_counters`**: `garageId`, `date`, `slotTime`, `bookedCount`.
   - Index: `{ garageId: 1, date: 1, slotTime: 1 }` unique (atomic `$inc` concurrency guard).
4. **`jobs`**: `id`, `garageId`, `jobNumber`, `bookingId`, `customerId`, `vehicleId`, `mechanicId`, `odometer`, `fuelLevel`, `customerIssues`, `damageNotes`, `expectedDelivery`, `status`, `onHold`, `holdReason`, `cancelReason`, `lines[]`, `estimates[]`, `statusHistory[]`, `mechanicNotes`, `version`, `createdAt`, `deliveredAt`.
   - Indexes: `{ garageId: 1, status: 1, createdAt: -1 }`, `{ garageId: 1, mechanicId: 1, status: 1 }`, `{ garageId: 1, jobNumber: 1 }` unique.
5. **`parts`**: `id`, `garageId`, `sku`, `name`, `category`, `compatibleType`, `unit`, `purchasePrice`, `sellingPrice`, `stock`, `reorderLevel`, `active`.
   - Indexes: `{ garageId: 1, sku: 1 }` unique, `{ garageId: 1, name: 1 }`.
6. **`stock_movements`** (append-only): `id`, `garageId`, `partId`, `type`, `qtyDelta`, `balanceAfter`, `reason`, `jobNumber`, `actorName`, `timestamp`.
   - Index: `{ garageId: 1, partId: 1, createdAt: -1 }`.
7. **`invoices`** (immutable once issued; cancelled via status + creditNoteRef): `id`, `garageId`, `invoiceNumber`, `jobId`, `jobNumber`, `customerId`, `vehicleId`, `linesSnapshot[]`, `subtotal`, `taxTotal`, `discountAmount`, `discountReason`, `grandTotal`, `status`, `paymentStatus`, `issuedAt`, `issuedBy`, `cancelReason`, `creditNoteRef`.
   - Indexes: `{ garageId: 1, invoiceNumber: 1 }` unique, `{ garageId: 1, jobId: 1, status: 1 }`.
8. **`invoice_counters`**: `garageId`, `seq`.
   - Index: `{ garageId: 1 }` unique (atomic sequential counter).
9. **`sequence_counters`**: `garageId`, `name` (`booking|job`), `seq`.
   - Index: `{ garageId: 1, name: 1 }` unique (atomic sequential `bookingCode` and `jobNumber` counters).
10. **`payments`** (append-only; reversals insert compensating negative record): `id`, `garageId`, `invoiceId`, `invoiceNumber`, `amount`, `mode`, `reference`, `date`, `recordedBy`, `reversed`, `reversalReason`, `compensatingForId`, `idempotencyKey`.
   - Indexes: `{ garageId: 1, invoiceId: 1 }`, `{ garageId: 1, date: -1 }`.
11. **`notifications`**: `id`, `garageId`, `recipientUserId`, `title`, `body`, `channel`, `deliveryStatus`, `retryCount`, `read`, `createdAt`.
    - Index: `{ recipientUserId: 1, read: 1, createdAt: -1 }`.
12. **`audit_logs`** (append-only): `id`, `garageId`, `actorId`, `actorName`, `actorRole`, `action`, `entityType`, `entityId`, `details`, `reason`, `source`, `ipSummary`, `timestamp`.
    - Index: `{ garageId: 1, createdAt: -1 }`.
13. **`outbox_events`**: `id`, `garageId`, `eventType`, `payload`, `status` (`pending|published|failed`), `attempts`, `createdAt`.
14. **`chat_conversations`** (P1): `id`, `garageId`, `customerId`, `messages[]`, `handoffRequested`, `expiresAt`.

## Soft Deletion & Financial Preservation
- Financial records (`invoices`, `payments`, `stock_movements`, `audit_logs`) are **never hard-deleted**.
- Vehicles and services use `archived: true` / `active: false`; staff accounts use `status: 'Deactivated'`.
