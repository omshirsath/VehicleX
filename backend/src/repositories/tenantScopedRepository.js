import { getStorageDriver, getTenantModels } from '../config/database.js';
import { getMemoryStore, cloneDoc } from './memoryStore.js';
import { ForbiddenError } from '../utils/AppError.js';
import { ERROR_CODES } from '../constants/errors.js';

function stripMongoId(doc) {
  if (!doc) return null;
  const obj = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
  if (obj._id !== undefined && obj.id === undefined) {
    obj.id = obj._id;
  }
  delete obj._id;
  return obj;
}

function toMongoDoc(doc) {
  const copy = { ...doc };
  if (copy.id !== undefined) {
    copy._id = copy.id;
    delete copy.id;
  }
  return copy;
}

/**
 * TENANT-ISOLATION BOUNDARY (Architecture p.3)
 * Every tenant query and write MUST go through this class initialized with a validated garageId.
 * Raw database handles are never exported to domain services.
 */
export class TenantScopedRepository {
  constructor(garageId) {
    if (!garageId || typeof garageId !== 'string') {
      throw new ForbiddenError('Valid garage tenant context is required', ERROR_CODES.TENANT_MISMATCH);
    }
    this.garageId = garageId;
  }

  assertNoConflictingGarageId(obj) {
    if (obj && obj.garageId !== undefined && obj.garageId !== this.garageId) {
      throw new ForbiddenError(
        `Cross-tenant access denied for garage ${obj.garageId}`,
        ERROR_CODES.TENANT_MISMATCH
      );
    }
  }

  collection(memoryKey, modelName) {
    const garageId = this.garageId;
    const self = this;

    return {
      async find(filter = {}, { sortField, sortDir = -1, limit } = {}) {
        self.assertNoConflictingGarageId(filter);
        if (getStorageDriver() === 'memory') {
          const list = getMemoryStore().tenant[memoryKey].filter((item) => {
            if (item.garageId !== garageId) return false;
            return Object.entries(filter).every(([k, v]) => {
              if (k === 'garageId' || v === undefined) return true;
              return item[k] === v;
            });
          });
          if (sortField) {
            list.sort((a, b) => {
              const av = a[sortField] ?? 0;
              const bv = b[sortField] ?? 0;
              return av < bv ? -1 * sortDir : av > bv ? 1 * sortDir : 0;
            });
          }
          const sliced = limit ? list.slice(0, limit) : list;
          return sliced.map(cloneDoc);
        }
        const q = { ...filter, garageId };
        if (q.id !== undefined) {
          q._id = q.id;
          delete q.id;
        }
        let query = getTenantModels()[modelName].find(q).lean();
        if (sortField) query = query.sort({ [sortField]: sortDir });
        if (limit) query = query.limit(limit);
        const docs = await query.exec();
        return docs.map(stripMongoId);
      },

      async findById(id) {
        if (getStorageDriver() === 'memory') {
          const found = getMemoryStore().tenant[memoryKey].find(
            (item) => item.id === id && item.garageId === garageId
          );
          return cloneDoc(found);
        }
        const doc = await getTenantModels()[modelName]
          .findOne({ _id: id, garageId })
          .lean()
          .exec();
        return stripMongoId(doc);
      },

      async findOne(filter = {}) {
        self.assertNoConflictingGarageId(filter);
        if (getStorageDriver() === 'memory') {
          const found = getMemoryStore().tenant[memoryKey].find((item) => {
            if (item.garageId !== garageId) return false;
            return Object.entries(filter).every(([k, v]) => {
              if (k === 'garageId' || v === undefined) return true;
              return item[k] === v;
            });
          });
          return cloneDoc(found);
        }
        const q = { ...filter, garageId };
        if (q.id !== undefined) {
          q._id = q.id;
          delete q.id;
        }
        const doc = await getTenantModels()[modelName].findOne(q).lean().exec();
        return stripMongoId(doc);
      },

      async insert(doc) {
        self.assertNoConflictingGarageId(doc);
        const scopedDoc = { ...doc, garageId };
        if (getStorageDriver() === 'memory') {
          const copy = cloneDoc(scopedDoc);
          getMemoryStore().tenant[memoryKey].push(copy);
          return cloneDoc(copy);
        }
        const created = await getTenantModels()[modelName].create(toMongoDoc(scopedDoc));
        return stripMongoId(created);
      },

      async updateById(id, patch) {
        self.assertNoConflictingGarageId(patch);
        const safePatch = { ...patch, garageId };
        if (getStorageDriver() === 'memory') {
          const list = getMemoryStore().tenant[memoryKey];
          const idx = list.findIndex((item) => item.id === id && item.garageId === garageId);
          if (idx === -1) return null;
          list[idx] = { ...list[idx], ...cloneDoc(safePatch) };
          return cloneDoc(list[idx]);
        }
        const updated = await getTenantModels()[modelName]
          .findOneAndUpdate({ _id: id, garageId }, { $set: safePatch }, { new: true })
          .lean()
          .exec();
        return stripMongoId(updated);
      },

      async count(filter = {}) {
        self.assertNoConflictingGarageId(filter);
        if (getStorageDriver() === 'memory') {
          return getMemoryStore().tenant[memoryKey].filter((item) => {
            if (item.garageId !== garageId) return false;
            return Object.entries(filter).every(([k, v]) =>
              k === 'garageId' || v === undefined ? true : item[k] === v
            );
          }).length;
        }
        return getTenantModels()[modelName].countDocuments({ ...filter, garageId }).exec();
      },
    };
  }

