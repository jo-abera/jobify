/**
 * Distributed lock for outbound Telegram publish (Redis SET NX).
 */

const { getCache } = require("../cache");

const LOCK_KEY = "jobify:telegram:publish:lock";

const LOCK_TTL_SECONDS =
  Number(process.env.TELEGRAM_PUBLISH_LOCK_TTL_SECONDS) > 0
    ? Math.floor(Number(process.env.TELEGRAM_PUBLISH_LOCK_TTL_SECONDS))
    : 900;

function buildLockToken(reason) {
  return `${reason}:${process.pid}:${Date.now()}`;
}

async function tryAcquireTelegramPublishLock(reason) {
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
      "[telegram-publish] Redis lock acquire failed — in-process guard only:",
      err.message || err,
    );
    return { acquired: true, distributed: false, token: null };
  }
}

async function releaseTelegramPublishLock(token) {
  if (!token) return;
  const cache = getCache();
  if (cache.kind !== "redis" || !cache.client) return;

  try {
    const current = await cache.client.get(LOCK_KEY);
    if (current === token) {
      await cache.client.del(LOCK_KEY);
    }
  } catch (err) {
    console.warn(
      "[telegram-publish] Redis lock release failed:",
      err.message || err,
    );
  }
}

async function isTelegramPublishLockHeld() {
  const cache = getCache();
  if (cache.kind !== "redis" || !cache.client) return false;
  try {
    return Boolean(await cache.client.get(LOCK_KEY));
  } catch {
    return false;
  }
}

module.exports = {
  tryAcquireTelegramPublishLock,
  releaseTelegramPublishLock,
  isTelegramPublishLockHeld,
};