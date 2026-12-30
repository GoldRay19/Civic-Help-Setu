/**
 * Schema constants and boundary validators for the Public Fire NOC Application,
 * Renewal and Building Compliance Evidence Planner (#6456).
 *
 * Civic Help Setu is an independent informational platform:
 *   - Provides general procedural guidance only (NOT fire-engineering advice or certification).
 *   - Does NOT submit applications, renewals, or rectification reports.
 *   - Does NOT verify official building eligibility or fire-safety compliance.
 *   - Performs ZERO live government portal queries (LIVE_INTEGRATION === false).
 */

export const SCHEMA_VERSION = 1;
export const RULE_VERSION = '2026.12.30-fire-noc-planner-v1';
export const DEFAULT_REFERENCE_DATE = '2026-12-30';
export const STALE_AFTER_DAYS = 180;
export const MAX_LOCAL_NOTES = 50;
export const MAX_RECTIFICATION_ITEMS = 40;
export const LIVE_INTEGRATION = false;

export const DATA_KINDS = Object.freeze({
  OFFICIAL_REFERENCE: 'official_reference',
  DERIVED_GUIDANCE: 'derived_guidance',
  LOCAL_NOTE_UNVERIFIED: 'local_note_unverified',
  ILLUSTRATIVE_SAMPLE: 'illustrative_sample',
});

export const RESPONSIBILITY_ROLES = Object.freeze({
  OWNER_PREPARATION: 'owner_preparation',
  LICENSED_PROFESSIONAL: 'licensed_professional',
  COMPETENT_AUTHORITY: 'competent_authority',
});

export const SOURCE_FRESHNESS_STATES = Object.freeze([
  'verified_current',
  'outdated',
  'incomplete',
  'conflicting',
  'unavailable',
]);

export const EVIDENCE_ITEM_STATUSES = Object.freeze([
  'pending',
  'ready',
  'needs_professional',
  'not_applicable',
]);

export const RECTIFICATION_STATUSES = Object.freeze([
  'open',
  'work_in_progress',
  'evidence_collected',
  'awaiting_authority_reinspection',
]);

export const DEFAULT_DISCLAIMER =
  'General procedural guidance only — not technical certification or an official filing. Civic Help Setu is not a government authority, does not perform fire-engineering design or compliance audits, does not verify eligibility, and does not submit Fire NOC applications, renewals, or rectification reports. Always confirm exact forms, fees, and timelines on the linked official portal or with the jurisdictional Fire Officer.';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Validates that a string is a real Gregorian calendar date in YYYY-MM-DD format.
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value.trim())) return false;
  const trimmed = value.trim();
  const [year, month, day] = trimmed.split('-').map(Number);
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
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
 * Computes day difference (referenceDate - targetDate). Returns null on invalid dates.
 */