  get services() {
    return this.collection('services', 'ServiceType');
  }
  get bookings() {
    return this.collection('bookings', 'Booking');
  }
  get jobs() {
    return this.collection('jobs', 'JobCard');
  }
  get parts() {
    return this.collection('parts', 'PartItem');
  }
  get stockMovements() {
    return this.collection('stockMovements', 'StockMovement');
  }
  get invoices() {
    return this.collection('invoices', 'Invoice');
  }
  get payments() {
    return this.collection('payments', 'PaymentRecord');
  }
  get notifications() {
    return this.collection('notifications', 'Notification');
  }
  get auditLogs() {
    return this.collection('auditLogs', 'AuditLog');
  }
  get outboxEvents() {
    return this.collection('outboxEvents', 'OutboxEvent');
  }
  get chatConversations() {
    return this.collection('chatConversations', 'ChatConversation');
  }

  // Atomic slot counter reservation (FR-BKG-03)
  async reserveSlot(date, slotTime, capacity) {
    if (capacity <= 0) return false;
    if (getStorageDriver() === 'memory') {
      const counters = getMemoryStore().tenant.slotCounters;
      let counter = counters.find(
        (c) => c.garageId === this.garageId && c.date === date && c.slotTime === slotTime
      );
      if (!counter) {
        counter = {
          id: `${this.garageId}|${date}|${slotTime}`,
          garageId: this.garageId,
          date,
          slotTime,
          bookedCount: 0,
        };
        counters.push(counter);
      }
      if (counter.bookedCount >= capacity) return false;
      counter.bookedCount += 1;
      return true;
    }

    const SlotCounter = getTenantModels().SlotCounter;
    const id = `${this.garageId}|${date}|${slotTime}`;
    await SlotCounter.updateOne(
      { _id: id, garageId: this.garageId, date, slotTime },
      { $setOnInsert: { bookedCount: 0 } },
      { upsert: true }
    ).exec();
    const res = await SlotCounter.findOneAndUpdate(
      { _id: id, garageId: this.garageId, bookedCount: { $lt: capacity } },
      { $inc: { bookedCount: 1 } },
      { new: true }
    ).exec();
    return Boolean(res);
  }

