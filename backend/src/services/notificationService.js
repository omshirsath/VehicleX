import crypto from 'node:crypto';
import { getStorageDriver, getTenantModels } from '../config/database.js';
import { getMemoryStore, cloneDoc } from '../repositories/memoryStore.js';
import { platformRepository } from '../repositories/platformRepository.js';
import { TenantScopedRepository } from '../repositories/tenantScopedRepository.js';
import { formatIstDateTime } from '../utils/date.js';
import { realtimeService } from './realtimeService.js';

export const notificationService = {
  async enqueue(repo, { recipientUserId, title, body, channel = 'in-app', emailSubject }) {
    const user = recipientUserId ? await platformRepository.users.findById(recipientUserId) : null;
    const notif = await repo.notifications.insert({
      id: `notif-${crypto.randomUUID()}`,
      garageId: repo.garageId,
      recipientUserId,
      title,
      body,
      channel,
      deliveryStatus: channel === 'email' ? 'Queued' : 'Sent',
      retryCount: 0,
      read: false,
      createdAt: formatIstDateTime(),
      createdAtMs: Date.now(),
    });

    if (channel === 'email' && user?.email) {
      await repo.outboxEvents.insert({
        id: `outbox-${crypto.randomUUID()}`,
        garageId: repo.garageId,
        eventType: 'notification.email',
        payload: {
          notificationId: notif.id,
          to: user.email,
          subject: emailSubject || title,
          text: body,
        },
        status: 'pending',
        attempts: 0,
        createdAt: Date.now(),
      });
    }

    realtimeService.publish({
      eventType: 'notification.created',
      garageId: repo.garageId,
      targetUserId: recipientUserId,
      payload: notif,
    });

    return notif;
  },

  async listForUser(user) {
    if (getStorageDriver() === 'memory') {
      const items = getMemoryStore()
        .tenant.notifications.filter((n) => n.recipientUserId === user.id)
        .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0))
        .map(cloneDoc);
      return {
        notifications: items,
        unreadCount: items.filter((n) => !n.read).length,
      };
    }

    const docs = await getTenantModels()
      .Notification.find({ recipientUserId: user.id })
      .sort({ createdAtMs: -1 })
      .limit(100)
      .lean()
      .exec();
    const items = docs.map((d) => {
      const obj = { ...d, id: d._id };
      delete obj._id;
      return obj;
    });
    return {
      notifications: items,
      unreadCount: items.filter((n) => !n.read).length,
    };
  },

  async markAllRead(user) {
    if (getStorageDriver() === 'memory') {
      let updated = 0;
      for (const n of getMemoryStore().tenant.notifications) {
        if (n.recipientUserId === user.id && !n.read) {
          n.read = true;
          updated += 1;
        }
      }
      return { updated };
    }
    const res = await getTenantModels()
      .Notification.updateMany({ recipientUserId: user.id, read: false }, { $set: { read: true } })
      .exec();
    return { updated: res.modifiedCount || 0 };
  },

  async listGarageNotifications(garageId) {
    const repo = new TenantScopedRepository(garageId);
    return repo.notifications.find({}, { sortField: 'createdAtMs', sortDir: -1, limit: 100 });
  },
};
