import helmet from 'helmet';
import { hasDangerousKeys } from '../utils/sanitize.js';
import { BadRequestError } from '../utils/AppError.js';
import { ERROR_CODES } from '../constants/errors.js';

export const helmetMiddleware = helmet({
  contentSecurityPolicy: false,
  crossOriginResourcePolicy: { policy: 'cross-origin' },
});

export function sanitizeInputMiddleware(req, _res, next) {
  if (hasDangerousKeys(req.body) || hasDangerousKeys(req.query) || hasDangerousKeys(req.params)) {
    return next(new BadRequestError('Disallowed key characters in request payload', ERROR_CODES.BAD_REQUEST));
  }
  return next();
}
