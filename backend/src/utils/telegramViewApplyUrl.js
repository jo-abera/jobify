/**
 * Apply URLs for channel posts and bot /start — employer / Afriwork (not Jobify bot deep link).
 */

const { isTelegramOnlyUrl } = require("./avoidDuplicateJobs");
const { fetchApplyLinkFromTelegramPost } = require("./telegramApplyLinkFromPost");
const { getFrontendUrl } = require("../config/telegram");

const APPLY_HOST_PRIORITY = ["afriworket.com", "wkf.ms", "effoysira.com"];

function extractHttpUrls(text) {
  if (!text) return [];
  const re = /https?:\/\/[^\s<>"')\]]+/gi;
  return (text.match(re) || []).map((u) => u.replace(/[.,;]+$/, ""));
}

function pickApplyFromDescription(description) {
  const urls = extractHttpUrls(description);
  for (const hostPart of APPLY_HOST_PRIORITY) {
    const hit = urls.find((u) => {
      try {
        return new URL(u).hostname.includes(hostPart);
      } catch {
        return false;
      }
    });
    if (hit && !isTelegramOnlyUrl(hit)) return hit;
  }
  return urls.find((u) => !isTelegramOnlyUrl(u)) || null;
}

/** Button URL for @jobify_jobs posts */
async function resolveChannelCtaUrl(job) {
  if (!job?.id) return null;

  const fromDesc = pickApplyFromDescription(job.description);
  if (fromDesc) return fromDesc;

  if (job.url && !isTelegramOnlyUrl(job.url)) {
    return job.url;
  }

  if (job.url && isTelegramOnlyUrl(job.url)) {
    const fromPost = await fetchApplyLinkFromTelegramPost(job.url);
    if (fromPost) return fromPost;
    return job.url;
  }

  return job.url || null;
}

function buildJobWebUrl(jobId) {
  const base = getFrontendUrl().replace(/\/$/, "");
  const params = new URLSearchParams({
    utm_source: "telegram",
    utm_medium: "bot",
    utm_campaign: "job_detail",
  });
  return `${base}/jobs/${jobId}?${params.toString()}`;
}

function isTelegramInlineButtonUrl(url) {
  try {
    const u = new URL(url);
    if (u.protocol !== "https:") return false;
    const host = u.hostname.toLowerCase();
    if (host === "localhost" || host === "127.0.0.1") return false;
    return true;
  } catch {
    return false;
  }
}

module.exports = {
  resolveChannelCtaUrl,
  pickApplyFromDescription,
  buildJobWebUrl,
  isTelegramInlineButtonUrl,
};