/**
 * Post pending jobs to the Jobify Telegram channel with dedup + inline CTA.
 */

const {
  getTelegramChannelId,
  isTelegramPublishConfigured,
  getTelegramPublishBatchLimit,
} = require("../config/telegram");
const { resolveChannelCtaUrl } = require("../utils/telegramViewApplyUrl");
const { isTelegramOnlyUrl } = require("../utils/avoidDuplicateJobs");
const { getTelegramBot } = require("../utils/telegramBot");
const prisma = require("../config/db");
const {
  findJobsPendingTelegramPublish,
  markJobPostedToTelegramChannelIfUnset,
} = require("./telegramChannelPublishStore");
const { selectJobsForChannelPublish } = require("../utils/telegramPublishJobFilter");

const { formatPostedDate } = require("../utils/formatPostedDate");
const {
  displayTitleForChannel,
  formatChannelExcerpt,
  stripChannelDecorations,
} = require("../utils/telegramPostFormat");

function escapeHtml(text) {
  return String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function buildChannelPostHtml(job) {
  const title = displayTitleForChannel(job);
  const company = stripChannelDecorations(job.company);
  const location = stripChannelDecorations(job.location);

  const lines = [
    `<b>${escapeHtml(title)}</b>`,
    `${escapeHtml(company)} · ${escapeHtml(location)}`,
    `${escapeHtml(job.category)} · ${escapeHtml(job.workMode)} · ${escapeHtml(job.type)}`,
  ];
  const salary = job.salary ? stripChannelDecorations(job.salary) : null;
  if (salary) {
    lines.push(escapeHtml(salary));
  }
  const postedLabel = formatPostedDate(job.postedAt);
  if (postedLabel) {
    lines.push(`Posted ${escapeHtml(postedLabel)}`);
  }
  const excerpt = formatChannelExcerpt(job.description);
  if (excerpt) {
    lines.push("");
    lines.push(escapeHtml(excerpt));
  }
  lines.push("");
  lines.push("<i>Jobify listing — View &amp; Apply for employer details</i>");
  return lines.join("\n");
}

async function publishJobToChannel(job, bot) {
  const channelId = getTelegramChannelId();
  const applyUrl = await resolveChannelCtaUrl(job);
  if (!applyUrl) {
    throw new Error("No View & Apply URL for this job");
  }

  if (
    job.url &&
    isTelegramOnlyUrl(job.url) &&
    applyUrl !== job.url &&
    !isTelegramOnlyUrl(applyUrl)
  ) {
    await prisma.job
      .update({ where: { id: job.id }, data: { url: applyUrl } })
      .catch(() => {});
  }

  console.log(
    `[telegram-publish] job=${job.id} cta=${applyUrl.slice(0, 80)}${applyUrl.length > 80 ? "…" : ""}`,
  );

  const text = buildChannelPostHtml(job);
  const sent = await bot.sendMessage(channelId, text, {
    parse_mode: "HTML",
    disable_web_page_preview: true,
    reply_markup: {
      inline_keyboard: [[{ text: "View & Apply", url: applyUrl }]],
    },
  });

  const marked = await markJobPostedToTelegramChannelIfUnset(
    job.id,
    sent.message_id,
  );
  if (!marked) {
    console.warn(
      `[telegram-publish] Job ${job.id} already marked posted — channel message ${sent.message_id} may be duplicate`,
    );
  }
  return { jobId: job.id, messageId: sent.message_id, marked };
}

async function runTelegramChannelPublish({
  limit,
  reason = "manual",
} = {}) {
  if (!isTelegramPublishConfigured()) {
    return {
      skipped: true,
      reason: "not_configured",
      posted: 0,
      failed: 0,
    };
  }

  const batchLimit = limit ?? getTelegramPublishBatchLimit();
  const candidates = await findJobsPendingTelegramPublish({
    limit: batchLimit,
    scanLimit: batchLimit * 6,
  });
  const jobs = selectJobsForChannelPublish(candidates, batchLimit);
  if (jobs.length === 0) {
    console.log(`[telegram-publish] Nothing to post (reason=${reason})`);
    return { skipped: false, posted: 0, failed: 0, pending: 0 };
  }

  const bot = await getTelegramBot();
  let posted = 0;
  let failed = 0;

  for (const job of jobs) {
    try {
      const result = await publishJobToChannel(job, bot);
      if (result.marked) posted += 1;
      console.log(
        `[telegram-publish] Posted job=${job.id} messageId=${result.messageId}`,
      );
      await delayBetweenPosts();
    } catch (err) {
      failed += 1;
      console.error(
        `[telegram-publish] Failed job=${job.id}:`,
        err.message || err,
      );
    }
  }

  console.log(
    `[telegram-publish] Done reason=${reason} posted=${posted} failed=${failed}`,
  );
  return { skipped: false, posted, failed, attempted: jobs.length };
}

function delayBetweenPosts() {
  const ms = Number(process.env.TELEGRAM_PUBLISH_DELAY_MS);
  const wait = Number.isFinite(ms) && ms > 0 ? ms : 400;
  return new Promise((resolve) => setTimeout(resolve, wait));
}

module.exports = {
  buildChannelPostHtml,
  publishJobToChannel,
  runTelegramChannelPublish,
};