/**
 * @file schema.js
 * @description Domain schemas, freshness thresholds, review states, provenance
 * constants, and validators for the Irrigation Canal Schedule and Water-Release
 * Notice Verification Hub (#7492).
 */

export const SCHEMA_VERSION = '1.0.0';
export const DEFAULT_REFERENCE_DATE = '2026-12-29';

export const FRESHNESS_THRESHOLDS = Object.freeze({
  agingDays: 14,
  staleDays: 30,
  expiryGraceDays: 7,
});

export const NOTICE_TYPES = Object.freeze([
  { id: 'all', label: 'All Notice Types' },
  { id: 'release_order', label: 'Reservoir Water-Release Order' },
  { id: 'rotation_schedule', label: 'Canal Rotation / Warabandi Schedule' },
  { id: 'closure_maintenance', label: 'Closure / Desilting / Maintenance Notice' },
  { id: 'curtailment_amendment', label: 'Emergency Curtailment / Revision' },
  { id: 'tail_end_advisory', label: 'Tail-End Reach Delivery Advisory' },
]);

export const SEASON_OPTIONS = Object.freeze([
  { id: 'all', label: 'All Seasons' },
  { id: 'rabi', label: 'Rabi (Oct–Mar)' },
  { id: 'kharif', label: 'Kharif (Jun–Oct)' },
  { id: 'summer', label: 'Summer / Hot Weather (Mar–Jun)' },
  { id: 'perennial', label: 'Perennial / Maintenance' },
]);

export const USER_ROLES = Object.freeze([
  {
    id: 'farmer',
    label: 'Irrigator / Farmer (Head–Mid Reach)',
    focus: 'Verify active release windows, scheduled discharge dates, and closure advisories before sowing or watering.',
  },
  {
    id: 'tail_end_user',
    label: 'Tail-End Water User',
    focus: 'Check reach-level delivery caveats, amendment chains, and missing or conflicting release notices.',
  },
  {
    id: 'wua_rep',
    label: 'Water Users Association (WUA) Volunteer',
    focus: 'Cross-check notice provenance, freshness, superseding orders, and authority escalation routes.',
  },
  {
    id: 'extension_worker',
    label: 'Field / Rural Paralegal Helper',
    focus: 'Assemble printable, provenance-backed verification packets without collecting citizen personal data.',
  },
]);

export const VERIFICATION_STATES = Object.freeze({
  verified_current: Object.freeze({
    id: 'verified_current',
    label: 'Verified · Current',
    symbol: '✓',
    tone: 'ok',
    isConfirmedFact: true,
    description: 'Anchored to a recently checked official HTTPS notice with no active conflicts.',
  }),
  aging_review_due: Object.freeze({
    id: 'aging_review_due',
    label: 'Aging · Re-check Due',
    symbol: '◷',
    tone: 'warn',
    isConfirmedFact: false,
    description: 'Official source exists but has not been re-verified within the active freshness window.',
  }),
  stale_needs_reverification: Object.freeze({
    id: 'stale_needs_reverification',
    label: 'Stale · Unconfirmed',
    symbol: '⚠',
    tone: 'danger',
    isConfirmedFact: false,
    description: 'Past the freshness threshold. Confirm directly with the irrigation division before relying on dates.',
  }),
  conflicting_notices: Object.freeze({
    id: 'conflicting_notices',
    label: 'Conflict · Hold Reliance',
    symbol: '⇄',
    tone: 'danger',
    isConfirmedFact: false,
    description: 'Two or more official references disagree on discharge, closure, or rotation dates.',
  }),
  superseded: Object.freeze({
    id: 'superseded',
    label: 'Superseded by Newer Notice',
    symbol: '↪',
    tone: 'muted',
    isConfirmedFact: false,
    description: 'Retained for audit traceability only; follow the linked superseding notice instead.',
  }),
  unavailable_record: Object.freeze({
    id: 'unavailable_record',
    label: 'Unavailable / Missing Record',
    symbol: '?',
    tone: 'muted',
    isConfirmedFact: false,
    description: 'Official schedule or circular could not be retrieved or verified; do not assume a release.',
  }),
  unverified_community_report: Object.freeze({
    id: 'unverified_community_report',
    label: 'Community Report (Unverified)',
    symbol: '◇',
    tone: 'community',
    isConfirmedFact: false,
    description: 'Citizen-submitted field observation kept strictly separate from official notices.',
  }),
});

export const PROVENANCE_TYPES = Object.freeze({
  official_portal: 'Official Government Portal',
  official_circular_ref: 'Official Circular Reference (Unfetched)',
  derived_check: 'Derived Verification Check (Not Official Fact)',
  community_unverified: 'Unverified Community Observation',
});

export const BINDING_SCOPES = Object.freeze({
  statutory_order: 'Statutory / Departmental Order',
  operational_schedule: 'Operational Schedule Notice',
  advisory_note: 'Advisory / Informational Note',
  unavailable_unknown: 'Binding Scope Unknown (Record Unavailable)',
  unverified_submission: 'Not Binding (Community Submission)',
});

export const SOURCE_HEALTH_STATUSES = Object.freeze([
  'verified_current',
  'aging_review_due',
  'stale_needs_reverification',
  'conflicting_notices',
  'superseded',
  'unavailable_record',
]);

