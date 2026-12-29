/**
 * Schema constants and boundary validators for the Building Occupancy and Fire
 * Compliance Public-Record Navigator (#7486).
 *
 * Civic Help Setu is an independent informational platform:
 *   - It does NOT make official compliance, structural, or fire-safety determinations.
 *   - It does NOT submit government applications, RTI requests, or complaints.
 *   - It performs ZERO live government portal queries (LIVE_INTEGRATION === false).
 */

export const SCHEMA_VERSION = 1;
export const RULE_VERSION = '2026.12.29-bofr-v1';
export const DEFAULT_REFERENCE_DATE = '2026-12-29';
export const STALE_AFTER_DAYS = 180;
export const MAX_LOCAL_NOTES = 50;
export const MAX_AUDIT_EVENTS = 150;
export const LIVE_INTEGRATION = false;

export const DATA_KINDS = Object.freeze({
  OFFICIAL_REFERENCE: 'official_reference',
  DERIVED_GUIDANCE: 'derived_guidance',
  LOCAL_REPORT_UNVERIFIED: 'local_report_unverified',
  ILLUSTRATIVE_EDGE_CASE: 'illustrative_edge_case',
});

export const SOURCE_FRESHNESS_STATES = Object.freeze([
  'verified_current',
  'outdated',
  'incomplete',
  'conflicting',
  'unavailable',
]);

export const CONFLICT_REVIEW_STATUSES = Object.freeze([
  'open',
  'under_review',
  'noted_for_authority_check',
  'resolved_by_official_record',
]);

export const RECORD_OBSERVATION_STATUSES = Object.freeze([
  'not_checked',
  'verified_present',
  'provisional_or_part',
  'expired_or_lapsed',
  'missing_or_untraceable',
  'conflicting_details',
  'pending_inspection',
]);

export const DEFAULT_DISCLAIMER =
  'Independent informational navigator only. Civic Help Setu is not a government authority, does not certify any building as safe, compliant, or unsafe, does not make official legal determinations, and does not submit government applications, complaints, or RTI requests.';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Validates that a string is a real Gregorian calendar date in YYYY-MM-DD format.
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value.trim())) return false;
  const trimmed = value.trim();
  const [year, month, day] = trimmed.split('-').map(Number);
  if (year < 1800 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

/**
 * Accepts only clean HTTPS URLs hosted on official Indian government domains
 * (.gov.in or .nic.in), with no embedded credentials, query string, or fragment.
 */
export function isCleanOfficialGovUrl(value) {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 512) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    if (parsed.search || parsed.hash) return false;
    const host = parsed.hostname.toLowerCase();
    return host.endsWith('.gov.in') || host.endsWith('.nic.in');
  } catch {
    return false;
  }
}

export function validateSourceRecord(source) {
  const errors = [];
  if (!source || typeof source !== 'object') {
    return { valid: false, errors: ['Source entry must be an object.'] };
  }
  if (!source.id || typeof source.id !== 'string') errors.push('Missing source id.');
  if (!source.title || typeof source.title !== 'string') errors.push('Missing source title.');
  if (!source.authority || typeof source.authority !== 'string') {
    errors.push('Missing issuing authority.');
  }
  if (!source.geography || typeof source.geography !== 'string') {
    errors.push('Missing geography scope.');
  }
  if (!source.ruleVersion || typeof source.ruleVersion !== 'string') {
    errors.push('Missing ruleVersion.');
  }
  if (!Object.values(DATA_KINDS).includes(source.dataKind)) {
    errors.push(`Invalid dataKind: ${String(source.dataKind)}`);
  }
  if (!SOURCE_FRESHNESS_STATES.includes(source.freshnessState)) {
    errors.push(`Invalid freshnessState: ${String(source.freshnessState)}`);
  }
  if (source.freshnessState === 'unavailable') {
    if (source.sourceUrl !== null && source.sourceUrl !== '') {
      errors.push('Unavailable source must keep sourceUrl null or empty.');
    }
  } else if (!isCleanOfficialGovUrl(source.sourceUrl)) {
    errors.push('Active official source must use a clean HTTPS .gov.in or .nic.in URL.');
  }
  if (source.effectiveDate !== null && !isValidIsoDate(source.effectiveDate)) {
    errors.push('effectiveDate must be a valid YYYY-MM-DD date or null.');
  }
  if (source.lastVerifiedDate !== null && !isValidIsoDate(source.lastVerifiedDate)) {
    errors.push('lastVerifiedDate must be a valid YYYY-MM-DD date or null.');
  }
  return { valid: errors.length === 0, errors };
}

