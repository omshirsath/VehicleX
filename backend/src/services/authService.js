import crypto from 'node:crypto';
import { platformRepository } from '../repositories/platformRepository.js';
import { cacheStore } from '../integrations/redisAdapter.js';
import { sendTransactionalEmail } from '../integrations/emailAdapter.js';
import { env } from '../config/env.js';
import {
  generateOpaqueToken,
  generateOtpCode,
  hashPassword,
  sha256,
  signAccessJwt,
  verifyPassword,
} from '../utils/crypto.js';
import { initialsFromName, normalizeMobile } from '../utils/sanitize.js';
import { formatIstDate } from '../utils/date.js';
import { AuthError, ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../utils/AppError.js';
import { ERROR_CODES } from '../constants/errors.js';
import { ROLES } from '../constants/roles.js';
import { USER_STATUS } from '../constants/statuses.js';
import { auditService } from './auditService.js';

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_DURATION_MS = 15 * 60 * 1000;
const RESEND_COOLDOWN_MS = 60 * 1000;

function sanitizeUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    mobile: user.mobile,
    role: user.role,
    garageId: user.garageId,
    status: user.status,
    initials: user.initials,
    customerId: user.customerId,
  };
}

async function issueSessionTokens(user, familyId = crypto.randomUUID()) {
  const { token: accessToken, exp } = signAccessJwt({
    sub: user.id,
    role: user.role,
    garageId: user.garageId || null,
    customerId: user.customerId || null,
  });
  const refreshRaw = generateOpaqueToken(48);
  const refreshHash = sha256(refreshRaw);
  const expiresAt = new Date(Date.now() + env.refreshTokenTtlDays * 24 * 60 * 60 * 1000);

  await platformRepository.refreshTokens.insert({
    id: `rt-${crypto.randomUUID()}`,
    userId: user.id,
    familyId,
    tokenHash: refreshHash,
    expiresAt,
    revokedAt: null,
    replacedByHash: null,
    createdAt: new Date(),
  });

  return {
    accessToken,
    refreshToken: refreshRaw,
    expiresIn: env.accessTokenTtlSeconds,
    exp,
  };
}