export function daysBetweenIsoDates(targetDate, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!isValidIsoDate(targetDate) || !isValidIsoDate(referenceDate)) return null;
  const targetMs = Date.parse(`${targetDate.trim()}T00:00:00Z`);
  const refMs = Date.parse(`${referenceDate.trim()}T00:00:00Z`);
  return Math.floor((refMs - targetMs) / (1000 * 60 * 60 * 24));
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
  if (!source.jurisdictionLabel || typeof source.jurisdictionLabel !== 'string') {
    errors.push('Missing jurisdiction scope.');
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

export function validatePlannerInput(input) {
  const errors = [];
  if (!input || typeof input !== 'object') {
    return { valid: false, errors: ['Planner inputs must be an object.'] };
  }
  if (!input.stateId || typeof input.stateId !== 'string') errors.push('Select a state or UT.');
  if (!input.districtScopeId || typeof input.districtScopeId !== 'string') {
    errors.push('Select a local authority / district scope.');
  }
  if (!input.workflowId || typeof input.workflowId !== 'string') {
    errors.push('Select a workflow goal.');
  }
  if (!input.occupancyId || typeof input.occupancyId !== 'string') {
    errors.push('Select a building occupancy category.');
  }
  if (!input.heightBandId || typeof input.heightBandId !== 'string') {
    errors.push('Select a building height band.');
  }
  if (input.lastNocExpiryDate && !isValidIsoDate(input.lastNocExpiryDate)) {
    errors.push('Last NOC expiry date must be a real YYYY-MM-DD calendar date.');
  }
  return { valid: errors.length === 0, errors };
}

export function validateRectificationItemInput(input) {
  const errors = [];
  if (!input || typeof input !== 'object') {
    return { valid: false, errors: ['Rectification entry must be an object.'] };
  }
  const deficiency = typeof input.deficiencyTitle === 'string' ? input.deficiencyTitle.trim() : '';
  const actionPlan = typeof input.actionPlan === 'string' ? input.actionPlan.trim() : '';
  const dueDate = typeof input.dueDate === 'string' ? input.dueDate.trim() : '';
  const status = typeof input.status === 'string' ? input.status.trim() : 'open';

  if (deficiency.length < 5 || deficiency.length > 140) {
    errors.push('Enter a short deficiency summary (5–140 characters).');
  }
  if (actionPlan.length < 10 || actionPlan.length > 600) {
    errors.push('Describe the planned corrective action and evidence needed (10–600 characters).');
  }
  if (dueDate && !isValidIsoDate(dueDate)) {
    errors.push('Target compliance date must be a valid YYYY-MM-DD calendar date.');
  }
  if (!RECTIFICATION_STATUSES.includes(status)) {
    errors.push(`Invalid rectification status: ${status}`);
  }
  if (
    status === 'awaiting_authority_reinspection' &&
    (!input.ownerRole || !Object.values(RESPONSIBILITY_ROLES).includes(input.ownerRole))
  ) {
    errors.push('Select who certified or prepared the corrective action.');
  }
  return { valid: errors.length === 0, errors };
}

export function validateReferenceNoteInput(input) {
  const errors = [];
  if (!input || typeof input !== 'object') {
    return { valid: false, errors: ['Reference note must be an object.'] };
  }
  const label = typeof input.buildingLabel === 'string' ? input.buildingLabel.trim() : '';
  const body = typeof input.noteText === 'string' ? input.noteText.trim() : '';
  const notedDate = typeof input.notedDate === 'string' ? input.notedDate.trim() : '';

  if (label.length < 3 || label.length > 100) {
    errors.push('Provide a non-personal building or site label (3–100 characters).');
  }
  if (notedDate && !isValidIsoDate(notedDate)) {
    errors.push('Recorded date must be a valid YYYY-MM-DD calendar date.');
  }
  if (body.length < 10 || body.length > 1000) {
    errors.push('Enter a factual note between 10 and 1000 characters.');
  }
  return { valid: errors.length === 0, errors };
}

export function validatePersistedState(raw) {
  if (!raw || typeof raw !== 'object') {
    return { valid: false, reason: 'Saved workspace payload is not a valid JSON object.' };
  }
  if (raw.schemaVersion !== SCHEMA_VERSION) {
    return {
      valid: false,
      reason: `Incompatible saved workspace version (${String(raw.schemaVersion)}).`,
    };
  }
  if (!raw.inputs || typeof raw.inputs !== 'object') {
    return { valid: false, reason: 'Missing saved planner selections.' };
  }
  if (raw.evidenceStatus && (typeof raw.evidenceStatus !== 'object' || Array.isArray(raw.evidenceStatus))) {
    return { valid: false, reason: 'Saved evidence checklist statuses are corrupted.' };
  }
  if (!Array.isArray(raw.rectificationItems) || !Array.isArray(raw.localNotes)) {
    return { valid: false, reason: 'Saved rectification or reference note lists are corrupted.' };
  }
  return { valid: true, reason: '' };
}
