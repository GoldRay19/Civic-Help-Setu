/**
 * @file schema.js
 * @description Strict validators for ISO dates, official source URLs, register
 * record provenance, guided workflow drafts, and source-correction reports.
 */

import { DATA_QUALITY_STATUSES, JURISDICTION_TIERS, SCENARIO_OPTIONS } from './catalog.js';
import { safeHttpUrl } from './privacy.js';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const VALID_TIERS = new Set(JURISDICTION_TIERS.map((t) => t.id));
const VALID_QUALITY_STATUSES = new Set(DATA_QUALITY_STATUSES.map((s) => s.id));
const VALID_SCENARIOS = new Set(SCENARIO_OPTIONS.map((s) => s.id));

/**
 * Checks whether a value is a valid calendar YYYY-MM-DD string.
 * @param {unknown} value
 * @returns {boolean}
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value.trim())) return false;
  const [year, month, day] = value.trim().split('-').map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

/**
 * Validates that a register record carries explicit provenance fields or clearly
 * declares its unavailable/incomplete status.
 * @param {object} record
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validateRegisterRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Record must be an object.'] };
  }
  if (!record.id || typeof record.id !== 'string') errors.push('Missing record id.');
  if (!record.authority || typeof record.authority !== 'string') errors.push('Missing authority.');
  if (!record.geography || typeof record.geography !== 'string') errors.push('Missing geography.');
  if (!VALID_TIERS.has(record.tier)) errors.push('Invalid jurisdiction tier.');
  if (!VALID_QUALITY_STATUSES.has(record.verificationStatus)) {
    errors.push('Invalid verificationStatus.');
  }

  const isClaimedVerified = record.verificationStatus === 'verified';
  if (record.sourceUrl && !safeHttpUrl(record.sourceUrl)) {
    errors.push('Invalid or unsafe sourceUrl.');
  }
  if (isClaimedVerified) {
    if (!record.sourceUrl || !safeHttpUrl(record.sourceUrl)) {
      errors.push('Verified records require a valid http/https sourceUrl.');
    }
    if (!isValidIsoDate(record.lastVerifiedAt)) {
      errors.push('Verified records require a valid ISO lastVerifiedAt date.');
    }
    if (!record.ruleVersion || typeof record.ruleVersion !== 'string') {
      errors.push('Verified records require a ruleVersion.');
    }
  } else if (record.lastVerifiedAt && !isValidIsoDate(record.lastVerifiedAt)) {
    errors.push('lastVerifiedAt must be a valid YYYY-MM-DD date when provided.');
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Validates a user-entered local workflow draft before saving or exporting.
 * Rejects missing required context and enforces consent checkbox when
 * biodiversity observations reference community knowledge.
 *
 * @param {object} draft
 * @returns {{ valid: boolean, fieldErrors: Record<string, string> }}
 */
export function validateWorkflowDraft(draft = {}) {
  const fieldErrors = {};

  if (!draft.scenarioId || !VALID_SCENARIOS.has(draft.scenarioId)) {
    fieldErrors.scenarioId = 'Choose a valid workflow scenario.';
  }
  if (!draft.parkName || String(draft.parkName).trim().length < 3) {
    fieldErrors.parkName = 'Enter at least 3 characters describing the public park.';
  }
  if (!draft.observationSummary || String(draft.observationSummary).trim().length < 10) {
    fieldErrors.observationSummary = 'Enter at least 10 characters with factual, non-personal details.';
  }
  if (draft.scenarioId === 'biodiversity_observation' && !draft.privacyConfirmed) {
    fieldErrors.privacyConfirmed =
      'Confirm that sensitive habitat coordinates and unconsented community knowledge are excluded.';
  }
  if (draft.usesTraditionalKnowledge && !draft.picConfirmed) {
    fieldErrors.picConfirmed =
      'Confirm Prior Informed Consent (PIC) before recording traditional community knowledge.';
  }

  return {
    valid: Object.keys(fieldErrors).length === 0,
    fieldErrors,
  };
}

/**
 * Validates a local source-correction / freshness issue draft.
 *
 * @param {object} report
 * @returns {{ valid: boolean, fieldErrors: Record<string, string> }}
 */
export function validateCorrectionReport(report = {}) {
  const fieldErrors = {};

  if (!report.targetTitle || String(report.targetTitle).trim().length < 3) {
    fieldErrors.targetTitle = 'Specify which source, rule, or register entry needs review.';
  }
  if (!report.issueType) {
    fieldErrors.issueType = 'Select an issue category (outdated, broken link, conflict, or missing).';
  }
  if (!report.issueSummary || String(report.issueSummary).trim().length < 12) {
    fieldErrors.issueSummary = 'Describe the factual discrepancy in at least 12 characters.';
  }
  if (report.suggestedSourceUrl && !safeHttpUrl(report.suggestedSourceUrl)) {
    fieldErrors.suggestedSourceUrl = 'Enter a valid http:// or https:// official URL, or leave blank.';
  }

  return {
    valid: Object.keys(fieldErrors).length === 0,
    fieldErrors,
  };
}
