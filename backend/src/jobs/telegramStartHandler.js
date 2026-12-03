/**
 * Bot /start — optional entry from old deep links; primary CTA is employer/Afriwork apply (same as channel).
 */

const prisma = require("../config/db");
const { getFrontendUrl } = require("../config/telegram");
const { isPublicListingJob } = require("../utils/jobListingWindow");
const {
  resolveChannelCtaUrl,
  buildJobWebUrl,
  isTelegramInlineButtonUrl,
} = require("../utils/telegramViewApplyUrl");
const { formatPostedDate } = require("../utils/formatPostedDate");

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function escapeHtml(text) {
  return String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function parseJobIdFromStartPayload(raw) {
  const payload = String(raw || "").trim();
  if (!payload) return null;
  if (payload.startsWith("job_")) {
    const id = payload.slice("job_".length).trim();
    return UUID_RE.test(id) ? id : null;
  }
  return UUID_RE.test(payload) ? payload : null;
}

async function recordBotJobStart(jobId, telegramUserId) {
  try {
    await prisma.job.update({
      where: { id: jobId },
      data: { telegramBotStarts: { increment: 1 } },
    });
    console.log(
      `[telegram-bot] start job=${jobId} telegramUserId=${telegramUserId ?? "?"}`,
    );
  } catch (err) {
    console.warn(
      `[telegram-bot] Could not record start for job=${jobId}:`,
      err.message || err,
    );
  }
}

function buildInlineKeyboard(buttons) {
  const rows = buttons
    .filter((b) => b.url && isTelegramInlineButtonUrl(b.url))
    .map((b) => [{ text: b.text, url: b.url }]);
  return rows.length ? { inline_keyboard: rows } : undefined;
}

async function handleStartCommand(bot, msg, payload) {
  const chatId = msg.chat.id;

  if (!parseJobIdFromStartPayload(payload)) {
    const listUrl = `${getFrontendUrl().replace(/\/$/, "")}/jobs?utm_source=telegram&utm_medium=bot`;
    const lines = [
      "<b>Welcome to Jobify</b>",
      "",
      "Browse fresh jobs from our aggregator channel.",
    ];
    if (!isTelegramInlineButtonUrl(listUrl)) {
      lines.push("", `<a href="${escapeHtml(listUrl)}">Open Jobify</a>`);
    }
    await bot.sendMessage(chatId, lines.join("\n"), {
      parse_mode: "HTML",
      reply_markup: buildInlineKeyboard([{ text: "Open Jobify", url: listUrl }]),
    });
    return;
  }

  const jobId = parseJobIdFromStartPayload(payload);
  const job = await prisma.job.findUnique({ where: { id: jobId } });
  if (!job || !isPublicListingJob(job)) {
    await bot.sendMessage(
      chatId,
      "That job is no longer on the board. Check our channel for new listings.",
    );
    return;
  }

  await recordBotJobStart(job.id, msg.from?.id);

  const applyUrl = await resolveChannelCtaUrl(job);
  const webUrl = buildJobWebUrl(job.id);

  const posted = formatPostedDate(job.postedAt);
  const lines = [
    `<b>${escapeHtml(job.title)}</b>`,
    `${escapeHtml(job.company)} · ${escapeHtml(job.location)}`,
    ...(posted ? [`Posted ${escapeHtml(posted)}`] : []),
    "",
    "Apply below or open this job on Jobify to save and match your resume.",
  ];

  const buttons = [];
  if (applyUrl) {
    if (!isTelegramInlineButtonUrl(applyUrl)) {
      lines.push("", `<a href="${escapeHtml(applyUrl)}">View &amp; Apply</a>`);
    }
    buttons.push({ text: "View & Apply", url: applyUrl });
  }
  if (isTelegramInlineButtonUrl(webUrl) && applyUrl !== webUrl) {
    buttons.push({ text: "Open on Jobify", url: webUrl });
  }

  await bot.sendMessage(chatId, lines.join("\n"), {
    parse_mode: "HTML",
    reply_markup: buildInlineKeyboard(buttons),
  });
}

function registerTelegramStartHandler(bot) {
  bot.onText(/^\/start(?:@\w+)?(?:\s+(.+))?$/i, async (msg, match) => {
    try {
      await handleStartCommand(bot, msg, match?.[1]);
    } catch (err) {
      console.error("[telegram-bot] /start failed:", err.message || err);
      try {
        await bot.sendMessage(
          msg.chat.id,
          "Something went wrong. Try again or open Jobify in your browser.",
        );
      } catch {
        // ignore
      }
    }
  });
}

module.exports = {
  registerTelegramStartHandler,
  parseJobIdFromStartPayload,
};