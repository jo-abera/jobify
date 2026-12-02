/**
 * Env for lightweight Cloudinary asset backups (weekly cron when enabled).
 *
 *   CLOUDINARY_BACKUP_ENABLED=true
 *   CLOUDINARY_BACKUP_RETAIN_DAYS=28
 */

function isCloudinaryBackupEnabled() {
  return (
    String(process.env.CLOUDINARY_BACKUP_ENABLED || "")
      .trim()
      .toLowerCase() === "true"
  );
}

function getCloudinaryBackupRetainDays() {
  const n = Number(process.env.CLOUDINARY_BACKUP_RETAIN_DAYS);
  if (n > 0) return Math.floor(n);
  return 28;
}

/** Default weekly — used when task 2 schedules cron */
function getCloudinaryBackupCron() {
  const raw = String(process.env.CLOUDINARY_BACKUP_CRON || "").trim();
  return raw || "0 3 * * 0";
}

module.exports = {
  isCloudinaryBackupEnabled,
  getCloudinaryBackupRetainDays,
  getCloudinaryBackupCron,
};