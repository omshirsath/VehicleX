import { getStorageDriver, getTenantModels } from '../config/database.js';
import { getMemoryStore } from '../repositories/memoryStore.js';
import { TenantScopedRepository } from '../repositories/tenantScopedRepository.js';
import { sendTransactionalEmail } from '../integrations/emailAdapter.js';
import { logger } from '../config/logger.js';

let workerTimer = null;

export async function runOutboxCycle() {
  let pending = [];
  if (getStorageDriver() === 'memory') {
    pending = getMemoryStore()
      .tenant.outboxEvents.filter((e) => e.status === 'pending')
      .slice(0, 25);
  } else {
    const docs = await getTenantModels()
      .OutboxEvent.find({ status: 'pending' })
      .sort({ createdAt: 1 })
      .limit(25)
      .lean()
      .exec();
    pending = docs.map((d) => ({ ...d, id: d._id }));
  }

  let processed = 0;
  for (const evt of pending) {
    const repo = new TenantScopedRepository(evt.garageId);
    try {
      if (evt.eventType === 'notification.email') {
        await sendTransactionalEmail(evt.payload);
        if (evt.payload?.notificationId) {
          await repo.notifications.updateById(evt.payload.notificationId, {
            deliveryStatus: evt.attempts > 0 ? 'Retried' : 'Sent',
            retryCount: evt.attempts,
          });
        }
      }
      await repo.outboxEvents.updateById(evt.id, { status: 'published' });
      processed += 1;
    } catch (err) {
      const nextAttempts = (evt.attempts || 0) + 1;
      const failedPermanently = nextAttempts >= 3;
      await repo.outboxEvents.updateById(evt.id, {
        attempts: nextAttempts,
        status: failedPermanently ? 'failed' : 'pending',
        lastError: err.message,
      });
      if (evt.payload?.notificationId) {
        await repo.notifications.updateById(evt.payload.notificationId, {
          deliveryStatus: failedPermanently ? 'Failed' : 'Retried',
          retryCount: nextAttempts,
        });
      }
      logger.warn('Outbox dispatch attempt failed', {
        eventId: evt.id,
        garageId: evt.garageId,
        attempts: nextAttempts,
        failedPermanently,
      });
    }
  }
  return { processed };
}

export function startOutboxWorker(intervalMs = 3000) {
  if (workerTimer) return;
  workerTimer = setInterval(() => {
    runOutboxCycle().catch((err) => {
      logger.error('Outbox worker cycle error', { error: err.message });
    });
  }, intervalMs);
  workerTimer.unref?.();
  logger.info('Outbox background worker started', { intervalMs });
}

export function stopOutboxWorker() {
  if (workerTimer) {
    clearInterval(workerTimer);
    workerTimer = null;
  }
}
