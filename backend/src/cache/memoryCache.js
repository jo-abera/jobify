/**
 * In-process TTL cache for local development (default CACHE_STORE=memory).
 */

function createMemoryCache() {
  /** @type {Map<string, { value: string, expiresAt: number | null }>} */
  const store = new Map();

  function isExpired(entry) {
    return entry.expiresAt != null && Date.now() > entry.expiresAt;
  }

  return {
    kind: "memory",

    async get(key) {
      const entry = store.get(key);
      if (!entry) return null;
      if (isExpired(entry)) {
        store.delete(key);
        return null;
      }
      return entry.value;
    },

    async set(key, value, ttlSeconds) {
      const ttl =
        ttlSeconds == null || ttlSeconds <= 0
          ? null
          : Number(ttlSeconds) * 1000;
      const expiresAt = ttl == null ? null : Date.now() + ttl;
      store.set(key, { value: String(value), expiresAt });
    },

    async del(key) {
      store.delete(key);
    },

    async delByPrefix(prefix) {
      for (const k of store.keys()) {
        if (k.startsWith(prefix)) store.delete(k);
      }
    },

    async clear() {
      store.clear();
    },
  };
}

module.exports = { createMemoryCache };