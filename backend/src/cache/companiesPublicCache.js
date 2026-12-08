/**
 * Read-through cache for public GET /api/companies* (invalidated with job public cache).
 */

const crypto = require("crypto");
const { getCache, getDefaultTtlSeconds } = require("./index");

const COMPANIES_CACHE_PREFIX = "companies:";
/** Coalesce concurrent misses on the same key (cold cache under load). */
const inflight = new Map();

function companiesCacheKey(scope, identity) {
  const part =
    identity == null || identity === ""
      ? "_"
      : typeof identity === "object"
        ? JSON.stringify(identity)
        : String(identity);
  const raw = `${COMPANIES_CACHE_PREFIX}${scope}:${part}`;
  if (raw.length <= 220) return raw;
  const hash = crypto.createHash("sha256").update(part).digest("hex");
  return `${COMPANIES_CACHE_PREFIX}${scope}:${hash}`;
}

/**
 * @template T
 * @param {string} scope
 * @param {string} identity
 * @param {() => Promise<T>} load
 * @returns {Promise<{ body: T, cacheHit: boolean }>}
 */
async function withCompaniesPublicCache(scope, identity, load) {
  const cache = getCache();
  const key = companiesCacheKey(scope, identity);
  const ttl = getDefaultTtlSeconds();

  try {
    const hit = await cache.get(key);
    if (hit != null) {
      return { body: JSON.parse(hit), cacheHit: true };
    }
  } catch (err) {
    console.warn("[cache] companies read failed:", err.message || err);
  }

  if (inflight.has(key)) {
    return inflight.get(key);
  }

  const work = (async () => {
    const body = await load();
    try {
      await cache.set(key, JSON.stringify(body), ttl);
    } catch (err) {
      console.warn("[cache] companies write failed:", err.message || err);
    }
    return { body, cacheHit: false };
  })();

  inflight.set(key, work);
  try {
    return await work;
  } finally {
    inflight.delete(key);
  }
}

async function invalidateCompaniesPublicCache() {
  try {
    const cache = getCache();
    await cache.delByPrefix(COMPANIES_CACHE_PREFIX);
  } catch (err) {
    console.warn("[cache] companies invalidation failed:", err.message || err);
  }
}

module.exports = {
  withCompaniesPublicCache,
  invalidateCompaniesPublicCache,
};