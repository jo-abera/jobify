/**
 * Copy jobify avatars/resumes into dated jobify/backups/YYYY-MM-DD/* and prune old dates.
 * Run manually or via scheduled job (task 2).
 */

const cloudinary = require("cloudinary").v2;
const { isConfigured, ensureConfigured } = require("../utils/cloudinary");
const { getCloudinaryBackupRetainDays } = require("./cloudinaryBackupConfig");

const BACKUP_ROOT = "jobify/backups";

const SOURCE_PREFIXES = [
  { prefix: "jobify/resumes", resource_type: "raw" },
  { prefix: "jobify/avatars", resource_type: "image" },
];

function todayUtcYmd() {
  return new Date().toISOString().slice(0, 10);
}

function cutoffYmd(retainDays) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - retainDays);
  return d.toISOString().slice(0, 10);
}

function sourceRelativePublicId(sourcePublicId) {
  return sourcePublicId.startsWith("jobify/")
    ? sourcePublicId.slice("jobify/".length)
    : sourcePublicId;
}

/** Target Media Library folder + public_id (same style as live uploads). */
function backupTarget(sourcePublicId, backupDate) {
  const relative = sourceRelativePublicId(sourcePublicId);
  const slash = relative.indexOf("/");
  const sub = relative.slice(0, slash);
  const fileName = relative.slice(slash + 1);
  const assetFolder = `${BACKUP_ROOT}/${backupDate}/${sub}`;
  const baseName = fileName.includes(".")
    ? fileName.slice(0, fileName.lastIndexOf("."))
    : fileName;
  return { assetFolder, sub, public_id: baseName, fileName };
}

async function listResources({ prefix, resource_type }) {
  const items = [];
  let next;
  do {
    const page = await cloudinary.api.resources({
      type: "upload",
      prefix,
      resource_type,
      max_results: 500,
      next_cursor: next,
    });
    items.push(...(page.resources || []));
    next = page.next_cursor;
  } while (next);
  return items;
}

async function ensureFolder(folderPath) {
  try {
    await cloudinary.api.create_folder(folderPath);
  } catch (err) {
    const http = err?.error?.http_code;
    const msg = String(err?.error?.message || err.message || "");
    if (http === 409 || /already exists/i.test(msg)) return;
    console.warn(`[cloudinary-backup] create_folder ${folderPath}:`, msg);
  }
}

/** Register folders in the Media Library tree (copies alone may not appear under jobify). */
async function ensureBackupFolderTree(backupDate) {
  await ensureFolder(BACKUP_ROOT);
  await ensureFolder(`${BACKUP_ROOT}/${backupDate}`);
  await ensureFolder(`${BACKUP_ROOT}/${backupDate}/resumes`);
  await ensureFolder(`${BACKUP_ROOT}/${backupDate}/avatars`);
}

async function copyOneToBackup(resource, backupDate) {
  const { assetFolder, public_id } = backupTarget(
    resource.public_id,
    backupDate,
  );
  await ensureFolder(assetFolder);
  await cloudinary.uploader.upload(resource.secure_url, {
    resource_type: resource.resource_type,
    asset_folder: assetFolder,
    public_id,
    overwrite: true,
    invalidate: false,
  });
  return `${assetFolder}/${public_id}`;
}

async function pruneOldBackupFolders(retainDays) {
  const keepAfter = cutoffYmd(retainDays);
  let deletedFolders = 0;
  let deletedResources = 0;

  let result;
  try {
    result = await cloudinary.api.sub_folders(BACKUP_ROOT);
  } catch (err) {
    if (String(err?.error?.http_code) === "404") {
      return { deletedFolders, deletedResources };
    }
    throw err;
  }

  const folders = result.folders || [];
  for (const folder of folders) {
    const name = folder.name;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(name)) continue;
    if (name >= keepAfter) continue;

    const prefix = `${BACKUP_ROOT}/${name}`;
    for (const resource_type of ["image", "raw"]) {
      const del = await cloudinary.api.delete_resources_by_prefix(prefix, {
        resource_type,
      });
      deletedResources += Object.keys(del.deleted || {}).length;
      if (del.deleted_counts) {
        deletedResources += Object.values(del.deleted_counts).reduce(
          (a, b) => a + b,
          0,
        );
      }
    }
    try {
      await cloudinary.api.delete_folder(prefix);
    } catch {
      // folder may not be empty yet on partial deletes
    }
    deletedFolders += 1;
    console.log(`[cloudinary-backup] Pruned backup folder ${prefix}`);
  }

  return { deletedFolders, deletedResources };
}

/**
 * @returns {Promise<{ skipped?: boolean, reason?: string, backupDate?: string, copied?: number, failed?: number, pruned?: object }>}
 */
async function runCloudinaryBackup() {
  if (!isConfigured()) {
    console.warn("[cloudinary-backup] Skipped — Cloudinary not configured");
    return { skipped: true, reason: "no-cloudinary" };
  }

  ensureConfigured();
  const backupDate = todayUtcYmd();
  const retainDays = getCloudinaryBackupRetainDays();
  let copied = 0;
  let failed = 0;

  console.log(`[cloudinary-backup] Starting backup for ${backupDate}`);

  await ensureBackupFolderTree(backupDate);

  for (const source of SOURCE_PREFIXES) {
    const resources = await listResources(source);
    for (const resource of resources) {
      if (resource.public_id.startsWith(`${BACKUP_ROOT}/`)) continue;
      try {
        await copyOneToBackup(resource, backupDate);
        copied += 1;
      } catch (err) {
        failed += 1;
        console.warn(
          `[cloudinary-backup] Copy failed ${resource.public_id}:`,
          err.message || err,
        );
      }
    }
  }

  const pruned = await pruneOldBackupFolders(retainDays);

  console.log(
    `[cloudinary-backup] Done copied=${copied} failed=${failed} prunedFolders=${pruned.deletedFolders}`,
  );

  return { backupDate, copied, failed, pruned };
}

module.exports = { runCloudinaryBackup, pruneOldBackupFolders };