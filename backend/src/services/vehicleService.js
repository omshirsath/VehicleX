import crypto from 'node:crypto';
import { platformRepository } from '../repositories/platformRepository.js';
import { TenantScopedRepository } from '../repositories/tenantScopedRepository.js';
import { compactPlate, normalizePlate } from '../utils/sanitize.js';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../utils/AppError.js';
import { ERROR_CODES } from '../constants/errors.js';
import { ROLES } from '../constants/roles.js';
import { auditService } from './auditService.js';

export const vehicleService = {
  async listCustomerVehicles(customerId) {
    const vehicles = await platformRepository.vehicles.find({ customerId });
    return vehicles.filter((v) => !v.archived);
  },

  async createVehicle(actor, data) {
    const targetCustomerId =
      actor.role === ROLES.CUSTOMER ? actor.customerId : data.customerId;
    if (!targetCustomerId) {
      throw new ValidationError('customerId is required');
    }
    const customer = await platformRepository.customers.findById(targetCustomerId);
    if (!customer) throw new NotFoundError('Customer not found');

    const plate = normalizePlate(data.registrationNumber);
    const compact = compactPlate(plate);
    const duplicate = await platformRepository.findActiveVehicleByPlate(compact);
    if (duplicate) {
      throw new ConflictError(
        `Registration ${plate} is already registered on an active vehicle.`,
        ERROR_CODES.DUPLICATE_RECORD
      );
    }

    const existing = await platformRepository.vehicles.find({ customerId: targetCustomerId });
    const hasActive = existing.some((v) => !v.archived);

    const vehicle = await platformRepository.vehicles.insert({
      id: `veh-${crypto.randomUUID().slice(0, 8)}`,
      customerId: targetCustomerId,
      type: data.type,
      registrationNumber: plate,
      registrationNormalized: compact,
      make: data.make,
      model: data.model,
      year: data.year,
      fuelType: data.fuelType,
      odometer: data.odometer,
      isDefault: !hasActive,
      archived: false,
    });

    if (actor.role === ROLES.ADMIN && actor.garageId) {
      await platformRepository.linkCustomerToGarage(
        actor.garageId,
        targetCustomerId,
        'walk_in',
        new Date().toISOString().slice(0, 10)
      );
    }
    return vehicle;
  },

  async updateVehicle(actor, vehicleId, updates) {
    const vehicle = await platformRepository.vehicles.findById(vehicleId);
    if (!vehicle) throw new NotFoundError('Vehicle not found');

    if (actor.role === ROLES.CUSTOMER && vehicle.customerId !== actor.customerId) {
      throw new ForbiddenError('You can only edit your own vehicles');
    }

    if (actor.role === ROLES.ADMIN) {
      const link = await platformRepository.garageCustomerLinks.findOne({
        garageId: actor.garageId,
        customerId: vehicle.customerId,
      });
      if (!link) {
        const repo = new TenantScopedRepository(actor.garageId);
        const [hasBooking, hasJob] = await Promise.all([
          repo.bookings.findOne({ customerId: vehicle.customerId }),
          repo.jobs.findOne({ customerId: vehicle.customerId }),
        ]);
        if (!hasBooking && !hasJob) {
          throw new ForbiddenError(
            'Cannot modify vehicles for customers not linked to your garage',
            ERROR_CODES.TENANT_MISMATCH
          );
        }
      }
    }

    const patch = {};
    if (updates.registrationNumber !== undefined) {
      const nextPlate = normalizePlate(updates.registrationNumber);
      const nextCompact = compactPlate(nextPlate);
      if (nextCompact !== vehicle.registrationNormalized) {
        if (actor.role !== ROLES.ADMIN) {
          throw new ForbiddenError('Registration number changes require Garage Admin (FR-VEH-03)');
        }
        const conflict = await platformRepository.findActiveVehicleByPlate(nextCompact, vehicleId);
        if (conflict) {
          throw new ConflictError(`Registration ${nextPlate} is already in use`, ERROR_CODES.DUPLICATE_RECORD);
        }
        patch.registrationNumber = nextPlate;
        patch.registrationNormalized = nextCompact;
      }
    }

    if (typeof updates.make === 'string' && updates.make.trim()) patch.make = updates.make.trim();
    if (typeof updates.model === 'string' && updates.model.trim()) patch.model = updates.model.trim();
    if (typeof updates.odometer === 'number' && updates.odometer >= 0) patch.odometer = updates.odometer;
    if (typeof updates.archived === 'boolean') patch.archived = updates.archived;

    const updated = await platformRepository.vehicles.updateById(vehicleId, patch);

    if (actor.garageId && Object.keys(patch).length > 0) {
      const repo = new TenantScopedRepository(actor.garageId);
      await auditService.recordGarageAudit(repo, {
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        action: 'Vehicle details updated',
        entityType: 'Vehicle',
        entityId: vehicleId,
        details: `Updated fields: ${Object.keys(patch).join(', ')}`,
        reason: updates.reason,
      });
    }

    return updated;
  },

  async setDefaultVehicle(actor, vehicleId) {
    const vehicle = await platformRepository.vehicles.findById(vehicleId);
    if (!vehicle) throw new NotFoundError('Vehicle not found');
    if (actor.role === ROLES.CUSTOMER && vehicle.customerId !== actor.customerId) {
      throw new ForbiddenError('You can only manage your own vehicles');
    }
    await platformRepository.vehicles.updateMany(
      { customerId: vehicle.customerId },
      { isDefault: false }
    );
    return platformRepository.vehicles.updateById(vehicleId, { isDefault: true });
  },

  async getVehicleHistory(actor, vehicleId, garageIdQuery) {
    const vehicle = await platformRepository.vehicles.findById(vehicleId);
    if (!vehicle) throw new NotFoundError('Vehicle not found');

    if (actor.role === ROLES.CUSTOMER) {
      if (vehicle.customerId !== actor.customerId) {
        throw new ForbiddenError('You can only view service history for your own vehicles');
      }
      const garages = await platformRepository.garages.find({});
      const entries = [];
      for (const g of garages) {
        const repo = new TenantScopedRepository(g.id);
        const jobs = await repo.jobs.find({ vehicleId });
        const invoices = await repo.invoices.find({ vehicleId, status: 'Issued' });
        const invByJob = new Map(invoices.map((i) => [i.jobId, i]));
        for (const j of jobs) {
          if (j.status === 'Delivered' || j.status === 'Ready for Delivery') {
            entries.push({
              jobId: j.id,
              jobNumber: j.jobNumber,
              garageId: g.id,
              garageName: g.name,
              date: j.deliveredAt || j.createdAt,
              odometer: j.odometer,
              status: j.status,
              lines: j.lines,
              invoice: invByJob.get(j.id) || null,
            });
          }
        }
      }
      return { vehicle, history: entries };
    }

    // Staff (Admin or Mechanic) sees ONLY history at their own garage (A-04 / FR-HIST-02)
    const staffGarageId = actor.garageId;
    if (!staffGarageId || (garageIdQuery && garageIdQuery !== staffGarageId)) {
      throw new ForbiddenError('Cross-garage vehicle history access prohibited', ERROR_CODES.TENANT_MISMATCH);
    }
    const repo = new TenantScopedRepository(staffGarageId);
    let jobs = await repo.jobs.find({ vehicleId });
    if (actor.role === ROLES.MECHANIC) {
      const assigned = jobs.some((j) => j.mechanicId === actor.id);
      if (!assigned) {
        throw new ForbiddenError('Mechanics can only view history for vehicles in assigned jobs');
      }
      jobs = jobs.filter((j) => j.status === 'Delivered' || j.mechanicId === actor.id);
    }
    const invoices = await repo.invoices.find({ vehicleId, status: 'Issued' });
    const invByJob = new Map(invoices.map((i) => [i.jobId, i]));
    return {
      vehicle,
      history: jobs.map((j) => ({
        jobId: j.id,
        jobNumber: j.jobNumber,
        garageId: staffGarageId,
        date: j.deliveredAt || j.createdAt,
        odometer: j.odometer,
        status: j.status,
        lines: j.lines,
        invoice: actor.role === ROLES.ADMIN ? invByJob.get(j.id) || null : null,
      })),
    };
  },
};
