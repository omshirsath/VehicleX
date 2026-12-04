import crypto from 'node:crypto';
import { platformRepository } from '../repositories/platformRepository.js';
import { formatIstDate } from '../utils/date.js';
import { normalizeMobile } from '../utils/sanitize.js';
import { ForbiddenError, NotFoundError, ValidationError } from '../utils/AppError.js';
import { ERROR_CODES } from '../constants/errors.js';
import { auditService } from './auditService.js';

export const customerService = {
  async getOwnProfile(user) {
    if (!user.customerId) throw new NotFoundError('Customer profile not found');
    const customer = await platformRepository.customers.findById(user.customerId);
    if (!customer) throw new NotFoundError('Customer profile not found');
    return customer;
  },

  async updateOwnProfile(user, updates) {
    if (!user.customerId) throw new NotFoundError('Customer profile not found');
    const allowed = {};
    if (typeof updates.name === 'string' && updates.name.trim()) allowed.name = updates.name.trim().slice(0, 120);
    if (typeof updates.address === 'string') allowed.address = updates.address.trim().slice(0, 250);
    if (typeof updates.notifyReminders === 'boolean') allowed.notifyReminders = updates.notifyReminders;
    if (typeof updates.notifyBookingAlerts === 'boolean') {
      allowed.notifyBookingAlerts = updates.notifyBookingAlerts;
    }
    const updated = await platformRepository.customers.updateById(user.customerId, allowed);
    if (allowed.name) {
      await platformRepository.users.updateById(user.id, { name: allowed.name });
    }
    return updated;
  },

  async searchGarageCustomers(repo, q = '') {
    const term = String(q || '').trim().toLowerCase();
    const links = await platformRepository.garageCustomerLinks.find({ garageId: repo.garageId });
    const linkedIds = new Set(links.map((l) => l.customerId));

    // Also include any customer with a booking or job at this garage
    const [bookings, jobs] = await Promise.all([repo.bookings.find({}), repo.jobs.find({})]);
    for (const b of bookings) linkedIds.add(b.customerId);
    for (const j of jobs) linkedIds.add(j.customerId);

    const garageCustomers = await platformRepository.searchCustomersByIds([...linkedIds]);
    if (!term) return garageCustomers;
    if (term.length < 3) {
      throw new ValidationError('Search query must be at least 3 characters (FR-CUST-02)');
    }

    const allVehicles = await platformRepository.findVehiclesByCustomerIds([...linkedIds]);
    const vehiclesByCustomer = new Map();
    for (const v of allVehicles) {
      if (!vehiclesByCustomer.has(v.customerId)) vehiclesByCustomer.set(v.customerId, []);
      vehiclesByCustomer.get(v.customerId).push(v);
    }

    const compactTerm = term.replace(/\s+/g, '');
    return garageCustomers.filter((c) => {
      if (c.name.toLowerCase().includes(term)) return true;
      if (c.mobileNormalized.includes(compactTerm)) return true;
      const custVehicles = vehiclesByCustomer.get(c.id) || [];
      return custVehicles.some(
        (v) =>
          v.registrationNumber.toLowerCase().includes(term) ||
          v.registrationNormalized.toLowerCase().includes(compactTerm)
      );
    });
  },

  async createWalkInCustomer(repo, actor, { name, mobile, email = '', address = '' }) {
    if (!name || !name.trim() || !mobile || !mobile.trim()) {
      throw new ValidationError('Customer name and mobile are required');
    }
    const mobileNorm = normalizeMobile(mobile);
    const existing = await platformRepository.customers.findOne({ mobileNormalized: mobileNorm });
    if (existing) {
      await platformRepository.linkCustomerToGarage(repo.garageId, existing.id, 'walk_in', formatIstDate());
      return { deduplicated: true, customer: existing };
    }

    const created = await platformRepository.customers.insert({
      id: `cust-${crypto.randomUUID().slice(0, 8)}`,
      name: name.trim().slice(0, 120),
      mobile: mobile.trim(),
      mobileNormalized: mobileNorm,
      email: String(email || '').trim().toLowerCase(),
      address: String(address || '').trim() || 'Pune',
      verified: false,
      internalNotesByGarage: {},
      notifyReminders: true,
      notifyBookingAlerts: true,
      createdAt: formatIstDate(),
    });

    await platformRepository.linkCustomerToGarage(repo.garageId, created.id, 'walk_in', formatIstDate());
    await auditService.recordGarageAudit(repo, {
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action: 'Walk-in customer created',
      entityType: 'Customer',
      entityId: created.id,
      details: `Created walk-in customer ${created.name} (${created.mobile})`,
    });

    return { deduplicated: false, customer: created };
  },

  async updateGarageCustomer(repo, actor, customerId, updates) {
    const existing = await platformRepository.customers.findById(customerId);
    if (!existing) throw new NotFoundError('Customer not found');

    const link = await platformRepository.garageCustomerLinks.findOne({
      garageId: repo.garageId,
      customerId,
    });
    if (!link) {
      const [hasBooking, hasJob] = await Promise.all([
        repo.bookings.findOne({ customerId }),
        repo.jobs.findOne({ customerId }),
      ]);
      if (!hasBooking && !hasJob) {
        throw new ForbiddenError(
          'Customer is not linked to this garage',
          ERROR_CODES.TENANT_MISMATCH
        );
      }
    }

    const patch = {};
    if (typeof updates.name === 'string' && updates.name.trim()) patch.name = updates.name.trim().slice(0, 120);
    if (typeof updates.email === 'string') patch.email = updates.email.trim().toLowerCase();
    if (typeof updates.address === 'string') patch.address = updates.address.trim().slice(0, 250);
    if (typeof updates.internalNote === 'string') {
      patch.internalNotesByGarage = {
        ...(existing.internalNotesByGarage || {}),
        [repo.garageId]: updates.internalNote.slice(0, 1000),
      };
    }

    const updated = await platformRepository.customers.updateById(customerId, patch);
    await auditService.recordGarageAudit(repo, {
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action: 'Customer details updated',
      entityType: 'Customer',
      entityId: customerId,
      details: `Updated fields: ${Object.keys(patch).join(', ')}`,
    });
    return updated;
  },
};
