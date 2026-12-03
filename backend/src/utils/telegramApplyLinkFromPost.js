/**
 * Afriwork apply links from t.me/s/ HTML (View Details buttons).
 */

const axios = require("axios");
const cheerio = require("cheerio");
const { normalizeJobUrl } = require("./avoidDuplicateJobs");

const APPLY_LINK_HINT = /view detail|apply|ዝርዝር/i;
const cache = new Map();
const CACHE_MS = 60 * 60 * 1000;
const MAX_PAGES = 12;

function parseTelegramPostUrl(messageUrl) {
  const cleaned = String(messageUrl || "").trim();
  try {
    const u = new URL(cleaned);
    if (u.hostname !== "t.me") return null;
    const parts = u.pathname.split("/").filter(Boolean);
    if (parts.length !== 2) return null;
    return { channel: parts[0], postId: parts[1], dataPost: `${parts[0]}/${parts[1]}` };
  } catch {
    return null;
  }
}

function pickApplyHref(links) {
  for (const { href, text } of links) {
    if (!href) continue;
    if (href.includes("startapp=") || href.includes("/applicantapp")) {
      return normalizeJobUrl(href);
    }
    if (APPLY_LINK_HINT.test(text) && href.startsWith("http")) {
      return normalizeJobUrl(href);
    }
  }
  return null;
}

function extractApplyFromChannelHtml(html, dataPost) {
  const $ = cheerio.load(html);
  let found = null;
  $(".tgme_widget_message_wrap").each((_, wrap) => {
    const post = $(wrap).find("[data-post]").attr("data-post");
    if (post !== dataPost) return;
    const links = [];
    $(wrap)
      .find("a[href]")
      .each((__, a) => {
        links.push({ href: $(a).attr("href"), text: $(a).text().trim() });
      });
    found = pickApplyHref(links);
    return false;
  });
  return found;
}

function oldestPostIdOnPage(html) {
  const $ = cheerio.load(html);
  let min = null;
  $("[data-post]").each((_, el) => {
    const post = $(el).attr("data-post");
    if (!post) return;
    const id = Number(post.split("/").pop());
    if (!Number.isFinite(id)) return;
    if (min === null || id < min) min = id;
  });
  return min;
}

async function fetchApplyLinkFromTelegramPost(messageUrl) {
  const parsed = parseTelegramPostUrl(messageUrl);
  if (!parsed) return null;

  const cacheKey = parsed.dataPost;
  const hit = cache.get(cacheKey);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.url;

  const targetId = Number(parsed.postId);
  const headers = { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" };

  try {
    const directUrls = [
      `https://t.me/s/${parsed.dataPost}`,
      `https://t.me/s/${parsed.channel}/${parsed.postId}`,
      `https://t.me/s/${parsed.channel}?before=${parsed.postId}`,
      `https://t.me/s/${parsed.channel}`,
    ];

    for (const listUrl of directUrls) {
      const { data } = await axios.get(listUrl, { headers, timeout: 15000 });
      const url = extractApplyFromChannelHtml(data, parsed.dataPost);
      if (url) {
        cache.set(cacheKey, { url, at: Date.now() });
        return url;
      }
    }

    let before = Number.isFinite(targetId) ? targetId + 1 : null;
    let lastBefore = null;
    for (let page = 0; page < MAX_PAGES && before; page++) {
      if (before === lastBefore) break;
      lastBefore = before;
      const { data } = await axios.get(
        `https://t.me/s/${parsed.channel}?before=${before}`,
        { headers, timeout: 15000 },
      );
      const url = extractApplyFromChannelHtml(data, parsed.dataPost);
      if (url) {
        cache.set(cacheKey, { url, at: Date.now() });
        return url;
      }
      const older = oldestPostIdOnPage(data);
      if (!older || older >= before) break;
      before = older;
    }
    return null;
  } catch (err) {
    console.warn(
      `[telegram-apply] Could not resolve apply link for ${messageUrl}:`,
      err.message || err,
    );
    return null;
  }
}

function extractApplyLinkFromWrap($, wrap) {
  const links = [];
  $(wrap)
    .find("a[href]")
    .each((_, a) => {
      links.push({ href: $(a).attr("href"), text: $(a).text().trim() });
    });
  return pickApplyHref(links);
}

module.exports = {
  fetchApplyLinkFromTelegramPost,
  extractApplyLinkFromWrap,
  parseTelegramPostUrl,
};