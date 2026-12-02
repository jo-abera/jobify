/**
 * Save or update a scraped job without creating Josad-style duplicates.
 *
 * Category: parsers may set `sourceCategory` from the post (Category:, Department:, …).
 * `inferJobCategory` uses that label when valid, else keyword rules on title + description,
 * then persists `category` on Job.
 */
const prisma = require("../config/db");
const {
  normalizeJobUrl,
  pickStoredUrl,
  preferJobUrl,
} = require("../utils/avoidDuplicateJobs");
const { inferJobCategory } = require("../utils/jobCategoryClassifier");
const { normalizeWorkMode } = require("../utils/jobWorkMode");
const { normalizeExperienceLevel } = require("../utils/jobExperienceLevel");
const { sanitizeJobFields } = require("../utils/sanitizeText");

function isTelegramJobSource(source) {
  if (!source) return false;
  return String(source).toLowerCase().includes("t.me");
}

/** Schema-evolution flags for rows ingested from Telegram (see Job.postedToTelegram / isArchived). */
function telegramIngestFlags(parsed) {
  if (!isTelegramJobSource(parsed.source)) return {};
  return {
    postedToTelegram: true,
    isArchived: false,
  };
}

const jobFields = (parsed, postedAt) => {
  const safe = sanitizeJobFields({
    title: parsed.title,
    company: parsed.company,
    location: parsed.location,
    salary: parsed.salary,
    type: parsed.type,
    description: parsed.description,
  });
  return {
    ...safe,
    source: parsed.source,
    category: inferJobCategory({
      title: safe.title,
      description: safe.description,
      sourceCategory: parsed.sourceCategory || parsed.category || "",
    }),
    workMode: normalizeWorkMode(
      parsed.workMode,
      safe.location,
      safe.description,
    ),
    experienceLevel: normalizeExperienceLevel(parsed.experienceLevel, {
      title: safe.title,
      description: safe.description,
      type: safe.type,
    }),
    postedAt,
  };
};

async function findExistingJob(parsed, storedUrl) {
  const urls = new Set();
  for (const raw of [storedUrl, parsed.applyLink, parsed.messageUrl]) {
    const n = normalizeJobUrl(raw);
    if (n) urls.add(n);
  }

  for (const url of urls) {
    const byUrl = await prisma.job.findUnique({ where: { url } });
    if (byUrl) return byUrl;
  }

  return prisma.job.findFirst({
    where: {
      title: { equals: parsed.title, mode: "insensitive" },
      company: { equals: parsed.company, mode: "insensitive" },
    },
  });
}

async function saveScrapedJob(parsed, postedAt) {
  const storedUrl = pickStoredUrl(parsed.applyLink, parsed.messageUrl);
  if (!storedUrl) return false;

  const data = { ...jobFields(parsed, postedAt), ...telegramIngestFlags(parsed) };
  const existing = await findExistingJob(parsed, storedUrl);

  if (existing) {
    const url = preferJobUrl(existing.url, storedUrl);
    try {
      await prisma.job.update({
        where: { id: existing.id },
        data: { ...data, url },
      });
    } catch (err) {
      if (err.code === "P2002") {
        await prisma.job.update({
          where: { id: existing.id },
          data,
        });
      } else {
        throw err;
      }
    }
    return true;
  }

  await prisma.job.create({
    data: { ...data, url: storedUrl },
  });
  return true;
}

module.exports = { saveScrapedJob };
