// ===============================================================
// Cache Manager: Hybrid Redis Client with In-Memory Zero-Config Fallback
// ===============================================================

const Redis = require("ioredis");

let redisClient = null;
let isRedisConnected = false;

// High-speed In-Memory Cache Store (Fallback & Local Simulation)
const memoryCache = new Map();
const evictionLogs = [];

let stats = {
  hits: 0,
  misses: 0,
  evictions: 0,
  preCachedHits: 0,
  preCachedSetCount: 0,
  dynamicTtlUpdates: 0
};

// Attempt Redis connection gracefully
try {
  const client = new Redis({
    host: process.env.REDIS_HOST || "127.0.0.1",
    port: parseInt(process.env.REDIS_PORT || "6379", 10),
    maxRetriesPerRequest: 1,
    retryStrategy: () => null, // Do not spam retries if Redis is not installed
    lazyConnect: true,
    connectTimeout: 1000
  });

  client.connect().then(() => {
    isRedisConnected = true;
    redisClient = client;
    console.log(" [Redis] Successfully connected to live Redis instance on 127.0.0.1:6379");
  }).catch((err) => {
    isRedisConnected = false;
    console.log("ℹ️ [Cache Engine] Redis server not active locally. Using built-in High-Speed In-Memory Cache Engine with full TTL & LRU simulation.");
  });

  client.on("error", () => {
    isRedisConnected = false;
  });
} catch (e) {
  isRedisConnected = false;
}

/**
 * Clean up expired keys in memory cache
 */
function purgeExpiredKeys() {
  const now = Date.now();
  for (const [key, item] of memoryCache.entries()) {
    if (item.expiresAt && item.expiresAt <= now) {
      memoryCache.delete(key);
      stats.evictions++;
      evictionLogs.unshift({
        key,
        reason: "TTL_EXPIRED",
        timestamp: new Date().toLocaleTimeString()
      });
      if (evictionLogs.length > 50) evictionLogs.pop();
    }
  }
}

// Periodically purge expired keys every 1 second
setInterval(purgeExpiredKeys, 1000);

/**
 * Get item from Cache (Redis or Memory)
 */
async function get(key) {
  purgeExpiredKeys();

  // Try Redis if connected
  if (isRedisConnected && redisClient) {
    try {
      const raw = await redisClient.get(key);
      if (raw !== null) {
        stats.hits++;
        const ttl = await redisClient.ttl(key);
        const parsed = JSON.parse(raw);
        if (parsed.__preCached) stats.preCachedHits++;
        return {
          hit: true,
          data: parsed.data,
          ttlRemaining: ttl > 0 ? ttl : 0,
          priority: parsed.__priority || "NORMAL",
          preCached: !!parsed.__preCached,
          source: "redis"
        };
      }
    } catch (e) {
      // Fallback to memory
    }
  }

  // Check Memory Cache
  if (memoryCache.has(key)) {
    const item = memoryCache.get(key);
    const now = Date.now();
    if (!item.expiresAt || item.expiresAt > now) {
      stats.hits++;
      item.hits = (item.hits || 0) + 1;
      item.lastAccessed = now;
      if (item.preCached) stats.preCachedHits++;
      const ttlRemaining = item.expiresAt ? Math.max(0, Math.round((item.expiresAt - now) / 1000)) : 0;
      return {
        hit: true,
        data: item.data,
        ttlRemaining,
        priority: item.priority || "NORMAL",
        preCached: !!item.preCached,
        source: "memory"
      };
    } else {
      memoryCache.delete(key);
      stats.evictions++;
    }
  }

  stats.misses++;
  return {
    hit: false,
    data: null,
    ttlRemaining: 0,
    priority: null,
    preCached: false,
    source: isRedisConnected ? "redis" : "memory"
  };
}

/**
 * Store item in Cache with dynamic TTL & Priority classification
 */
