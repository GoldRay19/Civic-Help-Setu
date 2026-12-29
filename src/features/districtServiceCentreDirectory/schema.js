/**
 * @file schema.js
 * @description Shared enums, freshness thresholds, provenance types, and structural
 * validators for Issue #7335: District Service Centre Performance and Citizen
 * Feedback Directory.
 */

export const FEATURE_ID = 'district-service-centre-performance-feedback-directory';
export const ISSUE_NUMBER = 7335;
export const SCHEMA_VERSION = '1.0.0';
export const CATALOG_RULE_VERSION = '2026.12-r1';
export const DEFAULT_REFERENCE_DATE = '2026-12-28';
export const AGING_AFTER_DAYS = 90;
export const STALE_AFTER_DAYS = 180;

export const GOVERNANCE_TIERS = Object.freeze([
  'central',
  'state',
  'district',
  'local_body',
]);

export const GOVERNANCE_TIER_LABELS = Object.freeze({
  central: 'Central / Union Ministry',
  state: 'State / UT Service Mission',
  district: 'District Administration / Nodal Cell',
  local_body: 'Gram Panchayat / Urban Local Body Counter',
});

export const DATA_QUALITY_STATUSES = Object.freeze([
  'verified',
  'aging',
  'stale',
  'incomplete',
  'conflicting',
  'unavailable',
]);

export const DATA_QUALITY_LABELS = Object.freeze({
  verified: 'Verified (within 90 days)',
  aging: 'Aging (91–180 days — recheck recommended)',
  stale: 'Expired / Stale (>180 days — confirm before visiting)',
  incomplete: 'Incomplete (official details missing)',
  conflicting: 'Conflicting (sources disagree — verify locally)',
  unavailable: 'Unavailable (no verified live feed or listing)',
});

export const CENTRE_TYPES = Object.freeze([
  { id: 'state_seva_kendra', label: 'State / District Seva Kendra (One-Stop Centre)' },
  { id: 'csc_digital_seva', label: 'Common Services Centre (CSC / Digital Seva)' },
  { id: 'e_district_counter', label: 'e-District / Tehsil / Collectorate Counter' },
  { id: 'mobile_outreach', label: 'Mobile / Camp / Doorstep Facilitation Channel' },
]);

export const ACCESSIBILITY_FEATURES = Object.freeze([
  { id: 'wheelchair_ramp', label: 'Wheelchair ramp / step-free entry' },
  { id: 'accessible_restroom', label: 'Accessible restroom' },
  { id: 'priority_counter', label: 'Priority queue (senior citizens / PwD)' },
  { id: 'braille_or_audio', label: 'Audio / Braille / screen-reader signage' },
  { id: 'sign_language_or_assist', label: 'Assisted help desk / scribe support' },
  { id: 'local_language_counter', label: 'Local-language guidance counter' },
]);

export const ACCESSIBILITY_STATES = Object.freeze([
  'confirmed',
  'partial',
  'not_reported',
  'conflicting',
  'unavailable',
]);

export const FEE_STATUSES = Object.freeze([
  'published_schedule',
  'free_statutory',
  'varies_by_service',
  'conflicting_sources',
  'unavailable',
]);

export const FEEDBACK_CATEGORIES = Object.freeze([
  { id: 'overcharging_receipt', label: 'Overcharging or missing printed receipt' },
  { id: 'accessibility_barrier', label: 'Accessibility or priority-queue barrier' },
  { id: 'counter_closure_hours', label: 'Unexpected closure or timing mismatch' },
  { id: 'document_refusal', label: 'Extra unnotified document demanded' },
  { id: 'sla_delay', label: 'Service delayed past notified timeline' },
  { id: 'positive_service', label: 'Smooth / accessible service observation' },
  { id: 'other_observation', label: 'Other procedural observation' },
]);

export const RECORD_PROVENANCE_TYPES = Object.freeze({
  OFFICIAL_DIRECTORY: 'official_directory',
  USER_ENTERED: 'user_entered',
  ILLUSTRATIVE_SAMPLE: 'illustrative_sample',
});

