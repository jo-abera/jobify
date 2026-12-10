/** Canonical job categories for filters and storage. */

const JOB_CATEGORIES = [
  'Software Engineering',
  'Graphic Designing',
  'Video Editing',
  'Social Media Marketing',
  'Information Technology',
  'Engineering',
  'Sales',
  'Marketing',
  'Finance',
  'Support',
  'Operations',
  'Human Resources',
  'Product',
  'Data',
  'Legal',
  'Other',
];

const DEFAULT_JOB_CATEGORY = 'Other';

/** Legacy DB values merged into a public filter category. */
const LEGACY_CATEGORY_ALIASES = {
  Design: 'Graphic Designing',
};

function isValidJobCategory(value) {
  return typeof value === 'string' && JOB_CATEGORIES.includes(value);
}

function normalizeJobCategory(value) {
  if (!value || typeof value !== 'string') return DEFAULT_JOB_CATEGORY;
  const trimmed = value.trim();
  if (LEGACY_CATEGORY_ALIASES[trimmed]) return LEGACY_CATEGORY_ALIASES[trimmed];
  return isValidJobCategory(trimmed) ? trimmed : DEFAULT_JOB_CATEGORY;
}

/** Prisma `category` values when filtering by a chip (includes legacy rows). */
function categoriesForListFilter(selected) {
  if (!isValidJobCategory(selected)) return [];
  if (selected === 'Graphic Designing') {
    return ['Graphic Designing', 'Design'];
  }
  return [selected];
}

function rollupCategoryForCounts(dbCategory) {
  if (dbCategory === 'Design') return 'Graphic Designing';
  return dbCategory;
}

module.exports = {
  JOB_CATEGORIES,
  DEFAULT_JOB_CATEGORY,
  LEGACY_CATEGORY_ALIASES,
  isValidJobCategory,
  normalizeJobCategory,
  categoriesForListFilter,
  rollupCategoryForCounts,
};