export const COMMUNITY_REPORT_CATEGORIES = Object.freeze([
  { id: 'water_not_reached', label: 'Water did not reach reach/outlet during posted window' },
  { id: 'gate_timing_change', label: 'Observed gate opening/closing timing differed' },
  { id: 'canal_blockage_breach', label: 'Suspected silt blockage, leak, or maintenance need' },
  { id: 'notice_board_mismatch', label: 'Local board notice differs from portal notice' },
  { id: 'other_field_observation', label: 'Other field observation (non-official)' },
]);

export const CORRECTION_ISSUE_TYPES = Object.freeze([
  { id: 'broken_official_link', label: 'Broken or redirected official link' },
  { id: 'newer_notice_published', label: 'Newer superseding notice exists on portal' },
  { id: 'date_or_discharge_mismatch', label: 'Notice dates or discharge values do not match PDF' },
  { id: 'authority_office_updated', label: 'Responsible division/sub-division office changed' },
  { id: 'jurisdiction_rule_gap', label: 'State/jurisdiction rule summary needs update' },
]);

export const REACH_POSITIONS = Object.freeze([
  { id: 'all', label: 'All Reaches' },
  { id: 'head', label: 'Head Reach' },
  { id: 'middle', label: 'Middle Reach' },
  { id: 'tail', label: 'Tail Reach' },
]);

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value.trim())) {
    return false;
  }
  const trimmed = value.trim();
  const [year, month, day] = trimmed.split('-').map(Number);
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

export function diffDaysUtc(fromIsoDate, toIsoDate) {
  if (!isValidIsoDate(fromIsoDate) || !isValidIsoDate(toIsoDate)) {
    return null;
  }
  const [fy, fm, fd] = fromIsoDate.split('-').map(Number);
  const [ty, tm, td] = toIsoDate.split('-').map(Number);
  const fromMs = Date.UTC(fy, fm - 1, fd);
  const toMs = Date.UTC(ty, tm - 1, td);
  return Math.floor((toMs - fromMs) / 86400000);
}

export function validateNoticeDraft(draft, isAllowlistedUrl) {
  const errors = [];
  if (!draft || typeof draft !== 'object') {
    return { valid: false, errors: ['Submission data is missing.'] };
  }
  if (!draft.canalSystemId || typeof draft.canalSystemId !== 'string') {
    errors.push('Select the canal system or state jurisdiction.');
  }
  if (!draft.issueType || !CORRECTION_ISSUE_TYPES.some((t) => t.id === draft.issueType)) {
    errors.push('Select a valid correction issue type.');
  }
  const summary = typeof draft.summary === 'string' ? draft.summary.trim() : '';
  if (summary.length < 10) {
    errors.push('Describe the discrepancy or update in at least 10 characters.');
  }
  if (summary.length > 400) {
    errors.push('Keep the summary under 400 characters.');
  }
  const refUrl = typeof draft.officialUrl === 'string' ? draft.officialUrl.trim() : '';
  if (refUrl && typeof isAllowlistedUrl === 'function' && !isAllowlistedUrl(refUrl)) {
    errors.push('Only official HTTPS .gov.in / .nic.in portal URLs are accepted.');
  }
  const refDate = typeof draft.noticeDate === 'string' ? draft.noticeDate.trim() : '';
  if (refDate && !isValidIsoDate(refDate)) {
    errors.push('Notice date must use YYYY-MM-DD format.');
  }
  return { valid: errors.length === 0, errors };
}

export function validateCommunityObservationDraft(draft) {
  const errors = [];
  if (!draft || typeof draft !== 'object') {
    return { valid: false, errors: ['Observation data is missing.'] };
  }
  if (!draft.canalSystemId || typeof draft.canalSystemId !== 'string') {
    errors.push('Select a canal system (or "Other / Unlisted").');
  }
  if (
    !draft.category ||
    !COMMUNITY_REPORT_CATEGORIES.some((c) => c.id === draft.category)
  ) {
    errors.push('Select an observation category.');
  }
  const observedDate = typeof draft.observedDate === 'string' ? draft.observedDate.trim() : '';
  if (!observedDate || !isValidIsoDate(observedDate)) {
    errors.push('Observed date is required in YYYY-MM-DD format.');
  }
  const reach = typeof draft.reach === 'string' ? draft.reach : '';
  if (!['head', 'middle', 'tail', 'unknown'].includes(reach)) {
    errors.push('Select the canal reach position.');
  }
  const note = typeof draft.note === 'string' ? draft.note.trim() : '';
  if (note.length < 10) {
    errors.push('Enter a brief, neutral field observation (at least 10 characters).');
  }
  if (note.length > 350) {
    errors.push('Keep the observation under 350 characters (avoid personal details).');
  }
  return { valid: errors.length === 0, errors };
}

export function validateVerificationNoteDraft(draft) {
  const errors = [];
  const text = typeof draft?.note === 'string' ? draft.note.trim() : '';
  if (text.length < 5) {
    errors.push('Enter at least 5 characters for your personal verification reminder.');
  }
  if (text.length > 260) {
    errors.push('Keep verification reminders under 260 characters.');
  }
  return { valid: errors.length === 0, errors };
}
