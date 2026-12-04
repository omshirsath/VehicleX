import { ValidationError } from '../utils/AppError.js';

export function validateBody(schemaFn) {
  return function validateBodyMiddleware(req, _res, next) {
    const { errors, value } = schemaFn(req.body || {});
    if (errors.length > 0) {
      return next(new ValidationError(errors[0].message || 'Validation failed', errors));
    }
    req.validatedBody = value;
    return next();
  };
}

export function validateQuery(schemaFn) {
  return function validateQueryMiddleware(req, _res, next) {
    const { errors, value } = schemaFn(req.query || {});
    if (errors.length > 0) {
      return next(new ValidationError(errors[0].message || 'Invalid query parameters', errors));
    }
    req.validatedQuery = value;
    return next();
  };
}
