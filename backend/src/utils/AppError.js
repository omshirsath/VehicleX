import { ERROR_CODES } from '../constants/errors.js';

export class AppError extends Error {
  constructor(message, statusCode = 500, code = ERROR_CODES.INTERNAL_ERROR, errors = [], details = undefined) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.code = code;
    this.errors = errors;
    this.details = details;
    this.isOperational = true;
  }
}

export class BadRequestError extends AppError {
  constructor(message = 'Bad request', code = ERROR_CODES.BAD_REQUEST, errors = []) {
    super(message, 400, code, errors);
  }
}

export class ValidationError extends AppError {
  constructor(message = 'Validation failed', errors = [], code = ERROR_CODES.VALIDATION_ERROR) {
    super(message, 422, code, errors);
  }
}

export class AuthError extends AppError {
  constructor(message = 'Authentication required', code = ERROR_CODES.UNAUTHORIZED) {
    super(message, 401, code);
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'Access denied', code = ERROR_CODES.FORBIDDEN) {
    super(message, 403, code);
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'Resource not found', code = ERROR_CODES.NOT_FOUND) {
    super(message, 404, code);
  }
}

export class ConflictError extends AppError {
  constructor(message = 'Conflict', code = ERROR_CODES.CONFLICT, details = undefined) {
    super(message, 409, code, [], details);
  }
}

export class BusinessRuleError extends AppError {
  constructor(message = 'Business rule violation', code = ERROR_CODES.BUSINESS_RULE_VIOLATION, details = undefined) {
    super(message, 422, code, [], details);
  }
}
