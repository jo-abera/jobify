/**
 * Strip HTML/script from user and scraped text before storing or scoring.
 * Plain text only — tags are removed, not encoded for HTML display.
 */

const xss = require("xss");

const htmlStripper = new xss.FilterXSS({
  whiteList: {},
  stripIgnoreTag: true,
  stripIgnoreTagBody: ["script", "style"],
});

const LIMITS = {
  name: 120,
  title: 300,
  company: 200,
  location: 200,
  salary: 120,
  bio: 4000,
  notes: 2000,
  skill: 80,
  jobDescription: 100_000,
  resumePaste: 100_000,
};

function sanitizePlainText(value, maxLength) {
  if (value === undefined || value === null) return "";
  let out = htmlStripper.process(String(value)).trim();
  if (maxLength != null && out.length > maxLength) {
    out = out.slice(0, maxLength);
  }
  return out;
}

/** Returns undefined if input undefined; null if empty after sanitize. */
function sanitizeOptionalText(value, maxLength) {
  if (value === undefined) return undefined;
  if (value === null) return null;
  const out = sanitizePlainText(value, maxLength);
  return out === "" ? null : out;
}

function sanitizeSkillList(skills) {
  if (!Array.isArray(skills)) return skills;
  return skills
    .map((s) => sanitizePlainText(s, LIMITS.skill))
    .filter(Boolean)
    .slice(0, 50);
}

/** Job create/update + scraper string fields. */
function sanitizeJobFields(fields) {
  if (!fields || typeof fields !== "object") return fields;
  const out = { ...fields };
  if (out.title != null) out.title = sanitizePlainText(out.title, LIMITS.title);
  if (out.company != null) {
    out.company = sanitizePlainText(out.company, LIMITS.company);
  }
  if (out.location != null) {
    out.location = sanitizePlainText(out.location, LIMITS.location);
  }
  if (out.salary != null) {
    out.salary = sanitizePlainText(out.salary, LIMITS.salary) || null;
  }
  if (out.description != null) {
    out.description = sanitizePlainText(out.description, LIMITS.jobDescription);
  }
  if (out.type != null) {
    out.type = sanitizePlainText(out.type, 80);
  }
  return out;
}

module.exports = {
  LIMITS,
  sanitizePlainText,
  sanitizeOptionalText,
  sanitizeSkillList,
  sanitizeJobFields,
};