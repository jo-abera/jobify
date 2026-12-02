/**
 * Shared node-telegram-bot-api instance (polling off — send/API only until task 5).
 */

const {
  getTelegramBotToken,
  isTelegramBotConfigured,
} = require("../config/telegram");

let bot;

async function getTelegramBot() {
  if (!isTelegramBotConfigured()) {
    throw new Error("TELEGRAM_BOT_TOKEN is not configured");
  }
  if (!bot) {
    const telegramModule = await import("node-telegram-bot-api");
    const TelegramBot = telegramModule.default || telegramModule;
    bot = new TelegramBot(getTelegramBotToken(), { polling: false });
  }
  return bot;
}

module.exports = { getTelegramBot };