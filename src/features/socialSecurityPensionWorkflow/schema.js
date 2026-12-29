/**
 * @file schema.js
 * @description Schema constants, enums, and validators for the Social Security
 * Pension Duplicate Beneficiary and Data Correction Workflow (#7295).
 */

export const WORKFLOW_SCHEMA_VERSION = '1.0.0';
export const DEFAULT_REFERENCE_DATE = '2026-12-29';
export const SOURCE_STALE_AFTER_DAYS = 90;

export const VERIFICATION_TAGS = Object.freeze([
  'VERIFIED',
  'STATE_VARIES',
  'ESTIMATED',
  'UNVERIFIED',
  'CONFLICTING',
  'EXPIRED',
  'UNAVAILABLE',
]);

export const ISSUE_TRACKS = Object.freeze([
  'duplicate_record',
  'identity_bank_correction',
  'pension_hold_resolution',
]);

export const SCHEME_IDS = Object.freeze([
  'ignoaps_old_age',
  'ignwps_widow',
  'igndps_disability',
  'epfo_eps95',
  'state_social_pension',
]);

export const JURISDICTION_IDS = Object.freeze([
  'central_nsap',
  'maharashtra',
  'uttar_pradesh',
  'karnataka',
  'tamil_nadu',
  'delhi_nct',
  'other_state_ut',
]);

export const HOLD_REASON_IDS = Object.freeze([
  'duplicate_flag',
  'life_certificate_missing',
  'npci_dbt_inactive',
  'name_dob_mismatch',
  'ekyc_pending',
  'deceased_or_ineligible_error',
  'unknown_hold',
]);

export const DUPLICATE_SCENARIO_IDS = Object.freeze([
  'self_duplicate_entry',
  'dual_scheme_conflict',
  'wrong_aadhaar_or_bank_link',
  'ghost_or_deceased_record',
  'unsure_suspected_duplicate',
]);

export const DATA_CONDITION_IDS = Object.freeze([
  'verified_ready',
  'missing',
  'conflicting',
  'expired',
  'unavailable',
]);

export const SUBMISSION_CHANNELS = Object.freeze([
  'official_online_portal',
  'gram_panchayat_or_ulb',
  'bdo_or_district_social_welfare',
  'home_bank_branch',
  'epfo_office_or_epfigms',
  'csc_or_state_seva_kendra',
]);

export const GAP_REPORT_STATUSES = Object.freeze([
  'open',
  'under_review',
  'resolved',
  'dismissed',
]);

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value.trim())) return false;
  const trimmed = value.trim();
  const [y, m, d] = trimmed.split('-').map(Number);
  if (y < 1900 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function isHttpsOfficialUrl(url) {
  if (typeof url !== 'string' || !url.trim()) return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:' && Boolean(parsed.hostname) && !parsed.username && !parsed.password;
  } catch {
    return false;
  }
}

export function validateSourceRecord(source) {
  const errors = [];
  if (!source || typeof source !== 'object') {
    return { valid: false, errors: ['Source must be an object.'] };
  }
  if (!source.id || typeof source.id !== 'string') errors.push('Missing source id.');
  if (!source.title || typeof source.title !== 'string') errors.push('Missing source title.');
  if (!source.authority || typeof source.authority !== 'string') errors.push('Missing source authority.');
  if (!source.jurisdiction || typeof source.jurisdiction !== 'string') errors.push('Missing source jurisdiction.');
  if (!isHttpsOfficialUrl(source.url)) {
    errors.push(`Source URL must be valid https:// without credentials (${source.id || 'unknown'}).`);
  }
  if (!isValidIsoDate(source.lastVerified)) {
    errors.push(`Invalid lastVerified date (${source.id || 'unknown'}).`);
  }
  if (!VERIFICATION_TAGS.includes(source.tag)) {
    errors.push(`Invalid verification tag (${source.id || 'unknown'}).`);
  }
  if (source.validUntil && !isValidIsoDate(source.validUntil)) {
    errors.push(`Invalid validUntil date (${source.id || 'unknown'}).`);
  }
  return { valid: errors.length === 0, errors };
}

export function validateCatalogIntegrity(catalog) {
  const errors = [];
  if (!catalog || typeof catalog !== 'object') {
    return { valid: false, errors: ['Catalog must be an object.'] };
  }

  const sources = Array.isArray(catalog.officialSources) ? catalog.officialSources : [];
  const sourceIds = new Set();
  for (const src of sources) {
    const check = validateSourceRecord(src);
    if (!check.valid) errors.push(...check.errors);
    if (src?.id) {
      if (sourceIds.has(src.id)) errors.push(`Duplicate source id: ${src.id}`);
      sourceIds.add(src.id);
    }
  }

  const assertRefs = (items, kind, allowedIds = null) => {
    const seen = new Set();
    for (const item of items) {
      if (!item?.id) {
        errors.push(`${kind} missing id.`);
        continue;
      }
      if (allowedIds && !allowedIds.includes(item.id)) {
        errors.push(`Invalid ${kind} id: ${item.id}`);
      }
      if (seen.has(item.id)) errors.push(`Duplicate ${kind} id: ${item.id}`);
      seen.add(item.id);
      if (!Array.isArray(item.sourceIds) || item.sourceIds.length === 0) {
        errors.push(`${kind} ${item.id} must link to at least one official source.`);
      } else {
        for (const sid of item.sourceIds) {
          if (!sourceIds.has(sid)) {
            errors.push(`${kind} ${item.id} references unknown sourceId: ${sid}`);
          }
        }
      }
    }
  };

  assertRefs(Array.isArray(catalog.schemes) ? catalog.schemes : [], 'scheme', SCHEME_IDS);
  assertRefs(Array.isArray(catalog.jurisdictions) ? catalog.jurisdictions : [], 'jurisdiction', JURISDICTION_IDS);
  assertRefs(Array.isArray(catalog.issueTracks) ? catalog.issueTracks : [], 'issueTrack', ISSUE_TRACKS);
  assertRefs(Array.isArray(catalog.eligibilityRules) ? catalog.eligibilityRules : [], 'eligibilityRule');
  assertRefs(Array.isArray(catalog.feeRules) ? catalog.feeRules : [], 'feeRule');
  assertRefs(Array.isArray(catalog.deadlineRules) ? catalog.deadlineRules : [], 'deadlineRule');
  assertRefs(Array.isArray(catalog.authorities) ? catalog.authorities : [], 'authority');
  assertRefs(Array.isArray(catalog.checklistItems) ? catalog.checklistItems : [], 'checklistItem');
  assertRefs(Array.isArray(catalog.safetyAdvisories) ? catalog.safetyAdvisories : [], 'safetyAdvisory');

  return { valid: errors.length === 0, errors };
}

