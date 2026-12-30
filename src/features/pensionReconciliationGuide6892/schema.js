/**
 * @file schema.js
 * @description Shared constants, enums, freshness thresholds, and runtime validators
 * for Issue #6892: Pension Disbursement Reconciliation and Missing-Payment Resolution.
 */

export const FEATURE_ID = 'pension-disbursement-reconciliation-resolution-6892';
export const ISSUE_NUMBER = 6892;
export const SCHEMA_VERSION = 1;
export const CATALOG_VERSION = '2026.12.30-r1';
export const CATALOG_AS_OF_DATE = '2026-12-30';
export const STORAGE_KEY = 'chs_pension_reconciliation_6892_v1';

export const JURISDICTION_LEVELS = Object.freeze([
  Object.freeze({ id: 'central', label: 'Central Government' }),
  Object.freeze({ id: 'state', label: 'State / UT' }),
  Object.freeze({ id: 'district', label: 'District Administration & Treasury' }),
  Object.freeze({ id: 'local_body', label: 'Local Body (Municipal / Gram Panchayat)' }),
]);

export const JURISDICTION_LEVEL_IDS = Object.freeze(JURISDICTION_LEVELS.map((item) => item.id));

export const PENSION_TRACKS = Object.freeze([
  Object.freeze({
    id: 'social_welfare',
    label: 'Social Security / NSAP & State Welfare (Old Age, Widow, Disability)',
    shortLabel: 'Social / Welfare',
    defaultLevel: 'state',
  }),
  Object.freeze({
    id: 'central_civil',
    label: 'Central Civil Service Pension (CPAO / Bhavishya / DoPPW)',
    shortLabel: 'Central Civil',
    defaultLevel: 'central',
  }),
  Object.freeze({
    id: 'defence_sparsh',
    label: 'Defence Pension (SPARSH / Legacy Bank or DPDO)',
    shortLabel: 'Defence / SPARSH',
    defaultLevel: 'central',
  }),
  Object.freeze({
    id: 'railways_arpan',
    label: 'Indian Railways Pension (ARPAN / Zonal Accounts)',
    shortLabel: 'Railways (ARPAN)',
    defaultLevel: 'central',
  }),
  Object.freeze({
    id: 'epfo_eps95',
    label: 'EPFO Employees’ Pension Scheme (EPS-95)',
    shortLabel: 'EPFO (EPS-95)',
    defaultLevel: 'central',
  }),
  Object.freeze({
    id: 'nps_pfrda',
    label: 'NPS / UPS / APY Annuity & Exit Payout (PFRDA / CRA)',
    shortLabel: 'NPS / PFRDA',
    defaultLevel: 'central',
  }),
  Object.freeze({
    id: 'state_employee',
    label: 'State Government Employee Pension (AG A&E / State Treasury)',
    shortLabel: 'State Employee',
    defaultLevel: 'state',
  }),
  Object.freeze({
    id: 'local_body_staff',
    label: 'Municipal / Local-Body Pension Cell',
    shortLabel: 'Local-Body Staff',
    defaultLevel: 'local_body',
  }),
]);

export const PENSION_TRACK_IDS = Object.freeze(PENSION_TRACKS.map((item) => item.id));

export const SETTING_TYPES = Object.freeze([
  Object.freeze({ id: 'urban', label: 'Urban (Municipal Corporation / Municipality / Council)' }),
  Object.freeze({ id: 'rural', label: 'Rural (Gram Panchayat / Block / Taluka)' }),
]);

export const SETTING_TYPE_IDS = Object.freeze(SETTING_TYPES.map((item) => item.id));

export const SOCIAL_SUB_SCHEMES = Object.freeze([
  Object.freeze({ id: 'old_age', label: 'Old-Age Pension' }),
  Object.freeze({ id: 'widow', label: 'Widow / Women-in-Distress Pension' }),
  Object.freeze({ id: 'disability', label: 'Disability / Divyangjan Pension' }),
]);

