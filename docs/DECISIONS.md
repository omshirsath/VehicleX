# Architecture Decision Log

## DEC-001
- **Decision**: Implement `backend/` in Node.js (ES Modules, `.js`) with Express.js, Mongoose models, and a dual-driver repository layer (`mongodb` + `memory` test/dev adapter).
- **Why**: Matches PRD MERN stack and Section 18 file structure (`app.js`, `server.js`, `config/*.js`), runs natively with zero build step, and allows full automated API, RBAC, concurrency, and cross-tenant integration testing even in environments without a running local `mongod` or `redis` daemon.
- **Alternatives considered**: TypeScript compilation pipeline; requiring `mongodb-memory-server` binary download (blocked in offline/sandboxed CI).
- **Impact**: Identical Mongoose schemas/indexes are maintained for production MongoDB deployment, while `STORAGE_DRIVER=memory` provides deterministic seeded local dev and integration testing.
- **Date**: 2026-12-04

## DEC-002
- **Decision**: Enforce `discountAmount <= subtotal` on invoice generation (PRD `FR-BILL-03`) rather than `discountAmount <= subtotal + taxTotal` (`VsmsContext.tsx:1351`).
- **Why**: PRD Priority of Truth overrides frontend prototype validation; discounts exceeding pre-tax subtotal violate standard billing rules.
- **Alternatives considered**: Allowing discounts up to `subtotal + taxTotal`.
- **Impact**: Invoices reject discounts greater than `subtotal` with `422 Unprocessable Entity` and `VALIDATION_ERROR`.
- **Date**: 2026-12-04

## DEC-003
- **Decision**: Use JWT Access Token (`15m`, `Authorization: Bearer`) + rotating opaque Refresh Token (`7d`, `httpOnly; SameSite=Lax` cookie) + Redis/memory `jti` denylist and 30-min inactivity tracking.
- **Why**: Directly matches Architecture p.3 and `FR-AUTH-05` / `FR-AUTH-07` (< 1 minute logout & deactivation invalidation, no localStorage refresh token exposure).
- **Alternatives considered**: Long-lived stateless JWT without denylist (fails immediate deactivation requirement).
- **Impact**: Logout and staff deactivation immediately revoke access tokens via `jti` denylist and revoke refresh token families.
- **Date**: 2026-12-04

## DEC-004
- **Decision**: Implement pure-JS deterministic A4 PDF generator (`src/utils/pdfInvoice.js`) for `GET /api/v1/garages/:garageId/invoices/:invoiceId/pdf`.
- **Why**: Satisfies `FR-BILL-05` (deterministic A4 PDF output in < 5s) with zero native/heavy dependencies (`puppeteer`/`wkhtmltopdf`) and works out of the box in containers and tests.
- **Alternatives considered**: Headless Chromium PDF rendering (heavy memory footprint); client-only `window.print()` (cannot email or stream consistent PDFs).
- **Impact**: `GET .../pdf` returns valid `application/pdf` A4 bytes reproducibly.
- **Date**: 2026-12-04

## DEC-005
- **Decision**: Never expose OTP codes in API responses in production; only emit `devOtpPreview` when `NODE_ENV !== 'production'` and `EXPOSE_DEV_OTP=true`.
- **Why**: Frontend `AuthScreen.tsx` displays a preview OTP for demo testing, but PRD/Security rules forbid returning OTPs to clients in production.
- **Alternatives considered**: Always returning OTP (insecure); never returning OTP even in local demo (breaks demo flow without SMTP).
- **Impact**: Production stays secure; local demo works seamlessly.
- **Date**: 2026-12-04

## DEC-006
- **Decision**: Support Server-Sent Events (SSE) at `GET /api/v1/realtime/stream` backed by an event bus (Redis pub/sub or in-memory EventEmitter) for `<= 5s` live job status updates (`FR-JOB-08`), alongside polling-compatible REST endpoints.
- **Why**: Architecture p.1 explicitly lists `WebSocket / SSE`, and SSE requires zero extra protocol handshake dependencies over Express HTTP while auto-reconnecting in browsers.
- **Alternatives considered**: Socket.IO / `ws` separate server.
- **Impact**: `realtime` entrypoint and `/api/v1/realtime/stream` deliver live `job.status_changed`, `estimate.requested`, and `notification.created` events scoped by `userId` and `garageId`.
- **Date**: 2026-12-04

## DEC-007
- **Decision**: Include P1 AI Support Assistant endpoints (`POST /api/v1/garages/:garageId/chat`, `POST .../chat/handover`) behind `FEATURE_AI_CHATBOT=true` flag, using Gemini API when `GEMINI_API_KEY` is configured and deterministic grounded FAQ/status fallback otherwise.
- **Why**: The AI Studio frontend (`CustomerSupportDrawer.tsx`) already includes this screen, and `.env.example` includes `GEMINI_API_KEY`. Guardrails enforce own-customer scoping and safety disclaimers (`FR-CHAT-01..05`).
- **Alternatives considered**: Omitting chat endpoints completely.
- **Impact**: Frontend integrates cleanly with graceful fallback when `GEMINI_API_KEY` is unset (`NFR-RES-02`).
- **Date**: 2026-12-04

## DEC-008
- **Decision**: Standardize all API responses as `{ success: true, data, message? }` for successes and `{ success: false, message, code, errors?, requestId }` for errors; preserve frontend domain field names (`garageId`, `jobNumber`, `invoiceNumber`, `linesSnapshot`, etc.).
- **Why**: Satisfies Section 12 (`ERROR_HANDLING.md`) and Section 22 (frontend compatibility) without requiring schema translation layers.
- **Alternatives considered**: Returning raw un-enveloped objects per endpoint.
- **Impact**: Consistent client error parsing and predictable response shapes across all routes.
- **Date**: 2026-12-04
