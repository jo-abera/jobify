/**
 * Configurable cache adapter — memory (local) or Redis (Render).
 *
 * Env:
 *   CACHE_STORE=memory|redis   (default: memory)
 *   REDIS_URL=...              (required when CACHE_STORE=redis)
 *   CACHE_DEFAULT_TTL_SECONDS  (default: 60)
 *
 * Values are stored as strings (JSON.stringify objects at call sites in task 2+).
 */

const { createMemoryCache } = require("./memoryCache");
const { createRedisCache } = require("./redisCache");

const DEFAULT_TTL_SECONDS =
  Number(process.env.CACHE_DEFAULT_TTL_SECONDS) > 0
    ? Math.floor(Number(process.env.CACHE_DEFAULT_TTL_SECONDS))
    : 60;

let adapter = null;

function resolveStore() {
  const raw = String(process.env.CACHE_STORE || "memory").toLowerCase();
  return raw === "redis" ? "redis" : "memory";
}

function getCache() {
  if (adapter) return adapter;

  const store = resolveStore();
  if (store === "redis" && process.env.REDIS_URL) {
    adapter = createRedisCache(process.env.REDIS_URL);
    console.log("[cache] Using Redis");
    return adapter;
  }

  if (store === "redis" && !process.env.REDIS_URL) {
    console.warn(
      "[cache] CACHE_STORE=redis but REDIS_URL is unset — falling back to memory",
    );
  }

  adapter = createMemoryCache();
  console.log("[cache] Using in-memory store");
  return adapter;
}

function getDefaultTtlSeconds() {
  return DEFAULT_TTL_SECONDS;
}

module.exports = {
  getCache,
  getDefaultTtlSeconds,
};