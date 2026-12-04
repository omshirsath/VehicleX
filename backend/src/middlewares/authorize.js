import { ROLE_PERMISSIONS } from '../constants/roles.js';
import { ForbiddenError } from '../utils/AppError.js';
import { ERROR_CODES } from '../constants/errors.js';

export function authorize(...requiredPermissions) {
  return function authorizeMiddleware(req, _res, next) {
    const role = req.user?.role;
    const perms = ROLE_PERMISSIONS[role];
    if (!perms) {
      return next(new ForbiddenError('Unauthorized role', ERROR_CODES.FORBIDDEN));
    }
    const allowed = requiredPermissions.some((p) => perms.has(p));
    if (!allowed) {
      return next(
        new ForbiddenError(
          'You do not have permission to perform this action',
          ERROR_CODES.FORBIDDEN
        )
      );
    }
    return next();
  };
}

export function requireRoles(...roles) {
  const set = new Set(roles);
  return function requireRolesMiddleware(req, _res, next) {
    if (!req.user || !set.has(req.user.role)) {
      return next(
        new ForbiddenError(
          'You do not have permission to access this resource',
          ERROR_CODES.FORBIDDEN
        )
      );
    }
    return next();
  };
}
