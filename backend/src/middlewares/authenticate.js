import { verifyAccessJwt } from '../utils/crypto.js';
import { cacheStore } from '../integrations/redisAdapter.js';
import { platformRepository } from '../repositories/platformRepository.js';
import { env } from '../config/env.js';
import { AuthError } from '../utils/AppError.js';
import { ERROR_CODES } from '../constants/errors.js';
import { USER_STATUS } from '../constants/statuses.js';

export function authenticate({ allowQueryToken = false } = {}) {
  return async function authenticateMiddleware(req, _res, next) {
    try {
      const header = req.headers.authorization || '';
      let token = '';
      if (header.startsWith('Bearer ')) {
        token = header.slice(7).trim();
      } else if (allowQueryToken && typeof req.query.token === 'string') {
        token = req.query.token.trim();
      }

      if (!token) {
        return next(new AuthError('Authentication token is required', ERROR_CODES.UNAUTHORIZED));
      }

      const verified = verifyAccessJwt(token);
      if (!verified.valid) {
        const code =
          verified.reason === 'expired' ? ERROR_CODES.TOKEN_EXPIRED : ERROR_CODES.UNAUTHORIZED;
        return next(new AuthError('Invalid or expired access token', code));
      }

      const { payload } = verified;
      if (await cacheStore.isJtiDenylisted(payload.jti)) {
        return next(new AuthError('Session has been invalidated', ERROR_CODES.UNAUTHORIZED));
      }

      const user = await platformRepository.users.findById(payload.sub);
      if (!user || user.status === USER_STATUS.DEACTIVATED) {
        return next(new AuthError('Account is deactivated or not found', ERROR_CODES.UNAUTHORIZED));
      }

      const now = Date.now();
      const inactivityMs = env.inactivityTimeoutMinutes * 60_000;
      if (user.lastActivityAt && now - user.lastActivityAt > inactivityMs) {
        return next(
          new AuthError('Session expired due to inactivity. Please log in again.', ERROR_CODES.SESSION_INACTIVE)
        );
      }

      await platformRepository.users.updateById(user.id, { lastActivityAt: now });

      req.auth = { jti: payload.jti, exp: payload.exp };
      req.user = {
        id: user.id,
        name: user.name,
        email: user.email,
        mobile: user.mobile,
        role: user.role,
        garageId: user.garageId,
        status: user.status,
        initials: user.initials,
        customerId: user.customerId,
      };
      return next();
    } catch (err) {
      return next(err);
    }
  };
}
