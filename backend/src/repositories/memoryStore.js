import { buildSeedData } from '../data/seedData.js';

function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

const emptyState = () => ({
  platform: {
    garages: [],
    subscriptions: [],
    users: [],
    refreshTokens: [],
    otpChallenges: [],
    customers: [],
    vehicles: [],
    garageCustomerLinks: [],
    platformAuditLogs: [],
  },
  tenant: {
    services: [],
    bookings: [],
    slotCounters: [],
    jobs: [],
    parts: [],
    stockMovements: [],
    invoices: [],
    invoiceCounters: [],
    sequenceCounters: [],
    payments: [],
    notifications: [],
    auditLogs: [],
    outboxEvents: [],
    chatConversations: [],
  },
  ephemeral: {
    jtiDenylist: new Map(), // jti -> expiresAtMs
    rateLimits: new Map(), // key -> { count, resetAtMs }
    idempotency: new Map(), // key -> { response, expiresAtMs }
    recentPaymentHashes: new Map(), // key -> expiresAtMs
  },
});

let store = emptyState();

export function initMemoryStore({ seed = true } = {}) {
  const fresh = emptyState();
  if (seed) {
    const seeded = buildSeedData();
    fresh.platform = deepClone(seeded.platform);
    fresh.tenant = deepClone(seeded.tenant);
  }
  store = fresh;
  return store;
}

export function getMemoryStore() {
  return store;
}

export function cloneDoc(doc) {
  return doc ? deepClone(doc) : null;
}
