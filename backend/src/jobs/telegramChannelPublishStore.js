/**
 * Outbound Telegram channel dedup — which jobs still need posting vs already sent.
 * Used by the publish cron (task 4) and admin status.
 */

const prisma = require("../config/db");
const { postedAtListingFilter } = require("../utils/jobListingWindow");

const DEFAULT_BATCH_LIMIT = 10;
const MAX_BATCH_LIMIT = 25;

function pendingTelegramPublishWhere() {
  return {
    ...postedAtListingFilter(),
    telegramChannelPosted: false,
    telegramChannelMessageId: null,
  };
}

async function countJobsPendingTelegramPublish() {
  return prisma.job.count({ where: pendingTelegramPublishWhere() });
}

/**
 * New scraped jobs eligible for the aggregator channel (newest first).
 * @param {{ limit?: number }} options
 */
async function findJobsPendingTelegramPublish({ limit = DEFAULT_BATCH_LIMIT } = {}) {
  const take = Math.min(
    MAX_BATCH_LIMIT,
    Math.max(1, Number(limit) || DEFAULT_BATCH_LIMIT),
  );
  return prisma.job.findMany({
    where: pendingTelegramPublishWhere(),
    // Source post date first; tie-break so freshly scraped rows beat old backlog.
    orderBy: [{ postedAt: "desc" }, { updatedAt: "desc" }],
    take,
  });
}

/** After a successful sendMessage — always set message id + timestamp. */
async function markJobPostedToTelegramChannel(jobId, messageId) {
  return prisma.job.update({
    where: { id: jobId },
    data: {
      telegramChannelPosted: true,
      telegramChannelPostedAt: new Date(),
      telegramChannelMessageId: String(messageId),
    },
  });
}

/**
 * Idempotent mark — returns false if another worker already posted this job.
 */
async function markJobPostedToTelegramChannelIfUnset(jobId, messageId) {
  const result = await prisma.job.updateMany({
    where: {
      id: jobId,
      telegramChannelPosted: false,
      telegramChannelMessageId: null,
    },
    data: {
      telegramChannelPosted: true,
      telegramChannelPostedAt: new Date(),
      telegramChannelMessageId: String(messageId),
    },
  });
  return result.count === 1;
}

module.exports = {
  pendingTelegramPublishWhere,
  countJobsPendingTelegramPublish,
  findJobsPendingTelegramPublish,
  markJobPostedToTelegramChannel,
  markJobPostedToTelegramChannelIfUnset,
  DEFAULT_BATCH_LIMIT,
  MAX_BATCH_LIMIT,
};