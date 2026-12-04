# Security Policy

1. **Password Hashing**: `crypto.scryptSync` with per-user 16-byte random salt and timing-safe comparison (`crypto.timingSafeEqual`). Passwords and `passwordHash` are never logged or returned in API responses.
2. **Tokens & Sessions**:
   - Access JWT signed with `JWT_ACCESS_SECRET` (`15m` expiry, `{ sub, role, garageId, jti }`).
   - Refresh token: 48-byte random opaque token stored as SHA-256 hash in `refresh_tokens`, sent in `httpOnly; SameSite=Lax; Secure (prod)` cookie (`7d`). Reuse of a rotated token revokes the entire token family.
   - `jti` denylist + 30-min inactivity timeout enforced on every authenticated request (`FR-AUTH-05`, `FR-AUTH-07`).
3. **Brute-Force & Rate Limiting**:
   - Auth/OTP routes capped at `10 requests / minute / IP` (configurable, returning `429`).
   - Account lockout after `5` consecutive invalid password attempts (`15 min`) and `5` invalid OTP attempts (`15 min`).
   - Global API rate limit per IP/garage.
4. **RBAC & Object-Level Authorization (Deny-by-Default)**:
   - Every route specifies permitted roles from PRD Sec 15; `req.user.role` and `req.tenantContext.garageId` are derived exclusively from verified JWT + DB lookups, never client bodies.
   - Mechanics can only read/mutate jobs assigned to their `userId` and cannot read `purchasePrice` on parts.
   - Customers can only access their own profile, vehicles, bookings, jobs, invoices, and chat sessions.
5. **Multi-Tenant Isolation (Defense in Depth)**:
   - Middleware checks `req.params.garageId` against `req.user.garageId` (for staff) or verified customer/active-garage check.
   - `TenantScopedRepository` enforces `{ garageId }` on every query and write; mismatches return `403` and log a security audit event.
6. **Input Sanitization & Headers**:
   - Strict body schema validation, string length limits, NoSQL key sanitization (strips keys starting with `$` or containing `.`), security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Strict-Transport-Security` in prod), strict CORS origin allowlist.
7. **Secrets & Error Leakage**:
   - Secrets loaded solely from environment variables (`env.js`). Production error responses never include stack traces, DB errors, or internal paths.