export const CORRECTION_ISSUE_TYPES = Object.freeze([
  { id: 'broken_url', label: 'Broken or redirected official portal URL' },
  { id: 'fee_mismatch', label: 'Published fee schedule changed or conflicts' },
  { id: 'accessibility_update', label: 'Accessibility detail missing or outdated' },
  { id: 'centre_status_change', label: 'Centre relocated, suspended, or closed' },
  { id: 'grievance_channel_change', label: 'Wrong nodal authority or grievance portal' },
  { id: 'missing_jurisdiction', label: 'Missing district, block, or state portal' },
]);

export const FEEDBACK_OUTCOME_TAGS = Object.freeze([
  { id: 'resolved_same_visit', label: 'Completed during visit' },
  { id: 'token_pending', label: 'Acknowledgement / token received, pending' },
  { id: 'referred_elsewhere', label: 'Referred to another office / portal' },
  { id: 'not_accepted', label: 'Request not accepted / turned away' },
  { id: 'grievance_filed', label: 'Official grievance filed externally' },
  { id: 'unknown_unavailable', label: 'Outcome not yet known' },
]);

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function isIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_PATTERN.test(value.trim())) {
    return false;
  }
  const trimmed = value.trim();
  const parsed = new Date(`${trimmed}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(trimmed);
}

export function validateSourceMetadata(source) {
  const errors = [];
  if (!source || typeof source !== 'object') {
    return { valid: false, errors: ['Source entry must be an object.'] };
  }
  if (!source.id || typeof source.id !== 'string') {
    errors.push('Source id is required.');
  }
  if (!source.title || typeof source.title !== 'string') {
    errors.push('Source title is required.');
  }
  if (!source.publisher || typeof source.publisher !== 'string') {
    errors.push('Source publisher is required.');
  }
  if (!GOVERNANCE_TIERS.includes(source.tier)) {
    errors.push(`Invalid source tier: ${String(source.tier)}.`);
  }
  if (!source.jurisdiction || typeof source.jurisdiction !== 'string') {
    errors.push('Source jurisdiction is required.');
  }
  if (!source.url || typeof source.url !== 'string') {
    errors.push('Source URL is required.');
  }
  if (source.lastVerified !== null && source.lastVerified !== undefined && !isIsoDate(source.lastVerified)) {
    errors.push(`Invalid lastVerified ISO date: ${String(source.lastVerified)}.`);
  }
  if (source.availabilityStatus && !DATA_QUALITY_STATUSES.includes(source.availabilityStatus)) {
    errors.push(`Invalid availabilityStatus: ${String(source.availabilityStatus)}.`);
  }
  return { valid: errors.length === 0, errors };
}

export function validateCentreRecord(centre, validSourceIds = null) {
  const errors = [];
  if (!centre || typeof centre !== 'object') {
    return { valid: false, errors: ['Centre record must be an object.'] };
  }
  if (!centre.id || typeof centre.id !== 'string') errors.push('Centre id is required.');
  if (!centre.name || typeof centre.name !== 'string') errors.push('Centre name is required.');
  if (!centre.stateCode || typeof centre.stateCode !== 'string') errors.push('Centre stateCode is required.');
  if (!centre.jurisdiction || typeof centre.jurisdiction !== 'string') errors.push('Centre jurisdiction is required.');
  if (!CENTRE_TYPES.some((t) => t.id === centre.centreType)) {
    errors.push(`Invalid centreType: ${String(centre.centreType)}.`);
  }
  if (!GOVERNANCE_TIERS.includes(centre.tier)) {
    errors.push(`Invalid governance tier: ${String(centre.tier)}.`);
  }
  if (!Array.isArray(centre.supportedServiceIds) || centre.supportedServiceIds.length === 0) {
    errors.push('At least one supportedServiceId is required.');
  }
  if (!Array.isArray(centre.sourceIds) || centre.sourceIds.length === 0) {
    errors.push('At least one official sourceId is required.');
  } else if (validSourceIds instanceof Set) {
    centre.sourceIds.forEach((sid) => {
      if (!validSourceIds.has(sid)) {
        errors.push(`Unknown sourceId referenced by centre ${centre.id}: ${sid}.`);
      }
    });
  }
  if (centre.lastVerified !== null && !isIsoDate(centre.lastVerified)) {
    errors.push(`Invalid lastVerified date on centre ${centre.id}: ${String(centre.lastVerified)}.`);
  }
  if (!FEE_STATUSES.includes(centre.feeSchedule?.status)) {
    errors.push(`Invalid feeSchedule.status on centre ${centre.id}.`);
  }
  if (!centre.feeSchedule?.sourceId) {
    errors.push(`feeSchedule.sourceId is required on centre ${centre.id}.`);
  } else if (validSourceIds instanceof Set && !validSourceIds.has(centre.feeSchedule.sourceId)) {
    errors.push(`Unknown feeSchedule.sourceId on centre ${centre.id}: ${centre.feeSchedule.sourceId}.`);
  }
  if (!centre.grievanceChannel?.sourceId) {
    errors.push(`grievanceChannel.sourceId is required on centre ${centre.id}.`);
  } else if (validSourceIds instanceof Set && !validSourceIds.has(centre.grievanceChannel.sourceId)) {
    errors.push(`Unknown grievanceChannel.sourceId on centre ${centre.id}: ${centre.grievanceChannel.sourceId}.`);
  }
  if (centre.isLiveStatusIntegrated !== false) {
    errors.push(`Centre ${centre.id} must not claim live status integration without a live backend.`);
  }
  return { valid: errors.length === 0, errors };
}

export function validateFeedbackEntrySchema(entry) {
  const errors = [];
  if (!entry || typeof entry !== 'object') {
    return { valid: false, errors: ['Feedback entry must be an object.'] };
  }
  if (!entry.id || typeof entry.id !== 'string') errors.push('Entry id is required.');
  if (!entry.maskedReference || typeof entry.maskedReference !== 'string') {
    errors.push('Masked reference is required.');
  }
  if (!entry.stateCode || typeof entry.stateCode !== 'string') {
    errors.push('State/UT code is required.');
  }
  if (!entry.centreId || typeof entry.centreId !== 'string') {
    errors.push('Centre selection is required.');
  }
  if (!FEEDBACK_CATEGORIES.some((c) => c.id === entry.categoryId)) {
    errors.push(`Invalid feedback category: ${String(entry.categoryId)}.`);
  }
  if (!FEEDBACK_OUTCOME_TAGS.some((o) => o.id === entry.outcomeTag)) {
    errors.push(`Invalid outcome tag: ${String(entry.outcomeTag)}.`);
  }
  if (!isIsoDate(entry.visitDate)) {
    errors.push('Visit date must be a valid YYYY-MM-DD date.');
  }
  if (!entry.summary || typeof entry.summary !== 'string' || entry.summary.trim().length < 8) {
    errors.push('Observation summary must be at least 8 characters.');
  }
  if (entry.officiallyConfirmed !== false) {
    errors.push('Local feedback entries cannot be marked officially confirmed.');
  }
  return { valid: errors.length === 0, errors };
}

export function validateCorrectionDraftSchema(report) {
  const errors = [];
  if (!report || typeof report !== 'object') {
    return { valid: false, errors: ['Correction report must be an object.'] };
  }
  if (!CORRECTION_ISSUE_TYPES.some((t) => t.id === report.issueType)) {
    errors.push('Select a valid correction issue type.');
  }
  if (!report.targetId || typeof report.targetId !== 'string') {
    errors.push('Select the centre or official source to correct.');
  }
  if (!report.description || typeof report.description !== 'string' || report.description.trim().length < 12) {
    errors.push('Describe the discrepancy in at least 12 characters.');
  }
  return { valid: errors.length === 0, errors };
}
