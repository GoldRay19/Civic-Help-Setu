/**
 * Schema validators for official sources, emergency control-room contact
 * records, change logs, and local reviewer workflow submissions (#8049).
 */

import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

export const ALLOWED_OFFICE_LEVELS = ['national', 'state', 'district'];

export const ALLOWED_CONTACT_STATUSES = [
  'verified',
  'pending_review',
  'stale',
  'changed',
  'superseded',
  'withdrawn',
  'unavailable_source',
  'duplicate_flagged',
];

export const ALLOWED_CHANNEL_STATUSES = [
  'published',
  'conditional',
  'not_published',
  'unavailable',
];

export const ALLOWED_SOURCE_STATUSES = ['available', 'unavailable'];

export const ALLOWED_DATA_KINDS = ['official_reference', 'illustrative_demo'];

export const ALLOWED_REVIEW_ACTIONS = [
  'confirm_unchanged',
  'number_changed',
  'mark_superseded',
  'withdraw_obsolete',
  'flag_duplicate',
  'source_unavailable',
];

export const ALLOWED_REVIEW_STATES = [
  'pending',
  'approved_local',
  'withdrawn_local',
  'returned',
];

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const CHANNEL_KEYS = ['phone', 'sms', 'web', 'accessible'];

/**
 * Checks whether a value is a valid calendar YYYY-MM-DD date string.
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

/**
 * Validates one official government/statutory source entry.
 */
