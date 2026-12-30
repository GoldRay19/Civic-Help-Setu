/**
 * Schema validators for official sources, emergency help desk records,
 * language/interpretation entries, and local correction drafts (#8045).
 */

import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

export const ALLOWED_STATUSES = [
  'verified',
  'unconfirmed',
  'stale',
  'conflicting',
  'incomplete',
  'unavailable',
];

export const ALLOWED_INTERPRETATION_STATES = [
  'confirmed',
  'unconfirmed',
  'relay_only',
  'not_published',
  'unavailable',
];

export const ALLOWED_CHANNEL_TYPES = [
  'voice',
  'sms',
  'mobile_app',
  'web_portal',
  'email',
  'video_relay',
  'walk_in',
];

export const ALLOWED_DATA_KINDS = ['official_reference', 'illustrative_demo'];

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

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
  if (!isValidIsoDate(source.lastVerifiedAt)) {
    errors.push('Invalid lastVerifiedAt ISO date.');
  }
  if (!ALLOWED_DATA_KINDS.includes(source.dataKind)) {
    errors.push('Invalid dataKind.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates one emergency control room or help desk record.
 */
export function validateDeskRecord(desk, sourceIdSet = null, languageCodeSet = null) {
  const errors = [];
  if (!desk || typeof desk !== 'object') {
    return { valid: false, errors: ['Desk must be an object.'] };
  }
  if (!desk.id || typeof desk.id !== 'string') errors.push('Missing desk id.');
  if (!desk.name || typeof desk.name !== 'string') errors.push('Missing desk name.');
  if (!desk.jurisdiction || typeof desk.jurisdiction !== 'string') {
    errors.push('Missing jurisdiction.');
  }
  if (!ALLOWED_STATUSES.includes(desk.status)) {
    errors.push(`Invalid desk status: ${desk.status}.`);
  }
  if (!ALLOWED_DATA_KINDS.includes(desk.dataKind)) {
    errors.push(`Invalid desk dataKind: ${desk.dataKind}.`);
  }
  if (desk.lastVerifiedAt && !isValidIsoDate(desk.lastVerifiedAt)) {
    errors.push(`Invalid lastVerifiedAt for ${desk.id}.`);
  }
  if (desk.status === 'verified' && !isValidIsoDate(desk.lastVerifiedAt)) {
    errors.push(`Verified desk ${desk.id} must have a valid lastVerifiedAt date.`);
  }
  if (!ALLOWED_INTERPRETATION_STATES.includes(desk.interpretationStatus)) {
    errors.push(`Invalid interpretationStatus for ${desk.id}: ${desk.interpretationStatus}.`);
  }
  if (!Array.isArray(desk.channels) || desk.channels.length === 0) {
    errors.push(`Desk ${desk.id} must define at least one channel.`);
  } else {
    for (const ch of desk.channels) {
      if (!ALLOWED_CHANNEL_TYPES.includes(ch?.type)) {
        errors.push(`Desk ${desk.id} has invalid channel type: ${ch?.type}.`);
      }
      if (!ch?.value || typeof ch.value !== 'string') {
        errors.push(`Desk ${desk.id} channel ${ch?.type} missing value/description.`);
      }
    }
  }
  if (!Array.isArray(desk.languages) || desk.languages.length === 0) {
    errors.push(`Desk ${desk.id} must list at least one language entry (or explicit unknown entry).`);
  } else {
    for (const lang of desk.languages) {
      if (!lang?.code || typeof lang.code !== 'string') {
        errors.push(`Desk ${desk.id} has language entry missing code.`);
      } else if (languageCodeSet && !languageCodeSet.has(lang.code)) {
        errors.push(`Desk ${desk.id} references unknown language code: ${lang.code}.`);
      }
      if (!ALLOWED_INTERPRETATION_STATES.includes(lang?.confirmation)) {
        errors.push(`Desk ${desk.id} language ${lang?.code} has invalid confirmation: ${lang?.confirmation}.`);
      }
    }
  }
  if (desk.status === 'conflicting') {
    if (!Array.isArray(desk.contactVariants) || desk.contactVariants.length < 2) {
      errors.push(`Conflicting desk ${desk.id} must record at least two contactVariants.`);
    }
  }
  if (!Array.isArray(desk.sourceIds) || desk.sourceIds.length === 0) {
    errors.push(`Desk ${desk.id} must reference at least one official source.`);
  } else if (sourceIdSet) {
    for (const sid of desk.sourceIds) {
      if (!sourceIdSet.has(sid)) {
        errors.push(`Desk ${desk.id} references unknown source id: ${sid}.`);
      }
    }
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates the local correction workflow draft form.
 */
export function validateCorrectionDraft(draft = {}) {
  const fieldErrors = {};
  const deskId = sanitizePlainText(draft.deskId || '', { max: 80, multiline: false });
  const role = sanitizePlainText(draft.submitterRole || '', { max: 60, multiline: false });
  const section = sanitizePlainText(draft.section || '', { max: 60, multiline: false });
  const currentIssue = sanitizePlainText(draft.currentIssue || '', { max: 1200, multiline: true });
  const proposedCorrection = sanitizePlainText(draft.proposedCorrection || '', { max: 1200, multiline: true });
  const evidenceUrl = sanitizePlainText(draft.evidenceUrl || '', { max: 500, multiline: false });
  const observedDate = sanitizePlainText(draft.observedDate || '', { max: 20, multiline: false });

  if (!deskId) {
    fieldErrors.deskId = 'Select the help desk or control room record that needs updating.';
  }
  if (!role) {
    fieldErrors.submitterRole = 'Choose your role (official, interpreter/accessibility coordinator, or citizen).';
  }
  if (!section) {
    fieldErrors.section = 'Select which field (languages, interpretation, contact, text alternative, hours) needs review.';
  }
  if (currentIssue.length < 12) {
    fieldErrors.currentIssue = 'Describe what is outdated, unconfirmed, or conflicting (at least 12 characters).';
  }
  if (proposedCorrection.length < 12) {
    fieldErrors.proposedCorrection = 'Enter the corrected detail or what should be verified (at least 12 characters).';
  }
  if (evidenceUrl && !safeHttpUrl(evidenceUrl)) {
    fieldErrors.evidenceUrl = 'Enter a valid http:// or https:// official notice URL (or leave blank).';
  }
  if (observedDate && !isValidIsoDate(observedDate)) {
    fieldErrors.observedDate = 'Use YYYY-MM-DD format for the verification or observation date.';
  }
  if (!draft.privacyConfirmed) {
    fieldErrors.privacyConfirmed =
      'Confirm this draft contains no caller names, personal phone numbers, Aadhaar, medical details, or live emergency reports.';
  }

  return {
    valid: Object.keys(fieldErrors).length === 0,
    fieldErrors,
  };
}

/**
 * Validates the complete directory dataset for integrity tests.
 */
export function validateDirectoryDataset({ sources = [], desks = [], languages = [] } = {}) {
  const sourceErrors = [];
  const deskErrors = [];
  const sourceIds = new Set();
  const languageCodes = new Set(languages.map((l) => l.code));

  for (const s of sources) {
    const res = validateOfficialSource(s);
    if (!res.valid) sourceErrors.push({ id: s?.id, errors: res.errors });
    if (s?.id) sourceIds.add(s.id);
  }
  for (const desk of desks) {
    const res = validateDeskRecord(desk, sourceIds, languageCodes.size > 0 ? languageCodes : null);
    if (!res.valid) deskErrors.push({ id: desk?.id, errors: res.errors });
  }

  return {
    valid: sourceErrors.length === 0 && deskErrors.length === 0,
    sourceErrors,
    deskErrors,
  };
}
