/**
 * @file schema.js
 * @description Enums, constants, freshness thresholds, and strict validators
 * for the Land Records Mutation and Revenue Appeal Workflow (#7275).
 */

export const SCHEMA_VERSION = '1.0.0';
export const DEFAULT_REFERENCE_DATE = '2026-12-29';

export const FRESHNESS_THRESHOLDS = Object.freeze({
  verifiedMaxDays: 90,
  agingMaxDays: 180,
  staleMaxDays: 365,
});

export const MAX_DRAFT_NOTES = 40;
export const MAX_NOTE_LENGTH = 800;

export const STATE_IDS = Object.freeze([
  'UP',
  'MH',
  'KA',
  'TN',
  'MP',
  'RJ',
  'GJ',
  'OTHER',
]);

export const MUTATION_TRIGGERS = Object.freeze([
  'inheritance',
  'sale',
  'partition',
  'will_or_decree',
]);

export const CASE_POSTURES = Object.freeze([
  'undisputed',
  'objection_raised',
  'notice_not_served',
  'title_or_will_disputed',
]);

export const WORKFLOW_STAGES = Object.freeze([
  {
    id: 'overview',
    label: '1. Setup & Scope',
    shortLabel: 'Setup',
    description: 'Select state, transfer trigger, and dispute posture; review mutation vs. title boundaries.',
  },
  {
    id: 'records',
    label: '2. Records & Hierarchy',
    shortLabel: 'Records',
    description: 'Review state-specific terminology, official record retrieval links, and revenue authorities.',
  },
  {
    id: 'documents',
    label: '3. Document Dependencies',
    shortLabel: 'Documents',
    description: 'Check prerequisite documents, dependency blockers, and verified fee disclosures.',
  },
  {
    id: 'objection',
    label: '4. Objection & Timeline',
    shortLabel: 'Timeline',
    description: 'Inspect notice/objection periods, illustrative dates (only where verified), and checkpoints.',
  },
  {
    id: 'hearing',
    label: '5. Hearing Prep',
    shortLabel: 'Hearing',
    description: 'Prepare plain-language factual points and verify procedural readiness before appearing.',
  },
  {
    id: 'appeals',
    label: '6. Appeals & Title Route',
    shortLabel: 'Appeals',
    description: 'Explore statutory appeal/revision forums and when civil-court title adjudication applies.',
  },
  {
    id: 'notes',
    label: '7. Local Notes & Export',
    shortLabel: 'Notes',
    description: 'Keep private, auto-redacted notes in this browser and export safe TXT/JSON/CSV checklists.',
  },
]);

export const DATA_STATUSES = Object.freeze([
  'verified',
  'aging',
  'stale',
  'expired',
  'missing',
  'conflicting',
  'unavailable',
]);

export const DATA_STATUS_META = Object.freeze({
  verified: {
    label: 'Verified',
    symbol: '✓',
    tone: 'ok',
    description: 'Linked to an allowlisted official HTTPS source verified within 90 days.',
  },
  aging: {
    label: 'Aging (re-check soon)',
    symbol: '◷',
    tone: 'warn',
    description: 'Last verified 91–180 days ago. Confirm current rules on the official portal.',
  },
  stale: {
    label: 'Stale',
    symbol: '!',
    tone: 'warn',
    description: 'Last verified 181–365 days ago. Do not rely on this figure without re-verifying.',
  },
  expired: {
    label: 'Expired',
    symbol: '✕',
    tone: 'danger',
    description: 'Last verified more than 365 days ago. Treat as outdated until refreshed.',
  },
  missing: {
    label: 'Missing / Not Published',
    symbol: '∅',
    tone: 'neutral',
    description: 'No single verified official value is stored. Do not assume a default value.',
  },
  conflicting: {
    label: 'Conflicting Disclosures',
    symbol: '⇄',
    tone: 'danger',
    description: 'Official rules or district circulars differ or verification date is inconsistent.',
  },
  unavailable: {
    label: 'Unavailable',
    symbol: '⊘',
    tone: 'neutral',
    description: 'Not available for the selected jurisdiction or portal endpoint is unverified.',
  },
});

