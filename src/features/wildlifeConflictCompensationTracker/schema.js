/**
 * Strict schema & input validation for #6957.
 */

import {
  DAMAGE_TYPES,
  JURISDICTIONS,
  QUALITY_STATUSES,
  REFERENCE_DATE,
  STATUS_EXPLANATIONS,
  ZONE_CONTEXTS,
} from './catalog.js';
import { detectSensitivePatterns, toSafeExternalUrl } from './privacy.js';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const VALID_TIERS = new Set(['central', 'state', 'district', 'local_body']);
const VALID_JURISDICTION_IDS = new Set(JURISDICTIONS.map((j) => j.id));
const VALID_DAMAGE_IDS = new Set(DAMAGE_TYPES.map((d) => d.id));
const VALID_ZONE_IDS = new Set(ZONE_CONTEXTS.map((z) => z.id));
const VALID_STATUS_IDS = new Set(STATUS_EXPLANATIONS.map((s) => s.id));
const VALID_QUALITY_SET = new Set(QUALITY_STATUSES);

export const CORRECTION_CATEGORIES = Object.freeze([
  'outdated',
  'broken_link',
  'conflict',
  'missing',
  'unsafe_location',
]);

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value)) return false;
  const parsed = Date.parse(`${value}T00:00:00Z`);
  if (Number.isNaN(parsed)) return false;
  const roundTrip = new Date(parsed).toISOString().slice(0, 10);
  return roundTrip === value;
}

export function validateOfficialSource(source) {
  const errors = [];
  if (!source || typeof source !== 'object') {
    return { valid: false, errors: ['Source must be an object.'] };
  }
  if (!source.id || typeof source.id !== 'string') errors.push('Source id is required.');
  if (!source.title || typeof source.title !== 'string') errors.push('Source title is required.');
  if (!source.authority || typeof source.authority !== 'string') errors.push('Source authority is required.');
  if (!VALID_TIERS.has(source.tier)) errors.push('Source tier must be central, state, district, or local_body.');
  if (!source.geography || typeof source.geography !== 'string') errors.push('Source geography is required.');
  if (!toSafeExternalUrl(source.url)) errors.push('Source url must be a valid http/https URL without credentials.');
  if (!VALID_QUALITY_SET.has(source.status)) errors.push('Source status is not recognized.');
  if (source.lastVerifiedAt && !isValidIsoDate(source.lastVerifiedAt)) {
    errors.push('Source lastVerifiedAt must be a valid YYYY-MM-DD ISO date.');
  }
  return { valid: errors.length === 0, errors };
}

export function validateResponseRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Record must be an object.'] };
  }
  if (!record.id || typeof record.id !== 'string') errors.push('Record id is required.');
  if (!record.title || typeof record.title !== 'string') errors.push('Record title is required.');
  if (!VALID_JURISDICTION_IDS.has(record.jurisdictionId)) errors.push('Unknown jurisdictionId.');
  if (!VALID_DAMAGE_IDS.has(record.damageType)) errors.push('Unknown damageType.');
  if (!VALID_ZONE_IDS.has(record.zoneContext)) errors.push('Unknown zoneContext.');
  if (!VALID_QUALITY_SET.has(record.qualityStatus)) errors.push('Unknown qualityStatus.');
  if (!record.authority || typeof record.authority !== 'string') errors.push('Authority is required.');
  if (!record.summary || typeof record.summary !== 'string') errors.push('Summary is required.');
  if (record.lastVerifiedAt && !isValidIsoDate(record.lastVerifiedAt)) {
    errors.push('lastVerifiedAt must be a valid YYYY-MM-DD ISO date.');
  }
  return { valid: errors.length === 0, errors };
}

export function validateClaimDraft(draft, referenceDate = REFERENCE_DATE) {
  const errors = {};
  const warnings = [];
  if (!draft || typeof draft !== 'object') {
    return {
      valid: false,
      errors: { form: 'Draft data is invalid.' },
      warnings,
    };
  }

  if (!VALID_JURISDICTION_IDS.has(draft.jurisdictionId)) {
    errors.jurisdictionId = 'Select a valid State / UT option.';
  }
  if (!VALID_DAMAGE_IDS.has(draft.damageType)) {
    errors.damageType = 'Select a valid incident / damage type.';
  }
  if (!VALID_ZONE_IDS.has(draft.zoneContext)) {
    errors.zoneContext = 'Select a valid land / boundary context.';
  }
  if (draft.statusId && !VALID_STATUS_IDS.has(draft.statusId)) {
    errors.statusId = 'Select a valid response stage.';
  }
  if (draft.incidentDate) {
    if (!isValidIsoDate(draft.incidentDate)) {
      errors.incidentDate = 'Enter a valid date (YYYY-MM-DD).';
    } else if (draft.incidentDate > referenceDate) {
      errors.incidentDate = 'Incident date cannot be in the future.';
    }
  }
  if (!String(draft.summaryNote || '').trim()) {
    errors.summaryNote = 'Add a short factual note (avoiding personal IDs and exact GPS).';
  } else if (String(draft.summaryNote).length > 1000) {
    errors.summaryNote = 'Keep the note under 1,000 characters.';
  }
  if (String(draft.generalLocality || '').length > 140) {
    errors.generalLocality = 'Keep locality to a general village/ward name (max 140 chars).';
  }
  if (!draft.privacyAcknowledged) {
    errors.privacyAcknowledged =
      'Confirm you have omitted Aadhaar, PAN, bank/UPI details, medical diagnoses, and exact wildlife GPS coordinates.';
  }

  const combinedText = [
    draft.generalLocality || '',
    draft.officeName || '',
    draft.summaryNote || '',
    draft.followUpNote || '',
  ].join('\n');
  const sensitiveHits = detectSensitivePatterns(combinedText);
  if (sensitiveHits.length > 0) {
    warnings.push(
      `Detected sensitive data (${sensitiveHits.join(', ')}). It will be automatically redacted before local save or export.`
    );
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    warnings,
  };
}

export function validateCorrectionReport(report) {
  const errors = {};
  if (!report || typeof report !== 'object') {
    return { valid: false, errors: { form: 'Correction report must be an object.' } };
  }
  if (!String(report.targetTitle || '').trim()) {
    errors.targetTitle = 'Name the source, portal, or rule entry needing correction.';
  }
  if (!CORRECTION_CATEGORIES.includes(report.category)) {
    errors.category = 'Choose a valid issue category.';
  }
  if (!String(report.summary || '').trim() || String(report.summary).trim().length < 10) {
    errors.summary = 'Provide at least 10 factual characters explaining what is outdated, missing, or conflicting.';
  }
  if (report.sourceUrl && String(report.sourceUrl).trim()) {
    if (!toSafeExternalUrl(report.sourceUrl)) {
      errors.sourceUrl = 'Enter a valid https:// or http:// official URL (no javascript:/data: links or credentials).';
    }
  }
  return { valid: Object.keys(errors).length === 0, errors };
}
