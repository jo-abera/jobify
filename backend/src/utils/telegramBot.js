/**
 * Shared Telegram bot (channel send + optional polling for /start).
 */

const {
  getTelegramBotToken,
  isTelegramBotConfigured,
  isTelegramBotUpdatesEnabled,
} = require("../config/telegram");

let bot;
let handlersRegistered = false;
let updatesInitPromise = null;

async function createBot() {
  const telegramModule = await import("node-telegram-bot-api");
  const TelegramBot = telegramModule.default || telegramModule;
  return new TelegramBot(getTelegramBotToken(), {
    polling: isTelegramBotUpdatesEnabled(),
  });
}

async function getTelegramBot() {
  if (!isTelegramBotConfigured()) {
    throw new Error("TELEGRAM_BOT_TOKEN is not configured");
  }
  if (!bot) {
    bot = await createBot();
  }
  return bot;
}

async function startTelegramBotUpdates() {
  if (!isTelegramBotConfigured() || !isTelegramBotUpdatesEnabled()) {
    return { started: false, reason: "disabled" };
  }
  if (updatesInitPromise) return updatesInitPromise;

  updatesInitPromise = (async () => {
    const instance = await getTelegramBot();
    if (!handlersRegistered) {
      const { registerTelegramStartHandler } = require("../jobs/telegramStartHandler");
      registerTelegramStartHandler(instance);
      handlersRegistered = true;
    }
    console.log("[telegram-bot] Listening for /start");
    return { started: true };
  })();

  return updatesInitPromise;
}

async function stopTelegramBotUpdates() {
  if (!bot || !isTelegramBotUpdatesEnabled()) return;
  try {
    if (typeof bot.stopPolling === "function") {
      await bot.stopPolling();
    }
  } catch (err) {
    console.warn("[telegram-bot] stopPolling:", err.message || err);
  }
}

module.exports = {
  getTelegramBot,
  startTelegramBotUpdates,
  stopTelegramBotUpdates,
};