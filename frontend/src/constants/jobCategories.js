/** Keep in sync with backend/src/constants/jobCategories.js */

export const JOB_CATEGORIES = [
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

export const DEFAULT_JOB_CATEGORY = 'Other';

/** Map removed/legacy chip values to current filters (e.g. old `?category=Design` links). */
export function normalizeCategoryFilter(value) {
  if (!value) return '';
  if (value === 'Design') return 'Graphic Designing';
  return JOB_CATEGORIES.includes(value) ? value : '';
}