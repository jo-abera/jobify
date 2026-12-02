/**
 * Manual smoke test for the jobs response cache (memory or Redis).
 *
 * Usage (from backend/):
 *   npm run cache:smoke
 *
 * With Redis locally:
 *   CACHE_STORE=redis REDIS_URL=redis://localhost:6379 npm run cache:smoke
 */

require("dotenv").config({ override: true });

const { getCache, getDefaultTtlSeconds } = require("../src/cache");
const {
  withJobsPublicCache,
  invalidateJobsPublicCache,
} = require("../src/cache/jobsPublicCache");

async function main() {
  const cache = getCache();
  console.log("[smoke-cache] store:", cache.kind);
  console.log("[smoke-cache] default TTL (s):", getDefaultTtlSeconds());

  const probeKey = "jobs:__smoke__:probe";
  await cache.set(probeKey, "ok", 30);
  if ((await cache.get(probeKey)) !== "ok") {
    throw new Error("adapter set/get failed");
  }
  await cache.del(probeKey);

  let loads = 0;
  await withJobsPublicCache("smoke", "a", async () => {
    loads += 1;
    return { pass: 1 };
  });
  const second = await withJobsPublicCache("smoke", "a", async () => {
    loads += 1;
    return { pass: 2 };
  });
  if (loads !== 1 || !second.cacheHit || second.body.pass !== 1) {
    throw new Error("read-through / HIT failed");
  }

  await invalidateJobsPublicCache();
  await withJobsPublicCache("smoke", "a", async () => {
    loads += 1;
    return { pass: 3 };
  });
  if (loads !== 2) {
    throw new Error("delByPrefix invalidation failed");
  }

  if (typeof cache.disconnect === "function") {
    await cache.disconnect();
  }

  console.log("[smoke-cache] OK");
}

main().catch((err) => {
  console.error("[smoke-cache] FAILED:", err.message || err);
  process.exit(1);
});