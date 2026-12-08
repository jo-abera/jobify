/**
 * Cache keys and read-through helpers for public GET /api/jobs* responses.
 * Invalidation (task 3) uses delByPrefix("jobs:").
 */

const crypto = require("crypto");
const { getCache, getDefaultTtlSeconds } = require("./index");

const JOBS_CACHE_PREFIX = "jobs:";

function stableQueryString(query) {
  const entries = Object.entries(query || {})
    .filter(([, v]) => v != null && String(v) !== "")
    .map(([k, v]) => [k, String(v)])
    .sort(([a], [b]) => a.localeCompare(b));

  if (entries.length === 0) return "_";
  return entries.map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join("&");
}

function jobsCacheKey(scope, identity) {
  const part =
    identity == null || identity === ""
      ? "_"
      : typeof identity === "object"
        ? stableQueryString(identity)
        : String(identity);
  const raw = `${JOBS_CACHE_PREFIX}${scope}:${part}`;
  if (raw.length <= 220) return raw;
  const hash = crypto.createHash("sha256").update(part).digest("hex");
  return `${JOBS_CACHE_PREFIX}${scope}:${hash}`;
}

/**
 * @template T
 * @param {string} scope
 * @param {string | Record<string, unknown>} identity
 * @param {() => Promise<T>} load
 * @returns {Promise<{ body: T, cacheHit: boolean }>}
 */
async function withJobsPublicCache(scope, identity, load) {
  const cache = getCache();
  const key = jobsCacheKey(scope, identity);
  const ttl = getDefaultTtlSeconds();

  try {
    const hit = await cache.get(key);
    if (hit != null) {
      return { body: JSON.parse(hit), cacheHit: true };
    }
  } catch (err) {
    console.warn("[cache] jobs read failed:", err.message || err);
  }

  const body = await load();

  try {
    await cache.set(key, JSON.stringify(body), ttl);
  } catch (err) {
    console.warn("[cache] jobs write failed:", err.message || err);
  }

  return { body, cacheHit: false };
}

function jobsPublicCachePrefix() {
  return JOBS_CACHE_PREFIX;
}

/** Drop all cached public job list/detail/stats responses (after scrape or writes). */
async function invalidateJobsPublicCache() {
  try {
    const cache = getCache();
    await cache.delByPrefix(JOBS_CACHE_PREFIX);
  } catch (err) {
    console.warn("[cache] jobs invalidation failed:", err.message || err);
  }
  try {
    const {
      invalidateCompaniesPublicCache,
    } = require("./companiesPublicCache");
    await invalidateCompaniesPublicCache();
  } catch (err) {
    console.warn("[cache] companies invalidation failed:", err.message || err);
  }
}

module.exports = {
  withJobsPublicCache,
  jobsCacheKey,
  jobsPublicCachePrefix,
  invalidateJobsPublicCache,
};