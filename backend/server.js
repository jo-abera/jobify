/**
 * Jobify API entry point.
 *
 * Express + session (for Passport OAuth handshake) + JWT for API routes.
 * CORS is limited to FRONTEND_URL when set.
 */

require("dotenv").config({ override: true });

if (String(process.env.OTEL_ENABLED || "").toLowerCase() === "true") {
  require("./src/otel");
}

const {
  assertProductionSecrets,
  getSessionSecret,
} = require("./src/config/secrets");
assertProductionSecrets();

const express = require("express");
const helmet = require("helmet");
const cors = require("cors");
const session = require("express-session");
const passport = require("passport");
const cron = require("node-cron");
const { runScrapeJobs } = require("./src/jobs/scrapeRunner");
const {
  isStartupScraperEnabled,
  shouldSkipStartupIfLockHeld,
  getStartupScraperDelayMs,
} = require("./src/jobs/scraperStartupPolicy");
const { isScraperLockHeld } = require("./src/jobs/scraperLock");
const { archiveOldJobs } = require("./src/jobs/archiveOldJobs");
const { runCloudinaryBackup } = require("./src/jobs/cloudinaryBackup");
const {
  isCloudinaryBackupEnabled,
  getCloudinaryBackupCron,
} = require("./src/jobs/cloudinaryBackupConfig");
const { isConfigured: isCloudinaryConfigured } = require("./src/utils/cloudinary");
const {
  logTelegramConfigOnStartup,
  isTelegramPublishEnabled,
  isTelegramPublishConfigured,
  getTelegramPublishCron,
} = require("./src/config/telegram");
const { runTelegramPublishJobs } = require("./src/jobs/telegramPublishRunner");
const { startTelegramBotUpdates, stopTelegramBotUpdates } = require("./src/utils/telegramBot");
const {
  generalApiLimiter,
  isGeneralApiRateLimitDisabled,
} = require("./src/middleware/rateLimit.middleware");
const { getCache } = require("./src/cache");

require("./src/config/passport");

const app = express();

if (process.env.NODE_ENV === "production" || process.env.RENDER) {
  app.set("trust proxy", 1);
}

// Safer default headers (JSON API — CSP off; allow cross-origin fetches for resume blobs).
app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginResourcePolicy: { policy: "cross-origin" },
  }),
);

const frontendOrigin = process.env.FRONTEND_URL || "http://localhost:5174";
const isLocalhostOrigin = (origin) =>
  /^https?:\/\/localhost:\d+$/.test(origin);

