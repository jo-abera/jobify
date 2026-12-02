/**
 * Single entry point for scrape runs — in-process + optional Redis distributed lock.
 * Callers: cron, startup, admin manual (`runScrapeJobs` only).
 */

const { scrapeJobs } = require("../scraper");
const {
  tryAcquireScraperLock,
  releaseScraperLock,
} = require("./scraperLock");

let isRunning = false;
let activeReason = null;

function isScrapeRunning() {
  return isRunning;
}

/**
 * @param {{ reason?: 'cron' | 'startup' | 'manual' }} [options]
 * @returns {Promise<
 *   | { skipped: true, reason: string, activeReason: string | null, skipKind: 'local' | 'distributed' }
 *   | { skipped: false, reason: string, durationMs: number, distributedLock: boolean }
 * >}
 */
async function runScrapeJobs({ reason = "manual" } = {}) {
  if (isRunning) {
    console.log(
      `[scraper] skip already running (requested=${reason}, active=${activeReason})`,
    );
    return {
      skipped: true,
      reason,
      activeReason,
      skipKind: "local",
    };
  }

  const lock = await tryAcquireScraperLock(reason);
  if (!lock.acquired) {
    console.log(
      `[scraper] skip distributed lock held (requested=${reason})`,
    );
    return {
      skipped: true,
      reason,
      activeReason: null,
      skipKind: "distributed",
    };
  }

  isRunning = true;
  activeReason = reason;
  const started = Date.now();
  console.log(
    `[scraper] start reason=${reason}${lock.distributed ? " (redis lock)" : ""}`,
  );

  try {
    await scrapeJobs();
    const durationMs = Date.now() - started;
    console.log(`[scraper] done reason=${reason} durationMs=${durationMs}`);
    return {
      skipped: false,
      reason,
      durationMs,
      distributedLock: lock.distributed,
    };
  } catch (err) {
    console.error(`[scraper] failed reason=${reason}`, err.message || err);
    throw err;
  } finally {
    isRunning = false;
    activeReason = null;
    await releaseScraperLock(lock.token);
  }
}

module.exports = { runScrapeJobs, isScrapeRunning };