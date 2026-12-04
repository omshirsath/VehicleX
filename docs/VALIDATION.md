# Input Validation Rules

All untrusted input (`body`, `query`, `params`) is validated before reaching domain services.

## Common Rules
- Strip unknown keys where strict schemas apply; sanitize NoSQL operators (`$` / `.` keys rejected).
- Trim string fields; enforce max lengths (`name` <= 120, `notes` <= 500 for bookings, `mechanicNotes` <= 1000, `reason` <= 500).
- Numbers must be finite; currency amounts rounded to 2 decimal places (`roundInr`).

## Domain Validators
- **Auth**:
  - `password`: >= 8 chars, at least 1 ASCII letter and 1 digit (`FR-AUTH-01`).
  - `email`: valid RFC email format, normalized lowercase.
  - `mobile`: 10-15 digits (allows `+91` prefix and spaces, normalized for uniqueness).
  - `otp`: exact 6 numeric digits.
- **Vehicle**:
  - `type`: `'car' | 'bike'`
  - `registrationNumber`: uppercase trimmed, matches `/^[A-Z]{2}\s?\d{1,2}\s?[A-Z]{1,3}\s?\d{4}$/`.
  - `year`: integer between `1980` and current year (`2026`).
  - `odometer`: integer >= 0.
- **Service Type**:
  - `basePrice`: >= 0 (2 decimals); `durationMins` > 0; `taxRate` 0..100 (enforced on both create and `PATCH /services/:serviceId`).
- **Customer (Walk-in)**:
  - `name`: required <= 120 chars; `mobile`: 10-15 digits; `email`: optional valid RFC email.
- **Booking**:
  - `serviceIds`: non-empty array of string IDs; `date`: `YYYY-MM-DD`; `slotTime`: non-empty string; `notes`: <= 500 chars.
- **Job / Estimate / Lines**:
  - `odometer`: finite number >= 0; `qty`: > 0; `unitPrice`: >= 0; `taxRate`: 0..100.
  - Mandatory `reason` on: job hold/cancel, stock correction, negative-stock override, odometer override, unpaid delivery override, invoice discount > 0, invoice cancel, payment reversal, subscription change.
- **Payment**:
  - `amount`: > 0; `mode`: `'Cash' | 'UPI' | 'Card Terminal' | 'Bank Transfer' | 'Online'`; `reference`: required non-empty when `mode !== 'Cash'`.
