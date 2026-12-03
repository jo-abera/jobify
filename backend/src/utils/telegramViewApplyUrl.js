/**
 * Apply URLs for channel posts and bot /start — employer / Afriwork (not Jobify bot deep link).
 */

const { isTelegramOnlyUrl } = require("./avoidDuplicateJobs");
const { fetchApplyLinkFromTelegramPost } = require("./telegramApplyLinkFromPost");
const { getFrontendUrl } = require("../config/telegram");

const APPLY_HOST_PRIORITY = ["afriworket.com", "wkf.ms", "effoysira.com"];

/** Source posts often glue ".🎈Telegram:-" onto apply links with no space. */
function stripGluedUrlSuffix(raw) {
  let s = String(raw || "").trim();
  const encEmoji = s.search(/%F0%9F/i);
  if (encEmoji > 12) s = s.slice(0, encEmoji);
  const litEmoji = s.search(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
  if (litEmoji > 12) s = s.slice(0, litEmoji);
  const telegramLabel = s.search(/Telegram\s*[:：\-–]/i);
  if (telegramLabel > 12) s = s.slice(0, telegramLabel);
  return s.replace(/[.,;:)]+$/g, "");
}

/** Keep only valid http(s) URL; trim path to slug segments (drops glued junk). */
function sanitizeApplyUrl(raw) {
  const stripped = stripGluedUrlSuffix(raw);
  if (!stripped) return null;
  try {
    const u = new URL(stripped);
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    const segments = u.pathname.split("/").filter(Boolean);
    const good = [];
    for (const seg of segments) {
      if (!/^[a-zA-Z0-9_-]+$/.test(seg)) break;
      good.push(seg);
    }
    u.pathname = good.length ? `/${good.join("/")}` : "/";
    u.hash = "";
    return u.toString();
  } catch {
    return null;
  }
}

function extractHttpUrls(text) {
  if (!text) return [];
  const re = /https?:\/\/[^\s<>"')\]\u{1F300}-\u{1FAFF}]+/giu;
  return (text.match(re) || [])
    .map((u) => sanitizeApplyUrl(u))
    .filter(Boolean);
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

function finalizeCtaUrl(url) {
  if (!url) return null;
  return sanitizeApplyUrl(url) || stripGluedUrlSuffix(url) || url;
}

/** Button URL for @jobify_jobs posts */
async function resolveChannelCtaUrl(job) {
  if (!job?.id) return null;

  const fromDesc = pickApplyFromDescription(job.description);
  if (fromDesc) return finalizeCtaUrl(fromDesc);

  if (job.url && !isTelegramOnlyUrl(job.url)) {
    return finalizeCtaUrl(job.url);
  }

  if (job.url && isTelegramOnlyUrl(job.url)) {
    const fromPost = await fetchApplyLinkFromTelegramPost(job.url);
    if (fromPost) return finalizeCtaUrl(fromPost);
    return job.url;
  }

  return finalizeCtaUrl(job.url);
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
  sanitizeApplyUrl,
  buildJobWebUrl,
  isTelegramInlineButtonUrl,
};