export const CHECKPOINT_STATUSES = Object.freeze([
  'not_started',
  'in_progress',
  'waiting_notice',
  'blocked_missing_doc',
  'done_externally',
]);

export const CHECKPOINT_STATUS_LABELS = Object.freeze({
  not_started: 'Not started',
  in_progress: 'In progress',
  waiting_notice: 'Waiting on notice / order',
  blocked_missing_doc: 'Blocked — missing prerequisite',
  done_externally: 'Completed externally',
});

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Strictly validates an ISO calendar date string (`YYYY-MM-DD`).
 * Rejects impossible calendar dates such as `2026-02-30` or `2026-13-01`.
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value.trim())) return false;
  const [y, m, d] = value.trim().split('-').map(Number);
  if (y < 1970 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

/**
 * Returns whole UTC calendar days between two valid ISO dates (`later - earlier`).
 * Returns `null` if either date is invalid.
 */
export function daysBetweenIso(earlier, later) {
  if (!isValidIsoDate(earlier) || !isValidIsoDate(later)) return null;
  const [y1, m1, d1] = earlier.trim().split('-').map(Number);
  const [y2, m2, d2] = later.trim().split('-').map(Number);
  const t1 = Date.UTC(y1, m1 - 1, d1);
  const t2 = Date.UTC(y2, m2 - 1, d2);
  return Math.round((t2 - t1) / 86_400_000);
}

/**
 * Adds a positive/negative integer number of UTC days to a valid ISO date.
 * Returns `''` if the base date or delta is invalid.
 */
export function addDaysIso(baseIso, deltaDays) {
  if (!isValidIsoDate(baseIso) || !Number.isFinite(deltaDays)) return '';
  const [y, m, d] = baseIso.trim().split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + Math.trunc(deltaDays)));
  if (Number.isNaN(dt.getTime())) return '';
  return dt.toISOString().slice(0, 10);
}

/**
 * Validates that a draft note entry matches expected structural bounds.
 */
export function validateNoteInput(raw = {}) {
  const errors = {};
  const title = typeof raw.title === 'string' ? raw.title.trim() : '';
  const body = typeof raw.body === 'string' ? raw.body.trim() : '';
  const stageId = typeof raw.stageId === 'string' ? raw.stageId : 'overview';
  const noteDate = typeof raw.noteDate === 'string' ? raw.noteDate.trim() : '';

  if (!title) {
    errors.title = 'Enter a short non-personal label for this note (for example, "Check certified RoR copy").';
  } else if (title.length < 3) {
    errors.title = 'Use at least 3 characters for the note label.';
  } else if (title.length > 100) {
    errors.title = 'Keep the note label under 100 characters.';
  }

  if (!body) {
    errors.body = 'Enter a factual preparation note before saving.';
  } else if (body.length > MAX_NOTE_LENGTH) {
    errors.body = `Keep each note within ${MAX_NOTE_LENGTH} characters.`;
  }

  if (!WORKFLOW_STAGES.some((stage) => stage.id === stageId)) {
    errors.stageId = 'Select a valid workflow stage.';
  }

  if (noteDate && !isValidIsoDate(noteDate)) {
    errors.noteDate = 'Use a valid YYYY-MM-DD calendar date (or leave blank).';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Validates the optional anchor date for illustrative timeline calculations.
 */
export function validateAnchorDate(value) {
  if (!value || !String(value).trim()) {
    return { valid: true, error: '', date: '' };
  }
  const trimmed = String(value).trim();
  if (!isValidIsoDate(trimmed)) {
    return {
      valid: false,
      error: 'Enter a valid calendar date in YYYY-MM-DD format (for example, 2026-12-20).',
      date: '',
    };
  }
  return { valid: true, error: '', date: trimmed };
}
