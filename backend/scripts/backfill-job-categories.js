/**
 * Re-classify all active jobs with the current category rules.
 * Run after adding/merging categories so chip counts update immediately.
 *
 * Usage (from backend/):
 *   node scripts/backfill-job-categories.js
 *   npm run categories:backfill
 */

require("dotenv").config({ override: true });

const { PrismaClient } = require("@prisma/client");
const { inferJobCategory } = require("../src/utils/jobCategoryClassifier");
const { normalizeJobCategory } = require("../src/constants/jobCategories");
const { invalidateJobsPublicCache } = require("../src/cache/jobsPublicCache");

const prisma = new PrismaClient();
const DRY_RUN = process.argv.includes("--dry-run");

async function main() {
  const jobs = await prisma.job.findMany({
    where: { isArchived: false },
    select: {
      id: true,
      title: true,
      description: true,
      category: true,
    },
  });

  const changes = new Map();
  let updated = 0;

  for (const job of jobs) {
    const inferred = inferJobCategory({
      title: job.title,
      description: job.description || "",
      sourceCategory: "",
    });
    const next = normalizeJobCategory(inferred);
    if (next === job.category) continue;

    changes.set(`${job.category} → ${next}`, (changes.get(`${job.category} → ${next}`) || 0) + 1);

    if (!DRY_RUN) {
      await prisma.job.update({
        where: { id: job.id },
        data: { category: next },
      });
    }
    updated += 1;
  }

  if (!DRY_RUN && updated > 0) {
    await invalidateJobsPublicCache();
  }

  console.log(
    DRY_RUN ? "[dry-run] Would update" : "Updated",
    `${updated} of ${jobs.length} active jobs`,
  );
  if (changes.size > 0) {
    console.log("Transitions:");
    for (const [label, count] of [...changes.entries()].sort((a, b) => b[1] - a[1])) {
      console.log(`  ${count}\t${label}`);
    }
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());