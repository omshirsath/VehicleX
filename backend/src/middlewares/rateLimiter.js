import { cacheStore } from '../integrations/redisAdapter.js';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';
import { ERROR_CODES } from '../constants/errors.js';

export function createRateLimiter({ prefix, max, windowMs, keyBuilder }) {
  return async function rateLimiterMiddleware(req, res, next) {
    try {
      const keyPart = keyBuilder ? keyBuilder(req) : req.ip || 'unknown';
      const key = `${prefix}:${keyPart}`;
      const result = await cacheStore.checkRateLimit(key, max, windowMs);
      res.setHeader('X-RateLimit-Limit', String(max));
      res.setHeader('X-RateLimit-Remaining', String(result.remaining));
      if (!result.allowed) {
        return next(
          new AppError(
            'Too many requests. Please wait before retrying.',
            429,
            ERROR_CODES.RATE_LIMITED
          )
        );
      }
      return next();
    } catch (err) {
      return next(err);
    }
  };
}

export const authRateLimiter = createRateLimiter({
  prefix: 'auth',
  max: env.authRateLimitMax,
  windowMs: env.authRateLimitWindowMs,
  keyBuilder: (req) => `${req.ip || 'ip'}:${req.path}`,
});

export const apiRateLimiter = createRateLimiter({
  prefix: 'api',
  max: env.apiRateLimitMax,
  windowMs: env.apiRateLimitWindowMs,
  keyBuilder: (req) => req.user?.garageId || req.ip || 'ip',
});
