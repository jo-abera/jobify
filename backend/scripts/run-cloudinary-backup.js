/**
 * Manual run: copy Cloudinary jobify assets into dated backups and prune old folders.
 *
 *   npm run cloudinary:backup
 */

require("dotenv").config({ override: true });

const { runCloudinaryBackup } = require("../src/jobs/cloudinaryBackup");

runCloudinaryBackup()
  .then((result) => {
    console.log("[cloudinary-backup]", result);
    if (result.skipped) process.exit(0);
    process.exit(result.failed > 0 ? 1 : 0);
  })
  .catch((err) => {
    console.error("[cloudinary-backup] FAILED:", err.message || err);
    process.exit(1);
  });