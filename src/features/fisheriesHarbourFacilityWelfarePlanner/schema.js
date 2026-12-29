/**
 * @file schema.js
 * @description Domain enums, freshness thresholds, provenance labels, review states,
 * and strict validation helpers for the Fisheries Harbour Facility Access and
 * Welfare Service Planner (#7493).
 */

export const MODULE_VERSION = '1.0.0';
export const DEFAULT_REFERENCE_DATE = '2026-12-29';

export const FRESHNESS_THRESHOLDS = Object.freeze({
  agingAfterDays: 90,
  staleAfterDays: 180,
});

export const FRESHNESS_STATUS = Object.freeze({
  VERIFIED: 'verified',
  AGING: 'aging',
  STALE: 'stale',
  INCOMPLETE: 'incomplete',
  CONFLICTING: 'conflicting',
  UNAVAILABLE: 'unavailable',
});

export const FRESHNESS_META = Object.freeze({
  verified: { label: 'Verified (≤90d)', symbol: '✓', tone: 'success' },
  aging: { label: 'Aging (91–180d)', symbol: '◷', tone: 'warning' },
  stale: { label: 'Stale (>180d)', symbol: '!', tone: 'danger' },
  incomplete: { label: 'Incomplete Record', symbol: '?', tone: 'warning' },
  conflicting: { label: 'Conflicting Sources', symbol: '⇄', tone: 'danger' },
  unavailable: { label: 'Unavailable Record', symbol: '—', tone: 'muted' },
});

export const PROVENANCE_TYPES = Object.freeze({
  OFFICIAL_CATALOG: 'official_catalog',
  ILLUSTRATIVE_SAMPLE: 'illustrative_sample',
  UNVERIFIED_FALLBACK: 'unverified_fallback',
  COMMUNITY_UNVERIFIED: 'community_unverified',
});

export const PROVENANCE_META = Object.freeze({
  official_catalog: { label: 'Official Portal Reference', tone: 'info' },
  illustrative_sample: { label: 'Illustrative Sample Record', tone: 'neutral' },
  unverified_fallback: { label: 'Unverified Fallback Rules', tone: 'warning' },
  community_unverified: { label: 'Community Report (Unverified)', tone: 'amber' },
});

export const REVIEW_STATES = Object.freeze({
  VERIFIED_REFERENCE: 'verified_reference',
  NEEDS_FRESHNESS_REVIEW: 'needs_freshness_review',
  CONFLICT_UNDER_REVIEW: 'conflict_under_review',
  UNVERIFIED_FALLBACK: 'unverified_fallback',
  UNVERIFIED_COMMUNITY_REPORT: 'unverified_community_report',
  UNAVAILABLE_RECORD: 'unavailable_record',
});

export const REVIEW_STATE_META = Object.freeze({
  verified_reference: { label: 'Reviewed Reference', symbol: '✓', tone: 'success' },
  needs_freshness_review: { label: 'Needs Freshness Review', symbol: '◷', tone: 'warning' },
  conflict_under_review: { label: 'Conflict Under Review', symbol: '⇄', tone: 'danger' },
  unverified_fallback: { label: 'Unverified — Confirm Locally', symbol: '?', tone: 'warning' },
  unverified_community_report: { label: 'Unverified Citizen Note', symbol: '○', tone: 'amber' },
  unavailable_record: { label: 'Record Unavailable', symbol: '—', tone: 'muted' },
});

export const AUTHORITY_TIERS = Object.freeze({
  HARBOUR_MANAGEMENT: 'harbour_management',
  DISTRICT_FISHERIES: 'district_fisheries',
  STATE_FISHERIES_BOARD: 'state_fisheries_board',
  COOPERATIVE_WELFARE: 'cooperative_welfare',
  CENTRAL_STATUTORY: 'central_statutory',
});