export const authService = {
  async registerCustomer({ name, mobile, email, password }) {
    const normalizedEmail = email.toLowerCase().trim();
    const normalizedMob = normalizeMobile(mobile);

    const existingUser = await platformRepository.findUserByEmailOrMobile(normalizedEmail, mobile);
    if (existingUser) {
      throw new ConflictError(
        'Unable to complete registration with these details. Try logging in or resetting your password.',
        ERROR_CODES.DUPLICATE_RECORD
      );
    }

    // Check if a walk-in customer profile already exists with this mobile (FR-CUST-05)
    let customer = await platformRepository.customers.findOne({ mobileNormalized: normalizedMob });
    if (!customer) {
      customer = await platformRepository.customers.insert({
        id: `cust-${crypto.randomUUID()}`,
        name,
        mobile,
        mobileNormalized: normalizedMob,
        email: normalizedEmail,
        address: '',
        verified: false,
        internalNotesByGarage: {},
        notifyReminders: true,
        notifyBookingAlerts: true,
        createdAt: formatIstDate(),
      });
    }

    const userId = `usr-${crypto.randomUUID()}`;
    await platformRepository.users.insert({
      id: userId,
      name,
      email: normalizedEmail,
      mobile,
      mobileNormalized: normalizedMob,
      passwordHash: hashPassword(password),
      role: ROLES.CUSTOMER,
      status: USER_STATUS.PENDING_VERIFICATION,
      initials: initialsFromName(name),
      customerId: customer.id,
      failedLoginAttempts: 0,
      lockUntil: 0,
      lastActivityAt: Date.now(),
      createdAt: formatIstDate(),
    });

    const otpCode = generateOtpCode();
    const ttlMs = env.otpTtlMinutes * 60 * 1000;
    await platformRepository.otpChallenges.insert({
      id: `otp-${crypto.randomUUID()}`,
      userId,
      purpose: 'verify',
      channel: 'mobile',
      codeHash: sha256(otpCode),
      attempts: 0,
      lockUntil: 0,
      lastSentAt: Date.now(),
      expiresAt: Date.now() + ttlMs,
      consumedAt: null,
    });

    sendTransactionalEmail({
      to: normalizedEmail,
      subject: 'VSMS Verification OTP',
      text: `Your VSMS verification code is ${otpCode}. It expires in ${env.otpTtlMinutes} minutes.`,
    }).catch(() => {});

    const res = {
      userId,
      customerId: customer.id,
      expiresInSeconds: env.otpTtlMinutes * 60,
    };
    if (env.exposeDevOtp) {
      res.devOtpPreview = otpCode;
    }
    return res;
  },

  async verifyOtp({ userId, otp }) {
    const user = await platformRepository.users.findById(userId);
    if (!user) throw new NotFoundError('User not found');

    const challenges = await platformRepository.otpChallenges.find({ userId, purpose: 'verify' });
    const challenge = challenges.filter((c) => !c.consumedAt).sort((a, b) => b.lastSentAt - a.lastSentAt)[0];
    if (!challenge) {
      throw new ValidationError('No active OTP challenge found. Please request a new OTP.');
    }
    if (challenge.lockUntil && Date.now() < challenge.lockUntil) {
      throw new ForbiddenError(
        'Verification locked for 15 minutes after 5 failed attempts.',
        ERROR_CODES.ACCOUNT_LOCKED
      );
    }
    if (Date.now() > challenge.expiresAt) {
      throw new ValidationError('OTP has expired. Please request a new OTP.');
    }
    if (sha256(otp.trim()) !== challenge.codeHash) {
      const nextAttempts = (challenge.attempts || 0) + 1;
      const lockUntil = nextAttempts >= MAX_FAILED_ATTEMPTS ? Date.now() + LOCK_DURATION_MS : 0;
      await platformRepository.otpChallenges.updateById(challenge.id, {
        attempts: nextAttempts,
        lockUntil,
      });
      if (lockUntil > 0) {
        throw new ForbiddenError(
          'Verification locked for 15 minutes after 5 failed attempts.',
          ERROR_CODES.ACCOUNT_LOCKED
        );
      }
      throw new ValidationError(
        `Invalid OTP. ${MAX_FAILED_ATTEMPTS - nextAttempts} attempts remaining.`
      );
    }

    await platformRepository.otpChallenges.updateById(challenge.id, { consumedAt: Date.now() });
    const updatedUser = await platformRepository.users.updateById(userId, {
      status: USER_STATUS.ACTIVE,
      lastActivityAt: Date.now(),
    });
    if (user.customerId) {
      await platformRepository.customers.updateById(user.customerId, {
        verified: true,
        email: user.email,
      });
    }

    const tokens = await issueSessionTokens(updatedUser);
    return {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      expiresIn: tokens.expiresIn,
      user: sanitizeUser(updatedUser),
    };
  },

  async resendOtp({ userId }) {
    const user = await platformRepository.users.findById(userId);
    if (!user) throw new NotFoundError('User not found');

    const challenges = await platformRepository.otpChallenges.find({ userId, purpose: 'verify' });
    const latest = challenges.sort((a, b) => b.lastSentAt - a.lastSentAt)[0];
    if (latest && latest.lockUntil && Date.now() < latest.lockUntil) {
      throw new ForbiddenError('Verification locked for 15 minutes.', ERROR_CODES.ACCOUNT_LOCKED);
    }
    if (latest && Date.now() - latest.lastSentAt < RESEND_COOLDOWN_MS) {
      throw new ValidationError('Please wait 60 seconds before requesting another OTP.');
    }

    const otpCode = generateOtpCode();
    await platformRepository.otpChallenges.insert({
      id: `otp-${crypto.randomUUID()}`,
      userId,
      purpose: 'verify',
      channel: 'mobile',
      codeHash: sha256(otpCode),
      attempts: 0,
      lockUntil: 0,
      lastSentAt: Date.now(),
      expiresAt: Date.now() + env.otpTtlMinutes * 60 * 1000,
      consumedAt: null,
    });

    const out = { expiresInSeconds: env.otpTtlMinutes * 60 };
    if (env.exposeDevOtp) out.devOtpPreview = otpCode;
    return out;
  },

  async login({ identifier, password, ip }) {
    const user = await platformRepository.findUserByIdentifier(identifier);

    if (!user) {
      throw new AuthError('Invalid credentials. Please check your email/mobile or password.');
    }

    if (user.status === USER_STATUS.DEACTIVATED) {
      throw new ForbiddenError(
        'Account deactivated by Garage Admin. Contact your workshop manager.',
        ERROR_CODES.FORBIDDEN
      );
    }

    if (user.role !== ROLES.CUSTOMER && user.status === USER_STATUS.PENDING_VERIFICATION) {
      throw new ForbiddenError(
        'Staff account is pending invitation acceptance. Please set your password via the invite link.',
        ERROR_CODES.FORBIDDEN
      );
    }

    if (user.lockUntil && Date.now() < user.lockUntil) {
      throw new ForbiddenError(
        'Account temporarily locked after 5 failed attempts. Try again in 15 minutes.',
        ERROR_CODES.ACCOUNT_LOCKED
      );
    }

    if (!verifyPassword(password, user.passwordHash)) {
      const nextAttempts = (user.failedLoginAttempts || 0) + 1;
      const lockUntil = nextAttempts >= MAX_FAILED_ATTEMPTS ? Date.now() + LOCK_DURATION_MS : 0;
      await platformRepository.users.updateById(user.id, {
        failedLoginAttempts: nextAttempts,
        lockUntil,
      });
      await auditService.recordPlatformAudit({
        actorId: user.id,
        actorName: user.name,
        actorRole: user.role,
        action: lockUntil ? 'Account locked after failed logins' : 'Login failure',
        entityType: 'User',
        entityId: user.id,
        details: `Failed login attempt ${nextAttempts}`,
        ipSummary: ip || '',
      });
      if (lockUntil) {
        throw new ForbiddenError(
          'Account locked for 15 minutes after 5 consecutive failed attempts.',
          ERROR_CODES.ACCOUNT_LOCKED
        );
      }
      throw new AuthError('Invalid credentials. Please check your email/mobile or password.');
    }

    const updatedUser = await platformRepository.users.updateById(user.id, {
      failedLoginAttempts: 0,
      lockUntil: 0,
      lastActivityAt: Date.now(),
    });

    await auditService.recordPlatformAudit({
      actorId: user.id,
      actorName: user.name,
      actorRole: user.role,
      action: 'Login success',
      entityType: 'User',
      entityId: user.id,
      details: `Authenticated as ${user.role}`,
      ipSummary: ip || '',
    });

    const tokens = await issueSessionTokens(updatedUser);
    return {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      expiresIn: tokens.expiresIn,
      user: sanitizeUser(updatedUser),
    };
  },

  async refresh({ refreshToken }) {
    if (!refreshToken) {
      throw new AuthError('Refresh token is required', ERROR_CODES.UNAUTHORIZED);
    }
    const tokenHash = sha256(refreshToken);
    const stored = await platformRepository.refreshTokens.findOne({ tokenHash });
    if (!stored) {
      throw new AuthError('Invalid refresh token', ERROR_CODES.UNAUTHORIZED);
    }
    if (stored.revokedAt) {
      // Reuse of a rotated refresh token -> revoke entire token family (Architecture p.3)
      await platformRepository.refreshTokens.updateMany(
        { familyId: stored.familyId },
        { revokedAt: new Date() }
      );
      throw new AuthError('Refresh token reuse detected. Session revoked.', ERROR_CODES.UNAUTHORIZED);
    }
    if (new Date(stored.expiresAt).getTime() <= Date.now()) {
      throw new AuthError('Refresh token expired', ERROR_CODES.TOKEN_EXPIRED);
    }

    const user = await platformRepository.users.findById(stored.userId);
    if (!user || user.status === USER_STATUS.DEACTIVATED) {
      throw new AuthError('User account is inactive', ERROR_CODES.UNAUTHORIZED);
    }

    const nextTokens = await issueSessionTokens(user, stored.familyId);
    await platformRepository.refreshTokens.updateById(stored.id, {
      revokedAt: new Date(),
      replacedByHash: sha256(nextTokens.refreshToken),
    });

    return {
      accessToken: nextTokens.accessToken,
      refreshToken: nextTokens.refreshToken,
      expiresIn: nextTokens.expiresIn,
      user: sanitizeUser(user),
    };
  },

  async forgotPassword({ identifier }) {
    const user = await platformRepository.findUserByIdentifier(identifier);
    if (!user) {
      // Neutral response per FR-AUTH-04
      return { sent: true };
    }

    const rawToken = generateOpaqueToken(24);
    await platformRepository.otpChallenges.insert({
      id: `rst-${crypto.randomUUID()}`,
      userId: user.id,
      purpose: 'reset',
      channel: 'email',
      codeHash: sha256(rawToken),
      attempts: 0,
      lockUntil: 0,
      lastSentAt: Date.now(),
      expiresAt: Date.now() + env.resetTokenTtlMinutes * 60 * 1000,
      consumedAt: null,
    });

    sendTransactionalEmail({
      to: user.email,
      subject: 'VSMS Password Reset',
      text: `Use this single-use token to reset your VSMS password (valid 30 min): ${rawToken}`,
    }).catch(() => {});

    const result = { sent: true };
    if (env.exposeDevOtp) result.devResetTokenPreview = rawToken;
    return result;
  },

  async resetPassword({ token, newPassword }) {
    const tokenHash = sha256(token);
    const challenge = await platformRepository.findActiveChallengeByTokenHash('reset', tokenHash);
    if (!challenge || Date.now() > challenge.expiresAt) {
      throw new ValidationError('Invalid or expired password reset token');
    }

    await platformRepository.otpChallenges.updateById(challenge.id, { consumedAt: Date.now() });
    await platformRepository.users.updateById(challenge.userId, {
      passwordHash: hashPassword(newPassword),
      failedLoginAttempts: 0,
      lockUntil: 0,
    });
    // Invalidate all existing sessions
    await platformRepository.refreshTokens.updateMany(
      { userId: challenge.userId },
      { revokedAt: new Date() }
    );
    await auditService.recordPlatformAudit({
      actorId: challenge.userId,
      actorName: challenge.userId,
      actorRole: 'user',
      action: 'Password reset completed',
      entityType: 'User',
      entityId: challenge.userId,
      details: 'Password reset via single-use token; all refresh sessions revoked',
    });
    return { reset: true };
  },

  async acceptInvite({ token, password }) {
    const tokenHash = sha256(token);
    const challenge = await platformRepository.findActiveChallengeByTokenHash('invite', tokenHash);
    if (!challenge || Date.now() > challenge.expiresAt) {
      throw new ValidationError('Invalid or expired invitation token');
    }
    await platformRepository.otpChallenges.updateById(challenge.id, { consumedAt: Date.now() });
    const updatedUser = await platformRepository.users.updateById(challenge.userId, {
      passwordHash: hashPassword(password),
      status: USER_STATUS.ACTIVE,
      lastActivityAt: Date.now(),
    });
    const tokens = await issueSessionTokens(updatedUser);
    return {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      expiresIn: tokens.expiresIn,
      user: sanitizeUser(updatedUser),
    };
  },

  async logout({ jti, exp, refreshToken }) {
    if (jti) {
      const ttl = exp ? Math.max(1, exp - Math.floor(Date.now() / 1000)) : env.accessTokenTtlSeconds;
      await cacheStore.denylistJti(jti, ttl);
    }
    if (refreshToken) {
      const stored = await platformRepository.refreshTokens.findOne({ tokenHash: sha256(refreshToken) });
      if (stored) {
        await platformRepository.refreshTokens.updateMany(
          { familyId: stored.familyId },
          { revokedAt: new Date() }
        );
      }
    }
    return { loggedOut: true };
  },

  async getMe(user) {
    const garage = user.garageId ? await platformRepository.garages.findById(user.garageId) : null;
    return {
      user: sanitizeUser(user),
      garage,
    };
  },
};
