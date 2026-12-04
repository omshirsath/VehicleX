import mongoose from 'mongoose';
import { env } from './env.js';
import { logger } from './logger.js';
import {
  GarageSchema,
  SubscriptionSchema,
  UserSchema,
  RefreshTokenSchema,
  OtpChallengeSchema,
  CustomerSchema,
  VehicleSchema,
  GarageCustomerLinkSchema,
  PlatformAuditLogSchema,
} from '../models/platform/schemas.js';
import {
  ServiceTypeSchema,
  BookingSchema,
  SlotCounterSchema,
  JobCardSchema,
  PartItemSchema,
  StockMovementSchema,
  InvoiceSchema,
  InvoiceCounterSchema,
  SequenceCounterSchema,
  PaymentRecordSchema,
  NotificationSchema,
  AuditLogSchema,
  OutboxEventSchema,
  ChatConversationSchema,
} from '../models/tenant/schemas.js';
import { initMemoryStore } from '../repositories/memoryStore.js';

let platformConn = null;
let tenantConn = null;
let platformModels = null;
let tenantModels = null;
let initialized = false;

export function getStorageDriver() {
  return env.storageDriver;
}

export function getPlatformModels() {
  if (!platformModels) {
    throw new Error('Platform MongoDB models are not initialized');
  }
  return platformModels;
}

export function getTenantModels() {
  if (!tenantModels) {
    throw new Error('Tenant MongoDB models are not initialized');
  }
  return tenantModels;
}

export async function connectDatabase({ seed = env.seedDemoData } = {}) {
  if (initialized) return;

  if (env.storageDriver === 'memory') {
    initMemoryStore({ seed });
    initialized = true;
    logger.info('Database initialized in memory driver mode', { seed });
    return;
  }

  platformConn = await mongoose.createConnection(env.mongodbPlatformUri, {
    maxPoolSize: 20,
    serverSelectionTimeoutMS: 5000,
  }).asPromise();

  tenantConn = await mongoose.createConnection(env.mongodbTenantUri, {
    maxPoolSize: 30,
    serverSelectionTimeoutMS: 5000,
  }).asPromise();

  platformModels = {
    Garage: platformConn.model('Garage', GarageSchema),
    Subscription: platformConn.model('Subscription', SubscriptionSchema),
    User: platformConn.model('User', UserSchema),
    RefreshToken: platformConn.model('RefreshToken', RefreshTokenSchema),
    OtpChallenge: platformConn.model('OtpChallenge', OtpChallengeSchema),
    Customer: platformConn.model('Customer', CustomerSchema),
    Vehicle: platformConn.model('Vehicle', VehicleSchema),
    GarageCustomerLink: platformConn.model('GarageCustomerLink', GarageCustomerLinkSchema),
    PlatformAuditLog: platformConn.model('PlatformAuditLog', PlatformAuditLogSchema),
  };

  tenantModels = {
    ServiceType: tenantConn.model('ServiceType', ServiceTypeSchema),
    Booking: tenantConn.model('Booking', BookingSchema),
    SlotCounter: tenantConn.model('SlotCounter', SlotCounterSchema),
    JobCard: tenantConn.model('JobCard', JobCardSchema),
    PartItem: tenantConn.model('PartItem', PartItemSchema),
    StockMovement: tenantConn.model('StockMovement', StockMovementSchema),
    Invoice: tenantConn.model('Invoice', InvoiceSchema),
    InvoiceCounter: tenantConn.model('InvoiceCounter', InvoiceCounterSchema),
    SequenceCounter: tenantConn.model('SequenceCounter', SequenceCounterSchema),
    PaymentRecord: tenantConn.model('PaymentRecord', PaymentRecordSchema),
    Notification: tenantConn.model('Notification', NotificationSchema),
    AuditLog: tenantConn.model('AuditLog', AuditLogSchema),
    OutboxEvent: tenantConn.model('OutboxEvent', OutboxEventSchema),
    ChatConversation: tenantConn.model('ChatConversation', ChatConversationSchema),
  };

  await Promise.all([
    ...Object.values(platformModels).map((m) => m.syncIndexes()),
    ...Object.values(tenantModels).map((m) => m.syncIndexes()),
  ]);

  initialized = true;
  logger.info('MongoDB platform and tenant databases connected');
}

export async function disconnectDatabase() {
  if (platformConn) {
    await platformConn.close();
    platformConn = null;
    platformModels = null;
  }
  if (tenantConn) {
    await tenantConn.close();
    tenantConn = null;
    tenantModels = null;
  }
  initialized = false;
}
