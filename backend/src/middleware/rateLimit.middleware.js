/**
 * API rate limits — strict for AI resume scoring, relaxed for general /api traffic.
 *
 * Env (optional):
 *   RATE_LIMIT_API_WINDOW_MS, RATE_LIMIT_API_MAX
 *   RATE_LIMIT_AI_WINDOW_MS, RATE_LIMIT_AI_MAX
 */

const rateLimit = require("express-rate-limit");

const DEFAULT_API_WINDOW_MS = 15 * 60 * 1000;
const DEFAULT_API_MAX = 300;
const DEFAULT_AI_WINDOW_MS = 15 * 60 * 1000;
const DEFAULT_AI_MAX = 12;

function readPositiveInt(envVal, fallback) {
  const n = Number(envVal);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
}

function clientIp(req) {
  return req.ip || req.socket?.remoteAddress || "unknown";
}

function json429(message) {
  return (_req, res) => {
    res.status(429).json({
      message:
        message ||
        "Too many requests. Please wait a few minutes and try again.",
    });
  };
}

/** Relaxed cap for normal browsing and authenticated API use (per IP). */
const generalApiLimiter = rateLimit({
  windowMs: readPositiveInt(
    process.env.RATE_LIMIT_API_WINDOW_MS,
    DEFAULT_API_WINDOW_MS,
  ),
  max: readPositiveInt(process.env.RATE_LIMIT_API_MAX, DEFAULT_API_MAX),
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => clientIp(req),
  handler: json429(
    "Too many requests from this address. Slow down and try again shortly.",
  ),
});

/**
 * Strict cap for resume AI scoring (per user after auth; falls back to IP).
 * Mount after auth middleware on scoring routes.
 */
const resumeScoringLimiter = rateLimit({
  windowMs: readPositiveInt(
    process.env.RATE_LIMIT_AI_WINDOW_MS,
    DEFAULT_AI_WINDOW_MS,
  ),
  max: readPositiveInt(process.env.RATE_LIMIT_AI_MAX, DEFAULT_AI_MAX),
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) =>
    req.user?.id ? `user:${req.user.id}` : `ip:${clientIp(req)}`,
  handler: json429(
    "Resume scoring limit reached. Wait a few minutes before scoring again.",
  ),
});

module.exports = {
  generalApiLimiter,
  resumeScoringLimiter,
};