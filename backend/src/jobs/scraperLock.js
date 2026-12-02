/**
 * Distributed scraper lock (Redis SET NX). No-op when CACHE_STORE=memory.
 */

const { getCache } = require("../cache");

const LOCK_KEY = "jobify:scraper:lock";

const LOCK_TTL_SECONDS =
  Number(process.env.SCRAPER_LOCK_TTL_SECONDS) > 0
    ? Math.floor(Number(process.env.SCRAPER_LOCK_TTL_SECONDS))
    : 3600;

function buildLockToken(reason) {
  return `${reason}:${process.pid}:${Date.now()}`;
}

/**
 * @param {string} reason
 * @returns {Promise<{ acquired: boolean, distributed: boolean, token: string | null }>}
 */
async function tryAcquireScraperLock(reason) {
  const cache = getCache();
  if (cache.kind !== "redis" || !cache.client) {
    return { acquired: true, distributed: false, token: null };
  }

  const token = buildLockToken(reason);
  try {
    const result = await cache.client.set(
      LOCK_KEY,
      token,
      "EX",
      LOCK_TTL_SECONDS,
      "NX",
    );
    if (result === "OK") {
      return { acquired: true, distributed: true, token };
    }
    return { acquired: false, distributed: true, token: null };
  } catch (err) {
    console.warn(
      "[scraper] Redis lock acquire failed — in-process guard only:",
      err.message || err,
    );
    return { acquired: true, distributed: false, token: null };
  }
}

/**
 * @param {string | null} token
 */
async function releaseScraperLock(token) {
  if (!token) return;

  const cache = getCache();
  if (cache.kind !== "redis" || !cache.client) return;

  const script = `
    if redis.call("get", KEYS[1]) == ARGV[1] then
      return redis.call("del", KEYS[1])
    else
      return 0
    end
  `;

  try {
    await cache.client.eval(script, 1, LOCK_KEY, token);
  } catch (err) {
    console.warn("[scraper] Redis lock release failed:", err.message || err);
  }
}

/** True when another instance (or stale TTL lock) holds the distributed scraper lock. */
async function isScraperLockHeld() {
  const cache = getCache();
  if (cache.kind !== "redis" || !cache.client) return false;

  try {
    const value = await cache.client.get(LOCK_KEY);
    return value != null && value !== "";
  } catch (err) {
    console.warn("[scraper] Redis lock probe failed:", err.message || err);
    return false;
  }
}

module.exports = {
  tryAcquireScraperLock,
  releaseScraperLock,
  isScraperLockHeld,
  scraperLockKey: LOCK_KEY,
};