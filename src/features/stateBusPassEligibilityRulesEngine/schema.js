/**
 * @file schema.js
 * @description Schema constants, strict ISO calendar date validation, and input
 * validators for the State Bus Pass Eligibility and Renewal Rules Engine (#7286).
 */

export const ENGINE_SCHEMA_VERSION = 'state-bus-pass-rules/v1';
export const DEFAULT_REFERENCE_DATE = '2026-12-29';
export const STALE_AFTER_DAYS = 120;

export const ALLOWED_DATA_STATUSES = Object.freeze([
  'verified',
  'stale',
  'conflicting',
  'expired',
  'missing_fields',
  'unavailable',
]);

export const ALLOWED_DATA_KINDS = Object.freeze([
  'official_reference',
  'illustrative_edge_case',
  'local_draft_unverified',
]);

export const ALLOWED_WORKFLOWS = Object.freeze([
  'new_application',
  'renewal',
  'rejection_review',
  'correction',
]);

export const ALLOWED_PASS_CATEGORIES = Object.freeze([
  'student',
  'senior_citizen',
  'disability',
  'women_scheme',
  'special_notified',
  'regular_commuter',
]);

export const ALLOWED_SERVICE_CLASSES = Object.freeze([
  'ordinary',
  'express',
  'ac_volvo',
  'interstate',
  'railway_or_metro',
]);

export const ALLOWED_CARD_STATUSES = Object.freeze([
  'not_applied',
  'active',
  'expiring_soon',
  'expired',
  'renewal_pending',
  'rejected',
  'lost_or_damaged',
]);

export const ALLOWED_DOMICILE_STATUSES = Object.freeze([
  'state_resident',
  'out_of_state',
  'unknown',
]);

export const ALLOWED_DISABILITY_CERT_TYPES = Object.freeze([
  'permanent_udid',
  'temporary_udid_valid',
  'temporary_udid_expired',
  'state_board_only',
  'missing_or_unknown',
]);

export const ALLOWED_STUDENT_MODES = Object.freeze([
  'regular_recognized',
  'distance_or_open',
  'coaching_private',
  'unknown',
]);

/**
 * Validates a strict YYYY-MM-DD calendar date (rejects 2026-02-29, 2026-13-01, etc.).
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  if (y < 1950 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

/**
 * Returns whole calendar day difference (dateB - dateA) in UTC, or null if invalid.
 */
export function diffIsoDays(dateA, dateB) {
  if (!isValidIsoDate(dateA) || !isValidIsoDate(dateB)) return null;
  const [ya, ma, da] = dateA.split('-').map(Number);
  const [yb, mb, db] = dateB.split('-').map(Number);
  const msA = Date.UTC(ya, ma - 1, da);
  const msB = Date.UTC(yb, mb - 1, db);
  return Math.round((msB - msA) / 86400000);
}

/**
 * Validates eligibility evaluation input and returns structured field errors.
 */
