import { getStorageDriver, getPlatformModels } from '../config/database.js';
import { getMemoryStore, cloneDoc } from './memoryStore.js';
import { normalizeMobile } from '../utils/sanitize.js';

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

function makeMemoryCollection(key) {
  return {
    async find(filter = {}, { sortField, sortDir = -1, limit } = {}) {
      const list = getMemoryStore().platform[key].filter((item) =>
        Object.entries(filter).every(([k, v]) => {
          if (v === undefined) return true;
          return item[k] === v;
        })
      );
      if (sortField) {
        list.sort((a, b) => {
          const av = a[sortField] ?? 0;
          const bv = b[sortField] ?? 0;
          return av < bv ? -1 * sortDir : av > bv ? 1 * sortDir : 0;
        });
      }
      const sliced = limit ? list.slice(0, limit) : list;
      return sliced.map(cloneDoc);
    },
    async findById(id) {
      const found = getMemoryStore().platform[key].find((item) => item.id === id);
      return cloneDoc(found);
    },
    async findOne(predicateOrFilter) {
      const list = getMemoryStore().platform[key];
      const found =
        typeof predicateOrFilter === 'function'
          ? list.find(predicateOrFilter)
          : list.find((item) =>
              Object.entries(predicateOrFilter).every(([k, v]) => item[k] === v)
            );
      return cloneDoc(found);
    },
    async insert(doc) {
      const copy = cloneDoc(doc);
      getMemoryStore().platform[key].push(copy);
      return cloneDoc(copy);
    },
    async updateById(id, patch) {
      const list = getMemoryStore().platform[key];
      const idx = list.findIndex((item) => item.id === id);
      if (idx === -1) return null;
      list[idx] = { ...list[idx], ...cloneDoc(patch) };
      return cloneDoc(list[idx]);
    },
    async updateMany(filter, patch) {
      const list = getMemoryStore().platform[key];
      let count = 0;
      for (let i = 0; i < list.length; i += 1) {
        const matches = Object.entries(filter).every(([k, v]) => list[i][k] === v);
        if (matches) {
          list[i] = { ...list[i], ...cloneDoc(patch) };
          count += 1;
        }
      }
      return count;
    },
    async count(filter = {}) {
      return getMemoryStore().platform[key].filter((item) =>
        Object.entries(filter).every(([k, v]) => (v === undefined ? true : item[k] === v))
      ).length;
    },
  };
}

function makeMongoCollection(modelName) {
  const model = () => getPlatformModels()[modelName];
  return {
    async find(filter = {}, { sortField, sortDir = -1, limit } = {}) {
      const q = { ...filter };
      if (q.id !== undefined) {
        q._id = q.id;
        delete q.id;
      }
      let query = model().find(q).lean();
      if (sortField) query = query.sort({ [sortField]: sortDir });
      if (limit) query = query.limit(limit);
      const docs = await query.exec();
      return docs.map(stripMongoId);
    },
    async findById(id) {
      const doc = await model().findById(id).lean().exec();
      return stripMongoId(doc);
    },
    async findOne(filter) {
      if (typeof filter === 'function') {
        const all = await model().find({}).lean().exec();
        const found = all.map(stripMongoId).find(filter);
        return found || null;
      }
      const q = { ...filter };
      if (q.id !== undefined) {
        q._id = q.id;
        delete q.id;
      }
      const doc = await model().findOne(q).lean().exec();
      return stripMongoId(doc);
    },
    async insert(doc) {
      const created = await model().create(toMongoDoc(doc));
      return stripMongoId(created);
    },
    async updateById(id, patch) {
      const updated = await model()
        .findByIdAndUpdate(id, { $set: patch }, { new: true })
        .lean()
        .exec();
      return stripMongoId(updated);
    },
    async updateMany(filter, patch) {
      const res = await model().updateMany(filter, { $set: patch }).exec();
      return res.modifiedCount || 0;
    },
    async count(filter = {}) {
      return model().countDocuments(filter).exec();
    },
  };
}

function collection(memoryKey, modelName) {
  return {
    find: (...args) =>
      getStorageDriver() === 'memory'
        ? makeMemoryCollection(memoryKey).find(...args)
        : makeMongoCollection(modelName).find(...args),
    findById: (...args) =>
      getStorageDriver() === 'memory'
        ? makeMemoryCollection(memoryKey).findById(...args)
        : makeMongoCollection(modelName).findById(...args),
    findOne: (...args) =>
      getStorageDriver() === 'memory'
        ? makeMemoryCollection(memoryKey).findOne(...args)
        : makeMongoCollection(modelName).findOne(...args),
    insert: (...args) =>
      getStorageDriver() === 'memory'
        ? makeMemoryCollection(memoryKey).insert(...args)
        : makeMongoCollection(modelName).insert(...args),
    updateById: (...args) =>
      getStorageDriver() === 'memory'
        ? makeMemoryCollection(memoryKey).updateById(...args)
        : makeMongoCollection(modelName).updateById(...args),
    updateMany: (...args) =>
      getStorageDriver() === 'memory'
        ? makeMemoryCollection(memoryKey).updateMany(...args)
        : makeMongoCollection(modelName).updateMany(...args),
    count: (...args) =>
      getStorageDriver() === 'memory'
        ? makeMemoryCollection(memoryKey).count(...args)
        : makeMongoCollection(modelName).count(...args),
  };
}

