/**
 * API rate limits — strict for AI resume scoring, relaxed for general /api traffic.
 *
 * Env (optional):
 *   RATE_LIMIT_API_WINDOW_MS, RATE_LIMIT_API_MAX
 *   RATE_LIMIT_AUTH_WINDOW_MS, RATE_LIMIT_AUTH_MAX
 *   RATE_LIMIT_AI_WINDOW_MS, RATE_LIMIT_AI_MAX
 *   RATE_LIMIT_DISABLED=true — skip general API limiter locally only (not production / Render)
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

/** Bypass is blocked only on real production NODE_ENV (Render sets this). RENDER alone in local .env must not block k6. */
function isGeneralApiRateLimitBypassBlocked() {
  return process.env.NODE_ENV === "production";
}

/** Local k6 / load tests: RATE_LIMIT_DISABLED=true in shell or backend/.env (never on production). */
function isGeneralApiRateLimitDisabled() {
  if (isGeneralApiRateLimitBypassBlocked()) return false;
  return String(process.env.RATE_LIMIT_DISABLED || "").toLowerCase() === "true";
}

function formatWaitLabel(windowMs) {
  const ms = readPositiveInt(String(windowMs), DEFAULT_API_WINDOW_MS);
  const minutes = Math.ceil(ms / 60_000);
  if (minutes <= 1) return "1 minute";
  return `${minutes} minutes`;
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

/** Auth routes use authSensitiveLimiter — not this shared browsing bucket. */
function isAuthSensitivePath(req) {
  const path = req.path || "";
  return (
    path === "/auth/login" ||
    path === "/auth/register" ||
    path === "/auth/forgot-password" ||
    path.startsWith("/auth/reset-password")
  );
}

const apiWindowMs = readPositiveInt(
  process.env.RATE_LIMIT_API_WINDOW_MS,
  DEFAULT_API_WINDOW_MS,
);
const authWindowMs = readPositiveInt(
  process.env.RATE_LIMIT_AUTH_WINDOW_MS,
  DEFAULT_API_WINDOW_MS,
);
const aiWindowMs = readPositiveInt(
  process.env.RATE_LIMIT_AI_WINDOW_MS,
  DEFAULT_AI_WINDOW_MS,
);

/** Relaxed cap for normal browsing and authenticated API use (per IP). */
const generalApiLimiter = rateLimit({
  windowMs: apiWindowMs,
  max: readPositiveInt(process.env.RATE_LIMIT_API_MAX, DEFAULT_API_MAX),
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => clientIp(req),
  skip: (req) =>
    isGeneralApiRateLimitDisabled() || isAuthSensitivePath(req),
  handler: json429(
    `Too many requests from this address. Wait ${formatWaitLabel(apiWindowMs)} and try again.`,
  ),
});

/** Brute-force guard on login / register / password reset (per IP). */
const authSensitiveLimiter = rateLimit({
  windowMs: authWindowMs,
  max: readPositiveInt(process.env.RATE_LIMIT_AUTH_MAX, 30),
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => `auth:${clientIp(req)}`,
  handler: json429(
    `Too many sign-in attempts from this address. Wait ${formatWaitLabel(authWindowMs)} and try again.`,
  ),
});

/**
 * Strict cap for resume AI scoring (per user after auth; falls back to IP).
 * Mount after auth middleware on scoring routes.
 */
const resumeScoringLimiter = rateLimit({
  windowMs: aiWindowMs,
  max: readPositiveInt(process.env.RATE_LIMIT_AI_MAX, DEFAULT_AI_MAX),
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) =>
    req.user?.id ? `user:${req.user.id}` : `ip:${clientIp(req)}`,
  handler: json429(
    `Resume scoring limit reached. Wait ${formatWaitLabel(aiWindowMs)} before scoring again.`,
  ),
});

module.exports = {
  generalApiLimiter,
  resumeScoringLimiter,
  authSensitiveLimiter,
  isGeneralApiRateLimitDisabled,
};