  async releaseSlot(date, slotTime) {
    if (getStorageDriver() === 'memory') {
      const counter = getMemoryStore().tenant.slotCounters.find(
        (c) => c.garageId === this.garageId && c.date === date && c.slotTime === slotTime
      );
      if (counter && counter.bookedCount > 0) {
        counter.bookedCount -= 1;
      }
      return;
    }
    const SlotCounter = getTenantModels().SlotCounter;
    await SlotCounter.findOneAndUpdate(
      { garageId: this.garageId, date, slotTime, bookedCount: { $gt: 0 } },
      { $inc: { bookedCount: -1 } }
    ).exec();
  }

  async getSlotCountsForDate(date) {
    if (getStorageDriver() === 'memory') {
      const rows = getMemoryStore().tenant.slotCounters.filter(
        (c) => c.garageId === this.garageId && c.date === date
      );
      return Object.fromEntries(rows.map((r) => [r.slotTime, r.bookedCount]));
    }
    const rows = await getTenantModels()
      .SlotCounter.find({ garageId: this.garageId, date })
      .lean()
      .exec();
    return Object.fromEntries(rows.map((r) => [r.slotTime, r.bookedCount]));
  }

  // Optimistic locking update for JobCard (FR-JOB-12)
  async updateJobOptimistic(jobId, expectedVersion, buildUpdatedFields) {
    if (getStorageDriver() === 'memory') {
      const list = getMemoryStore().tenant.jobs;
      const idx = list.findIndex((j) => j.id === jobId && j.garageId === this.garageId);
      if (idx === -1) return { status: 'not_found' };
      const current = list[idx];
      if (expectedVersion !== undefined && expectedVersion !== null && current.version !== expectedVersion) {
        return { status: 'conflict', current: cloneDoc(current) };
      }
      const patch =
        typeof buildUpdatedFields === 'function'
          ? buildUpdatedFields(cloneDoc(current))
          : buildUpdatedFields;
      const updated = {
        ...current,
        ...cloneDoc(patch),
        garageId: this.garageId,
        version: current.version + 1,
      };
      list[idx] = updated;
      return { status: 'ok', job: cloneDoc(updated) };
    }

    const JobCard = getTenantModels().JobCard;
    const current = await JobCard.findOne({ _id: jobId, garageId: this.garageId }).lean().exec();
    if (!current) return { status: 'not_found' };
    const cleanCurrent = stripMongoId(current);
    if (expectedVersion !== undefined && expectedVersion !== null && cleanCurrent.version !== expectedVersion) {
      return { status: 'conflict', current: cleanCurrent };
    }
    const patch =
      typeof buildUpdatedFields === 'function' ? buildUpdatedFields(cleanCurrent) : buildUpdatedFields;
    const query = { _id: jobId, garageId: this.garageId, version: cleanCurrent.version };
    const updated = await JobCard.findOneAndUpdate(
      query,
      { $set: { ...patch, garageId: this.garageId }, $inc: { version: 1 } },
      { new: true }
    )
      .lean()
      .exec();
    if (!updated) return { status: 'conflict', current: cleanCurrent };
    return { status: 'ok', job: stripMongoId(updated) };
  }

