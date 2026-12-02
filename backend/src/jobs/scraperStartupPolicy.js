/**
 * When to run a scrape after server listen (Render wake vs local dev).
 *
 * Env:
 *   SCRAPER_ON_STARTUP=true|false   — force on/off
 *   Default: on when RENDER is set, off locally
 *
 *   SCRAPER_SKIP_STARTUP_IF_LOCKED=true|false
 *   Default: true on Render — skip startup if Redis lock still held
 *
 *   STARTUP_SCRAPER_DELAY_MS          — default 10000
 */

function parseEnvFlag(name) {
  const raw = String(process.env[name] ?? "")
    .trim()
    .toLowerCase();
  if (raw === "true" || raw === "1" || raw === "yes") return true;
  if (raw === "false" || raw === "0" || raw === "no") return false;
  return null;
}

function isStartupScraperEnabled() {
  const forced = parseEnvFlag("SCRAPER_ON_STARTUP");
  if (forced !== null) return forced;
  return Boolean(process.env.RENDER);
}

function shouldSkipStartupIfLockHeld() {
  const forced = parseEnvFlag("SCRAPER_SKIP_STARTUP_IF_LOCKED");
  if (forced !== null) return forced;
  return Boolean(process.env.RENDER);
}

function getStartupScraperDelayMs() {
  const n = Number(process.env.STARTUP_SCRAPER_DELAY_MS);
  return n > 0 ? Math.floor(n) : 10_000;
}

module.exports = {
  isStartupScraperEnabled,
  shouldSkipStartupIfLockHeld,
  getStartupScraperDelayMs,
};