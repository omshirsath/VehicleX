import crypto from 'node:crypto';
import { platformRepository } from '../repositories/platformRepository.js';
import { TenantScopedRepository } from '../repositories/tenantScopedRepository.js';
import { ForbiddenError, NotFoundError } from '../utils/AppError.js';
import { ERROR_CODES } from '../constants/errors.js';
import { ROLES } from '../constants/roles.js';
import { READ_ONLY_SUBSCRIPTION_STATUSES } from '../constants/statuses.js';
import { formatIstDateTime } from '../utils/date.js';

export async function resolveTenantContext(req, _res, next) {
  try {
    const requestedGarageId = req.params.garageId;
    if (!requestedGarageId) {
      return next(new ForbiddenError('Garage ID is required', ERROR_CODES.TENANT_MISMATCH));
    }

    const user = req.user;
    if (!user) {
      return next(new ForbiddenError('Authentication context missing', ERROR_CODES.FORBIDDEN));
    }

    // Staff roles (admin, mechanic) are strictly bound to their token/user garageId
    if (user.role === ROLES.ADMIN || user.role === ROLES.MECHANIC) {
      if (!user.garageId || user.garageId !== requestedGarageId) {
        // Log cross-tenant attempt in user's own garage audit log (or platform audit)
        const logGarageId = user.garageId;
        if (logGarageId) {
          const ownRepo = new TenantScopedRepository(logGarageId);
          await ownRepo.auditLogs.insert({
            id: `aud-${crypto.randomUUID()}`,
            garageId: logGarageId,
            actorId: user.id,
            actorName: user.name,
            actorRole: user.role,
            action: 'Cross-tenant access attempt blocked (HTTP 403)',
            entityType: 'TenantSecurity',
            entityId: requestedGarageId,
            details: `Blocked ${user.role} (${logGarageId}) from accessing garage ${requestedGarageId} (${req.method} ${req.originalUrl})`,
            reason: 'Automatic tenant-isolation check',
            source: 'API',
            ipSummary: req.ip || '',
            timestamp: formatIstDateTime(),
            createdAtMs: Date.now(),
          });
        }
        return next(
          new ForbiddenError(
            `Cross-tenant access denied for garage ${requestedGarageId}`,
            ERROR_CODES.TENANT_MISMATCH
          )
        );
      }
    }

    const garage = await platformRepository.garages.findById(requestedGarageId);
    if (!garage) {
      return next(new NotFoundError(`Garage ${requestedGarageId} not found`));
    }

    req.tenantContext = {
      garageId: garage.id,
      garage,
      repo: new TenantScopedRepository(garage.id),
    };
    return next();
  } catch (err) {
    return next(err);
  }
}

export function requireWritableSubscription(req, _res, next) {
  const garage = req.tenantContext?.garage;
  if (!garage) return next();
  if (READ_ONLY_SUBSCRIPTION_STATUSES.has(garage.subscriptionStatus)) {
    return next(
      new ForbiddenError(
        `${garage.name} is currently ${garage.subscriptionStatus}. Write actions are blocked; read-only access remains active.`,
        ERROR_CODES.SUBSCRIPTION_SUSPENDED
      )
    );
  }
  return next();
}
