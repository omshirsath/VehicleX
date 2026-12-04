# Error Handling Standard

## Response Envelope
All error responses return:
```json
{
  "success": false,
  "message": "Human-readable error summary",
  "code": "MACHINE_READABLE_CODE",
  "errors": [],
  "requestId": "req-uuid"
}
```

## Standard Error Codes & HTTP Statuses
- `400 Bad Request` (`BAD_REQUEST`): Malformed JSON or missing required parameters.
- `401 Unauthorized` (`UNAUTHORIZED`, `TOKEN_EXPIRED`, `SESSION_INACTIVE`): Missing/invalid/revoked JWT or expired inactivity session.
- `403 Forbidden` (`FORBIDDEN`, `TENANT_MISMATCH`, `SUBSCRIPTION_SUSPENDED`, `ACCOUNT_LOCKED`): Role lacks permission, cross-tenant attempt, suspended garage write, or locked account.
- `404 Not Found` (`NOT_FOUND`): Entity does not exist (or hidden for cross-tenant protection).
- `409 Conflict` (`CONFLICT`, `SLOT_UNAVAILABLE`, `STALE_VERSION`, `DUPLICATE_RECORD`): Concurrent slot exhaustion, optimistic lock mismatch (`version`), or duplicate SKU/plate/booking.
- `422 Unprocessable Entity` (`VALIDATION_ERROR`, `INVALID_TRANSITION`, `INSUFFICIENT_STOCK`, `BUSINESS_RULE_VIOLATION`): Invalid input fields, illegal job status transition, insufficient stock without Admin override, or unpaid delivery rule.
- `429 Too Many Requests` (`RATE_LIMITED`): Rate limit exceeded.
- `500 Internal Server Error` (`INTERNAL_ERROR`): Unexpected server failure (details logged server-side with `requestId`, sanitized message returned to client).

## Centralized Error Handling
- Domain services throw typed `AppError` subclasses (`ValidationError`, `AuthError`, `ForbiddenError`, `NotFoundError`, `ConflictError`, `BusinessRuleError`).
- Async route handlers wrap execution via `asyncHandler` and delegate to a single Express error middleware (`errorMiddleware.js`).
