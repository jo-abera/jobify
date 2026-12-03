/**
 * Verify Telegram Login Widget callback (https://core.telegram.org/widgets/login).
 */

const crypto = require("crypto");
const { getTelegramBotToken, isTelegramBotConfigured } = require("../config/telegram");

const MAX_AUTH_AGE_SECONDS =
  Number(process.env.TELEGRAM_LOGIN_MAX_AGE_SECONDS) > 0
    ? Number(process.env.TELEGRAM_LOGIN_MAX_AGE_SECONDS)
    : 86400;

function buildCheckString(payload) {
  return Object.keys(payload)
    .filter((k) => k !== "hash")
    .sort()
    .map((k) => `${k}=${payload[k]}`)
    .join("\n");
}

function verifyTelegramLogin(payload) {
  if (!isTelegramBotConfigured()) {
    return { ok: false, reason: "Telegram bot is not configured" };
  }

  const hash = String(payload?.hash || "").trim();
  const id = payload?.id != null ? String(payload.id) : "";
  const authDate = Number(payload?.auth_date);

  if (!hash || !id) {
    return { ok: false, reason: "Missing Telegram login fields" };
  }

  if (!Number.isFinite(authDate)) {
    return { ok: false, reason: "Invalid auth_date" };
  }

  const age = Math.floor(Date.now() / 1000) - authDate;
  if (age < 0 || age > MAX_AUTH_AGE_SECONDS) {
    return { ok: false, reason: "Telegram login expired" };
  }

  const checkPayload = {};
  for (const [key, value] of Object.entries(payload)) {
    if (value === undefined || value === null || key === "hash") continue;
    checkPayload[key] = String(value);
  }

  const secretKey = crypto
    .createHash("sha256")
    .update(getTelegramBotToken())
    .digest();

  const computed = crypto
    .createHmac("sha256", secretKey)
    .update(buildCheckString(checkPayload))
    .digest("hex");

  if (computed !== hash) {
    return { ok: false, reason: "Invalid Telegram login hash" };
  }

  const name = [payload.first_name, payload.last_name]
    .filter(Boolean)
    .join(" ")
    .trim();

  return {
    ok: true,
    telegramId: id,
    telegramUsername: payload.username ? String(payload.username) : null,
    name: name || payload.username || `Telegram user ${id}`,
    avatar: payload.photo_url ? String(payload.photo_url) : null,
    authDate,
  };
}

module.exports = { verifyTelegramLogin, MAX_AUTH_AGE_SECONDS };