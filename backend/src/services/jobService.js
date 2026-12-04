import crypto from 'node:crypto';
import { platformRepository } from '../repositories/platformRepository.js';
import { ROLES } from '../constants/roles.js';
import { ERROR_CODES } from '../constants/errors.js';
import { JOB_TRANSITIONS } from '../constants/statuses.js';
import {
  BusinessRuleError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from '../utils/AppError.js';
import { addDaysFormattedIst, formatIstDate, formatIstDateTime, formatIstTime } from '../utils/date.js';
import { auditService } from './auditService.js';
import { notificationService } from './notificationService.js';
import { realtimeService } from './realtimeService.js';

function assertJobAccess(job, actor) {
  if (actor.role === ROLES.ADMIN) return;
  if (actor.role === ROLES.MECHANIC) {
    if (job.mechanicId !== actor.id) {
      throw new ForbiddenError('Mechanics can only access jobs assigned to them (FR-JOB-03)');
    }
    return;
  }
  if (actor.role === ROLES.CUSTOMER) {
    if (job.customerId !== actor.customerId) {
      throw new ForbiddenError('Customers can only access their own jobs');
    }
    return;
  }
  throw new ForbiddenError('Access denied');
}

export const jobService = {
  async listJobs(repo, actor) {
    const all = await repo.jobs.find({}, { sortField: 'createdAtMs', sortDir: -1 });
    if (actor.role === ROLES.ADMIN) return all;
    if (actor.role === ROLES.MECHANIC) {
      return all.filter((j) => j.mechanicId === actor.id);
    }
    if (actor.role === ROLES.CUSTOMER) {
      return all.filter((j) => j.customerId === actor.customerId);
    }
    return [];
  },

  async getJobById(repo, actor, jobId) {
    const job = await repo.jobs.findById(jobId);
    if (!job) throw new NotFoundError('Job card not found');
    assertJobAccess(job, actor);
    return job;
  },

  async checkIn(repo, actor, data) {
    const customer = await platformRepository.customers.findById(data.customerId);
    if (!customer) throw new NotFoundError('Customer not found');
    const vehicle = await platformRepository.vehicles.findById(data.vehicleId);
    if (!vehicle || vehicle.archived) throw new NotFoundError('Active vehicle not found');

    if (data.odometer < vehicle.odometer && !data.odometerOverrideReason) {
      throw new BusinessRuleError(
        `Odometer (${data.odometer} km) is lower than last recorded (${vehicle.odometer} km). Enter Admin override reason.`
      );
    }

    let booking = null;
    let initialLines = [];
    if (data.bookingId) {
      booking = await repo.bookings.findById(data.bookingId);
      if (!booking) throw new NotFoundError('Booking not found in this garage');
      const garageServices = await repo.services.find({});
      const svcMap = new Map(garageServices.map((s) => [s.id, s]));
      initialLines = booking.serviceIds
        .map((sid) => svcMap.get(sid))
        .filter(Boolean)
        .map((s) => ({
          id: `jl-${crypto.randomUUID().slice(0, 8)}`,
          type: 'service',
          refId: s.id,
          description: s.name,
          qty: 1,
          unitPrice: s.basePrice,
          taxRate: s.taxRate,
          approved: true,
        }));
    }

    if (data.mechanicId) {
      const mech = await platformRepository.users.findById(data.mechanicId);
      if (!mech || mech.role !== ROLES.MECHANIC || mech.status !== 'Active' || mech.garageId !== repo.garageId) {
        throw new BusinessRuleError('Active mechanic belonging to this garage is required');
      }
    }

    const jobSeq = await repo.nextNamedSequence('job', 1044);
    const jobNumber = `JOB-${jobSeq}`;
    const timeLabel = formatIstTime();

    const job = await repo.jobs.insert({
      id: `job-${crypto.randomUUID().slice(0, 8)}`,
      jobNumber,
      garageId: repo.garageId,
      bookingId: data.bookingId,
      customerId: data.customerId,
      vehicleId: data.vehicleId,
      mechanicId: data.mechanicId || undefined,
      odometer: data.odometer,
      fuelLevel: data.fuelLevel,
      customerIssues: data.customerIssues,
      damageNotes: data.damageNotes,
      expectedDelivery: data.expectedDelivery,
      status: 'Checked-in',
      onHold: false,
      lines: initialLines,
      estimates: [],
      statusHistory: [
        {
          id: `sh-${crypto.randomUUID().slice(0, 8)}`,
          toStatus: 'Checked-in',
          actorName: actor.name,
          actorRole: actor.role,
          timestamp: timeLabel,
          note: `Odometer ${data.odometer} km${data.odometerOverrideReason ? ` (Override: ${data.odometerOverrideReason})` : ''}`,
        },
      ],
      mechanicNotes: '',
      version: 1,
      createdAt: formatIstDateTime(),
      createdAtMs: Date.now(),
    });

    await platformRepository.vehicles.updateById(vehicle.id, { odometer: data.odometer });
    await platformRepository.linkCustomerToGarage(
      repo.garageId,
      data.customerId,
      'job',
      formatIstDate()
    );

    if (booking) {
      await repo.bookings.updateById(booking.id, { status: 'Checked-in' });
    }

    if (data.odometerOverrideReason) {
      await auditService.recordGarageAudit(repo, {
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        action: 'Odometer override on check-in',
        entityType: 'JobCard',
        entityId: jobNumber,
        details: `Set ${data.odometer} km (was ${vehicle.odometer} km)`,
        reason: data.odometerOverrideReason,
      });
    }

    if (data.mechanicId) {
      await notificationService.enqueue(repo, {
        recipientUserId: data.mechanicId,
        title: `New job assigned: ${jobNumber}`,
        body: `${vehicle.make} ${vehicle.model} (${vehicle.registrationNumber})`,
        channel: 'in-app',
      });
    }

    realtimeService.publish({
      eventType: 'job.status_changed',
      garageId: repo.garageId,
      targetCustomerId: job.customerId,
      payload: { jobId: job.id, jobNumber: job.jobNumber, status: job.status, version: job.version },
    });

    return job;
  },

  async assignMechanic(repo, actor, jobId, { mechanicId }) {
    const job = await repo.jobs.findById(jobId);
    if (!job) throw new NotFoundError('Job card not found');

    const mech = await platformRepository.users.findById(mechanicId);
    if (!mech || mech.role !== ROLES.MECHANIC || mech.status !== 'Active') {
      throw new ValidationError('Active mechanic required');
    }
    if (mech.garageId !== repo.garageId) {
      throw new ForbiddenError('Cross-garage mechanic assignment prohibited', ERROR_CODES.TENANT_MISMATCH);
    }

    const oldMechanicId = job.mechanicId;
    const res = await repo.updateJobOptimistic(jobId, undefined, { mechanicId });
    if (res.status === 'not_found') throw new NotFoundError('Job card not found');

    await notificationService.enqueue(repo, {
      recipientUserId: mech.id,
      title: `Assigned to ${job.jobNumber}`,
      body: `Vehicle job ${job.jobNumber} assigned to you.`,
      channel: 'in-app',
    });

    if (oldMechanicId && oldMechanicId !== mech.id) {
      await notificationService.enqueue(repo, {
        recipientUserId: oldMechanicId,
        title: `Reassigned ${job.jobNumber}`,
        body: `${job.jobNumber} was reassigned to ${mech.name}.`,
        channel: 'in-app',
      });
    }

    await auditService.recordGarageAudit(repo, {
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action: 'Mechanic assigned',
      entityType: 'JobCard',
      entityId: job.jobNumber,
      details: `Assigned to ${mech.name}`,
    });

    return res.job;
  },

  async transitionStatus(repo, actor, jobId, { status: nextStatus, note, overrideReason, expectedVersion }) {
    const job = await repo.jobs.findById(jobId);
    if (!job) throw new NotFoundError('Job card not found');
    assertJobAccess(job, actor);

    if (nextStatus === 'Delivered' && actor.role !== ROLES.ADMIN) {
      throw new ForbiddenError('Only Garage Admin can mark a job Delivered (FR-JOB-05)');
    }

    const allowed = JOB_TRANSITIONS[job.status] || [];
    if (!allowed.includes(nextStatus)) {
      throw new BusinessRuleError(
        `Invalid transition from ${job.status} to ${nextStatus}. Allowed: ${allowed.join(', ') || 'None'}.`,
        ERROR_CODES.INVALID_TRANSITION,
        { allowedNextStatuses: allowed }
      );
    }

    // Delivery payment rule (FR-PAY-07)
    if (nextStatus === 'Delivered') {
      const inv = await repo.invoices.findOne({ jobId, status: 'Issued' });
      if (!inv) {
        throw new BusinessRuleError('Generate and issue an invoice before marking the job Delivered.');
      }
      if (inv.paymentStatus !== 'Paid' && !overrideReason) {
        throw new BusinessRuleError(
          `Invoice ${inv.invoiceNumber} is ${inv.paymentStatus}. Record full payment or enter an Admin override reason.`
        );
      }
      if (inv.paymentStatus !== 'Paid' && overrideReason) {
        await auditService.recordGarageAudit(repo, {
          actorId: actor.id,
          actorName: actor.name,
          actorRole: actor.role,
          action: 'Delivered with unpaid balance override',
          entityType: 'JobCard',
          entityId: job.jobNumber,
          details: `Marked Delivered with invoice ${inv.invoiceNumber} (${inv.paymentStatus})`,
          reason: overrideReason,
        });
      }
    }

    const timeLabel = formatIstTime();
    const res = await repo.updateJobOptimistic(jobId, expectedVersion, (cur) => ({
      status: nextStatus,
      deliveredAt: nextStatus === 'Delivered' ? formatIstDateTime() : cur.deliveredAt,
      statusHistory: [
        ...(cur.statusHistory || []),
        {
          id: `sh-${crypto.randomUUID().slice(0, 8)}`,
          fromStatus: cur.status,
          toStatus: nextStatus,
          actorName: actor.name,
          actorRole: actor.role,
          timestamp: timeLabel,
          note: note || undefined,
        },
      ],
    }));

    if (res.status === 'conflict') {
      throw new ConflictError(
        'Job was modified by another user. Reload latest version and retry.',
        ERROR_CODES.STALE_VERSION,
        { currentVersion: res.current.version }
      );
    }

    if (nextStatus === 'Delivered') {
      const garageServices = await repo.services.find({});
      const svcMap = new Map(garageServices.map((s) => [s.id, s]));
      const intervals = job.lines
        .filter((l) => l.type === 'service' && l.refId && svcMap.has(l.refId))
        .map((l) => svcMap.get(l.refId).intervalDays)
        .filter((d) => typeof d === 'number' && d > 0);
      const minIntervalDays = intervals.length > 0 ? Math.min(...intervals) : 120;

      await platformRepository.vehicles.updateById(job.vehicleId, {
        lastServiceDate: formatIstDate(),
        nextServiceDueDate: addDaysFormattedIst(new Date(), minIntervalDays),
      });

      if (job.bookingId) {
        await repo.bookings.updateById(job.bookingId, { status: 'Completed' });
      }
    }

    if (nextStatus === 'Ready for Delivery' || nextStatus === 'Delivered') {
      const custUser = await platformRepository.users.findOne({ customerId: job.customerId });
      if (custUser) {
        await notificationService.enqueue(repo, {
          recipientUserId: custUser.id,
          title: `${job.jobNumber} is ${nextStatus}`,
          body: `Your vehicle status updated to ${nextStatus}.`,
          channel: 'email',
        });
      }
    }

    await auditService.recordGarageAudit(repo, {
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action: 'Job status change',
      entityType: 'JobCard',
      entityId: job.jobNumber,
      details: `${job.status} -> ${nextStatus}`,
      reason: overrideReason,
    });

    realtimeService.publish({
      eventType: 'job.status_changed',
      garageId: repo.garageId,
      targetCustomerId: job.customerId,
      payload: {
        jobId: res.job.id,
        jobNumber: res.job.jobNumber,
        status: res.job.status,
        version: res.job.version,
      },
    });

    return res.job;
  },

  async updateNotes(repo, actor, jobId, { notes, expectedVersion }) {
    const job = await repo.jobs.findById(jobId);
    if (!job) throw new NotFoundError('Job card not found');
    assertJobAccess(job, actor);

    const res = await repo.updateJobOptimistic(jobId, expectedVersion, {
      mechanicNotes: String(notes || '').slice(0, 1000),
    });
    if (res.status === 'conflict') {
      throw new ConflictError(
        'Job was modified by another user. Reload latest version.',
        ERROR_CODES.STALE_VERSION
      );
    }
    return res.job;
  },

  async addLine(repo, actor, jobId, { line, overrideStockReason, expectedVersion }) {
    const job = await repo.jobs.findById(jobId);
    if (!job) throw new NotFoundError('Job card not found');
    assertJobAccess(job, actor);

    const issuedInvoice = await repo.invoices.findOne({ jobId, status: 'Issued' });
    if (issuedInvoice) {
      throw new BusinessRuleError('Lines cannot be modified after invoice is issued (FR-JOB-07)');
    }

    let backordered = false;
    if (line.type === 'part' && line.refId) {
      const part = await repo.parts.findById(line.refId);
      if (!part) throw new NotFoundError('Part not found');

      if (part.stock < line.qty) {
        if (actor.role !== ROLES.ADMIN || !overrideStockReason) {
          throw new BusinessRuleError(
            `Insufficient stock for ${part.name} (available: ${part.stock}).`,
            ERROR_CODES.INSUFFICIENT_STOCK,
            { available: part.stock }
          );
        }
        backordered = true;
      }

      const stockRes = await repo.adjustPartStockAtomic(part.id, -line.qty, {
        allowNegative: backordered,
        clampAtZero: backordered,
      });
      if (stockRes.status === 'insufficient') {
        throw new BusinessRuleError(
          `Insufficient stock for ${part.name} (available: ${stockRes.available}).`,
          ERROR_CODES.INSUFFICIENT_STOCK,
          { available: stockRes.available }
        );
      }

      await repo.stockMovements.insert({
        id: `sm-${crypto.randomUUID().slice(0, 8)}`,
        garageId: repo.garageId,
        partId: part.id,
        type: 'job_use',
        qtyDelta: -line.qty,
        balanceAfter: stockRes.balanceAfter,
        reason: backordered ? `Backorder override: ${overrideStockReason}` : `Added to ${job.jobNumber}`,
        jobNumber: job.jobNumber,
        actorName: actor.name,
        timestamp: formatIstDateTime(),
        createdAtMs: Date.now(),
      });

      if (backordered) {
        await auditService.recordGarageAudit(repo, {
          actorId: actor.id,
          actorName: actor.name,
          actorRole: actor.role,
          action: 'Negative-stock override',
          entityType: 'Part',
          entityId: part.sku,
          details: `Added ${line.qty} to ${job.jobNumber} despite stock ${part.stock}`,
          reason: overrideStockReason,
        });
      }
    }

    const newLine = {
      id: `jl-${crypto.randomUUID().slice(0, 8)}`,
      ...line,
      approved: true,
      backordered,
    };

    const res = await repo.updateJobOptimistic(jobId, expectedVersion, (cur) => ({
      lines: [...(cur.lines || []), newLine],
      status: backordered ? 'Awaiting Parts' : cur.status,
    }));

    if (res.status === 'conflict') {
      throw new ConflictError('Job modified concurrently. Reload latest version.', ERROR_CODES.STALE_VERSION);
    }

    return res.job;
  },

  async removeLine(repo, actor, jobId, lineId) {
    const job = await repo.jobs.findById(jobId);
    if (!job) throw new NotFoundError('Job card not found');
    assertJobAccess(job, actor);

    const issuedInvoice = await repo.invoices.findOne({ jobId, status: 'Issued' });
    if (issuedInvoice) {
      throw new BusinessRuleError('Cannot remove lines after invoice is issued');
    }

    const line = (job.lines || []).find((l) => l.id === lineId);
    if (!line) throw new NotFoundError('Job line item not found');

    const res = await repo.updateJobOptimistic(jobId, undefined, (cur) => ({
      lines: (cur.lines || []).filter((l) => l.id !== lineId),
    }));

    // Restore stock exactly once (FR-PART-04) after line removal succeeds
    if (res.status === 'ok' && line.type === 'part' && line.refId) {
      const stockRes = await repo.adjustPartStockAtomic(line.refId, line.qty);
      if (stockRes.status === 'ok') {
        await repo.stockMovements.insert({
          id: `sm-${crypto.randomUUID().slice(0, 8)}`,
          garageId: repo.garageId,
          partId: line.refId,
          type: 'return',
          qtyDelta: line.qty,
          balanceAfter: stockRes.balanceAfter,
          reason: `Removed from ${job.jobNumber}`,
          jobNumber: job.jobNumber,
          actorName: actor.name,
          timestamp: formatIstDateTime(),
          createdAtMs: Date.now(),
        });
      }
    }

    return res.job;
  },

  async createEstimate(repo, actor, jobId, { title, notes, items }) {
    const job = await repo.jobs.findById(jobId);
    if (!job) throw new NotFoundError('Job card not found');
    assertJobAccess(job, actor);

    const timeLabel = formatIstTime();
    const estimate = {
      id: `est-${crypto.randomUUID().slice(0, 8)}`,
      title,
      notes,
      requestedBy: actor.name,
      requestedAt: timeLabel,
      status: 'Sent',
      items: items.map((it) => ({
        id: `est-it-${crypto.randomUUID().slice(0, 8)}`,
        ...it,
        approved: false,
      })),
    };

    const res = await repo.updateJobOptimistic(jobId, undefined, (cur) => ({
      status: 'Awaiting Approval',
      estimates: [estimate, ...(cur.estimates || [])],
      statusHistory: [
        ...(cur.statusHistory || []),
        {
          id: `sh-${crypto.randomUUID().slice(0, 8)}`,
          fromStatus: cur.status,
          toStatus: 'Awaiting Approval',
          actorName: actor.name,
          actorRole: actor.role,
          timestamp: timeLabel,
          note: `Estimate sent: ${title}`,
        },
      ],
    }));

    const custUser = await platformRepository.users.findOne({ customerId: job.customerId });
    if (custUser) {
      await notificationService.enqueue(repo, {
        recipientUserId: custUser.id,
        title: `Estimate approval needed (${job.jobNumber})`,
        body: `${title} • Review in Live Tracking to approve or reject.`,
        channel: 'email',
      });
    }

    realtimeService.publish({
      eventType: 'estimate.requested',
      garageId: repo.garageId,
      targetCustomerId: job.customerId,
      payload: { jobId: job.id, jobNumber: job.jobNumber, estimate },
    });

    return { job: res.job, estimate };
  },

  async decideEstimate(repo, actor, jobId, estimateId, { decision, channel, actorNameOverride }) {
    if (decision !== 'Approved' && decision !== 'Rejected') {
      throw new ValidationError('decision must be Approved or Rejected');
    }
    const job = await repo.jobs.findById(jobId);
    if (!job) throw new NotFoundError('Job card not found');
    assertJobAccess(job, actor);

    if (actor.role === ROLES.CUSTOMER && channel !== 'Portal') {
      throw new ForbiddenError('Customers must decide estimates via Portal');
    }
    if (channel !== 'Portal' && actor.role !== ROLES.ADMIN) {
      throw new ForbiddenError('Only Garage Admin can record Phone/In-person approval');
    }
    if (channel !== 'Portal' && !actorNameOverride) {
      throw new ValidationError('actorNameOverride (who confirmed) is required for Phone/In-person approval');
    }

    const est = (job.estimates || []).find((e) => e.id === estimateId);
    if (!est) throw new NotFoundError('Estimate not found');
    if (est.status !== 'Sent') {
      throw new BusinessRuleError(`Estimate already ${est.status}`);
    }

    const decider = actorNameOverride || actor.name;
    const timeLabel = formatIstTime();
    const nextStatus = decision === 'Approved' ? 'In Progress' : 'Inspection';

    // Deduct stock if approved parts are included
    if (decision === 'Approved') {
      for (const it of est.items) {
        if (it.type === 'part' && it.refId) {
          const stockRes = await repo.adjustPartStockAtomic(it.refId, -it.qty, {
            allowNegative: false,
          });
          if (stockRes.status === 'insufficient') {
            throw new BusinessRuleError(
              `Insufficient stock for ${it.description} (available: ${stockRes.available})`,
              ERROR_CODES.INSUFFICIENT_STOCK,
              { available: stockRes.available }
            );
          }
          if (stockRes.status === 'ok') {
            await repo.stockMovements.insert({
              id: `sm-${crypto.randomUUID().slice(0, 8)}`,
              garageId: repo.garageId,
              partId: it.refId,
              type: 'job_use',
              qtyDelta: -it.qty,
              balanceAfter: stockRes.balanceAfter,
              reason: `Approved estimate on ${job.jobNumber}`,
              jobNumber: job.jobNumber,
              actorName: decider,
              timestamp: formatIstDateTime(),
              createdAtMs: Date.now(),
            });
          }
        }
      }
    }

    const res = await repo.updateJobOptimistic(jobId, undefined, (cur) => {
      const updatedEstimates = (cur.estimates || []).map((e) =>
        e.id === estimateId
          ? {
              ...e,
              status: decision,
              decidedBy: decider,
              decisionChannel: channel,
              decidedAt: timeLabel,
              items: e.items.map((it) => ({ ...it, approved: decision === 'Approved' })),
            }
          : e
      );
      const approvedLines =
        decision === 'Approved' ? est.items.map((it) => ({ ...it, approved: true })) : [];
      return {
        status: nextStatus,
        estimates: updatedEstimates,
        lines: [...(cur.lines || []), ...approvedLines],
        statusHistory: [
          ...(cur.statusHistory || []),
          {
            id: `sh-${crypto.randomUUID().slice(0, 8)}`,
            fromStatus: cur.status,
            toStatus: nextStatus,
            actorName: decider,
            actorRole: actor.role,
            timestamp: timeLabel,
            note:
              decision === 'Approved'
                ? `Estimate "${est.title}" approved via ${channel}`
                : `Estimate "${est.title}" rejected via ${channel}; returned for Admin action`,
          },
        ],
      };
    });

    if (channel !== 'Portal') {
      await auditService.recordGarageAudit(repo, {
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        action: 'Estimate approval recorded on behalf of customer',
        entityType: 'JobCard',
        entityId: job.jobNumber,
        details: `${decision} (${est.title}) via ${channel} confirmed by ${decider}`,
        reason: `Customer confirmed via ${channel}`,
      });
    }

    realtimeService.publish({
      eventType: 'job.status_changed',
      garageId: repo.garageId,
      targetCustomerId: job.customerId,
      payload: {
        jobId: res.job.id,
        jobNumber: res.job.jobNumber,
        status: res.job.status,
        version: res.job.version,
      },
    });

    return res.job;
  },

  async holdOrCancel(repo, actor, jobId, mode, { reason }) {
    if (!reason || !String(reason).trim()) {
      throw new ValidationError('Reason is required');
    }
    const job = await repo.jobs.findById(jobId);
    if (!job) throw new NotFoundError('Job card not found');
    if (job.status === 'Delivered') {
      throw new BusinessRuleError('Delivered jobs cannot be cancelled or placed on hold');
    }
    if (mode === 'cancel' && job.status === 'Cancelled') {
      return job;
    }

    const res = await repo.updateJobOptimistic(jobId, undefined, (cur) => ({
      status: mode === 'cancel' ? 'Cancelled' : cur.status,
      onHold: mode === 'hold' ? !cur.onHold : false,
      holdReason: mode === 'hold' ? reason.trim() : cur.holdReason,
      cancelReason: mode === 'cancel' ? reason.trim() : cur.cancelReason,
    }));

    if (mode === 'cancel' && res.status === 'ok') {
      for (const l of job.lines || []) {
        if (l.type === 'part' && l.refId) {
          const stockRes = await repo.adjustPartStockAtomic(l.refId, l.qty);
          if (stockRes.status === 'ok') {
            await repo.stockMovements.insert({
              id: `sm-${crypto.randomUUID().slice(0, 8)}`,
              garageId: repo.garageId,
              partId: l.refId,
              type: 'return',
              qtyDelta: l.qty,
              balanceAfter: stockRes.balanceAfter,
              reason: `Job ${job.jobNumber} cancelled`,
              jobNumber: job.jobNumber,
              actorName: actor.name,
              timestamp: formatIstDateTime(),
              createdAtMs: Date.now(),
            });
          }
        }
      }
    }

    await auditService.recordGarageAudit(repo, {
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action: mode === 'cancel' ? 'Job cancelled' : 'Job hold toggled',
      entityType: 'JobCard',
      entityId: job.jobNumber,
      details: reason.trim(),
      reason: reason.trim(),
    });

    realtimeService.publish({
      eventType: 'job.status_changed',
      garageId: repo.garageId,
      targetCustomerId: job.customerId,
      payload: {
        jobId: res.job.id,
        jobNumber: res.job.jobNumber,
        status: res.job.status,
        version: res.job.version,
      },
    });

    return res.job;
  },
};
