/**
 * Archives jobs older than the listing window (default 7 days) instead of deleting them.
 * Sets isArchived so rows and tracker bookmarks stay in PostgreSQL.
 */

const prisma = require("../config/db");
const { jobListingSince, LISTING_DAYS } = require("../utils/jobListingWindow");
const { invalidateJobsPublicCache } = require("../cache/jobsPublicCache");

async function archiveOldJobs() {
  const oldestAllowedDate = jobListingSince();
  const { count } = await prisma.job.updateMany({
    where: {
      postedAt: { lt: oldestAllowedDate },
      isArchived: false,
    },
    data: { isArchived: true },
  });

  if (count > 0) {
    console.log(
      `[jobs] Archived ${count} job(s) (older than ${LISTING_DAYS} days)`,
    );
    await invalidateJobsPublicCache();
  }

  return count;
}

module.exports = { archiveOldJobs };