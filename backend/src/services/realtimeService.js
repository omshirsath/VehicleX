import { EventEmitter } from 'node:events';

const bus = new EventEmitter();
bus.setMaxListeners(500);

const clients = new Set();

export const realtimeService = {
  addClient({ res, userId, role, garageId, customerId }) {
    const client = { res, userId, role, garageId, customerId };
    clients.add(client);
    return () => {
      clients.delete(client);
    };
  },

  publish({ eventType, garageId, targetUserId, targetCustomerId, payload }) {
    const event = {
      eventType,
      garageId,
      targetUserId,
      targetCustomerId,
      payload,
      timestamp: new Date().toISOString(),
    };
    bus.emit('event', event);

    for (const client of clients) {
      const sameUser = targetUserId && client.userId === targetUserId;
      const sameCustomer =
        targetCustomerId && client.role === 'customer' && client.customerId === targetCustomerId;
      const sameGarageStaff =
        garageId &&
        (client.role === 'admin' || client.role === 'mechanic') &&
        client.garageId === garageId;

      if (sameUser || sameCustomer || sameGarageStaff) {
        try {
          client.res.write(`event: ${eventType}\n`);
          client.res.write(`data: ${JSON.stringify(event)}\n\n`);
        } catch {
          clients.delete(client);
        }
      }
    }
  },

  onEvent(listener) {
    bus.on('event', listener);
    return () => bus.off('event', listener);
  },
};