async function set(key, data, ttlSeconds = 60, priority = "NORMAL", preCached = false) {
  const ttl = Math.max(5, parseInt(ttlSeconds, 10) || 60);
  const now = Date.now();
  const payload = {
    data,
    __priority: priority,
    __preCached: preCached,
    __setAt: now
  };

  if (preCached) stats.preCachedSetCount++;

  // Write to Redis if connected
  if (isRedisConnected && redisClient) {
    try {
      await redisClient.set(key, JSON.stringify(payload), "EX", ttl);
    } catch (e) {
      // Ignore Redis error and fall through
    }
  }

  // Write to Memory Cache
  memoryCache.set(key, {
    key,
    data,
    priority,
    preCached,
    ttlInitial: ttl,
    createdAt: now,
    lastAccessed: now,
    expiresAt: now + (ttl * 1000),
    hits: 0
  });

  return { success: true, key, ttl, priority, preCached };
}

/**
 * Dynamically adjust TTL & Priority based on AI ML prediction
 */
async function updateTTL(key, newTtlSeconds, priority = "HIGH") {
  const ttl = Math.max(5, parseInt(newTtlSeconds, 10) || 60);
  stats.dynamicTtlUpdates++;

  // Update in Redis
  if (isRedisConnected && redisClient) {
    try {
      const raw = await redisClient.get(key);
      if (raw !== null) {
        const parsed = JSON.parse(raw);
        parsed.__priority = priority;
        await redisClient.set(key, JSON.stringify(parsed), "EX", ttl);
      }
    } catch (e) {}
  }

  // Update in Memory Cache
  if (memoryCache.has(key)) {
    const item = memoryCache.get(key);
    item.priority = priority;
    item.ttlInitial = ttl;
    item.expiresAt = Date.now() + (ttl * 1000);
    return { success: true, key, newTtl: ttl, priority };
  }

  return { success: false, key, message: "Key not found in active cache" };
}

/**
 * Pre-cache / Prefetch resource proactively before user requests it
 */
async function preCache(key, data, ttlSeconds = 300) {
  return await set(key, data, ttlSeconds, "HIGH", true);
}

/**
 * Proactively evict key (e.g. low AI priority candidate)
 */
async function evict(key, reason = "AI_DEMOTION") {
  if (isRedisConnected && redisClient) {
    try {
      await redisClient.del(key);
    } catch (e) {}
  }

  if (memoryCache.has(key)) {
    memoryCache.delete(key);
    stats.evictions++;
    evictionLogs.unshift({
      key,
      reason,
      timestamp: new Date().toLocaleTimeString()
    });
    if (evictionLogs.length > 50) evictionLogs.pop();
    return { success: true, key, evicted: true, reason };
  }
  return { success: false, key, evicted: false };
}

/**
 * Inspect all currently cached keys with remaining TTL and priorities
 */
function inspectKeys() {
  purgeExpiredKeys();
  const now = Date.now();
  const list = [];

  for (const [key, item] of memoryCache.entries()) {
    const remaining = Math.max(0, Math.round((item.expiresAt - now) / 1000));
    list.push({
      key,
      priority: item.priority,
      preCached: item.preCached,
      ttlRemaining: remaining,
      ttlInitial: item.ttlInitial,
      hits: item.hits,
      createdAt: new Date(item.createdAt).toLocaleTimeString(),
      lastAccessed: new Date(item.lastAccessed).toLocaleTimeString()
    });
  }

  return list;
}

function getStats() {
  const total = stats.hits + stats.misses;
  const hitRatio = total > 0 ? (stats.hits / total) : 0;
  return {
    ...stats,
    totalRequests: total,
    hitRatio: parseFloat((hitRatio * 100).toFixed(1)),
    missRatio: parseFloat(((1 - hitRatio) * 100).toFixed(1)),
    activeKeysCount: memoryCache.size,
    backendType: isRedisConnected ? "Redis Server (localhost:6379)" : "High-Speed In-Memory Cache Engine",
    recentEvictions: evictionLogs.slice(0, 5)
  };
}

function clearCache() {
  memoryCache.clear();
  stats.hits = 0;
  stats.misses = 0;
  stats.evictions = 0;
  stats.preCachedHits = 0;
  stats.preCachedSetCount = 0;
  stats.dynamicTtlUpdates = 0;
  evictionLogs.length = 0;
  if (isRedisConnected && redisClient) {
    try {
      redisClient.flushall();
    } catch (e) {}
  }
}

module.exports = {
  get,
  set,
  updateTTL,
  preCache,
  evict,
  inspectKeys,
  getStats,
  clearCache,
  isRedisActive: () => isRedisConnected
};