export const platformRepository = {
  garages: collection('garages', 'Garage'),
  subscriptions: collection('subscriptions', 'Subscription'),
  users: collection('users', 'User'),
  refreshTokens: collection('refreshTokens', 'RefreshToken'),
  otpChallenges: collection('otpChallenges', 'OtpChallenge'),
  customers: collection('customers', 'Customer'),
  vehicles: collection('vehicles', 'Vehicle'),
  garageCustomerLinks: collection('garageCustomerLinks', 'GarageCustomerLink'),
  platformAuditLogs: collection('platformAuditLogs', 'PlatformAuditLog'),

  async searchVehiclesByIds(vehicleIds) {
    if (!vehicleIds || vehicleIds.length === 0) return [];
    if (getStorageDriver() === 'memory') {
      const set = new Set(vehicleIds);
      return getMemoryStore().platform.vehicles.filter((v) => set.has(v.id)).map(cloneDoc);
    }
    const docs = await getPlatformModels()
      .Vehicle.find({ _id: { $in: vehicleIds } })
      .lean()
      .exec();
    return docs.map(stripMongoId);
  },

  async findVehiclesByCustomerIds(customerIds) {
    if (!customerIds || customerIds.length === 0) return [];
    if (getStorageDriver() === 'memory') {
      const set = new Set(customerIds);
      return getMemoryStore().platform.vehicles.filter((v) => set.has(v.customerId)).map(cloneDoc);
    }
    const docs = await getPlatformModels()
      .Vehicle.find({ customerId: { $in: customerIds } })
      .lean()
      .exec();
    return docs.map(stripMongoId);
  },

  async searchCustomersByIds(customerIds) {
    if (!customerIds || customerIds.length === 0) return [];
    if (getStorageDriver() === 'memory') {
      const set = new Set(customerIds);
      return getMemoryStore().platform.customers.filter((c) => set.has(c.id)).map(cloneDoc);
    }
    const docs = await getPlatformModels()
      .Customer.find({ _id: { $in: customerIds } })
      .lean()
      .exec();
    return docs.map(stripMongoId);
  },

  async findUserByIdentifier(identifier) {
    const cleanEmail = String(identifier || '').trim().toLowerCase();
    const cleanMobile = normalizeMobile(identifier);
    if (getStorageDriver() === 'memory') {
      const found = getMemoryStore().platform.users.find(
        (u) => u.email.toLowerCase() === cleanEmail || u.mobileNormalized === cleanMobile
      );
      return cloneDoc(found);
    }
    const doc = await getPlatformModels()
      .User.findOne({ $or: [{ email: cleanEmail }, { mobileNormalized: cleanMobile }] })
      .lean()
      .exec();
    return stripMongoId(doc);
  },

  async findUserByEmailOrMobile(email, mobile) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanMobile = normalizeMobile(mobile);
    if (getStorageDriver() === 'memory') {
      const found = getMemoryStore().platform.users.find(
        (u) => u.email.toLowerCase() === cleanEmail || u.mobileNormalized === cleanMobile
      );
      return cloneDoc(found);
    }
    const doc = await getPlatformModels()
      .User.findOne({ $or: [{ email: cleanEmail }, { mobileNormalized: cleanMobile }] })
      .lean()
      .exec();
    return stripMongoId(doc);
  },

  async findActiveChallengeByTokenHash(purpose, codeHash) {
    if (getStorageDriver() === 'memory') {
      const found = getMemoryStore().platform.otpChallenges.find(
        (c) => c.purpose === purpose && c.codeHash === codeHash && !c.consumedAt
      );
      return cloneDoc(found);
    }
    const doc = await getPlatformModels()
      .OtpChallenge.findOne({ purpose, codeHash, consumedAt: null })
      .lean()
      .exec();
    return stripMongoId(doc);
  },

  async findActiveVehicleByPlate(registrationNormalized, excludeVehicleId) {
    if (getStorageDriver() === 'memory') {
      const found = getMemoryStore().platform.vehicles.find(
        (v) =>
          !v.archived &&
          v.registrationNormalized === registrationNormalized &&
          (!excludeVehicleId || v.id !== excludeVehicleId)
      );
      return cloneDoc(found);
    }
    const q = { archived: false, registrationNormalized };
    if (excludeVehicleId) {
      q._id = { $ne: excludeVehicleId };
    }
    const doc = await getPlatformModels().Vehicle.findOne(q).lean().exec();
    return stripMongoId(doc);
  },

  async findDuplicateGarage(name, address) {
    const cleanName = String(name || '').trim().toLowerCase();
    const cleanAddr = String(address || '').trim().toLowerCase();
    if (getStorageDriver() === 'memory') {
      const found = getMemoryStore().platform.garages.find(
        (g) => g.name.toLowerCase() === cleanName && g.address.toLowerCase() === cleanAddr
      );
      return cloneDoc(found);
    }
    const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const doc = await getPlatformModels()
      .Garage.findOne({
        name: { $regex: `^${escapeRe(cleanName)}$`, $options: 'i' },
        address: { $regex: `^${escapeRe(cleanAddr)}$`, $options: 'i' },
      })
      .lean()
      .exec();
    return stripMongoId(doc);
  },

  async linkCustomerToGarage(garageId, customerId, source, linkedAt) {
    const existing = await this.garageCustomerLinks.findOne({ garageId, customerId });
    if (existing) return existing;
    return this.garageCustomerLinks.insert({
      id: `gcl-${garageId}-${customerId}`,
      garageId,
      customerId,
      source,
      linkedAt,
    });
  },
};
