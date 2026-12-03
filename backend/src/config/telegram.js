/**
 * Telegram bot + outbound channel settings (env only — never log tokens).
 *
 * TELEGRAM_BOT_TOKEN       — @BotFather token (scrape helpers, channel publish, future Login)
 * TELEGRAM_BOT_USERNAME    — e.g. JobifyJobsBot (no @)
 * TELEGRAM_CHANNEL_ID      — @your_channel or numeric -100…
 * TELEGRAM_PUBLISH_ENABLED — true when hourly publish cron should run (task 3+)
 * TELEGRAM_PUBLISH_CRON    — default 5 * * * * (5 min past each hour, after scrape)
 */

function trimEnv(key) {
  return String(process.env[key] || "").trim();
}

function isEnvTrue(key) {
  return trimEnv(key).toLowerCase() === "true";
}

function getTelegramBotToken() {
  return trimEnv("TELEGRAM_BOT_TOKEN");
}

function getTelegramBotUsername() {
  return trimEnv("TELEGRAM_BOT_USERNAME").replace(/^@/, "");
}

function getTelegramChannelId() {
  return trimEnv("TELEGRAM_CHANNEL_ID");
}

function isTelegramBotConfigured() {
  return Boolean(getTelegramBotToken());
}

function isTelegramPublishConfigured() {
  return isTelegramBotConfigured() && Boolean(getTelegramChannelId());
}

function isTelegramPublishEnabled() {
  return isEnvTrue("TELEGRAM_PUBLISH_ENABLED");
}

function getTelegramPublishCron() {
  const raw = trimEnv("TELEGRAM_PUBLISH_CRON");
  return raw || "5 * * * *";
}

function getTelegramPublishBatchLimit() {
  const n = Number(process.env.TELEGRAM_PUBLISH_BATCH_LIMIT);
  if (n > 0) return Math.min(25, Math.floor(n));
  return 10;
}

function getFrontendUrl() {
  return trimEnv("FRONTEND_URL") || "http://localhost:5174";
}

function isTelegramBotUpdatesEnabled() {
  const raw = trimEnv("TELEGRAM_BOT_UPDATES_ENABLED");
  if (raw) return raw.toLowerCase() === "true";
  return isTelegramBotConfigured();
}

function getMissingForPublish() {
  const missing = [];
  if (!isTelegramBotConfigured()) missing.push("TELEGRAM_BOT_TOKEN");
  if (!getTelegramBotUsername()) missing.push("TELEGRAM_BOT_USERNAME");
  if (!getTelegramChannelId()) missing.push("TELEGRAM_CHANNEL_ID");
  return missing;
}

/** Safe summary for admin API / startup logs (no secrets). */
function getTelegramAdminSnapshot() {
  const missingForPublish = getMissingForPublish();
  const publishConfigured = missingForPublish.length === 0;
  const publishEnabled = isTelegramPublishEnabled();

  return {
    botConfigured: isTelegramBotConfigured(),
    botUsername: getTelegramBotUsername() || null,
    channelId: getTelegramChannelId() || null,
    publishConfigured,
    publishEnabled,
    publishReady: publishConfigured && publishEnabled,
    publishCron: getTelegramPublishCron(),
    missingForPublish,
    botUpdatesEnabled: isTelegramBotUpdatesEnabled(),
  };
}

function logTelegramConfigOnStartup() {
  const snap = getTelegramAdminSnapshot();
  if (snap.botConfigured) {
    const who = snap.botUsername ? `@${snap.botUsername}` : "bot";
    console.log(`[telegram] ${who} token configured`);
  } else {
    console.warn(
      "[telegram] TELEGRAM_BOT_TOKEN missing — scraper getChat may fail (t.me scrape still works)",
    );
  }

  if (snap.channelId) {
    console.log(`[telegram] Outbound channel: ${snap.channelId}`);
  }

  if (snap.botUpdatesEnabled && snap.botConfigured) {
    console.log("[telegram] Bot /start handler enabled (polling)");
  }

  if (snap.publishEnabled) {
    if (snap.publishConfigured) {
      console.log(
        `[telegram] Publish enabled — cron "${snap.publishCron}"`,
      );
    } else {
      console.warn(
        `[telegram] TELEGRAM_PUBLISH_ENABLED but missing: ${snap.missingForPublish.join(", ")}`,
      );
    }
  }
}

module.exports = {
  getTelegramBotToken,
  getTelegramBotUsername,
  getTelegramChannelId,
  isTelegramBotConfigured,
  isTelegramPublishConfigured,
  isTelegramPublishEnabled,
  getTelegramPublishCron,
  getTelegramPublishBatchLimit,
  getFrontendUrl,
  isTelegramBotUpdatesEnabled,
  getTelegramAdminSnapshot,
  logTelegramConfigOnStartup,
};