export const ISSUE_SCENARIOS = Object.freeze([
  Object.freeze({
    id: 'missing_cycle',
    label: 'One or more expected payment cycles are missing',
    shortLabel: 'Missing cycle',
  }),
  Object.freeze({
    id: 'sanctioned_unpaid',
    label: 'Pension sanctioned / PPO issued, first payment has not arrived',
    shortLabel: 'First payment pending',
  }),
  Object.freeze({
    id: 'bank_dbt_reject',
    label: 'Bank change, IFSC update, or Aadhaar/NPCI DBT credit failure',
    shortLabel: 'Bank / DBT failure',
  }),
  Object.freeze({
    id: 'life_cert_hold',
    label: 'Stopped after annual life certificate or physical verification deadline',
    shortLabel: 'Life-cert / verification hold',
  }),
  Object.freeze({
    id: 'short_or_arrears',
    label: 'Partial amount paid, DA/DR revision missing, or arrears unpaid',
    shortLabel: 'Short payment / arrears',
  }),
  Object.freeze({
    id: 'reversal_or_duplicate',
    label: 'Reversal, duplicate-beneficiary hold, or overpayment recovery notice',
    shortLabel: 'Reversal / hold / recovery',
  }),
  Object.freeze({
    id: 'interstate_transfer',
    label: 'Relocated district/state or switched disbursing bank/branch',
    shortLabel: 'Transfer / relocation',
  }),
  Object.freeze({
    id: 'deceased_arrears',
    label: 'Lifetime arrears or family pension transition after pensioner’s death',
    shortLabel: 'Deceased arrears / family',
  }),
]);

export const ISSUE_SCENARIO_IDS = Object.freeze(ISSUE_SCENARIOS.map((item) => item.id));

export const GRIEVANCE_PROGRESS_OPTIONS = Object.freeze([
  Object.freeze({ id: 'not_started', label: 'Not yet contacted bank or pension office' }),
  Object.freeze({ id: 'bank_pending', label: 'Submitted written bank/PDA enquiry (under 30 days)' }),
  Object.freeze({ id: 'bank_overdue', label: 'Bank/PDA enquiry unanswered or unresolved (30+ days)' }),
  Object.freeze({ id: 'dept_filed', label: 'Portal or district office grievance filed with ticket' }),
]);

export const GRIEVANCE_PROGRESS_IDS = Object.freeze(
  GRIEVANCE_PROGRESS_OPTIONS.map((item) => item.id),
);

export const VERIFICATION_STATUSES = Object.freeze([
  'verified',
  'partial',
  'conflicting',
  'outdated',
  'unavailable',
  'out_of_scope',
]);

export const FRESHNESS_THRESHOLDS_DAYS = Object.freeze({
  district_notice: Object.freeze({ aging: 14, outdated: 30 }),
  disbursement_portal: Object.freeze({ aging: 30, outdated: 60 }),
  scheme_portal: Object.freeze({ aging: 45, outdated: 90 }),
  treasury_portal: Object.freeze({ aging: 45, outdated: 90 }),
  local_body_portal: Object.freeze({ aging: 45, outdated: 90 }),
  grievance_portal: Object.freeze({ aging: 60, outdated: 120 }),
  verification_portal: Object.freeze({ aging: 60, outdated: 120 }),
  regulator_portal: Object.freeze({ aging: 90, outdated: 180 }),
  legal_aid_portal: Object.freeze({ aging: 90, outdated: 180 }),
  statutory_framework: Object.freeze({ aging: 120, outdated: 240 }),
});

export const CYCLE_STATUSES = Object.freeze([
  Object.freeze({ id: 'credited', label: 'Credited in full' }),
  Object.freeze({ id: 'short', label: 'Short / partial credit' }),
  Object.freeze({ id: 'missing', label: 'Missing / unpaid' }),
  Object.freeze({ id: 'reversed', label: 'Reversed / debited back' }),
  Object.freeze({ id: 'pending', label: 'Released — awaiting bank credit' }),
  Object.freeze({ id: 'overpaid', label: 'Extra / duplicate credit flagged' }),
]);

