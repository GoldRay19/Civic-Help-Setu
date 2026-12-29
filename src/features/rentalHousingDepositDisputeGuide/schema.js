/**
 * @file schema.js
 * @description Strict validation schemas and date helpers for the Rental Housing
 * Deposit Dispute and Tenant Grievance Guide (#7312).
 */

export const DEFAULT_REFERENCE_DATE = '2026-12-29';
export const STALE_AFTER_DAYS = 180;
export const MAX_DEDUCTION_ITEMS = 40;
export const MAX_FOLLOW_UP_ENTRIES = 50;
export const MAX_CURRENCY_AMOUNT = 100000000; // ₹10 crore sanity ceiling to prevent overflow/garbage input

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Validates that a string is a real Gregorian ISO calendar date (YYYY-MM-DD).
 * Rejects impossible dates such as 2026-02-30 or 2026-13-01.
 *
 * @param {unknown} value
 * @returns {boolean}
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value)) return false;
  const [yStr, mStr, dStr] = value.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  const day = Number(dStr);
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return false;
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) return false;
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

/**
 * Computes whole days elapsed from startIso to endIso. Returns null if either is invalid.
 *
 * @param {string} startIso
 * @param {string} endIso
 * @returns {number|null}
 */
export function daysBetweenIso(startIso, endIso) {
  if (!isValidIsoDate(startIso) || !isValidIsoDate(endIso)) return null;
  const [sy, sm, sd] = startIso.split('-').map(Number);
  const [ey, em, ed] = endIso.split('-').map(Number);
  const startMs = Date.UTC(sy, sm - 1, sd);
  const endMs = Date.UTC(ey, em - 1, ed);
  return Math.floor((endMs - startMs) / 86400000);
}

/**
 * Parses a non-negative currency number. Returns null for empty, NaN, negative, or out-of-range inputs.
 *
 * @param {unknown} value
 * @param {{ allowZero?: boolean }} [options]
 * @returns {number|null}
 */
export function parseCurrencyAmount(value, { allowZero = true } = {}) {
  if (value === null || value === undefined || value === '') return null;
  const cleaned = typeof value === 'string' ? value.replace(/,/g, '').trim() : value;
  if (cleaned === '') return null;
  const num = Number(cleaned);
  if (!Number.isFinite(num)) return null;
  if (num < 0 || (!allowZero && num === 0)) return null;
  if (num > MAX_CURRENCY_AMOUNT) return null;
  return Math.round(num * 100) / 100;
}

export const ALLOWED_DATA_KINDS = Object.freeze([
  'official_reference',
  'illustrative_edge_case',
]);

export const ALLOWED_DATA_STATUSES = Object.freeze([
  'verified',
  'stale',
  'conflicting',
  'expired',
  'superseded',
  'unavailable',
  'missing',
]);

export const ALLOWED_PREMISES_TYPES = Object.freeze(['residential', 'commercial']);

export const ALLOWED_AGREEMENT_STATUSES = Object.freeze([
  'registered_written',
  'unregistered_written',
  'oral_or_missing',
  'leave_and_licence',
]);

export const ALLOWED_DISPUTE_TYPES = Object.freeze([
  'deposit_withheld',
  'excessive_deduction',
  'utility_maintenance_hold',
  'notice_period_dispute',
  'receipt_refusal',
  'essential_services_or_lockout',
]);

export const ALLOWED_DEDUCTION_CATEGORIES = Object.freeze([
  'normal_wear_and_tear',
  'painting_cleaning',
  'damage_with_proof',
  'damage_without_proof',
  'unpaid_rent_or_notice',
  'utility_or_society_dues',
  'other_unexplained',
]);

export const ALLOWED_FOLLOW_UP_STAGES = Object.freeze([
  'evidence_gathered',
  'written_demand_sent',
  'reply_received',
  'mediation_dlsa_requested',
  'rent_authority_filed',
  'hearing_or_settlement_pending',
  'resolved_or_closed',
]);

/**
 * Validates an official source catalog record.
 *
 * @param {unknown} source
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validateOfficialSource(source) {
  const errors = [];
  if (!source || typeof source !== 'object') {
    return { valid: false, errors: ['Source must be an object.'] };
  }
  if (!source.id || typeof source.id !== 'string') errors.push('Missing source id.');
  if (!source.title || typeof source.title !== 'string') errors.push('Missing source title.');
  if (!source.authority || typeof source.authority !== 'string') errors.push('Missing authority.');
  if (!source.jurisdiction || typeof source.jurisdiction !== 'string') {
    errors.push('Missing jurisdiction.');
  }
  if (!ALLOWED_DATA_KINDS.includes(source.dataKind)) {
    errors.push(`Invalid dataKind: ${String(source.dataKind)}.`);
  }
  if (!ALLOWED_DATA_STATUSES.includes(source.dataStatus)) {
    errors.push(`Invalid dataStatus: ${String(source.dataStatus)}.`);
  }
  if (source.lastVerifiedDate && !isValidIsoDate(source.lastVerifiedDate)) {
    errors.push(`Invalid lastVerifiedDate: ${String(source.lastVerifiedDate)}.`);
  }
  if (source.url && (typeof source.url !== 'string' || !/^https:\/\//i.test(source.url))) {
    errors.push('Source URL must use https:// when provided.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates a deposit deduction ledger item.
 *
 * @param {unknown} item
 * @returns {{ valid: boolean, errors: Record<string, string>, normalized: object|null }}
 */