export function validateNavigationInput(input) {
  const errors = [];
  if (!input || typeof input !== 'object') {
    return { valid: false, errors: ['Navigation input must be an object.'] };
  }
  if (!input.jurisdictionId || typeof input.jurisdictionId !== 'string') {
    errors.push('Select a jurisdiction.');
  }
  if (!input.goalId || typeof input.goalId !== 'string') {
    errors.push('Select a workflow goal.');
  }
  if (!input.occupancyId || typeof input.occupancyId !== 'string') {
    errors.push('Select an occupancy classification.');
  }
  if (!input.heightBandId || typeof input.heightBandId !== 'string') {
    errors.push('Select a building height band.');
  }
  if (!input.buildingUseId || typeof input.buildingUseId !== 'string') {
    errors.push('Select current vs. sanctioned building use.');
  }
  return { valid: errors.length === 0, errors };
}

export function validateLocalNoteInput(input) {
  const errors = [];
  if (!input || typeof input !== 'object') {
    return { valid: false, errors: ['Observation note must be an object.'] };
  }
  const title = typeof input.buildingLabel === 'string' ? input.buildingLabel.trim() : '';
  const summary = typeof input.observationText === 'string' ? input.observationText.trim() : '';
  const recordTypeId = typeof input.recordTypeId === 'string' ? input.recordTypeId.trim() : '';
  const observedDate = typeof input.observedDate === 'string' ? input.observedDate.trim() : '';

  if (title.length < 3 || title.length > 100) {
    errors.push('Provide a non-personal building or site label (3–100 characters).');
  }
  if (!recordTypeId) {
    errors.push('Select the public record type this note relates to.');
  }
  if (observedDate && !isValidIsoDate(observedDate)) {
    errors.push('Observed date must be a real YYYY-MM-DD calendar date.');
  }
  if (summary.length < 15 || summary.length > 1200) {
    errors.push('Describe the factual observation in 15–1200 characters.');
  }
  return { valid: errors.length === 0, errors };
}

export function validateConflictReviewInput({ conflictId, status, note }) {
  const errors = [];
  if (!conflictId || typeof conflictId !== 'string') {
    errors.push('Missing conflict identifier.');
  }
  if (!CONFLICT_REVIEW_STATUSES.includes(status)) {
    errors.push(`Unsupported review status: ${String(status)}`);
  }
  const cleanNote = typeof note === 'string' ? note.trim() : '';
  if (status === 'resolved_by_official_record' && cleanNote.length < 10) {
    errors.push('Marking a conflict resolved requires a brief reference note (10+ characters) naming the official record checked.');
  }
  if (cleanNote.length > 600) {
    errors.push('Review note must be 600 characters or fewer.');
  }
  return { valid: errors.length === 0, errors };
}

export function validateSourceCorrectionDraftInput(input) {
  const errors = [];
  if (!input || typeof input !== 'object') {
    return { valid: false, errors: ['Source update draft must be an object.'] };
  }
  if (!input.jurisdictionId || typeof input.jurisdictionId !== 'string') {
    errors.push('Select the affected jurisdiction.');
  }
  if (!input.issueType || typeof input.issueType !== 'string') {
    errors.push('Select the source issue type.');
  }
  if (input.proposedUrl && !isCleanOfficialGovUrl(input.proposedUrl)) {
    errors.push('Proposed official URL must be a clean HTTPS .gov.in or .nic.in address without query strings or fragments.');
  }
  if (input.effectiveDate && !isValidIsoDate(input.effectiveDate)) {
    errors.push('Effective date must be a valid YYYY-MM-DD date.');
  }
  const details = typeof input.details === 'string' ? input.details.trim() : '';
  if (details.length < 15 || details.length > 1000) {
    errors.push('Provide 15–1000 characters describing the outdated, missing, or conflicting official rule.');
  }
  return { valid: errors.length === 0, errors };
}

export function validatePersistedWorkspace(raw) {
  if (!raw || typeof raw !== 'object') {
    return { valid: false, reason: 'Workspace payload is not an object.' };
  }
  if (raw.schemaVersion !== SCHEMA_VERSION) {
    return { valid: false, reason: `Incompatible schema version: ${String(raw.schemaVersion)}` };
  }
  if (!raw.inputs || typeof raw.inputs !== 'object') {
    return { valid: false, reason: 'Missing saved navigator inputs.' };
  }
  if (!Array.isArray(raw.localNotes) || !Array.isArray(raw.auditHistory)) {
    return { valid: false, reason: 'Saved collections are corrupted.' };
  }
  if (raw.recordStatuses && typeof raw.recordStatuses !== 'object') {
    return { valid: false, reason: 'Saved record statuses are invalid.' };
  }
  if (raw.conflictReviews && typeof raw.conflictReviews !== 'object') {
    return { valid: false, reason: 'Saved conflict reviews are invalid.' };
  }
  return { valid: true, reason: '' };
}