export function validateOfficialSource(source) {
  const errors = [];
  if (!source || typeof source !== 'object') {
    return { valid: false, errors: ['Source must be an object.'] };
  }
  if (!source.id || typeof source.id !== 'string') errors.push('Missing source id.');
  if (!source.title || typeof source.title !== 'string') errors.push('Missing source title.');
  if (!safeHttpUrl(source.url)) {
    errors.push(`Invalid or unsafe URL for source ${source.id || '(unknown)'}.`);
  }
  if (!source.jurisdiction || typeof source.jurisdiction !== 'string') {
    errors.push('Missing jurisdiction.');
  }
  if (!source.ownerRole || typeof source.ownerRole !== 'string') {
    errors.push('Missing institutional ownerRole.');
  }
  if (!isValidIsoDate(source.lastVerifiedAt)) {
    errors.push('Invalid lastVerifiedAt ISO date.');
  }
  if (!ALLOWED_SOURCE_STATUSES.includes(source.sourceStatus)) {
    errors.push(`Invalid sourceStatus: ${source.sourceStatus}.`);
  }
  if (!ALLOWED_DATA_KINDS.includes(source.dataKind)) {
    errors.push(`Invalid dataKind: ${source.dataKind}.`);
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates one emergency control-room contact record.
 */
export function validateContactRecord(record, sourceIdSet = null, recordIdSet = null) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Contact record must be an object.'] };
  }
  if (!record.id || typeof record.id !== 'string') errors.push('Missing record id.');
  if (!record.officeKey || typeof record.officeKey !== 'string') {
    errors.push(`Missing officeKey for ${record.id || '(unknown)'}.`);
  }
  if (!record.officeName || typeof record.officeName !== 'string') {
    errors.push(`Missing officeName for ${record.id || '(unknown)'}.`);
  }
  if (!ALLOWED_OFFICE_LEVELS.includes(record.officeLevel)) {
    errors.push(`Invalid officeLevel: ${record.officeLevel}.`);
  }
  if (!record.stateId || !record.jurisdiction) {
    errors.push(`Record ${record.id} must include stateId and jurisdiction.`);
  }
  if (!ALLOWED_CONTACT_STATUSES.includes(record.status)) {
    errors.push(`Invalid contact status: ${record.status}.`);
  }
  if (!ALLOWED_DATA_KINDS.includes(record.dataKind)) {
    errors.push(`Invalid dataKind: ${record.dataKind}.`);
  }
  if (record.lastVerifiedAt && !isValidIsoDate(record.lastVerifiedAt)) {
    errors.push(`Invalid lastVerifiedAt for ${record.id}.`);
  }
  if (record.status === 'verified' && !isValidIsoDate(record.lastVerifiedAt)) {
    errors.push(`Verified record ${record.id} must include a valid lastVerifiedAt date.`);
  }
  if (record.status === 'superseded' && !record.supersededById) {
    errors.push(`Superseded record ${record.id} must link supersededById.`);
  }
  if (
    record.supersededById &&
    record.supersededById === record.id
  ) {
    errors.push(`Record ${record.id} cannot supersede itself.`);
  }
  if (
    record.supersededById &&
    recordIdSet &&
    !recordIdSet.has(record.supersededById)
  ) {
    errors.push(
      `Record ${record.id} references unknown supersededById: ${record.supersededById}.`,
    );
  }
  if (record.withdrawnAt && !isValidIsoDate(record.withdrawnAt)) {
    errors.push(`Invalid withdrawnAt ISO date for ${record.id}.`);
  }
  if (!record.channels || typeof record.channels !== 'object') {
    errors.push(`Record ${record.id} must include channels object.`);
  } else {
    for (const key of CHANNEL_KEYS) {
      const ch = record.channels[key];
      if (!ch || !ALLOWED_CHANNEL_STATUSES.includes(ch.status)) {
        errors.push(`Invalid channel "${key}" status for ${record.id}.`);
      }
      if (ch?.url && !safeHttpUrl(ch.url)) {
        errors.push(`Unsafe channel "${key}" URL for ${record.id}.`);
      }
      if (record.dataKind === 'illustrative_demo' && ch?.allowDial) {
        errors.push(`Illustrative demo record ${record.id} must set allowDial to false.`);
      }
      if (
        (record.status === 'superseded' || record.status === 'withdrawn') &&
        ch?.allowDial
      ) {
        errors.push(`Obsolete record ${record.id} must not allow dialing.`);
      }
    }
  }
  if (!Array.isArray(record.sourceIds) || record.sourceIds.length === 0) {
    errors.push(`Record ${record.id} must reference at least one source.`);
  } else if (sourceIdSet) {
    for (const sid of record.sourceIds) {
      if (!sourceIdSet.has(sid)) {
        errors.push(`Record ${record.id} references unknown source id: ${sid}.`);
      }
    }
  }
  if (record.changeLog !== undefined && !Array.isArray(record.changeLog)) {
    errors.push(`Record ${record.id} changeLog must be an array.`);
  } else if (Array.isArray(record.changeLog)) {
    for (const entry of record.changeLog) {
      if (!entry?.date || !isValidIsoDate(entry.date)) {
        errors.push(`Invalid changeLog date for ${record.id}.`);
      }
    }
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates the local reviewer workflow submission form.
 */
export function validateReviewSubmission(input = {}) {
  const fieldErrors = {};
  const contactId = sanitizePlainText(input.contactId || '', {
    max: 100,
    multiline: false,
  });
  const action = sanitizePlainText(input.action || '', {
    max: 40,
    multiline: false,
  });
  const reviewerRole = sanitizePlainText(input.reviewerRole || '', {
    max: 80,
    multiline: false,
  });
  const observedDate = sanitizePlainText(input.observedDate || '', {
    max: 20,
    multiline: false,
  });
  const sourceUrl = sanitizePlainText(input.sourceUrl || '', {
    max: 500,
    multiline: false,
  });
  const summary = sanitizePlainText(input.summary || '', {
    max: 1000,
    multiline: true,
  });
  const replacementContactId = sanitizePlainText(
    input.replacementContactId || '',
    { max: 100, multiline: false },
  );

  if (!contactId) {
    fieldErrors.contactId = 'Select the control-room contact record to review.';
  }
  if (!ALLOWED_REVIEW_ACTIONS.includes(action)) {
    fieldErrors.action = 'Choose a valid review action.';
  }
  if (!reviewerRole) {
    fieldErrors.reviewerRole =
      'Select an institutional role (never enter personal staff names).';
  }
  if (!isValidIsoDate(observedDate)) {
    fieldErrors.observedDate = 'Enter a valid YYYY-MM-DD verification or notice date.';
  }
  if (sourceUrl && !safeHttpUrl(sourceUrl)) {
    fieldErrors.sourceUrl =
      'Enter a valid http:// or https:// official source URL (or leave blank).';
  }
  if (action === 'mark_superseded' && !replacementContactId) {
    fieldErrors.replacementContactId =
      'Select the replacement contact record when marking an entry as superseded.';
  }
  if (action === 'mark_superseded' && replacementContactId === contactId) {
    fieldErrors.replacementContactId =
      'A contact record cannot supersede itself.';
  }
  if (summary.length < 12) {
    fieldErrors.summary =
      'Describe what was checked, changed, or unavailable in at least 12 characters.';
  }
  if (!input.noTestCallConfirmed) {
    fieldErrors.noTestCallConfirmed =
      'Confirm that you did not test-call any emergency number to perform this check.';
  }
  if (!input.privacyConfirmed) {
    fieldErrors.privacyConfirmed =
      'Confirm that no personal staff names, mobile numbers, emails, or private IDs are included.';
  }

  return {
    valid: Object.keys(fieldErrors).length === 0,
    fieldErrors,
  };
}

/**
 * Validates the complete contact registry dataset (sources + records).
 */
export function validateRegistryDataset({ sources = [], contacts = [] } = {}) {
  const sourceErrors = [];
  const contactErrors = [];
  const sourceIds = new Set();
  const recordIds = new Set(contacts.map((c) => c?.id).filter(Boolean));

  for (const s of sources) {
    const res = validateOfficialSource(s);
    if (!res.valid) sourceErrors.push({ id: s?.id, errors: res.errors });
    if (s?.id) sourceIds.add(s.id);
  }
  for (const c of contacts) {
    const res = validateContactRecord(c, sourceIds, recordIds);
    if (!res.valid) contactErrors.push({ id: c?.id, errors: res.errors });
  }

  return {
    valid: sourceErrors.length === 0 && contactErrors.length === 0,
    sourceErrors,
    contactErrors,
  };
}
