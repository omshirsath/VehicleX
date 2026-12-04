import crypto from 'node:crypto';
import { platformRepository } from '../repositories/platformRepository.js';
import { TenantScopedRepository } from '../repositories/tenantScopedRepository.js';
import { generateOpaqueToken, hashPassword, sha256 } from '../utils/crypto.js';
import { formatIstDate } from '../utils/date.js';
import { initialsFromName, normalizeMobile } from '../utils/sanitize.js';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../utils/AppError.js';
import { ERROR_CODES } from '../constants/errors.js';
import { ROLES } from '../constants/roles.js';
import { USER_STATUS } from '../constants/statuses.js';
import { auditService } from './auditService.js';
import { sendTransactionalEmail } from '../integrations/emailAdapter.js';
import { env } from '../config/env.js';

export const tenancyService = {
  async listGarages({ user }) {
    const all = await platformRepository.garages.find({});
    if (user?.role === ROLES.SUPER_ADMIN) {
      return all;
    }
    // FR-TEN-06: Customers/public see only non-suspended/non-archived active garages
    return all.filter(
      (g) => g.subscriptionStatus !== 'Suspended' && g.subscriptionStatus !== 'Archived'
    );
  },

  async createGarage(actor, data) {
    const existing = await platformRepository.findDuplicateGarage(data.name, data.address);
    if (existing) {
      throw new ConflictError(
        'Duplicate garage detected with same name and address',
        ERROR_CODES.DUPLICATE_RECORD
      );
    }

    const ownerEmail = data.ownerEmail.toLowerCase();
    const ownerMobileNorm = normalizeMobile(data.ownerMobile);
    const existingUser = await platformRepository.findUserByEmailOrMobile(ownerEmail, data.ownerMobile);
    if (existingUser) {
      throw new ConflictError(
        'Owner email or mobile is already registered on the platform',
        ERROR_CODES.DUPLICATE_RECORD
      );
    }

    const garageId = `garage-${crypto.randomUUID().slice(0, 8)}`;
    const prefixBase = data.name.replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase() || 'GAR';
    const createdAt = formatIstDate();

    const garage = await platformRepository.garages.insert({
      id: garageId,
      name: data.name,
      city: data.city || 'Pune',
      address: data.address,
      contactNumber: data.contactNumber,
      ownerName: data.ownerName,
      subscriptionPlan: data.subscriptionPlan || 'Starter',
      subscriptionStatus: 'Trial',
      workingHours: '09:00 AM – 07:00 PM IST (Mon–Sat)',
      baysCapacity: 3,
      holidays: [],
      gstin: '',
      serviceTaxRate: 18,
      partsTaxRate: 18,
      invoicePrefix: `${prefixBase}-2026-`,
      invoiceFooter: `Thank you for visiting ${data.name}.`,
      upiId: '',
      createdAt,
    });

    await platformRepository.subscriptions.insert({
      id: `sub-${garageId}`,
      garageId,
      plan: garage.subscriptionPlan,
      status: 'Trial',
      updatedAt: createdAt,
      reason: 'Onboarding',
    });

    const adminId = `usr-${crypto.randomUUID().slice(0, 8)}`;
    const inviteToken = generateOpaqueToken(24);
    const adminUser = await platformRepository.users.insert({
      id: adminId,
      name: data.ownerName,
      email: ownerEmail,
      mobile: data.ownerMobile,
      mobileNormalized: ownerMobileNorm,
      passwordHash: hashPassword(generateOpaqueToken(16)),
      role: ROLES.ADMIN,
      garageId,
      status: USER_STATUS.PENDING_VERIFICATION,
      initials: initialsFromName(data.ownerName),
      failedLoginAttempts: 0,
      lockUntil: 0,
      lastActivityAt: 0,
      createdAt,
    });

    await platformRepository.otpChallenges.insert({
      id: `inv-${crypto.randomUUID()}`,
      userId: adminId,
      purpose: 'invite',
      channel: 'email',
      codeHash: sha256(inviteToken),
      attempts: 0,
      lockUntil: 0,
      lastSentAt: Date.now(),
      expiresAt: Date.now() + 72 * 60 * 60 * 1000,
      consumedAt: null,
    });

    sendTransactionalEmail({
      to: ownerEmail,
      subject: `Activate your VSMS Garage Admin account for ${garage.name}`,
      text: `You have been invited as Garage Admin for ${garage.name}. Activation token: ${inviteToken}`,
    }).catch(() => {});

    await auditService.recordPlatformAudit({
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action: 'Garage onboarded',
      entityType: 'Garage',
      entityId: garageId,
      details: `Created ${garage.name} (${garage.subscriptionPlan} Trial) with admin ${adminUser.name}`,
      reason: 'Super Admin onboarding',
    });

    const out = {
      garage,
      adminUser: {
        id: adminUser.id,
        name: adminUser.name,
        email: adminUser.email,
        role: adminUser.role,
        garageId: adminUser.garageId,
        status: adminUser.status,
      },
    };
    if (env.exposeDevOtp) out.devInviteTokenPreview = inviteToken;
    return out;
  },

  async updateSubscription(actor, garageId, { subscriptionPlan, subscriptionStatus, reason }) {
    const garage = await platformRepository.garages.findById(garageId);
    if (!garage) throw new NotFoundError('Garage not found');

    const nextPlan = subscriptionPlan || garage.subscriptionPlan;
    const updated = await platformRepository.garages.updateById(garageId, {
      subscriptionPlan: nextPlan,
      subscriptionStatus,
      updatedAt: formatIstDate(),
    });
    await platformRepository.subscriptions.updateMany(
      { garageId },
      { plan: nextPlan, status: subscriptionStatus, updatedAt: formatIstDate(), reason }
    );

    await auditService.recordPlatformAudit({
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action: 'Subscription status changed',
      entityType: 'Garage',
      entityId: garageId,
      details: `${garage.subscriptionStatus}/${garage.subscriptionPlan} -> ${subscriptionStatus}/${nextPlan}`,
      reason,
    });

    return updated;
  },

  async getPlatformDashboard() {
    const garages = await platformRepository.garages.find({});
    const statusCounts = { Trial: 0, Active: 0, 'Past Due': 0, Suspended: 0, Archived: 0 };
    for (const g of garages) {
      statusCounts[g.subscriptionStatus] = (statusCounts[g.subscriptionStatus] || 0) + 1;
    }

    let totalJobs = 0;
    let totalIssuedInvoices = 0;
    for (const g of garages) {
      const repo = new TenantScopedRepository(g.id);
      totalJobs += await repo.jobs.count({});
      totalIssuedInvoices += await repo.invoices.count({ status: 'Issued' });
    }

    return {
      totalGarages: garages.length,
      activeGarages: statusCounts.Active + statusCounts.Trial + statusCounts['Past Due'],
      statusCounts,
      totalJobs,
      totalIssuedInvoices,
    };
  },

  async getPlatformAuditLogs() {
    return platformRepository.platformAuditLogs.find({}, { sortField: 'createdAtMs', sortDir: -1, limit: 200 });
  },

  async updateGarageSettings(repo, actor, updates) {
    const updated = await platformRepository.garages.updateById(repo.garageId, {
      ...updates,
      updatedAt: formatIstDate(),
    });
    await auditService.recordGarageAudit(repo, {
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action: 'Garage settings updated',
      entityType: 'Garage',
      entityId: repo.garageId,
      details: `Updated fields: ${Object.keys(updates).join(', ') || 'none'}`,
      reason: 'Admin settings update',
    });
    return updated;
  },

  async listStaff(garageId) {
    const staff = await platformRepository.users.find({ garageId });
    return staff
      .filter((u) => u.role === ROLES.ADMIN || u.role === ROLES.MECHANIC)
      .map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        mobile: u.mobile,
        role: u.role,
        garageId: u.garageId,
        status: u.status,
        initials: u.initials,
      }));
  },

  async inviteStaff(repo, actor, { name, email, mobile, role }) {
    const cleanEmail = email.toLowerCase();
    const cleanMobile = normalizeMobile(mobile);
    const existing = await platformRepository.findUserByEmailOrMobile(cleanEmail, mobile);
    if (existing) {
      throw new ConflictError('Email or mobile is already registered', ERROR_CODES.DUPLICATE_RECORD);
    }

    const userId = `usr-${crypto.randomUUID().slice(0, 8)}`;
    const inviteToken = generateOpaqueToken(24);
    const staff = await platformRepository.users.insert({
      id: userId,
      name,
      email: cleanEmail,
      mobile,
      mobileNormalized: cleanMobile,
      passwordHash: hashPassword(generateOpaqueToken(16)),
      role,
      garageId: repo.garageId,
      status: USER_STATUS.PENDING_VERIFICATION,
      initials: initialsFromName(name),
      failedLoginAttempts: 0,
      lockUntil: 0,
      lastActivityAt: 0,
      createdAt: formatIstDate(),
    });

    await platformRepository.otpChallenges.insert({
      id: `inv-${crypto.randomUUID()}`,
      userId,
      purpose: 'invite',
      channel: 'email',
      codeHash: sha256(inviteToken),
      attempts: 0,
      lockUntil: 0,
      lastSentAt: Date.now(),
      expiresAt: Date.now() + 72 * 60 * 60 * 1000,
      consumedAt: null,
    });

    sendTransactionalEmail({
      to: cleanEmail,
      subject: 'VSMS Staff Invitation',
      text: `You were invited as ${role} to garage ${repo.garageId}. Invite token: ${inviteToken}`,
    }).catch(() => {});

    await auditService.recordGarageAudit(repo, {
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action: 'Staff invited',
      entityType: 'User',
      entityId: userId,
      details: `Invited ${name} as ${role}`,
    });

    const result = {
      user: {
        id: staff.id,
        name: staff.name,
        email: staff.email,
        mobile: staff.mobile,
        role: staff.role,
        garageId: staff.garageId,
        status: staff.status,
        initials: staff.initials,
      },
    };
    if (env.exposeDevOtp) result.devInviteTokenPreview = inviteToken;
    return result;
  },

  async toggleStaffStatus(repo, actor, targetUserId, { status: requestedStatus, reason } = {}) {
    const target = await platformRepository.users.findById(targetUserId);
    if (!target || target.garageId !== repo.garageId) {
      throw new NotFoundError('Staff member not found in this garage');
    }
    if (target.role !== ROLES.ADMIN && target.role !== ROLES.MECHANIC) {
      throw new ForbiddenError('Cannot modify non-staff accounts');
    }

    const nextStatus =
      requestedStatus ||
      (target.status === USER_STATUS.DEACTIVATED ? USER_STATUS.ACTIVE : USER_STATUS.DEACTIVATED);

    if (nextStatus === USER_STATUS.DEACTIVATED && target.role === ROLES.ADMIN) {
      const garageUsers = await platformRepository.users.find({
        garageId: repo.garageId,
        role: ROLES.ADMIN,
        status: USER_STATUS.ACTIVE,
      });
      if (garageUsers.length <= 1 && target.status === USER_STATUS.ACTIVE) {
        throw new ValidationError('Cannot deactivate the last active Garage Admin (FR-AUTH-07)');
      }
    }

    const updated = await platformRepository.users.updateById(targetUserId, { status: nextStatus });

    // Revoke all refresh tokens & unassign open mechanic jobs when deactivated
    if (nextStatus === USER_STATUS.DEACTIVATED) {
      await platformRepository.refreshTokens.updateMany(
        { userId: targetUserId },
        { revokedAt: new Date() }
      );
      if (target.role === ROLES.MECHANIC) {
        await repo.unassignOpenJobsForMechanic(targetUserId);
      }
    }

    await auditService.recordGarageAudit(repo, {
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action: 'Staff status change',
      entityType: 'User',
      entityId: target.id,
      details: `${target.name}: ${target.status} -> ${nextStatus}`,
      reason: reason || 'Admin staff management action',
    });

    return {
      id: updated.id,
      name: updated.name,
      email: updated.email,
      mobile: updated.mobile,
      role: updated.role,
      garageId: updated.garageId,
      status: updated.status,
      initials: updated.initials,
    };
  },
};
