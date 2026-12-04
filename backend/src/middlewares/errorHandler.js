import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { ERROR_CODES } from '../constants/errors.js';
import { AppError } from '../utils/AppError.js';

export function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
    code: ERROR_CODES.NOT_FOUND,
    errors: [],
    requestId: req.requestId,
  });
}

export function errorHandler(err, req, res, _next) {
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({
      success: false,
      message: 'Malformed JSON request body',
      code: ERROR_CODES.BAD_REQUEST,
      errors: [],
      requestId: req.requestId,
    });
  }

  if (err instanceof AppError) {
    const payload = {
      success: false,
      message: err.message,
      code: err.code,
      errors: err.errors || [],
      requestId: req.requestId,
    };
    if (err.details !== undefined) {
      payload.details = err.details;
    }
    return res.status(err.statusCode).json(payload);
  }

  logger.error('Unhandled server error', {
    requestId: req.requestId,
    error: err?.message || String(err),
    stack: env.isProd ? undefined : err?.stack,
    garageId: req.tenantContext?.garageId || req.user?.garageId || null,
    userId: req.user?.id || null,
  });

  return res.status(500).json({
    success: false,
    message: env.isProd ? 'An unexpected internal error occurred' : err?.message || 'Internal error',
    code: ERROR_CODES.INTERNAL_ERROR,
    errors: [],
    requestId: req.requestId,
  });
}