export function validateWorkflowInput(input = {}) {
  const fieldErrors = {};

  if (!JURISDICTION_IDS.includes(input.jurisdictionId)) {
    fieldErrors.jurisdictionId = 'Select a supported jurisdiction (Central NSAP baseline or State/UT).';
  }
  if (!SCHEME_IDS.includes(input.schemeId)) {
    fieldErrors.schemeId = 'Select a supported social security pension scheme.';
  }
  if (!ISSUE_TRACKS.includes(input.issueTrack)) {
    fieldErrors.issueTrack = 'Select a supported workflow track (duplicate report, correction, or hold resolution).';
  }
  if (input.holdReasonId && !HOLD_REASON_IDS.includes(input.holdReasonId)) {
    fieldErrors.holdReasonId = 'Select a supported pension hold reason.';
  }
  if (input.duplicateScenarioId && !DUPLICATE_SCENARIO_IDS.includes(input.duplicateScenarioId)) {
    fieldErrors.duplicateScenarioId = 'Select a supported duplicate record scenario.';
  }
  if (input.dataCondition && !DATA_CONDITION_IDS.includes(input.dataCondition)) {
    fieldErrors.dataCondition = 'Select a valid record data condition.';
  }
  if (input.channelId && !SUBMISSION_CHANNELS.includes(input.channelId)) {
    fieldErrors.channelId = 'Select a supported submission channel.';
  }
  if (input.submissionDate !== undefined && input.submissionDate !== '') {
    if (!isValidIsoDate(input.submissionDate)) {
      fieldErrors.submissionDate = 'Enter a valid date in YYYY-MM-DD format (no invalid calendar dates).';
    }
  }
  if (input.monthsOnHold !== undefined && input.monthsOnHold !== '') {
    const num = Number(input.monthsOnHold);
    if (!Number.isInteger(num) || num < 0 || num > 120) {
      fieldErrors.monthsOnHold = 'Enter a whole number of months between 0 and 120.';
    }
  }

  return {
    valid: Object.keys(fieldErrors).length === 0,
    fieldErrors,
  };
}

export function validateAdminOverride(override = {}, knownSourceIds = []) {
  const errors = [];
  if (!override || typeof override !== 'object') {
    return { valid: false, errors: ['Override payload must be an object.'] };
  }
  if (!override.sourceId || !knownSourceIds.includes(override.sourceId)) {
    errors.push('Select an existing catalog source ID.');
  }
  if (!VERIFICATION_TAGS.includes(override.tag)) {
    errors.push('Select a valid verification status tag.');
  }
  if (!isValidIsoDate(override.lastVerified)) {
    errors.push('Last-verified date must be a valid ISO date (YYYY-MM-DD).');
  }
  if (override.validUntil !== undefined && override.validUntil !== '' && !isValidIsoDate(override.validUntil)) {
    errors.push('Expiry date (validUntil) must be a valid ISO date (YYYY-MM-DD) or left blank.');
  }
  if (!isHttpsOfficialUrl(override.url)) {
    errors.push('Source URL must be a valid https:// address without embedded credentials.');
  }
  const note = typeof override.reviewerNote === 'string' ? override.reviewerNote.trim() : '';
  if (note.length < 6) {
    errors.push('Provide a brief reviewer note (at least 6 characters, no personal data).');
  }
  return { valid: errors.length === 0, errors };
}

export function validateGapReport(report = {}, knownSourceIds = []) {
  const errors = [];
  if (!report || typeof report !== 'object') {
    return { valid: false, errors: ['Report must be an object.'] };
  }
  if (!report.sourceId || !knownSourceIds.includes(report.sourceId)) {
    errors.push('Select an official source record to flag.');
  }
  if (!['broken_link', 'outdated_fee_or_rule', 'state_mismatch', 'conflicting_guidance', 'missing_detail'].includes(report.issueKind)) {
    errors.push('Select a valid issue category.');
  }
  const summary = typeof report.summary === 'string' ? report.summary.trim() : '';
  if (summary.length < 10) {
    errors.push('Describe the gap or outdated detail in at least 10 characters (do not include personal data).');
  }
  return { valid: errors.length === 0, errors };
}