export function validateDeductionItem(item) {
  const errors = {};
  if (!item || typeof item !== 'object') {
    return { valid: false, errors: { form: 'Deduction entry must be an object.' }, normalized: null };
  }

  const label = typeof item.label === 'string' ? item.label.trim() : '';
  if (label.length < 2) {
    errors.label = 'Enter a short description (at least 2 characters, no personal identifiers).';
  } else if (label.length > 140) {
    errors.label = 'Keep the description under 140 characters.';
  }

  const amount = parseCurrencyAmount(item.amount, { allowZero: false });
  if (amount === null) {
    errors.amount = 'Enter a valid amount greater than 0 and up to ₹10,00,00,000.';
  }

  const category = ALLOWED_DEDUCTION_CATEGORIES.includes(item.category)
    ? item.category
    : null;
  if (!category) {
    errors.category = 'Select a valid deduction category.';
  }

  const tenantStatus = ['disputed', 'accepted', 'needs_proof'].includes(item.tenantStatus)
    ? item.tenantStatus
    : 'disputed';

  const hasWrittenInvoice = Boolean(item.hasWrittenInvoice);
  const hasBeforeAfterPhoto = Boolean(item.hasBeforeAfterPhoto);

  if (item.claimDate && !isValidIsoDate(item.claimDate)) {
    errors.claimDate = 'Use a valid calendar date (YYYY-MM-DD) or leave blank.';
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors, normalized: null };
  }

  return {
    valid: true,
    errors: {},
    normalized: {
      id: typeof item.id === 'string' && item.id.trim() ? item.id.trim() : '',
      label,
      amount,
      category,
      tenantStatus,
      hasWrittenInvoice,
      hasBeforeAfterPhoto,
      claimDate: item.claimDate || '',
      note: typeof item.note === 'string' ? item.note.trim().slice(0, 300) : '',
    },
  };
}

/**
 * Validates a local follow-up / mediation tracker entry.
 *
 * @param {unknown} entry
 * @returns {{ valid: boolean, errors: Record<string, string>, normalized: object|null }}
 */
export function validateFollowUpEntry(entry) {
  const errors = {};
  if (!entry || typeof entry !== 'object') {
    return { valid: false, errors: { form: 'Follow-up entry must be an object.' }, normalized: null };
  }

  const title = typeof entry.title === 'string' ? entry.title.trim() : '';
  if (title.length < 3) {
    errors.title = 'Enter a brief milestone title (at least 3 characters).';
  } else if (title.length > 140) {
    errors.title = 'Keep the milestone title under 140 characters.';
  }

  if (!isValidIsoDate(entry.date)) {
    errors.date = 'Enter a valid date (YYYY-MM-DD).';
  }

  if (!ALLOWED_FOLLOW_UP_STAGES.includes(entry.stage)) {
    errors.stage = 'Select a valid grievance or mediation stage.';
  }

  const forum = typeof entry.forum === 'string' ? entry.forum.trim().slice(0, 120) : '';
  const notes = typeof entry.notes === 'string' ? entry.notes.trim().slice(0, 400) : '';

  if (entry.nextCheckDate && !isValidIsoDate(entry.nextCheckDate)) {
    errors.nextCheckDate = 'Next follow-up date must be a valid YYYY-MM-DD date or blank.';
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors, normalized: null };
  }

  return {
    valid: true,
    errors: {},
    normalized: {
      id: typeof entry.id === 'string' && entry.id.trim() ? entry.id.trim() : '',
      title,
      date: entry.date,
      stage: entry.stage,
      forum,
      notes,
      nextCheckDate: entry.nextCheckDate || '',
    },
  };
}

/**
 * Validates a source-correction / missing-rule report draft.
 *
 * @param {unknown} draft
 * @returns {{ valid: boolean, errors: Record<string, string>, normalized: object|null }}
 */
export function validateCorrectionDraft(draft) {
  const errors = {};
  if (!draft || typeof draft !== 'object') {
    return { valid: false, errors: { form: 'Correction draft must be an object.' }, normalized: null };
  }

  const issueType = ['missing', 'outdated', 'conflicting', 'broken_link', 'wrong_jurisdiction'].includes(
    draft.issueType
  )
    ? draft.issueType
    : null;
  if (!issueType) {
    errors.issueType = 'Select the type of gap or inaccuracy.';
  }

  const summary = typeof draft.summary === 'string' ? draft.summary.trim() : '';
  if (summary.length < 10) {
    errors.summary = 'Describe the issue in at least 10 characters (no personal data).';
  } else if (summary.length > 600) {
    errors.summary = 'Keep the summary under 600 characters.';
  }

  const officialUrl = typeof draft.officialUrl === 'string' ? draft.officialUrl.trim() : '';
  if (officialUrl && !/^https:\/\//i.test(officialUrl)) {
    errors.officialUrl = 'Provide an official https:// link or leave this field blank.';
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors, normalized: null };
  }

  return {
    valid: true,
    errors: {},
    normalized: {
      sourceId: typeof draft.sourceId === 'string' ? draft.sourceId.trim().slice(0, 80) : '',
      jurisdiction:
        typeof draft.jurisdiction === 'string' ? draft.jurisdiction.trim().slice(0, 80) : '',
      issueType,
      summary,
      officialUrl,
    },
  };
}
