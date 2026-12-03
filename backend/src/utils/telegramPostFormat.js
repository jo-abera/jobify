/**
 * Plain, readable text for @jobify_jobs posts (strip source-channel emoji clutter).
 */

const DECORATIVE_CHARS =
  /[▪️•✅⏹️💧🎈❗️📌🔻★○●■✔♦🎴📣🔴🟢⚡️👉]/g;

const EMOJI_RE =
  /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE00}-\u{FE0F}\u{200D}]/gu;

function stripChannelDecorations(text) {
  return String(text || "")
    .replace(EMOJI_RE, "")
    .replace(DECORATIVE_CHARS, "")
    .replace(/__+/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function displayTitleForChannel(job) {
  const raw = stripChannelDecorations(job?.title);
  if (!raw) return "Job opening";

  const positionHits = raw.match(/Position\s*\d+/gi) || [];
  const numberedList =
    raw.length > 90 && (/^\d+[.:]\s*/.test(raw) || positionHits.length >= 2);

  if (numberedList || raw.length > 110) {
    const fromDesc = String(job.description || "").match(
      /Position\s*1[:\s]+([^\n✅•]{4,60})/i,
    )?.[1];
    const fromTitle = raw.match(/^\d+[.:]\s*([^,]{4,50})/)?.[1];
    const role = stripChannelDecorations(fromDesc || fromTitle);
    const total =
      (String(job.description || "").match(/Position\s*\d+/gi) || []).length ||
      positionHits.length;
    if (role) {
      return total > 1
        ? `${role} (+${total - 1} more roles)`
        : role;
    }
    const company = stripChannelDecorations(job.company) || "Employer";
    return `${company} — multiple openings`;
  }

  return raw.length > 120 ? `${raw.slice(0, 117)}…` : raw;
}

function formatChannelExcerpt(description, maxLen = 260) {
  let raw = String(description || "");
  raw = raw.replace(EMOJI_RE, "").replace(DECORATIVE_CHARS, "");
  raw = raw.replace(/\s*Position\s*(\d+)\s*[:：]/gi, "\n• Position $1: ");
  raw = raw.replace(/\n+/g, "\n");

  const lines = raw
    .split("\n")
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean);

  let joined = lines.join("\n");
  if (!joined) return "";

  if (joined.length > maxLen) {
    joined = `${joined.slice(0, maxLen - 1)}…`;
  }
  return joined;
}

module.exports = {
  stripChannelDecorations,
  displayTitleForChannel,
  formatChannelExcerpt,
};