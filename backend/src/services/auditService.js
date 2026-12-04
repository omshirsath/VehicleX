import crypto from 'node:crypto';
import { platformRepository } from '../repositories/platformRepository.js';
import { formatIstDateTime } from '../utils/date.js';

export const auditService = {
  async recordGarageAudit(
    repo,
    { actorId, actorName, actorRole, action, entityType, entityId, details, reason, source = 'API', ipSummary = '' }
  ) {
    return repo.auditLogs.insert({
      id: `aud-${crypto.randomUUID()}`,
      garageId: repo.garageId,
      actorId: actorId || undefined,
      actorName: actorName || 'System',
      actorRole: actorRole || 'system',
      action,
      entityType,
      entityId: String(entityId),
      details,
      reason: reason || undefined,
      source,
      ipSummary,
      timestamp: formatIstDateTime(),
      createdAtMs: Date.now(),
    });
  },

  async recordPlatformAudit({
    actorId,
    actorName,
    actorRole,
    action,
    entityType,
    entityId,
    details,
    reason,
    source = 'API',
    ipSummary = '',
  }) {
    return platformRepository.platformAuditLogs.insert({
      id: `paud-${crypto.randomUUID()}`,
      actorId: actorId || undefined,
      actorName: actorName || 'System',
      actorRole: actorRole || 'system',
      action,
      entityType,
      entityId: String(entityId),
      details,
      reason: reason || undefined,
      source,
      ipSummary,
      timestamp: formatIstDateTime(),
      createdAtMs: Date.now(),
    });
  },
};
