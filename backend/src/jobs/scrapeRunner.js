/**
 * Single entry point for scrape runs — in-process + optional Redis distributed lock.
 * Callers: cron, startup, admin manual (`runScrapeJobs` / `startScrapeJobsInBackground`).
 */

const { scrapeJobs } = require("../scraper");
const {
  tryAcquireScraperLock,
  releaseScraperLock,
  isScraperLockHeld,
} = require("./scraperLock");
const {
  isTelegramPublishEnabled,
  isTelegramPublishConfigured,
} = require("../config/telegram");
const { runTelegramPublishJobs } = require("./telegramPublishRunner");

function isPublishAfterScrapeEnabled() {
  const raw = String(process.env.TELEGRAM_PUBLISH_AFTER_SCRAPE ?? "true")
    .trim()
    .toLowerCase();
  return raw !== "false";
}

/** Queue outbound @jobify_jobs posts after ingest when publish is on. */
async function maybePublishTelegramChannelAfterScrape(reason) {
  if (
    !isPublishAfterScrapeEnabled() ||
    !isTelegramPublishEnabled() ||
    !isTelegramPublishConfigured()
  ) {
    return;
  }
  try {
    await runTelegramPublishJobs({ reason: `after-${reason}` });
  } catch (err) {
    console.error(
      "[telegram-publish] after scrape failed:",
      err.message || err,
    );
  }
}

let isRunning = false;
let activeReason = null;

function isScrapeRunning() {
  return isRunning;
}

async function tryBeginScrape(reason) {
  if (isRunning) {
    console.log(
      `[scraper] skip already running (requested=${reason}, active=${activeReason})`,
    );
    return {
      skipped: true,
      result: {
        skipped: true,
        reason,
        activeReason,
        skipKind: "local",
      },
    };
  }

  const lock = await tryAcquireScraperLock(reason);
  if (!lock.acquired) {
    console.log(
      `[scraper] skip distributed lock held (requested=${reason})`,
    );
    return {
      skipped: true,
      result: {
        skipped: true,
        reason,
        activeReason: null,
        skipKind: "distributed",
      },
    };
  }

  isRunning = true;
  activeReason = reason;
  console.log(
    `[scraper] start reason=${reason}${lock.distributed ? " (redis lock)" : ""}`,
  );
  return { skipped: false, lock, reason };
}

async function endScrape(lock) {
  isRunning = false;
  activeReason = null;
  await releaseScraperLock(lock?.token ?? null);
}

/**
 * @param {{ reason?: 'cron' | 'startup' | 'manual' }} [options]
 */
async function runScrapeJobs({ reason = "manual" } = {}) {
  const prep = await tryBeginScrape(reason);
  if (prep.skipped) return prep.result;

  const started = Date.now();
  try {
    await scrapeJobs();
    const durationMs = Date.now() - started;
    console.log(`[scraper] done reason=${reason} durationMs=${durationMs}`);
    await maybePublishTelegramChannelAfterScrape(reason);
    return {
      skipped: false,
      reason,
      durationMs,
      distributedLock: prep.lock.distributed,
    };
  } catch (err) {
    console.error(`[scraper] failed reason=${reason}`, err.message || err);
    throw err;
  } finally {
    await endScrape(prep.lock);
  }
}

/**
 * Acquire locks and run scrape in the background (admin manual).
 */
async function startScrapeJobsInBackground({ reason = "manual" } = {}) {
  const prep = await tryBeginScrape(reason);
  if (prep.skipped) {
    return { started: false, ...prep.result };
  }

  (async () => {
    const started = Date.now();
    try {
      await scrapeJobs();
      const durationMs = Date.now() - started;
      console.log(`[scraper] done reason=${reason} durationMs=${durationMs}`);
      await maybePublishTelegramChannelAfterScrape(reason);
    } catch (err) {
      console.error(`[scraper] failed reason=${reason}`, err.message || err);
    } finally {
      await endScrape(prep.lock);
    }
  })();

  return {
    started: true,
    skipped: false,
    reason,
    distributedLock: prep.lock.distributed,
  };
}

async function getScraperStatus() {
  const local = isScrapeRunning();
  const distributedLockHeld = await isScraperLockHeld();
  return {
    running: local || distributedLockHeld,
    local,
    activeReason: local ? activeReason : null,
    distributedLockHeld,
  };
}

module.exports = {
  runScrapeJobs,
  startScrapeJobsInBackground,
  isScrapeRunning,
  getScraperStatus,
};