/**
 * Public job board window: non-archived jobs whose postedAt falls within the last N days.
 */

const LISTING_DAYS = Number(process.env.JOB_LISTING_DAYS) || 7;

function jobListingSince() {
  return new Date(Date.now() - LISTING_DAYS * 24 * 60 * 60 * 1000);
}

function isWithinListingWindow(postedAt) {
  if (!postedAt) return false;
  return new Date(postedAt) >= jobListingSince();
}

/** Treat null/undefined as false for rows created before the column existed. */
function isJobArchived(job) {
  return job?.isArchived === true;
}

/** Single-job check for public detail routes (date window + not archived). */
function isPublicListingJob(job) {
  if (!job) return false;
  if (isJobArchived(job)) return false;
  return isWithinListingWindow(job.postedAt);
}

function postedAtListingFilter() {
  return {
    isArchived: false,
    postedAt: { gte: jobListingSince() },
  };
}

module.exports = {
  LISTING_DAYS,
  jobListingSince,
  isWithinListingWindow,
  isJobArchived,
  isPublicListingJob,
  postedAtListingFilter,
};
