/**
 * Redis-backed cache for production (Render managed Redis).
 */

const Redis = require("ioredis");

function createRedisCache(redisUrl) {
  const client = new Redis(redisUrl, {
    maxRetriesPerRequest: 2,
    enableReadyCheck: true,
    lazyConnect: false,
  });

  client.on("error", (err) => {
    console.error("[cache] Redis error:", err.message || err);
  });

  return {
    kind: "redis",
    client,

    async get(key) {
      return client.get(key);
    },

    async set(key, value, ttlSeconds) {
      if (ttlSeconds != null && ttlSeconds > 0) {
        await client.set(key, String(value), "EX", Math.floor(ttlSeconds));
      } else {
        await client.set(key, String(value));
      }
    },

    async del(key) {
      await client.del(key);
    },

    async delByPrefix(prefix) {
      let cursor = "0";
      do {
        const [next, keys] = await client.scan(
          cursor,
          "MATCH",
          `${prefix}*`,
          "COUNT",
          100,
        );
        cursor = next;
        if (keys.length > 0) await client.del(...keys);
      } while (cursor !== "0");
    },

    async clear() {
      await client.flushdb();
    },

    async disconnect() {
      await client.quit();
    },
  };
}

module.exports = { createRedisCache };