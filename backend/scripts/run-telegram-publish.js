/**
 * Manual run: post pending jobs to the Jobify Telegram channel.
 *
 *   npm run telegram:publish
 */

require("dotenv").config({ override: true });

const { runTelegramPublishJobs } = require("../src/jobs/telegramPublishRunner");

runTelegramPublishJobs({ reason: "manual" })
  .then((result) => {
    console.log("[telegram-publish]", result);
    if (result.skipped && result.reason === "not_configured") {
      process.exit(1);
    }
    process.exit(result.failed > 0 ? 1 : 0);
  })
  .catch((err) => {
    console.error("[telegram-publish] FAILED:", err.message || err);
    process.exit(1);
  });