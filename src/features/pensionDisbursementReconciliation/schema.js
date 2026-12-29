/**
 * @file schema.js
 * @description Shared constants, enums, freshness thresholds, and runtime schema validators
 * for Pension Disbursement Reconciliation and Missing-Payment Resolution (#6872).
 */

export const FEATURE_ID = 'pension-disbursement-reconciliation-missing-payment-resolution';
export const ISSUE_NUMBER = 6872;
export const SCHEMA_VERSION = 1;
export const CATALOG_VERSION = '2026.12.29-r1';
export const STORAGE_KEY = 'chs_pension_reconciliation_v1';
export const CATALOG_AS_OF_DATE = '2026-12-29';

export const JURISDICTION_LEVELS = Object.freeze([
  Object.freeze({ id: 'central', label: 'Central Government' }),
  Object.freeze({ id: 'state', label: 'State / UT' }),
  Object.freeze({ id: 'district', label: 'District Administration & Treasury' }),
  Object.freeze({ id: 'local_body', label: 'Local Body (Municipal / Gram Panchayat)' }),
]);

export const JURISDICTION_LEVEL_IDS = Object.freeze(JURISDICTION_LEVELS.map((l) => l.id));

export const PENSION_TRACKS = Object.freeze([
  Object.freeze({
    id: 'social_nsap',
    label: 'Social Security / NSAP & State Welfare Pension (Old Age, Widow, Disability)',
    shortLabel: 'Social / Welfare Pension',
    typicalLevel: 'state',
  }),
  Object.freeze({
    id: 'central_civil',
    label: 'Central Civil Service Pension (CPAO / DoPPW)',
    shortLabel: 'Central Civil (CPAO)',
    typicalLevel: 'central',
  }),
  Object.freeze({
    id: 'defence_sparsh',
    label: 'Defence Pension (SPARSH / PCDA Pensions)',
    shortLabel: 'Defence (SPARSH)',
    typicalLevel: 'central',
  }),
  Object.freeze({
    id: 'epfo_eps95',
    label: 'EPFO Employees’ Pension Scheme (EPS-95)',
    shortLabel: 'EPFO (EPS-95)',
    typicalLevel: 'central',
  }),
  Object.freeze({
    id: 'state_employee',
    label: 'State Government Employee Pension (AG / State Treasury)',
    shortLabel: 'State Employee / Treasury',
    typicalLevel: 'state',
  }),
  Object.freeze({
    id: 'local_body_employee',
    label: 'Municipal / Local-Body Pension Cell',
    shortLabel: 'Local-Body Pension',
    typicalLevel: 'local_body',
  }),
]);

export const PENSION_TRACK_IDS = Object.freeze(PENSION_TRACKS.map((t) => t.id));

export const SETTING_TYPES = Object.freeze([
  Object.freeze({ id: 'urban', label: 'Urban (Municipal Corporation / Municipality / Council)' }),
  Object.freeze({ id: 'rural', label: 'Rural (Gram Panchayat / Block / Taluka)' }),
]);

export const SETTING_TYPE_IDS = Object.freeze(SETTING_TYPES.map((s) => s.id));

export const MISSING_PAYMENT_SCENARIOS = Object.freeze([
  Object.freeze({
    id: 'missing_monthly',
    label: 'One or more monthly payments missing after regular disbursement',
    shortLabel: 'Missing monthly credit',
  }),
  Object.freeze({
    id: 'sanctioned_not_paid',
    label: 'Pension sanctioned / PPO issued, but first credit has not arrived',
    shortLabel: 'Sanctioned, not credited',
  }),
  Object.freeze({
    id: 'bank_dbt_reject',
    label: 'Bank account change, IFSC mismatch, or Aadhaar/NPCI DBT rejection',
    shortLabel: 'Bank / DBT failure',
  }),
  Object.freeze({
    id: 'life_cert_hold',
    label: 'Stopped after annual life certificate / physical verification deadline',
    shortLabel: 'Life certificate hold',
  }),
  Object.freeze({
    id: 'partial_arrears',
    label: 'Partial amount credited, DA/DR revision missing, or arrears unpaid',
    shortLabel: 'Short payment / arrears',
  }),
  Object.freeze({
    id: 'duplicate_or_reversal',
    label: 'Unexpected reversal, duplicate-entry hold, or overpayment recovery notice',
    shortLabel: 'Reversal / hold / recovery',
  }),
  Object.freeze({
    id: 'deceased_transition',
    label: 'Unpaid lifetime arrears or transition to family pension after pensioner’s death',
    shortLabel: 'Deceased-pensioner arrears',
  }),
]);

export const MISSING_PAYMENT_SCENARIO_IDS = Object.freeze(
  MISSING_PAYMENT_SCENARIOS.map((s) => s.id),
);

