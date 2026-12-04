import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { connectDatabase, disconnectDatabase, getPlatformModels, getTenantModels } from '../config/database.js';
import { buildSeedData } from '../data/seedData.js';

function withMongoIds(docs) {
  return docs.map((d) => {
    const copy = { ...d };
    if (copy.id !== undefined) {
      copy._id = copy.id;
      delete copy.id;
    }
    return copy;
  });
}

async function seedMongo() {
  if (env.storageDriver !== 'mongodb') {
    logger.info('STORAGE_DRIVER is memory; in-memory seed runs automatically on server start.');
    return;
  }

  await connectDatabase({ seed: false });
  const platformModels = getPlatformModels();
  const tenantModels = getTenantModels();
  const existingGarages = await platformModels.Garage.countDocuments();
  if (existingGarages > 0) {
    logger.info('MongoDB already contains seeded garages; skipping duplicate seed.');
    await disconnectDatabase();
    return;
  }

  const data = buildSeedData();

  await Promise.all([
    platformModels.Garage.insertMany(withMongoIds(data.platform.garages)),
    platformModels.Subscription.insertMany(withMongoIds(data.platform.subscriptions)),
    platformModels.User.insertMany(withMongoIds(data.platform.users)),
    platformModels.Customer.insertMany(withMongoIds(data.platform.customers)),
    platformModels.Vehicle.insertMany(withMongoIds(data.platform.vehicles)),
    platformModels.GarageCustomerLink.insertMany(withMongoIds(data.platform.garageCustomerLinks)),
    platformModels.PlatformAuditLog.insertMany(withMongoIds(data.platform.platformAuditLogs)),
  ]);

  await Promise.all([
    tenantModels.ServiceType.insertMany(withMongoIds(data.tenant.services)),
    tenantModels.Booking.insertMany(withMongoIds(data.tenant.bookings)),
    tenantModels.SlotCounter.insertMany(withMongoIds(data.tenant.slotCounters)),
    tenantModels.JobCard.insertMany(withMongoIds(data.tenant.jobs)),
    tenantModels.PartItem.insertMany(withMongoIds(data.tenant.parts)),
    tenantModels.StockMovement.insertMany(withMongoIds(data.tenant.stockMovements)),
    tenantModels.Invoice.insertMany(withMongoIds(data.tenant.invoices)),
    tenantModels.InvoiceCounter.insertMany(withMongoIds(data.tenant.invoiceCounters)),
    tenantModels.SequenceCounter.insertMany(withMongoIds(data.tenant.sequenceCounters)),
    tenantModels.PaymentRecord.insertMany(withMongoIds(data.tenant.payments)),
    tenantModels.Notification.insertMany(withMongoIds(data.tenant.notifications)),
    tenantModels.AuditLog.insertMany(withMongoIds(data.tenant.auditLogs)),
  ]);

  logger.info('MongoDB platform and tenant databases seeded successfully.');
  await disconnectDatabase();
}

seedMongo().catch(async (err) => {
  logger.error('Seed script failed', { error: err?.message || String(err) });
  await disconnectDatabase();
  process.exit(1);
});