  // Atomic stock adjustment (FR-PART-02, FR-PART-03, FR-PART-04)
  async adjustPartStockAtomic(partId, qtyDelta, { allowNegative = false, clampAtZero = false } = {}) {
    if (getStorageDriver() === 'memory') {
      const list = getMemoryStore().tenant.parts;
      const idx = list.findIndex((p) => p.id === partId && p.garageId === this.garageId);
      if (idx === -1) return { status: 'not_found' };
      const current = list[idx];
      const rawNext = current.stock + qtyDelta;
      if (rawNext < 0 && !allowNegative) {
        return { status: 'insufficient', available: current.stock, part: cloneDoc(current) };
      }
      const nextStock = clampAtZero ? Math.max(0, rawNext) : rawNext;
      list[idx] = { ...current, stock: nextStock };
      return { status: 'ok', part: cloneDoc(list[idx]), balanceAfter: nextStock };
    }

    const PartItem = getTenantModels().PartItem;
    const current = await PartItem.findOne({ _id: partId, garageId: this.garageId }).lean().exec();
    if (!current) return { status: 'not_found' };

    if (qtyDelta < 0 && !allowNegative) {
      const updated = await PartItem.findOneAndUpdate(
        { _id: partId, garageId: this.garageId, stock: { $gte: Math.abs(qtyDelta) } },
        { $inc: { stock: qtyDelta } },
        { new: true }
      )
        .lean()
        .exec();
      if (!updated) {
        return { status: 'insufficient', available: current.stock, part: stripMongoId(current) };
      }
      const clean = stripMongoId(updated);
      return { status: 'ok', part: clean, balanceAfter: clean.stock };
    }

    if (clampAtZero && current.stock + qtyDelta < 0) {
      const updated = await PartItem.findOneAndUpdate(
        { _id: partId, garageId: this.garageId },
        { $set: { stock: 0 } },
        { new: true }
      )
        .lean()
        .exec();
      const clean = stripMongoId(updated);
      return { status: 'ok', part: clean, balanceAfter: 0 };
    }

    const updated = await PartItem.findOneAndUpdate(
      { _id: partId, garageId: this.garageId },
      { $inc: { stock: qtyDelta } },
      { new: true }
    )
      .lean()
      .exec();
    const clean = stripMongoId(updated);
    return { status: 'ok', part: clean, balanceAfter: clean.stock };
  }

  // Atomic sequential invoice number counter per garage (FR-BILL-02)
  async nextInvoiceSequence() {
    if (getStorageDriver() === 'memory') {
      const counters = getMemoryStore().tenant.invoiceCounters;
      let counter = counters.find((c) => c.garageId === this.garageId);
      if (!counter) {
        counter = { id: this.garageId, garageId: this.garageId, seq: 0 };
        counters.push(counter);
      }
      counter.seq += 1;
      return counter.seq;
    }
    const InvoiceCounter = getTenantModels().InvoiceCounter;
    const updated = await InvoiceCounter.findOneAndUpdate(
      { _id: this.garageId, garageId: this.garageId },
      { $inc: { seq: 1 } },
      { upsert: true, new: true }
    )
      .lean()
      .exec();
    return updated.seq;
  }

  // Atomic named sequence counter per garage (bookings, jobs)
  async nextNamedSequence(name, initialBeforeFirst = 0) {
    const id = `${this.garageId}|${name}`;
    if (getStorageDriver() === 'memory') {
      const counters = getMemoryStore().tenant.sequenceCounters;
      let counter = counters.find((c) => c.garageId === this.garageId && c.name === name);
      if (!counter) {
        counter = { id, garageId: this.garageId, name, seq: initialBeforeFirst };
        counters.push(counter);
      }
      counter.seq += 1;
      return counter.seq;
    }
    const SequenceCounter = getTenantModels().SequenceCounter;
    await SequenceCounter.updateOne(
      { _id: id, garageId: this.garageId, name },
      { $setOnInsert: { seq: initialBeforeFirst } },
      { upsert: true }
    ).exec();
    const updated = await SequenceCounter.findOneAndUpdate(
      { _id: id, garageId: this.garageId, name },
      { $inc: { seq: 1 } },
      { new: true }
    )
      .lean()
      .exec();
    return updated.seq;
  }

  async unassignOpenJobsForMechanic(mechanicId) {
    if (getStorageDriver() === 'memory') {
      const list = getMemoryStore().tenant.jobs;
      let count = 0;
      for (let i = 0; i < list.length; i += 1) {
        const j = list[i];
        if (
          j.garageId === this.garageId &&
          j.mechanicId === mechanicId &&
          j.status !== 'Delivered' &&
          j.status !== 'Cancelled'
        ) {
          list[i] = { ...j, mechanicId: undefined, version: j.version + 1 };
          count += 1;
        }
      }
      return count;
    }
    const res = await getTenantModels()
      .JobCard.updateMany(
        {
          garageId: this.garageId,
          mechanicId,
          status: { $nin: ['Delivered', 'Cancelled'] },
        },
        { $unset: { mechanicId: '' }, $inc: { version: 1 } }
      )
      .exec();
    return res.modifiedCount || 0;
  }
}
