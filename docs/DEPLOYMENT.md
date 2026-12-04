# Deployment & Operations

## Runtime Entrypoints (`backend/`)
- `npm start` / `node src/server.js` — Starts unified modular monolith (API + Realtime SSE + in-process Worker) or individual processes via `ENTRY_MODE=api|realtime|worker|all`.
- `npm run dev` — Local development server with seeded demo data.
- `npm test` — Runs unit and integration test suites (`node --test`).

## Environment Variables (see `backend/.env.example`)
- `NODE_ENV` (`development|staging|production|test`)
- `PORT` (default `4000`)
- `ENTRY_MODE` (`all|api|realtime|worker`)
- `STORAGE_DRIVER` (`mongodb|memory`)
- `MONGODB_PLATFORM_URI`, `MONGODB_TENANT_URI`
- `REDIS_URL` (optional in local dev; required in production multi-instance)
- `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`
- `CORS_ORIGINS` (comma-separated allowed frontend origins)
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM` (optional in dev; falls back to structured log transport)
- `GEMINI_API_KEY`, `FEATURE_AI_CHATBOT`
- `EXPOSE_DEV_OTP` (`false` in production)
- `INACTIVITY_TIMEOUT_MINUTES` (default `30`), `BOOKING_RESCHEDULE_CUTOFF_HOURS` (default `2`)

## Health Checks & Monitoring
- `GET /health` returns `{ success: true, data: { status: "ok", uptimeSeconds, storage, timestamp } }`.
- Structured JSON logs include `requestId`, `method`, `path`, `status`, `latencyMs`, `garageId`, `userId` with PII scrubbed.