export const CYCLE_STATUS_IDS = Object.freeze(CYCLE_STATUSES.map((item) => item.id));

export const CORRECTION_CATEGORIES = Object.freeze([
  Object.freeze({ id: 'broken_or_moved_url', label: 'Broken, redirected, or migrated official URL' }),
  Object.freeze({ id: 'authority_changed', label: 'Wrong or changed issuing authority / department' }),
  Object.freeze({ id: 'outdated_rule_or_cycle', label: 'Outdated rule, notice version, or payment cycle' }),
  Object.freeze({ id: 'conflicting_guidance', label: 'Contradictory official portals or circulars' }),
  Object.freeze({ id: 'portal_unavailable', label: 'Public status lookup unavailable or login-gated' }),
  Object.freeze({ id: 'accessibility_issue', label: 'Accessibility or plain-language clarity issue' }),
]);

export const CORRECTION_CATEGORY_IDS = Object.freeze(
  CORRECTION_CATEGORIES.map((item) => item.id),
);

export const DEFAULT_SELECTION = Object.freeze({
  track: 'social_welfare',
  subScheme: 'old_age',
  stateCode: 'MH',
  setting: 'urban',
  scenario: 'missing_cycle',
  grievanceProgress: 'not_started',
  lifeCertCompleted: 'unsure',
  bankChangedRecently: 'no',
  sparshMigrated: 'unsure',
  ndmcArea: 'no',
});

export const DEFAULT_SESSION_STATE = Object.freeze({
  schemaVersion: SCHEMA_VERSION,
  consentToStoreLocally: false,
  selection: DEFAULT_SELECTION,
  entries: Object.freeze([]),
  checkedDocIds: Object.freeze([]),
  privateNotes: '',
  isPublicView: false,
});

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return false;
  return parsed.toISOString().slice(0, 10) === value;
}

export function isValidMonth(value) {
  return typeof value === 'string' && MONTH_RE.test(value);
}

export function getTodayIsoDate() {
  const iso = new Date().toISOString().slice(0, 10);
  return isValidIsoDate(iso) ? iso : CATALOG_AS_OF_DATE;
}

export function validateSelection(raw, validStateCodes) {
  const input = raw && typeof raw === 'object' ? raw : {};
  const allowedStates = Array.isArray(validStateCodes) ? validStateCodes : ['OTHER'];
  return {
    track: PENSION_TRACK_IDS.includes(input.track) ? input.track : DEFAULT_SELECTION.track,
    subScheme: SOCIAL_SUB_SCHEMES.some((s) => s.id === input.subScheme)
      ? input.subScheme
      : DEFAULT_SELECTION.subScheme,
    stateCode: allowedStates.includes(input.stateCode) ? input.stateCode : DEFAULT_SELECTION.stateCode,
    setting: SETTING_TYPE_IDS.includes(input.setting) ? input.setting : DEFAULT_SELECTION.setting,
    scenario: ISSUE_SCENARIO_IDS.includes(input.scenario) ? input.scenario : DEFAULT_SELECTION.scenario,
    grievanceProgress: GRIEVANCE_PROGRESS_IDS.includes(input.grievanceProgress)
      ? input.grievanceProgress
      : DEFAULT_SELECTION.grievanceProgress,
    lifeCertCompleted: ['yes', 'no', 'unsure'].includes(input.lifeCertCompleted)
      ? input.lifeCertCompleted
      : DEFAULT_SELECTION.lifeCertCompleted,
    bankChangedRecently: ['yes', 'no'].includes(input.bankChangedRecently)
      ? input.bankChangedRecently
      : DEFAULT_SELECTION.bankChangedRecently,
    sparshMigrated: ['yes', 'no', 'unsure'].includes(input.sparshMigrated)
      ? input.sparshMigrated
      : DEFAULT_SELECTION.sparshMigrated,
    ndmcArea: ['yes', 'no'].includes(input.ndmcArea) ? input.ndmcArea : DEFAULT_SELECTION.ndmcArea,
  };
}
