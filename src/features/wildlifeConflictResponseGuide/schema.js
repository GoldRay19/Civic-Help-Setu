/**
 * Strict validators and builders for #7320 local notes, official sources, and correction drafts.
 */
import {
  CORRECTION_CATEGORIES,
  INCIDENT_TYPES,
  JURISDICTIONS,
  QUALITY_STATUSES,
  REFERENCE_DATE,
  URGENCY_LEVELS,
  ZONE_CONTEXTS,
} from './catalog.js';
import {
  detectSensitiveDataHints,
  redactSensitiveText,
  sanitizeOfficialUrl,
} from './privacy.js';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const VALID_JURISDICTION_IDS = new Set(JURISDICTIONS.map((j) => j.id));
const VALID_INCIDENT_IDS = new Set(INCIDENT_TYPES.map((i) => i.id));
const VALID_ZONE_IDS = new Set(ZONE_CONTEXTS.map((z) => z.id));
const VALID_URGENCY_IDS = new Set(URGENCY_LEVELS.map((u) => u.id));
const VALID_CORRECTION_CATEGORIES = new Set(CORRECTION_CATEGORIES.map((c) => c.id));
const VALID_STATUS_SET = new Set(QUALITY_STATUSES);

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value.trim())) return false;
  const trimmed = value.trim();
  const [y, m, d] = trimmed.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function validateOfficialSource(source) {
  const errors = [];
  if (!source || typeof source !== 'object') {
    return { valid: false, errors: ['Source entry must be an object.'] };
  }
  if (!source.id || typeof source.id !== 'string') errors.push('Missing source id.');
  if (!source.title || typeof source.title !== 'string') errors.push('Missing source title.');
  if (!source.authority || typeof source.authority !== 'string') errors.push('Missing source authority.');
  if (!source.jurisdiction || typeof source.jurisdiction !== 'string') errors.push('Missing source jurisdiction.');
  if (!sanitizeOfficialUrl(source.url, { requireGovDomain: true })) {
    errors.push(`Source URL must be a valid official .gov.in or .nic.in URL: ${source.id || 'unknown'}`);
  }
  if (!isValidIsoDate(source.lastVerifiedAt)) {
    errors.push(`Invalid lastVerifiedAt ISO date: ${source.id || 'unknown'}`);
  }
  if (!VALID_STATUS_SET.has(source.status)) {
    errors.push(`Invalid source status: ${source.status}`);
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates and builds a redacted, local-only incident / follow-up note draft.
 * Rejects future dates, invalid branch selections, missing summary, and missing privacy consent.
 */
export function validateIncidentNoteDraft(input = {}, { referenceDate = REFERENCE_DATE } = {}) {
  const errors = {};
  const fieldErrors = [];

  const jurisdictionId = typeof input.jurisdictionId === 'string' ? input.jurisdictionId : '';
  const incidentType = typeof input.incidentType === 'string' ? input.incidentType : '';
  const zoneContext = typeof input.zoneContext === 'string' ? input.zoneContext : '';
  const urgencyId = typeof input.urgencyId === 'string' ? input.urgencyId : '';
  const incidentDate = typeof input.incidentDate === 'string' ? input.incidentDate.trim() : '';
  const rawSummary = typeof input.summary === 'string' ? input.summary : '';
  const rawNextStep = typeof input.nextStep === 'string' ? input.nextStep : '';
  const privacyConfirmed = Boolean(input.privacyConfirmed);

  if (!VALID_JURISDICTION_IDS.has(jurisdictionId)) {
    errors.jurisdictionId = 'Select a valid state/UT or the unlisted fallback.';
    fieldErrors.push(errors.jurisdictionId);
  }
  if (!VALID_INCIDENT_IDS.has(incidentType)) {
    errors.incidentType = 'Select a valid incident or damage category.';
    fieldErrors.push(errors.incidentType);
  }
  if (!VALID_ZONE_IDS.has(zoneContext)) {
    errors.zoneContext = 'Select a valid land or boundary context.';
    fieldErrors.push(errors.zoneContext);
  }
  if (!VALID_URGENCY_IDS.has(urgencyId)) {
    errors.urgencyId = 'Select a valid safety urgency level.';
    fieldErrors.push(errors.urgencyId);
  }
  if (!incidentDate || !isValidIsoDate(incidentDate)) {
    errors.incidentDate = 'Enter a valid incident date in YYYY-MM-DD format.';
    fieldErrors.push(errors.incidentDate);
  } else if (isValidIsoDate(referenceDate) && incidentDate > referenceDate) {
    errors.incidentDate = 'Incident date cannot be in the future.';
    fieldErrors.push(errors.incidentDate);
  }

  const trimmedSummary = rawSummary.trim();
  if (trimmedSummary.length < 10) {
    errors.summary = 'Write at least 10 characters summarizing what happened (without sensitive IDs).';
    fieldErrors.push(errors.summary);
  } else if (trimmedSummary.length > 600) {
    errors.summary = 'Keep the summary under 600 characters.';
    fieldErrors.push(errors.summary);
  }

  if (rawNextStep.trim().length > 300) {
    errors.nextStep = 'Keep the follow-up step note under 300 characters.';
    fieldErrors.push(errors.nextStep);
  }

  if (!privacyConfirmed) {
    errors.privacyConfirmed = 'Confirm that you avoided entering Aadhaar, PAN, bank, medical, or exact GPS details.';
    fieldErrors.push(errors.privacyConfirmed);
  }

  const sensitiveWarnings = [
    ...new Set([
      ...detectSensitiveDataHints(rawSummary),
      ...detectSensitiveDataHints(rawNextStep),
    ]),
  ];

  if (fieldErrors.length > 0) {
    return { valid: false, errors, fieldErrors, sensitiveWarnings, draft: null };
  }

  const safeSummary = redactSensitiveText(rawSummary, { max: 600 });
  const safeNextStep = redactSensitiveText(rawNextStep, { max: 300 });

  const draft = {
    id: `note-${incidentDate}-${Math.abs(safeSummary.length * 31 + jurisdictionId.length * 17).toString(36)}-${Date.now().toString(36).slice(-4)}`,
    recordType: 'local_draft_unverified',
    jurisdictionId,
    incidentType,
    zoneContext,
    urgencyId,
    incidentDate,
    summary: safeSummary,
    nextStep: safeNextStep || 'Confirm official Range Forest Office intimation receipt and applicable state GR.',
    redactedCount: sensitiveWarnings.length,
    sensitiveWarnings,
    savedAt: isValidIsoDate(referenceDate) ? referenceDate : REFERENCE_DATE,
  };

  return { valid: true, errors: {}, fieldErrors: [], sensitiveWarnings, draft };
}

/**
 * Validates and builds a local source-correction / discrepancy draft (no network submission).
 */
export function validateCorrectionDraft(input = {}, { referenceDate = REFERENCE_DATE } = {}) {
  const errors = {};
  const category = typeof input.category === 'string' ? input.category : '';
  const jurisdictionId = typeof input.jurisdictionId === 'string' ? input.jurisdictionId : '';
  const rawNotes = typeof input.notes === 'string' ? input.notes : '';
  const rawUrl = typeof input.officialUrl === 'string' ? input.officialUrl.trim() : '';

  if (!VALID_CORRECTION_CATEGORIES.has(category)) {
    errors.category = 'Choose an issue category.';
  }
  if (!VALID_JURISDICTION_IDS.has(jurisdictionId)) {
    errors.jurisdictionId = 'Select a state/UT.';
  }
  if (rawNotes.trim().length < 12) {
    errors.notes = 'Describe the missing, outdated, conflicting, or unsafe detail in at least 12 characters.';
  } else if (rawNotes.trim().length > 500) {
    errors.notes = 'Keep correction notes under 500 characters.';
  }

  let safeUrl = '';
  if (rawUrl) {
    safeUrl = sanitizeOfficialUrl(rawUrl, { requireGovDomain: true });
    if (!safeUrl) {
      errors.officialUrl = 'Provide a valid https:// official .gov.in or .nic.in URL, or leave blank.';
    }
  }

  const sensitiveWarnings = detectSensitiveDataHints(rawNotes);

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors, sensitiveWarnings, draft: null };
  }

  return {
    valid: true,
    errors: {},
    sensitiveWarnings,
    draft: {
      id: `corr-${Date.now().toString(36)}`,
      recordType: 'local_correction_draft_unsubmitted',
      category,
      jurisdictionId,
      notes: redactSensitiveText(rawNotes, { max: 500 }),
      officialUrl: safeUrl,
      createdAt: isValidIsoDate(referenceDate) ? referenceDate : REFERENCE_DATE,
    },
  };
}
