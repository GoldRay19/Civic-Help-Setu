/**
 * @file schema.js
 * @description Constants and strict validators for the Consumer Commission
 * E-Filing Readiness and Case Progress Assistant (#6900).
 */

export const SCHEMA_VERSION = 1;
export const DEFAULT_REFERENCE_DATE = '2026-12-30';
export const STALE_AFTER_DAYS = 180;
export const MAX_LOCAL_RECORDS = 40;
export const MAX_TEXT_LENGTH = 800;

export const FRESHNESS_STATUSES = [
  'verified',
  'stale',
  'superseded',
  'conflicting',
  'unavailable',
  'incomplete',
  'unverified',
];

export const AUTHORITY_LEVELS = ['central', 'state', 'district', 'local'];

export const DISPUTE_TYPES = [
  'goods_defect',
  'service_deficiency',
  'ecommerce',
  'unfair_contract',
  'unfair_trade_practice',
  'product_liability',
];

export const FILING_MODES = ['efiling_ejagriti', 'physical_registry', 'undecided'];

export const CASE_STAGES = [
  'pre_filing',
  'draft_prepared',
  'submitted_efiling',
  'under_scrutiny',
  'defect_raised',
  'admitted',
  'notice_issued',
  'mediation_referral',
  'hearing_pending',
  'reserved_for_order',
  'order_passed',
  'execution_or_appeal',
];

/**
 * Validates an exact calendar ISO date (YYYY-MM-DD), rejecting impossible
 * dates such as 2026-02-30 or 2026-13-01.
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const [year, month, day] = value.split('-').map(Number);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/**
 * Parses a positive whole-rupee consideration amount from user input safely.
 * Returns { ok, valuePaise, error }.
 */
export function parseConsiderationInput(raw) {
  if (raw === '' || raw === null || raw === undefined) {
    return { ok: false, valuePaise: null, error: 'Consideration amount is required to estimate forum and fee tier.' };
  }
  const cleaned = String(raw).replace(/[₹,\s]/g, '').trim();
  if (!cleaned) {
    return { ok: false, valuePaise: null, error: 'Enter the amount actually paid as consideration (or mark it as unsure).' };
  }
  if (!/^\d+(?:\.\d{1,2})?$/.test(cleaned)) {
    return { ok: false, valuePaise: null, error: 'Enter a non-negative rupee amount using digits only (up to 2 decimal places).' };
  }
  const numeric = Number(cleaned);
  if (!Number.isFinite(numeric) || numeric < 0 || numeric > 100000000000) {
    return { ok: false, valuePaise: null, error: 'Amount is outside the supported calculation range (₹0 to ₹10,000 crore).' };
  }
  return { ok: true, valuePaise: Math.round(numeric * 100), error: '' };
}

/**
 * Validates the core decision-point form inputs before running guidance export
 * or showing field-level inline errors.
 */
export function validateDecisionInputs(input = {}) {
  const errors = {};

  if (!input.stateId || typeof input.stateId !== 'string') {
    errors.stateId = 'Select your State or Union Territory (or choose Other / Fallback).';
  }

  if (!input.amountUnsure) {
    const parsed = parseConsiderationInput(input.considerationRupees);
    if (!parsed.ok) {
      errors.considerationRupees = parsed.error;
    }
  }

  if (input.plannedFilingDate && !isValidIsoDate(input.plannedFilingDate)) {
    errors.plannedFilingDate = 'Enter a valid planned filing date in YYYY-MM-DD format.';
  }

  if (input.causeDate && !isValidIsoDate(input.causeDate)) {
    errors.causeDate = 'Enter a valid cause-of-action date in YYYY-MM-DD format.';
  }

  if (input.secondaryCauseDate && !isValidIsoDate(input.secondaryCauseDate)) {
    errors.secondaryCauseDate = 'Enter a valid alternate date in YYYY-MM-DD format.';
  }

  if (input.useCustomRule) {
    if (!input.customRuleDate || !isValidIsoDate(input.customRuleDate)) {
      errors.customRuleDate = 'Enter a valid effective date (YYYY-MM-DD) for the newer notification.';
    }
    const dParsed = parseConsiderationInput(input.customDistrictUpToRupees);
    const sParsed = parseConsiderationInput(input.customStateUpToRupees);
    if (!dParsed.ok) {
      errors.customDistrictUpToRupees = 'Enter a valid District Commission upper limit in rupees.';
    }
    if (!sParsed.ok) {
      errors.customStateUpToRupees = 'Enter a valid State Commission upper limit in rupees.';
    }
    if (dParsed.ok && sParsed.ok && sParsed.valuePaise <= dParsed.valuePaise) {
      errors.customStateUpToRupees = 'State Commission upper limit must exceed the District Commission upper limit.';
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Validates a local case-progress log entry (zero personal data required).
 */
export function validateProgressEntry(entry = {}) {
  const errors = {};
  const label = typeof entry.shortLabel === 'string' ? entry.shortLabel.trim() : '';
  if (!label) {
    errors.shortLabel = 'Add a short non-sensitive label (for example, "Defective appliance note").';
  } else if (label.length > 100) {
    errors.shortLabel = 'Short label must be 100 characters or fewer.';
  }

  if (entry.checkedDate && !isValidIsoDate(entry.checkedDate)) {
    errors.checkedDate = 'Enter a valid ISO date (YYYY-MM-DD).';
  }

  if (entry.nextActionDate && !isValidIsoDate(entry.nextActionDate)) {
    errors.nextActionDate = 'Enter a valid follow-up date (YYYY-MM-DD).';
  }

  if (!CASE_STAGES.includes(entry.stage)) {
    errors.stage = 'Select a valid process stage.';
  }

  if (entry.notes && String(entry.notes).length > MAX_TEXT_LENGTH) {
    errors.notes = `Notes must be ${MAX_TEXT_LENGTH} characters or fewer.`;
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Validates a local source-correction / gap report draft.
 */
export function validateCorrectionDraft(draft = {}) {
  const errors = {};
  const issueType = typeof draft.issueType === 'string' ? draft.issueType.trim() : '';
  const summary = typeof draft.summary === 'string' ? draft.summary.trim() : '';
  if (!issueType) {
    errors.issueType = 'Choose what kind of discrepancy or gap you noticed.';
  }
  if (!summary || summary.length < 10) {
    errors.summary = 'Describe the issue briefly (at least 10 characters, without personal details).';
  } else if (summary.length > MAX_TEXT_LENGTH) {
    errors.summary = `Summary must be ${MAX_TEXT_LENGTH} characters or fewer.`;
  }
  if (draft.officialUrl && !/^https:\/\/\S+$/i.test(String(draft.officialUrl).trim())) {
    errors.officialUrl = 'Provide an HTTPS official URL only (starting with https://), or leave blank.';
  }
  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Validates structural integrity of an official source record in the catalog.
 */
export function validateSourceRecord(source) {
  const missing = [];
  if (!source || typeof source !== 'object') {
    return { valid: false, missing: ['source_object'] };
  }
  if (!source.id) missing.push('id');
  if (!source.title) missing.push('title');
  if (!source.issuingAuthority) missing.push('issuingAuthority');
  if (!source.url) missing.push('url');
  if (!source.lastVerifiedDate || !isValidIsoDate(source.lastVerifiedDate)) {
    missing.push('lastVerifiedDate');
  }
  if (!source.applicableGeography) missing.push('applicableGeography');
  if (!source.ruleVersion) missing.push('ruleVersion');
  return {
    valid: missing.length === 0,
    missing,
  };
}
