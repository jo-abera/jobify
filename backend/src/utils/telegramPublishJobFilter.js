/** Skip outbound channel posts that fail basic quality checks. */

function isChannelPublishableJob(job) {
  const title = String(job?.title || "").trim();
  if (title.length < 3) return false;
  const lower = title.toLowerCase();
  if (lower.includes("subject line of the email")) return false;
  if (lower.includes("don't forget to merge")) return false;
  if (lower.startsWith("at the subject line")) return false;
  return true;
}

function selectJobsForChannelPublish(candidates, limit) {
  const out = [];
  for (const job of candidates) {
    if (!isChannelPublishableJob(job)) continue;
    out.push(job);
    if (out.length >= limit) break;
  }
  return out;
}

module.exports = { isChannelPublishableJob, selectJobsForChannelPublish };