export const VERIFICATION_STATUSES = Object.freeze([
  'verified',
  'partial',
  'conflicting',
  'outdated',
  'unavailable',
  'out_of_scope',
]);

export const SOURCE_KINDS = Object.freeze([
  'disbursement_portal',
  'scheme_portal',
  'treasury_portal',
  'grievance_portal',
  'banking_regulator',
  'verification_portal',
  'legal_aid_portal',
  'district_notice',
  'local_body_portal',
  'statutory_framework',
]);

/**
 * Maximum age in days before a source moves from fresh -> aging -> outdated.
 * Tighter windows apply to volatile district notices and live tracking portals.
 */
export const FRESHNESS_THRESHOLDS_DAYS = Object.freeze({
  district_notice: Object.freeze({ aging: 14, outdated: 30 }),
  disbursement_portal: Object.freeze({ aging: 30, outdated: 60 }),
  scheme_portal: Object.freeze({ aging: 45, outdated: 90 }),
  treasury_portal: Object.freeze({ aging: 45, outdated: 90 }),
  local_body_portal: Object.freeze({ aging: 45, outdated: 90 }),
  grievance_portal: Object.freeze({ aging: 60, outdated: 120 }),
  verification_portal: Object.freeze({ aging: 60, outdated: 120 }),
  banking_regulator: Object.freeze({ aging: 90, outdated: 180 }),
  legal_aid_portal: Object.freeze({ aging: 90, outdated: 180 }),
  statutory_framework: Object.freeze({ aging: 120, outdated: 240 }),
});

export const ENTRY_STATUSES = Object.freeze([
  Object.freeze({ id: 'credited', label: 'Credited in full' }),
  Object.freeze({ id: 'partial', label: 'Credited partially' }),
  Object.freeze({ id: 'missing', label: 'Missing / not received' }),
  Object.freeze({ id: 'pending', label: 'Pending / processing shown' }),
  Object.freeze({ id: 'returned', label: 'Failed / returned by bank or treasury' }),
  Object.freeze({ id: 'reversed', label: 'Debited back / reversed / held' }),
]);

export const ENTRY_STATUS_IDS = Object.freeze(ENTRY_STATUSES.map((s) => s.id));

export const REPORT_CATEGORIES = Object.freeze([
  Object.freeze({ id: 'broken_or_migrated_url', label: 'Broken, redirected, or migrated official URL' }),
  Object.freeze({ id: 'outdated_rule_or_version', label: 'Outdated rule, circular, or deadline' }),
  Object.freeze({ id: 'wrong_authority', label: 'Wrong department or jurisdiction authority' }),
  Object.freeze({ id: 'conflicting_guidance', label: 'Conflicting guidance across official portals' }),
  Object.freeze({ id: 'portal_unavailable', label: 'Public status portal unavailable or degraded' }),
  Object.freeze({ id: 'missing_jurisdiction', label: 'Missing state, district, or local-body variation' }),
]);

export const REPORT_CATEGORY_IDS = Object.freeze(REPORT_CATEGORIES.map((c) => c.id));

export const SOCIAL_SCHEME_SUBTYPES = Object.freeze([
  Object.freeze({ id: 'old_age', label: 'Old-Age Pension' }),
  Object.freeze({ id: 'widow', label: 'Widow / Women-in-Distress Pension' }),
  Object.freeze({ id: 'disability', label: 'Disability Pension' }),
]);

export const SOCIAL_SCHEME_SUBTYPE_IDS = Object.freeze(SOCIAL_SCHEME_SUBTYPES.map((s) => s.id));

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

/**
 * Returns true if value is a valid real calendar ISO date string (YYYY-MM-DD).
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

/**
 * Returns true if value is a valid YYYY-MM month key.
 */
export function isValidMonthKey(value) {
  return typeof value === 'string' && MONTH_RE.test(value);
}

/**
 * Validates an official source catalog record.
 * Never throws; returns `{ valid, errors }`.
 */
