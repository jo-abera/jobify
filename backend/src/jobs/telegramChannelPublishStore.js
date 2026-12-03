/**
 * Outbound Telegram channel dedup — which jobs still need posting vs already sent.
 * Used by the publish cron (task 4) and admin status.
 */

const prisma = require("../config/db");
const {
  postedAtListingFilter,
  jobListingSince,
} = require("../utils/jobListingWindow");

const DEFAULT_BATCH_LIMIT = 10;
const MAX_BATCH_LIMIT = 25;

/** Prefer recent source posts so a large backlog does not block today's jobs. */
function publishPostedAtGte() {
  const listingFloor = jobListingSince();
  const raw = String(process.env.TELEGRAM_PUBLISH_FRESH_HOURS ?? "").trim();
  if (raw === "0") return listingFloor;
  const hours = Number(raw);
  const windowHours =
    Number.isFinite(hours) && hours > 0 ? hours : 48;
  const fresh = new Date(Date.now() - windowHours * 60 * 60 * 1000);
  return fresh > listingFloor ? fresh : listingFloor;
}

function pendingTelegramPublishBacklogWhere() {
  return {
    ...postedAtListingFilter(),
    telegramChannelPosted: false,
    telegramChannelMessageId: null,
  };
}

function pendingTelegramPublishWhere() {
  return {
    ...pendingTelegramPublishBacklogWhere(),
    postedAt: { gte: publishPostedAtGte() },
  };
}

async function countJobsPendingTelegramPublish() {
  return prisma.job.count({ where: pendingTelegramPublishWhere() });
}

async function countJobsPendingTelegramPublishBacklog() {
  return prisma.job.count({ where: pendingTelegramPublishBacklogWhere() });
}

function getPublishFreshHours() {
  const raw = String(process.env.TELEGRAM_PUBLISH_FRESH_HOURS ?? "").trim();
  if (raw === "0") return 0;
  const hours = Number(raw);
  return Number.isFinite(hours) && hours > 0 ? hours : 48;
}

/**
 * New scraped jobs eligible for the aggregator channel (newest first).
 * @param {{ limit?: number }} options
 */
async function findJobsPendingTelegramPublish({
  limit = DEFAULT_BATCH_LIMIT,
  scanLimit,
} = {}) {
  const batch = Math.min(
    MAX_BATCH_LIMIT,
    Math.max(1, Number(limit) || DEFAULT_BATCH_LIMIT),
  );
  const scan = Math.min(
    100,
    Math.max(batch, Number(scanLimit) || batch * 6),
  );
  return prisma.job.findMany({
    where: pendingTelegramPublishWhere(),
    orderBy: { postedAt: "desc" },
    take: scan,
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
  countJobsPendingTelegramPublishBacklog,
  getPublishFreshHours,
  findJobsPendingTelegramPublish,
  markJobPostedToTelegramChannel,
  markJobPostedToTelegramChannelIfUnset,
  DEFAULT_BATCH_LIMIT,
  MAX_BATCH_LIMIT,
};