export const ROLE_IDS = Object.freeze({
  BOAT_OWNER: 'boat_owner_operator',
  CREW_MEMBER: 'crew_member',
  WOMEN_VENDOR: 'women_vendor_processor',
  ALLIED_WORKER: 'allied_harbour_worker',
});

export const HARBOUR_TIERS = Object.freeze({
  MAJOR: 'major_harbour',
  STATE: 'state_harbour',
  MINOR: 'minor_landing_centre',
});

export const SERVICE_DOMAINS = Object.freeze({
  FACILITY_ACCESS: 'facility_access',
  WELFARE_SERVICE: 'welfare_service',
});

export const CONFLICT_SEVERITIES = Object.freeze({
  HIGH: 'high',
  MEDIUM: 'medium',
  LOW: 'low',
});

export const COMMUNITY_CATEGORIES = Object.freeze([
  { id: 'ice_cold_chain', label: 'Ice plant / cold storage availability' },
  { id: 'berthing_queue', label: 'Berthing queue or auction hall access' },
  { id: 'sanitation_water', label: 'Drinking water, toilets, or drainage' },
  { id: 'safety_lighting', label: 'Lighting, slipway, or safety equipment' },
  { id: 'fee_notice', label: 'Posted fee or timing mismatch' },
  { id: 'welfare_desk', label: 'Welfare helpdesk hours or staffing' },
]);

export const CORRECTION_ISSUE_TYPES = Object.freeze([
  { id: 'outdated_rule', label: 'Outdated harbour rule or ban-period window' },
  { id: 'broken_url', label: 'Broken or redirected official portal URL' },
  { id: 'authority_change', label: 'Wrong authority or harbour board mapping' },
  { id: 'conflicting_notice', label: 'Conflicting fee/access notice between portals' },
  { id: 'missing_facility', label: 'Missing welfare service or facility record' },
]);