export function validateSourceRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Source record must be an object.'] };
  }

  const requiredStrings = [
    'id',
    'title',
    'authority',
    'applicableGeography',
    'ruleOrNoticeVersion',
    'whatItCovers',
    'limitations',
  ];
  for (const field of requiredStrings) {
    if (typeof record[field] !== 'string' || record[field].trim().length === 0) {
      errors.push(`Missing or empty field: ${field}`);
    }
  }

  if (!JURISDICTION_LEVEL_IDS.includes(record.jurisdictionLevel)) {
    errors.push(`Invalid jurisdictionLevel: ${String(record.jurisdictionLevel)}`);
  }
  if (!SOURCE_KINDS.includes(record.sourceKind)) {
    errors.push(`Invalid sourceKind: ${String(record.sourceKind)}`);
  }
  if (!VERIFICATION_STATUSES.includes(record.verificationStatus)) {
    errors.push(`Invalid verificationStatus: ${String(record.verificationStatus)}`);
  }
  if (!isValidIsoDate(record.lastVerifiedDate)) {
    errors.push(`Invalid lastVerifiedDate: ${String(record.lastVerifiedDate)}`);
  }
  if (record.publicationDate !== null && !isValidIsoDate(record.publicationDate)) {
    errors.push(`publicationDate must be null or valid ISO YYYY-MM-DD: ${String(record.publicationDate)}`);
  }
  if (typeof record.url !== 'string' || !record.url.startsWith('https://')) {
    errors.push(`url must use https://: ${String(record.url)}`);
  }
  if (record.isPublicView !== true) {
    errors.push('Catalog source records must explicitly mark isPublicView: true.');
  }
  if (
    ['partial', 'conflicting', 'outdated', 'unavailable'].includes(record.verificationStatus) &&
    (typeof record.conflictOrGapNote !== 'string' || record.conflictOrGapNote.trim().length === 0)
  ) {
    errors.push(`Sources with status "${record.verificationStatus}" must include conflictOrGapNote.`);
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Validates a jurisdiction profile record.
 */
export function validateJurisdictionProfile(profile) {
  const errors = [];
  if (!profile || typeof profile !== 'object') {
    return { valid: false, errors: ['Jurisdiction profile must be an object.'] };
  }
  if (typeof profile.id !== 'string' || !profile.id.trim()) errors.push('Missing id.');
  if (typeof profile.name !== 'string' || !profile.name.trim()) errors.push('Missing name.');
  if (!Array.isArray(profile.sourceIds) || profile.sourceIds.length === 0) {
    errors.push('sourceIds must be a non-empty array.');
  }
  if (typeof profile.summary !== 'string' || !profile.summary.trim()) {
    errors.push('Missing summary.');
  }
  if (typeof profile.variationNote !== 'string' || !profile.variationNote.trim()) {
    errors.push('Missing variationNote.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates a single monthly payment ledger entry submitted by the user in-browser.
 */
export function validateReconciliationEntry(entry) {
  const errors = {};
  if (!entry || typeof entry !== 'object') {
    return { valid: false, errors: { form: 'Entry details are required.' } };
  }

  if (!isValidMonthKey(entry.month)) {
    errors.month = 'Select a valid month (YYYY-MM).';
  }

  if (!ENTRY_STATUS_IDS.includes(entry.status)) {
    errors.status = 'Choose a valid payment status.';
  }

  const expected = Number(entry.expectedAmount);
  if (!Number.isFinite(expected) || expected <= 0 || expected > 10000000) {
    errors.expectedAmount = 'Enter an expected monthly amount between ₹1 and ₹1,00,00,000.';
  }

  const credited = entry.creditedAmount === '' || entry.creditedAmount === undefined || entry.creditedAmount === null
    ? 0
    : Number(entry.creditedAmount);
  if (!Number.isFinite(credited) || credited < 0 || credited > 10000000) {
    errors.creditedAmount = 'Enter a credited amount of ₹0 or higher (up to ₹1,00,00,000).';
  } else if (entry.status === 'missing' && credited > 0) {
    errors.creditedAmount = 'For a missing payment, set credited amount to ₹0 (or pick "Credited partially").';
  } else if (entry.status === 'credited' && Number.isFinite(expected) && credited < expected) {
    errors.creditedAmount = 'Credited amount is less than expected; pick "Credited partially" instead.';
  }

  if (typeof entry.note === 'string' && entry.note.length > 280) {
    errors.note = 'Keep the note under 280 characters.';
  }

  if (typeof entry.referenceHint === 'string' && entry.referenceHint.length > 40) {
    errors.referenceHint = 'Reference hint must be 40 characters or fewer.';
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

/**
 * Validates a local incorrect-information report draft.
 */
export function validateDiscrepancyReportDraft(draft) {
  const errors = {};
  if (!draft || typeof draft !== 'object') {
    return { valid: false, errors: { form: 'Report details are required.' } };
  }
  if (typeof draft.sourceId !== 'string' || !draft.sourceId.trim()) {
    errors.sourceId = 'Choose the official source entry to report.';
  }
  if (!REPORT_CATEGORY_IDS.includes(draft.category)) {
    errors.category = 'Choose an issue category.';
  }
  const desc = typeof draft.description === 'string' ? draft.description.trim() : '';
  if (desc.length < 15) {
    errors.description = 'Describe what looks incorrect or outdated (at least 15 characters, no personal data).';
  } else if (desc.length > 1000) {
    errors.description = 'Keep the description under 1,000 characters.';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}
