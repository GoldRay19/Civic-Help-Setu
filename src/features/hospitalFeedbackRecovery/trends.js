/**
 * Privacy-preserving aggregation of hospital feedback.
 * A record holds no name, contact, identifier or free text.
 */
export const CATEGORIES = Object.freeze({
  cleanliness: 'Cleanliness',
  waiting_time: 'Waiting time',
  staff_behaviour: 'Staff behaviour',
  medicines_tests: 'Medicines and tests',
  information_consent: 'Information and consent',
  accessibility: 'Accessibility',
  charges: 'Charges and billing',
});

// Smallest group whose figures are shown. This is this page's own rule, not an official one.
export const MIN_GROUP = 5;

const FIELDS = ['facilityId', 'state', 'district', 'month', 'category', 'rating'];
export const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;

export function validateFeedback(record, facilities) {
  if (!record || typeof record !== 'object') return ['record is missing'];
  const errors = Object.keys(record)
    .filter((key) => !FIELDS.includes(key))
    .map((key) => `${key} is not allowed`);
  const facility = facilities.find((f) => f.id === record.facilityId);
  if (!facility) errors.push('unknown facility');
  else if (facility.state !== record.state || facility.district !== record.district) {
    errors.push('facility does not belong to that state and district');
  }
  if (!MONTH_PATTERN.test(record.month)) errors.push('month must be YYYY-MM');
  if (!Object.hasOwn(CATEGORIES, record.category)) errors.push('unknown category');
  if (!Number.isInteger(record.rating) || record.rating < 1 || record.rating > 5) {
    errors.push('rating must be a whole number from 1 to 5');
  }
  return errors;
}

function summarise(records) {
  if (records.length === 0) return { count: 0 };
  // In the all-districts view, a total that includes a small district would let
  // that district be worked out by subtracting the others, so it is hidden too.
  const perDistrict = new Map();
  records.forEach((r) => perDistrict.set(r.district, (perDistrict.get(r.district) || 0) + 1));
  if ([...perDistrict.values()].some((n) => n < MIN_GROUP)) return { hidden: true };
  const total = records.reduce((sum, r) => sum + r.rating, 0);
  return { count: records.length, average: Math.round((total / records.length) * 10) / 10 };
}

export function buildTrend(records, { state, district = '' }, facilities) {
  if (!state) throw new Error('Choose a state: figures from different states are never combined.');
  const valid = records.filter((r) => validateFeedback(r, facilities).length === 0);
  const inView = valid.filter((r) => r.state === state && (!district || r.district === district));
  const months = [...new Set(inView.map((r) => r.month))].sort();
  const rows = months.map((month) => ({
    month,
    cells: Object.fromEntries(Object.keys(CATEGORIES).map((category) => [
      category,
      summarise(inView.filter((r) => r.month === month && r.category === category)),
    ])),
  }));
  return { rows, skipped: records.length - valid.length };
}
