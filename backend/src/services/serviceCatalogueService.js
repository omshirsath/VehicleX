import crypto from 'node:crypto';
import { ConflictError, NotFoundError } from '../utils/AppError.js';
import { ERROR_CODES } from '../constants/errors.js';
import { ROLES } from '../constants/roles.js';
import { auditService } from './auditService.js';

export const serviceCatalogueService = {
  async listServices(repo, { role, vehicleType }) {
    const all = await repo.services.find({});
    return all.filter((s) => {
      if (role === ROLES.CUSTOMER && !s.active) return false;
      if (vehicleType && s.vehicleType !== 'both' && s.vehicleType !== vehicleType) return false;
      return true;
    });
  },

  async createService(repo, actor, data) {
    const existing = await repo.services.find({});
    const dup = existing.some(
      (s) => s.name.toLowerCase() === data.name.toLowerCase() && s.vehicleType === data.vehicleType
    );
    if (dup) {
      throw new ConflictError(
        'Duplicate service name for this vehicle type.',
        ERROR_CODES.DUPLICATE_RECORD
      );
    }
    const created = await repo.services.insert({
      id: `svc-${crypto.randomUUID().slice(0, 8)}`,
      garageId: repo.garageId,
      ...data,
    });
    await auditService.recordGarageAudit(repo, {
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action: 'Service created',
      entityType: 'ServiceType',
      entityId: created.id,
      details: `Created ${created.name} (₹${created.basePrice})`,
    });
    return created;
  },

  async updateService(repo, actor, serviceId, updates) {
    const current = await repo.services.findById(serviceId);
    if (!current) throw new NotFoundError('Service type not found');

    const updated = await repo.services.updateById(serviceId, updates);
    if (updates.basePrice !== undefined && updates.basePrice !== current.basePrice) {
      await auditService.recordGarageAudit(repo, {
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        action: 'Service price change',
        entityType: 'ServiceType',
        entityId: current.name,
        details: `₹${current.basePrice} -> ₹${updates.basePrice}`,
      });
    }
    return updated;
  },
};
