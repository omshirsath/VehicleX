# VSMS Backend (Modular Monolith)

Production-oriented Node.js + Express backend for the **Vehicle Service Management System (VSMS)** multi-garage SaaS platform.

## Architecture
- **Entrypoints (`ENTRY_MODE`)**: `all` (default), `api`, `realtime`, or `worker`
- **Layered Structure**: `Route -> Middleware -> Controller -> Service -> TenantScopedRepository -> Database`
- **Logical Databases**: `platform` (garages, subscriptions, users, refresh tokens, OTPs, customers, vehicles, garage-customer links, platform audit logs) and `tenant` (all operational collections isolated by `garageId`)
- **Storage Drivers (`STORAGE_DRIVER`)**: `memory` (seeded automatically for fast local dev & CI) or `mongodb` (via Mongoose dual connections)

## Quick Start

```bash
cd backend
cp .env.example .env
npm install
npm start
```

### Other Commands
```bash
npm run dev             # Watch mode
npm run worker          # Run background email outbox worker only
npm run realtime        # Run SSE realtime server mode
npm run seed            # Seed MongoDB when STORAGE_DRIVER=mongodb
npm test                # Run all unit & integration tests (14/14)
npm run test:isolation  # Run cross-tenant isolation security suite
```

## Demo Credentials (Seeded, Password: `Password123`)
- **Customer**: `rohan.k@example.in`, `meera.nair@example.in`
- **Mechanic (`garage-apex`)**: `imran@apexmotocare.in`, `vikram@apexmotocare.in`, `raju@apexmotocare.in`
- **Garage Admin (`garage-apex`)**: `suresh@apexmotocare.in`
- **Garage Admin (`garage-metro`)**: `rajesh@metroautoworks.in`
- **Super Admin**: `ops@vsmsplatform.in`

## Key Endpoints (`/api/v1`)
- `GET /health`
- `GET /api/v1/realtime/stream` (SSE live job/estimate/notification stream)
- `/api/v1/auth/*` (register, verify-otp, resend-otp, login, refresh, forgot/reset-password, accept-invite, logout, me)
- `/api/v1/platform/*` (garages, onboarding, subscription status, dashboard, audit-logs)
- `/api/v1/customers/*` & `/api/v1/vehicles/*`
- `/api/v1/bookings/me` & `/api/v1/notifications/*`
- `/api/v1/garages/:garageId/*` (`settings`, `staff`, `customers`, `services`, `bookings`, `jobs`, `parts`, `invoices` + `/pdf`, `payments` + `/reverse`, `dashboard`, `reports/monthly`, `audit-logs`, `chat`)
