/**
 * Scheduled / manual Telegram channel publish with in-process + Redis lock.
 */

const { runTelegramChannelPublish } = require("./telegramChannelPublish");
const {
  tryAcquireTelegramPublishLock,
  releaseTelegramPublishLock,
  isTelegramPublishLockHeld,
} = require("./telegramPublishLock");

let isRunning = false;
let activeReason = null;

function isTelegramPublishRunning() {
  return isRunning;
}

async function tryBeginPublish(reason) {
  if (isRunning) {
    console.log(
      `[telegram-publish] skip already running (requested=${reason}, active=${activeReason})`,
    );
    return {
      skipped: true,
      result: { skipped: true, reason, activeReason, skipKind: "local" },
    };
  }

  const lock = await tryAcquireTelegramPublishLock(reason);
  if (!lock.acquired) {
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
  console.log(`[telegram-publish] start reason=${reason}`);
  return { skipped: false, lock, reason };
}

async function endPublish(lock) {
  isRunning = false;
  activeReason = null;
  await releaseTelegramPublishLock(lock?.token ?? null);
}

async function runTelegramPublishJobs({ reason = "cron", limit } = {}) {
  const prep = await tryBeginPublish(reason);
  if (prep.skipped) return prep.result;

  try {
    return await runTelegramChannelPublish({ limit, reason });
  } finally {
    await endPublish(prep.lock);
  }
}

async function startTelegramPublishInBackground({ reason = "manual", limit } = {}) {
  const prep = await tryBeginPublish(reason);
  if (prep.skipped) {
    return { started: false, ...prep.result };
  }

  (async () => {
    try {
      await runTelegramChannelPublish({ limit, reason });
    } catch (err) {
      console.error(
        `[telegram-publish] failed reason=${reason}`,
        err.message || err,
      );
    } finally {
      await endPublish(prep.lock);
    }
  })();

  return { started: true, skipped: false, reason };
}

async function getTelegramPublishStatus() {
  const local = isTelegramPublishRunning();
  const distributedLockHeld = await isTelegramPublishLockHeld();
  return {
    running: local || distributedLockHeld,
    local,
    activeReason: local ? activeReason : null,
    distributedLockHeld,
  };
}

module.exports = {
  runTelegramPublishJobs,
  startTelegramPublishInBackground,
  isTelegramPublishRunning,
  getTelegramPublishStatus,
};