// CORS — in dev, allow any localhost port (Vite may use 5173/5174/5175 if busy).
app.use(
  cors({
    origin(origin, callback) {
      if (!origin) return callback(null, true);
      if (
        process.env.NODE_ENV !== "production" &&
        isLocalhostOrigin(origin)
      ) {
        return callback(null, true);
      }
      if (origin === frontendOrigin) return callback(null, true);
      callback(new Error("Not allowed by CORS"));
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Authorization", "Content-Type"],
  }),
);

app.use(express.json());
// Parse URL-encoded form data (from HTML forms) and make it available in req.body--Added by Jo
app.use(express.urlencoded({ extended: true }));

// sessions (keeping users logged in)
app.use(
  session({
    secret: getSessionSecret(),
    resave: false,
    saveUninitialized: false,
  }),
);

app.use(passport.initialize());

/** Health checks — registered before /api rate limit (uptime pings). */
app.get("/api/health", (_req, res) => {
  const cache = getCache();
  res.json({ ok: true, cache: cache.kind });
});

app.use("/api", generalApiLimiter);

app.use("/api/auth", require("./src/routes/auth.routes"));
app.use("/api/jobs", require("./src/routes/job.routes"));
app.use("/api/companies", require("./src/routes/company.routes"));
app.use("/api/tracker", require("./src/routes/tracker.routes"));
app.use("/api/admin", require("./src/routes/admin.routes"));
app.use("/api/resume", require("./src/routes/resume.routes"));

// Test route to verify server is running
app.get("/", (req, res) => {
  res.json({ message: "Jobify API is running" });
});

// ─── Scheduler ────────────────────────────────────── every hour when the app is running
const scraperTask = cron.schedule("0 * * * *", async () => {
  await runScrapeJobs({ reason: "cron" });
});

// Suppress node-cron warnings for past missed executions when the process was not running.
scraperTask.on("execution:missed", () => {
  // no-op: missed runs are ignored when the app was inactive
});

let cloudinaryBackupRunning = false;

async function runScheduledCloudinaryBackup() {
  if (cloudinaryBackupRunning) {
    console.log("[cloudinary-backup] Skipped — previous run still in progress");
    return;
  }
  cloudinaryBackupRunning = true;
  try {
    await runCloudinaryBackup();
  } catch (err) {
    console.error(
      "[cloudinary-backup] Scheduled run failed:",
      err.message || err,
    );
  } finally {
    cloudinaryBackupRunning = false;
  }
}

let telegramPublishRunning = false;

async function runScheduledTelegramPublish() {
  if (telegramPublishRunning) {
    console.log("[telegram-publish] Skipped — previous run still in progress");
    return;
  }
  telegramPublishRunning = true;
  try {
    await runTelegramPublishJobs({ reason: "cron" });
  } catch (err) {
    console.error(
      "[telegram-publish] Scheduled run failed:",
      err.message || err,
    );
  } finally {
    telegramPublishRunning = false;
  }
}

function scheduleTelegramPublish() {
  if (!isTelegramPublishEnabled()) return;

  if (!isTelegramPublishConfigured()) {
    console.warn(
      "[telegram-publish] TELEGRAM_PUBLISH_ENABLED but env is incomplete — not scheduling",
    );
    return;
  }

  const expression = getTelegramPublishCron();
  const publishTask = cron.schedule(expression, () => {
    runScheduledTelegramPublish();
  });
  publishTask.on("execution:missed", () => {});
  console.log(`[telegram-publish] Scheduled (${expression})`);
}

function scheduleCloudinaryBackup() {
  if (!isCloudinaryBackupEnabled()) return;

  if (!isCloudinaryConfigured()) {
    console.warn(
      "[cloudinary-backup] CLOUDINARY_BACKUP_ENABLED but Cloudinary env is incomplete — not scheduling",
    );
    return;
  }

  const expression = getCloudinaryBackupCron();
  const backupTask = cron.schedule(expression, () => {
    runScheduledCloudinaryBackup();
  });
  backupTask.on("execution:missed", () => {});
  console.log(`[cloudinary-backup] Scheduled (${expression})`);
}

const PORT = process.env.PORT || 5000;

async function maybeRunStartupScraper() {
  if (!isStartupScraperEnabled()) return;

  const delayMs = getStartupScraperDelayMs();
  setTimeout(async () => {
    if (shouldSkipStartupIfLockHeld() && (await isScraperLockHeld())) {
      console.log(
        "[scraper] Startup scrape skipped — distributed lock held (SCRAPER_SKIP_STARTUP_IF_LOCKED)",
      );
      return;
    }

    runScrapeJobs({ reason: "startup" }).catch((err) =>
      console.error("[scraper] Startup scrape failed:", err.message || err),
    );
  }, delayMs);
}

const server = app.listen(PORT, async () => {
  console.log(`Server is running on port ${PORT}`);
  if (isGeneralApiRateLimitDisabled()) {
    console.log(
      "[rate-limit] General /api limiter OFF (RATE_LIMIT_DISABLED=true, local only)",
    );
  }
  getCache();
  try {
    await startTelegramBotUpdates();
  } catch (err) {
    console.error("[telegram-bot] Could not start updates:", err.message || err);
  }
  archiveOldJobs().catch((err) =>
    console.error("[jobs] Could not archive old jobs:", err.message || err),
  );
  maybeRunStartupScraper();
  scheduleCloudinaryBackup();
  scheduleTelegramPublish();
  logTelegramConfigOnStartup();
});

function closeRedisOnShutdown() {
  const cache = getCache();
  if (typeof cache.disconnect !== "function") {
    process.exit(0);
    return;
  }
  cache
    .disconnect()
    .catch(() => {})
    .finally(() => process.exit(0));
}

process.on("SIGTERM", () => {
  server.close(async () => {
    await stopTelegramBotUpdates();
    closeRedisOnShutdown();
  });
});