export function validateEligibilityInput(input = {}, validOperatorIds = []) {
  const errors = {};
  if (!input || typeof input !== 'object') {
    return {
      valid: false,
      errors: { form: 'Input must be a valid object.' },
    };
  }

  if (!input.operatorId || typeof input.operatorId !== 'string') {
    errors.operatorId = 'Select a state or bus operator before evaluating rules.';
  } else if (validOperatorIds.length > 0 && !validOperatorIds.includes(input.operatorId)) {
    errors.operatorId = 'Selected bus operator is not recognized in the current catalog.';
  }

  if (!ALLOWED_PASS_CATEGORIES.includes(input.passCategory)) {
    errors.passCategory = 'Select a supported pass category.';
  }

  if (!ALLOWED_WORKFLOWS.includes(input.workflow)) {
    errors.workflow = 'Select a valid workflow (new, renewal, rejection review, or correction).';
  }

  if (!ALLOWED_SERVICE_CLASSES.includes(input.serviceClass)) {
    errors.serviceClass = 'Select the bus service class you plan to travel on.';
  }

  if (!ALLOWED_CARD_STATUSES.includes(input.cardStatus)) {
    errors.cardStatus = 'Select your current pass card status.';
  }

  if (!ALLOWED_DOMICILE_STATUSES.includes(input.domicileStatus)) {
    errors.domicileStatus = 'Select whether you are a resident of the operator state or unsure.';
  }

  if (input.passCategory === 'senior_citizen') {
    if (input.applicantAge !== '' && input.applicantAge !== null && input.applicantAge !== undefined) {
      const ageNum = Number(input.applicantAge);
      if (!Number.isFinite(ageNum) || !Number.isInteger(ageNum) || ageNum < 1 || ageNum > 120) {
        errors.applicantAge = 'Enter a whole-number age between 1 and 120, or leave blank if unsure.';
      }
    }
  }

  if (input.passCategory === 'disability') {
    if (
      input.disabilityPercent !== '' &&
      input.disabilityPercent !== null &&
      input.disabilityPercent !== undefined
    ) {
      const pct = Number(input.disabilityPercent);
      if (!Number.isFinite(pct) || pct < 0 || pct > 100) {
        errors.disabilityPercent =
          'Enter a disability percentage between 0 and 100, or leave blank if unsure.';
      }
    }
    if (!ALLOWED_DISABILITY_CERT_TYPES.includes(input.disabilityCertType)) {
      errors.disabilityCertType = 'Select the type/validity status of the disability certificate.';
    }
  }

  if (input.passCategory === 'student') {
    if (!ALLOWED_STUDENT_MODES.includes(input.studentMode)) {
      errors.studentMode = 'Select whether the course is regular/recognized, distance, or unknown.';
    }
  }

  if (input.expiryDate && !isValidIsoDate(input.expiryDate)) {
    errors.expiryDate = 'Pass expiry date must be a valid calendar date in YYYY-MM-DD format.';
  }

  if (input.referenceDate && !isValidIsoDate(input.referenceDate)) {
    errors.referenceDate = 'Reference date must be a valid calendar date in YYYY-MM-DD format.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Validates an official source entry structure.
 */
export function validateOfficialSource(source) {
  const issues = [];
  if (!source || typeof source !== 'object') {
    return { valid: false, issues: ['Source record must be an object.'] };
  }
  if (!source.id || typeof source.id !== 'string') issues.push('Missing source id.');
  if (!source.title || typeof source.title !== 'string') issues.push('Missing source title.');
  if (!source.authority || typeof source.authority !== 'string') issues.push('Missing issuing authority.');
  if (!source.jurisdiction || typeof source.jurisdiction !== 'string') issues.push('Missing jurisdiction.');
  if (!ALLOWED_DATA_STATUSES.includes(source.dataStatus)) {
    issues.push('Invalid dataStatus value.');
  }
  if (!ALLOWED_DATA_KINDS.includes(source.dataKind)) {
    issues.push('Invalid dataKind value.');
  }
  if (source.lastVerifiedDate && !isValidIsoDate(source.lastVerifiedDate)) {
    issues.push('lastVerifiedDate must be a valid YYYY-MM-DD date.');
  }
  if (source.validUntil && !isValidIsoDate(source.validUntil)) {
    issues.push('validUntil must be a valid YYYY-MM-DD date.');
  }
  if (source.dataStatus !== 'unavailable' && source.url) {
    if (typeof source.url !== 'string' || !source.url.startsWith('https://')) {
      issues.push('Active official source URLs must use HTTPS.');
    }
  }
  return { valid: issues.length === 0, issues };
}

/**
 * Validates a local renewal reminder / pass note draft (non-sensitive only).
 */
export function validateCorrectionDraftInput(draft = {}) {
  const errors = {};
  if (!draft.operatorId) {
    errors.operatorId = 'Select the bus operator.';
  }
  if (!draft.issueCode) {
    errors.issueCode = 'Select a rejection or correction reason.';
  }
  if (draft.incidentDate && !isValidIsoDate(draft.incidentDate)) {
    errors.incidentDate = 'Use a valid YYYY-MM-DD calendar date.';
  }
  if (!draft.shortSummary || typeof draft.shortSummary !== 'string' || draft.shortSummary.trim().length < 8) {
    errors.shortSummary = 'Add a short non-sensitive summary (at least 8 characters).';
  }
  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Validates a source-gap / outdated-rule issue report draft.
 */
export function validateGapReportInput(report = {}) {
  const errors = {};
  if (!report.operatorId) errors.operatorId = 'Select the relevant state or operator.';
  if (!report.gapType) errors.gapType = 'Select what kind of issue you noticed.';
  if (!report.details || String(report.details).trim().length < 12) {
    errors.details = 'Describe the missing, outdated, or conflicting detail (at least 12 characters).';
  }
  if (report.officialReferenceUrl && !/^https:\/\/[^\s]+$/i.test(String(report.officialReferenceUrl).trim())) {
    errors.officialReferenceUrl = 'Provide an HTTPS official URL or leave this field blank.';
  }
  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}
