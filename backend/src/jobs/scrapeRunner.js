/**
 * Single entry point for scrape runs — prevents overlapping work in one process.
 * Task 2+ may add a Redis distributed lock; callers should use runScrapeJobs only.
 */

const { scrapeJobs } = require("../scraper");

let isRunning = false;
let activeReason = null;

function isScrapeRunning() {
  return isRunning;
}

/**
 * @param {{ reason?: 'cron' | 'startup' | 'manual' }} [options]
 * @returns {Promise<{ skipped: true, reason: string, activeReason: string | null } | { skipped: false, reason: string, durationMs: number }>}
 */
async function runScrapeJobs({ reason = "manual" } = {}) {
  if (isRunning) {
    console.log(
      `[scraper] skip already running (requested=${reason}, active=${activeReason})`,
    );
    return { skipped: true, reason, activeReason };
  }

  isRunning = true;
  activeReason = reason;
  const started = Date.now();
  console.log(`[scraper] start reason=${reason}`);

  try {
    await scrapeJobs();
    const durationMs = Date.now() - started;
    console.log(`[scraper] done reason=${reason} durationMs=${durationMs}`);
    return { skipped: false, reason, durationMs };
  } catch (err) {
    console.error(`[scraper] failed reason=${reason}`, err.message || err);
    throw err;
  } finally {
    isRunning = false;
    activeReason = null;
  }
}

module.exports = { runScrapeJobs, isScrapeRunning };