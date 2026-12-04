import crypto from 'node:crypto';
import { platformRepository } from '../repositories/platformRepository.js';
import { cacheStore } from '../integrations/redisAdapter.js';
import { env } from '../config/env.js';
import { DEFAULT_SLOTS } from '../constants/statuses.js';
import { ROLES } from '../constants/roles.js';
import { ERROR_CODES } from '../constants/errors.js';
import {
  BusinessRuleError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from '../utils/AppError.js';
import { formatIstDate, formatIstDateTime, parseSlotStartUtc } from '../utils/date.js';
import { auditService } from './auditService.js';
import { notificationService } from './notificationService.js';

export const bookingService = {
  async getAvailableSlots(repo, garage, { date }) {
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      throw new ValidationError('Valid date (YYYY-MM-DD) is required');
    }
    if ((garage.holidays || []).includes(date)) {
      return {
        date,
        isHoliday: true,
        baysCapacity: garage.baysCapacity,
        slots: [],
      };
    }

    const counts = await repo.getSlotCountsForDate(date);
    const bookings = await repo.bookings.find({ date });
    const activeBySlot = {};
    for (const b of bookings) {
      if (b.status !== 'Cancelled' && b.status !== 'No-show') {
        activeBySlot[b.slotTime] = (activeBySlot[b.slotTime] || 0) + 1;
      }
    }

    const slots = DEFAULT_SLOTS.map((slotTime) => {
      const used = Math.max(counts[slotTime] || 0, activeBySlot[slotTime] || 0);
      const remaining = Math.max(0, garage.baysCapacity - used);
      return {
        slotTime,
        bookedCount: used,
        capacity: garage.baysCapacity,
        remaining,
        available: remaining > 0,
      };
    });

    return {
      date,
      isHoliday: false,
      baysCapacity: garage.baysCapacity,
      slots,
    };
  },

  async listBookings(repo, actor) {
    const all = await repo.bookings.find({}, { sortField: 'createdAtMs', sortDir: -1 });
    if (actor.role === ROLES.CUSTOMER) {
      return all.filter((b) => b.customerId === actor.customerId);
    }
    return all;
  },

  async listMyBookingsAcrossGarages(actor) {
    const garages = await platformRepository.garages.find({});
    const { TenantScopedRepository } = await import('../repositories/tenantScopedRepository.js');
    const results = [];
    for (const g of garages) {
      const repo = new TenantScopedRepository(g.id);
      const list = await repo.bookings.find({ customerId: actor.customerId });
      for (const b of list) {
        results.push({ ...b, garageName: g.name });
      }
    }
    return results.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
  },

  async createBooking(repo, garage, actor, data, idempotencyKey) {
    // BR-001: Unverified customers cannot create bookings
    if (actor.role === ROLES.CUSTOMER) {
      const customer = await platformRepository.customers.findById(actor.customerId);
      if (!customer || !customer.verified) {
        throw new ForbiddenError(
          'Please verify your mobile/email OTP before creating a booking (FR-AUTH-02)',
          ERROR_CODES.FORBIDDEN
        );
      }
    }

    if (idempotencyKey) {
      const cacheKey = `booking:${repo.garageId}:${idempotencyKey}`;
      const cached = await cacheStore.getIdempotency(cacheKey);
      if (cached) return { idempotent: true, booking: cached };
      const existingByKey = await repo.bookings.findOne({ idempotencyKey });
      if (existingByKey) return { idempotent: true, booking: existingByKey };
    }

    const targetCustomerId =
      actor.role === ROLES.CUSTOMER ? actor.customerId : data.customerId;
    if (!targetCustomerId) {
      throw new ValidationError('customerId is required');
    }

    const vehicle = await platformRepository.vehicles.findById(data.vehicleId);
    if (!vehicle || vehicle.archived) {
      throw new NotFoundError('Active vehicle not found');
    }
    if (actor.role === ROLES.CUSTOMER && vehicle.customerId !== actor.customerId) {
      throw new ForbiddenError('Cannot book for another customer vehicle');
    }

    if ((garage.holidays || []).includes(data.date)) {
      throw new BusinessRuleError('Selected date is a garage holiday. Choose another date.');
    }

    // Validate services belong to this garage and are active
    const garageServices = await repo.services.find({});
    const svcMap = new Map(garageServices.map((s) => [s.id, s]));
    for (const sid of data.serviceIds) {
      const svc = svcMap.get(sid);
      if (!svc || !svc.active) {
        throw new ValidationError(`Service ${sid} is unavailable at this garage`);
      }
    }

    // Prevent same vehicle having overlapping active booking in same date & slot
    const existingVehicleBookings = await repo.bookings.find({
      vehicleId: data.vehicleId,
      date: data.date,
      slotTime: data.slotTime,
    });
    if (existingVehicleBookings.some((b) => b.status === 'Confirmed' || b.status === 'Checked-in')) {
      throw new ConflictError(
        'This vehicle already has an active booking for that slot.',
        ERROR_CODES.DUPLICATE_RECORD
      );
    }

    // Atomic slot capacity reservation (FR-BKG-03)
    const reserved = await repo.reserveSlot(data.date, data.slotTime, garage.baysCapacity);
    if (!reserved) {
      const availability = await this.getAvailableSlots(repo, garage, { date: data.date });
      const alternatives = availability.slots.filter((s) => s.available).map((s) => s.slotTime);
      throw new ConflictError(
        'Slot no longer available. Please choose an alternative slot.',
        ERROR_CODES.SLOT_UNAVAILABLE,
        { alternativeSlots: alternatives }
      );
    }

    const seq = await repo.nextNamedSequence('booking', 2094);
    const bookingCode = `BKG-${seq}`;
    const booking = await repo.bookings.insert({
      id: `bkg-${crypto.randomUUID().slice(0, 8)}`,
      bookingCode,
      garageId: repo.garageId,
      customerId: targetCustomerId,
      vehicleId: data.vehicleId,
      serviceIds: data.serviceIds,
      date: data.date,
      slotTime: data.slotTime,
      notes: data.notes || '',
      source: actor.role === ROLES.ADMIN ? 'Admin' : 'Customer',
      status: 'Confirmed',
      idempotencyKey: idempotencyKey || undefined,
      createdAt: formatIstDateTime(),
      createdAtMs: Date.now(),
    });

    await platformRepository.linkCustomerToGarage(
      repo.garageId,
      targetCustomerId,
      'booking',
      formatIstDate()
    );

    if (idempotencyKey) {
      await cacheStore.setIdempotency(`booking:${repo.garageId}:${idempotencyKey}`, booking);
    }

    const custUser = await platformRepository.users.findOne({ customerId: targetCustomerId });
    if (custUser) {
      await notificationService.enqueue(repo, {
        recipientUserId: custUser.id,
        title: `Booking confirmed (${bookingCode})`,
        body: `${garage.name} • ${data.date} at ${data.slotTime}`,
        channel: 'email',
      });
    }

    return { idempotent: false, booking };
  },

  async rescheduleBooking(repo, garage, actor, bookingId, { date, slotTime, overrideReason }) {
    const booking = await repo.bookings.findById(bookingId);
    if (!booking) throw new NotFoundError('Booking not found');
    if (actor.role === ROLES.CUSTOMER && booking.customerId !== actor.customerId) {
      throw new ForbiddenError('Cannot modify another customer booking');
    }
    if (booking.status !== 'Confirmed') {
      throw new BusinessRuleError('Only Confirmed bookings can be rescheduled');
    }
    if ((garage.holidays || []).includes(date)) {
      throw new BusinessRuleError('Cannot reschedule onto a garage holiday');
    }

    // Cutoff check (default 2 hours before slot start, FR-BKG-05)
    const slotStart = parseSlotStartUtc(booking.date, booking.slotTime);
    if (slotStart) {
      const cutoffMs = env.bookingRescheduleCutoffHours * 60 * 60 * 1000;
      const diffMs = slotStart.getTime() - Date.now();
      if (diffMs >= 0 && diffMs < cutoffMs) {
        if (actor.role !== ROLES.ADMIN || !overrideReason) {
          throw new BusinessRuleError(
            `Rescheduling is closed within ${env.bookingRescheduleCutoffHours} hours of slot start. Contact the garage or provide Admin override reason.`
          );
        }
      }
    }

    if (booking.date === date && booking.slotTime === slotTime) {
      return booking;
    }

    const sameVeh = await repo.bookings.find({
      vehicleId: booking.vehicleId,
      date,
      slotTime,
    });
    if (sameVeh.some((b) => b.id !== bookingId && (b.status === 'Confirmed' || b.status === 'Checked-in'))) {
      throw new ConflictError(
        'This vehicle already has another confirmed booking in that slot.',
        ERROR_CODES.DUPLICATE_RECORD
      );
    }

    const reserved = await repo.reserveSlot(date, slotTime, garage.baysCapacity);
    if (!reserved) {
      throw new ConflictError('Selected slot is at full capacity.', ERROR_CODES.SLOT_UNAVAILABLE);
    }

    const updated = await repo.bookings.updateById(bookingId, { date, slotTime });
    await repo.releaseSlot(booking.date, booking.slotTime);

    await auditService.recordGarageAudit(repo, {
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action: 'Booking rescheduled',
      entityType: 'Booking',
      entityId: booking.bookingCode,
      details: `${booking.date} ${booking.slotTime} -> ${date} ${slotTime}`,
      reason: overrideReason,
    });

    const custUser = await platformRepository.users.findOne({ customerId: booking.customerId });
    if (custUser) {
      await notificationService.enqueue(repo, {
        recipientUserId: custUser.id,
        title: `Booking rescheduled (${booking.bookingCode})`,
        body: `Moved to ${date} at ${slotTime}`,
        channel: 'email',
      });
    }

    return updated;
  },

  async cancelBooking(repo, actor, bookingId, { reason }) {
    if (!reason || !String(reason).trim()) {
      throw new ValidationError('Cancellation reason is required');
    }
    const booking = await repo.bookings.findById(bookingId);
    if (!booking) throw new NotFoundError('Booking not found');
    if (actor.role === ROLES.CUSTOMER && booking.customerId !== actor.customerId) {
      throw new ForbiddenError('Cannot cancel another customer booking');
    }
    // Idempotent if already cancelled (FR-BKG-06)
    if (booking.status === 'Cancelled') {
      return booking;
    }
    if (booking.status === 'Checked-in' || booking.status === 'Completed') {
      throw new BusinessRuleError('Cannot cancel a booking after vehicle check-in');
    }

    const updated = await repo.bookings.updateById(bookingId, {
      status: 'Cancelled',
      cancelReason: reason.trim(),
    });
    await repo.releaseSlot(booking.date, booking.slotTime);

    await auditService.recordGarageAudit(repo, {
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action: 'Booking cancelled',
      entityType: 'Booking',
      entityId: booking.bookingCode,
      details: `Cancelled by ${actor.name}`,
      reason: reason.trim(),
    });

    const custUser = await platformRepository.users.findOne({ customerId: booking.customerId });
    if (custUser) {
      await notificationService.enqueue(repo, {
        recipientUserId: custUser.id,
        title: `Booking cancelled (${booking.bookingCode})`,
        body: `Reason: ${reason.trim()}`,
        channel: 'email',
      });
    }

    return updated;
  },

  async markNoShow(repo, actor, bookingId, { reason } = {}) {
    const booking = await repo.bookings.findById(bookingId);
    if (!booking) throw new NotFoundError('Booking not found');
    if (booking.status !== 'Confirmed') {
      throw new BusinessRuleError('Only Confirmed bookings can be marked No-show');
    }
    const note = (reason && reason.trim()) || 'Customer did not arrive within grace window';
    const updated = await repo.bookings.updateById(bookingId, {
      status: 'No-show',
      cancelReason: note,
    });
    await repo.releaseSlot(booking.date, booking.slotTime);

    await auditService.recordGarageAudit(repo, {
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action: 'Booking marked No-show',
      entityType: 'Booking',
      entityId: booking.bookingCode,
      details: `${booking.date} ${booking.slotTime}`,
      reason: note,
    });

    return updated;
  },
};