export const MASKED_REF_PATTERN = /^[A-Z]{2,4}-[A-Z0-9]{2,6}-\*{2,4}[A-Z0-9]{2,4}$/;
export const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_PATTERN.test(value.trim())) return false;
  const parsed = new Date(`${value.trim()}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return false;
  return parsed.toISOString().slice(0, 10) === value.trim();
}

export function isValidMaskedRef(value) {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim().toUpperCase();
  if (!trimmed) return true;
  return MASKED_REF_PATTERN.test(trimmed);
}

/**
 * Validates a citizen community observation draft (strictly non-official).
 */
export function validateCommunityReportDraft(draft, { isValidHarbourId } = {}) {
  const errors = {};
  const harbourId = typeof draft?.harbourId === 'string' ? draft.harbourId.trim() : '';
  const category = typeof draft?.category === 'string' ? draft.category.trim() : '';
  const observedDate = typeof draft?.observedDate === 'string' ? draft.observedDate.trim() : '';
  const summary = typeof draft?.summary === 'string' ? draft.summary.trim() : '';
  const maskedRef = typeof draft?.maskedRef === 'string' ? draft.maskedRef.trim().toUpperCase() : '';

  if (!harbourId) {
    errors.harbourId = 'Select a reference harbour or fallback entry.';
  } else if (typeof isValidHarbourId === 'function' && !isValidHarbourId(harbourId)) {
    errors.harbourId = 'Selected harbour reference is not recognized.';
  }

  if (!COMMUNITY_CATEGORIES.some((item) => item.id === category)) {
    errors.category = 'Choose an observation category.';
  }

  if (!isValidIsoDate(observedDate)) {
    errors.observedDate = 'Enter a valid observation date (YYYY-MM-DD).';
  }

  if (summary.length < 15) {
    errors.summary = 'Provide at least 15 characters describing the harbour observation.';
  } else if (summary.length > 600) {
    errors.summary = 'Keep the observation under 600 characters.';
  }

  if (maskedRef && !isValidMaskedRef(maskedRef)) {
    errors.maskedRef = 'Use a masked reference like MH-HDK-***42 (never a full boat or ID number).';
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

/**
 * Validates a source correction draft submitted to local stewardship storage.
 */
export function validateCorrectionDraft(draft, { isValidSourceId, isAllowlistedUrl } = {}) {
  const errors = {};
  const sourceId = typeof draft?.sourceId === 'string' ? draft.sourceId.trim() : '';
  const issueType = typeof draft?.issueType === 'string' ? draft.issueType.trim() : '';
  const evidenceUrl = typeof draft?.evidenceUrl === 'string' ? draft.evidenceUrl.trim() : '';
  const description = typeof draft?.description === 'string' ? draft.description.trim() : '';

  if (!sourceId) {
    errors.sourceId = 'Choose an official source record to flag.';
  } else if (typeof isValidSourceId === 'function' && !isValidSourceId(sourceId)) {
    errors.sourceId = 'Selected source record is not in the catalogue.';
  }

  if (!CORRECTION_ISSUE_TYPES.some((item) => item.id === issueType)) {
    errors.issueType = 'Select the type of discrepancy or outdated record.';
  }

  if (!evidenceUrl) {
    errors.evidenceUrl = 'Enter an official HTTPS .gov.in or .nic.in reference URL.';
  } else if (typeof isAllowlistedUrl === 'function' && !isAllowlistedUrl(evidenceUrl)) {
    errors.evidenceUrl = 'Only HTTPS URLs on allowlisted .gov.in or .nic.in domains are accepted.';
  }

  if (description.length < 20) {
    errors.description = 'Describe what needs review in at least 20 characters.';
  } else if (description.length > 600) {
    errors.description = 'Keep the correction note under 600 characters.';
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

/**
 * Validates a local planner reminder / desk-visit note (zero PII).
 */
export function validatePlanNoteDraft(draft) {
  const errors = {};
  const plannedDate = typeof draft?.plannedDate === 'string' ? draft.plannedDate.trim() : '';
  const maskedToken = typeof draft?.maskedToken === 'string' ? draft.maskedToken.trim().toUpperCase() : '';
  const note = typeof draft?.note === 'string' ? draft.note.trim() : '';

  if (plannedDate && !isValidIsoDate(plannedDate)) {
    errors.plannedDate = 'Enter a valid date (YYYY-MM-DD) or leave blank.';
  }

  if (maskedToken && !isValidMaskedRef(maskedToken)) {
    errors.maskedToken = 'Use a masked reference like TN-FHD-***18 (avoid real token or boat IDs).';
  }

  if (note.length < 8) {
    errors.note = 'Add a brief reminder note (at least 8 characters).';
  } else if (note.length > 400) {
    errors.note = 'Keep the reminder note under 400 characters.';
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

/**
 * Validates a catalog source entry for structural integrity and provenance clarity.
 */
export function validateSourceRecord(source, { isAllowlistedUrl } = {}) {
  const issues = [];
  if (!source || typeof source !== 'object') return ['Source entry must be an object.'];
  if (!source.id) issues.push('Missing source id.');
  if (!source.title) issues.push(`Source ${source.id || 'unknown'} missing title.`);
  if (!source.authority) issues.push(`Source ${source.id || 'unknown'} missing authority.`);
  if (source.url) {
    if (typeof isAllowlistedUrl === 'function' && !isAllowlistedUrl(source.url)) {
      issues.push(`Source ${source.id} URL is not on an allowlisted HTTPS .gov.in/.nic.in host.`);
    }
  } else if (source.declaredStatus !== FRESHNESS_STATUS.UNAVAILABLE) {
    issues.push(`Source ${source.id} has no URL and is not marked unavailable.`);
  }
  if (source.lastVerifiedDate && !isValidIsoDate(source.lastVerifiedDate)) {
    issues.push(`Source ${source.id} has invalid lastVerifiedDate.`);
  }
  return issues;
}
