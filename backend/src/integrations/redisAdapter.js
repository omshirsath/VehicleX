import { createClient } from 'redis';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { getMemoryStore } from '../repositories/memoryStore.js';

let redisClient = null;
let redisConnected = false;

export async function connectRedis() {
  if (!env.redisUrl) {
    logger.info('Redis URL not set; using in-memory ephemeral adapter');
    return null;
  }
  try {
    redisClient = createClient({ url: env.redisUrl });
    redisClient.on('error', (err) => {
      logger.warn('Redis error, falling back where safe', { error: err.message });
    });
    await redisClient.connect();
    redisConnected = true;
    logger.info('Redis connected');
    return redisClient;
  } catch (err) {
    logger.warn('Redis connection failed; using in-memory fallback', { error: err.message });
    redisClient = null;
    redisConnected = false;
    return null;
  }
}

export async function disconnectRedis() {
  if (redisClient && redisConnected) {
    await redisClient.quit();
  }
  redisClient = null;
  redisConnected = false;
}

export const cacheStore = {
  async denylistJti(jti, ttlSeconds) {
    if (!jti) return;
    if (redisClient && redisConnected) {
      await redisClient.set(`denylist:jti:${jti}`, '1', { EX: Math.max(1, ttlSeconds) });
      return;
    }
    getMemoryStore().ephemeral.jtiDenylist.set(jti, Date.now() + ttlSeconds * 1000);
  },

  async isJtiDenylisted(jti) {
    if (!jti) return false;
    if (redisClient && redisConnected) {
      const val = await redisClient.get(`denylist:jti:${jti}`);
      return val === '1';
    }
    const map = getMemoryStore().ephemeral.jtiDenylist;
    const exp = map.get(jti);
    if (!exp) return false;
    if (Date.now() > exp) {
      map.delete(jti);
      return false;
    }
    return true;
  },

  async checkRateLimit(key, max, windowMs) {
    if (redisClient && redisConnected) {
      const redisKey = `rl:${key}`;
      const count = await redisClient.incr(redisKey);
      if (count === 1) {
        await redisClient.pExpire(redisKey, windowMs);
      }
      return { allowed: count <= max, count, remaining: Math.max(0, max - count) };
    }
    const map = getMemoryStore().ephemeral.rateLimits;
    const now = Date.now();
    const existing = map.get(key);
    if (!existing || now >= existing.resetAtMs) {
      map.set(key, { count: 1, resetAtMs: now + windowMs });
      return { allowed: true, count: 1, remaining: Math.max(0, max - 1) };
    }
    existing.count += 1;
    return {
      allowed: existing.count <= max,
      count: existing.count,
      remaining: Math.max(0, max - existing.count),
    };
  },

  async getIdempotency(key) {
    if (!key) return null;
    if (redisClient && redisConnected) {
      const raw = await redisClient.get(`idem:${key}`);
      return raw ? JSON.parse(raw) : null;
    }
    const map = getMemoryStore().ephemeral.idempotency;
    const item = map.get(key);
    if (!item) return null;
    if (Date.now() > item.expiresAtMs) {
      map.delete(key);
      return null;
    }
    return item.response;
  },

  async setIdempotency(key, response, ttlSeconds = 86400) {
    if (!key) return;
    if (redisClient && redisConnected) {
      await redisClient.set(`idem:${key}`, JSON.stringify(response), { EX: ttlSeconds });
      return;
    }
    getMemoryStore().ephemeral.idempotency.set(key, {
      response,
      expiresAtMs: Date.now() + ttlSeconds * 1000,
    });
  },

  async hasRecentDuplicate(key) {
    if (!key) return false;
    if (redisClient && redisConnected) {
      return Boolean(await redisClient.get(`dup:${key}`));
    }
    const map = getMemoryStore().ephemeral.recentPaymentHashes;
    const exp = map.get(key);
    if (!exp) return false;
    if (Date.now() > exp) {
      map.delete(key);
      return false;
    }
    return true;
  },

  async markRecentDuplicate(key, ttlMs = 10_000) {
    if (!key) return;
    if (redisClient && redisConnected) {
      await redisClient.set(`dup:${key}`, '1', { PX: ttlMs });
      return;
    }
    getMemoryStore().ephemeral.recentPaymentHashes.set(key, Date.now() + ttlMs);
  },
};
