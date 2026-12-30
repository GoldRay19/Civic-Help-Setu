/**
 * Schema validators for official sources, multilingual emergency help desk
 * records, conflicts, and local correction drafts (#8045).
 */

import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

export const ALLOWED_STATUSES = [
  'verified',
  'conflicting',
  'unconfirmed',
  'stale',
  'unavailable',
  'incomplete',
];

export const ALLOWED_INTERPRETATION_STATUSES = [
  'confirmed',
  'partial',
  'unconfirmed',
  'unavailable',
];

export const ALLOWED_CHANNELS = [
  'voice',
  'sms_text',
  'web_portal',
  'mobile_app',
  'video_relay',
  'email_text',
  'walk_in',
  'broadcast_cap',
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
  if (!source.owner || typeof source.owner !== 'string') errors.push('Missing source owner.');
  if (!source.jurisdiction || typeof source.jurisdiction !== 'string') {
    errors.push('Missing jurisdiction.');
  }
  if (!safeHttpUrl(source.url)) {
    errors.push(`Invalid or unsafe URL for source ${source.id || '(unknown)'}.`);
  }
  if (!isValidIsoDate(source.lastVerifiedAt)) {
    errors.push(`Invalid lastVerifiedAt ISO date for source ${source.id || '(unknown)'}.`);
  }
  if (!ALLOWED_DATA_KINDS.includes(source.dataKind)) {
    errors.push(`Invalid dataKind for source ${source.id || '(unknown)'}.`);
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates one help-desk / control-room directory record.
 */
export function validateHelpDeskRecord(desk, sourceIdSet = null, languageCodeSet = null) {
  const errors = [];
  if (!desk || typeof desk !== 'object') {
    return { valid: false, errors: ['Help desk record must be an object.'] };
  }
  if (!desk.id) errors.push('Missing help desk id.');
  if (!desk.name) errors.push('Missing help desk name.');
  if (!desk.stateId || !desk.districtId || !desk.jurisdiction) {
    errors.push(`Help desk ${desk.id || '(unknown)'} must include stateId, districtId, and jurisdiction.`);
  }
  if (!ALLOWED_STATUSES.includes(desk.status)) {
    errors.push(`Invalid status: ${desk.status}.`);
  }
  if (!ALLOWED_INTERPRETATION_STATUSES.includes(desk.interpretationStatus)) {
    errors.push(`Invalid interpretationStatus: ${desk.interpretationStatus}.`);
  }
  if (!ALLOWED_DATA_KINDS.includes(desk.dataKind)) {
    errors.push(`Invalid dataKind: ${desk.dataKind}.`);
  }
  if (!ALLOWED_CHANNELS.includes(desk.primaryChannel)) {
    errors.push(`Invalid primaryChannel: ${desk.primaryChannel}.`);
  }
  if (!Array.isArray(desk.channels) || desk.channels.length === 0) {
    errors.push(`Help desk ${desk.id} must declare at least one channel.`);
  } else {
    for (const ch of desk.channels) {
      if (!ALLOWED_CHANNELS.includes(ch)) errors.push(`Invalid channel ${ch} on ${desk.id}.`);
    }
  }
  if (desk.lastVerifiedAt && !isValidIsoDate(desk.lastVerifiedAt)) {
    errors.push(`Invalid lastVerifiedAt for ${desk.id}.`);
  }
  if (desk.status === 'verified' && !isValidIsoDate(desk.lastVerifiedAt)) {
    errors.push(`Verified help desk ${desk.id} must have a valid lastVerifiedAt date.`);
  }
  if (!Array.isArray(desk.supportedLanguages) || !Array.isArray(desk.unconfirmedLanguages)) {
    errors.push(`Help desk ${desk.id} must define supportedLanguages and unconfirmedLanguages arrays.`);
  } else if (languageCodeSet) {
    for (const code of [...desk.supportedLanguages, ...desk.unconfirmedLanguages]) {
      if (!languageCodeSet.has(code)) {
        errors.push(`Help desk ${desk.id} references unknown language code: ${code}.`);
      }
    }
  }
  if (Array.isArray(desk.supportedLanguages) && Array.isArray(desk.unconfirmedLanguages)) {
    const overlap = desk.supportedLanguages.filter((c) => desk.unconfirmedLanguages.includes(c));
    if (overlap.length > 0) {
      errors.push(
        `Help desk ${desk.id} lists language(s) as both supported and unconfirmed: ${overlap.join(', ')}.`,
      );
    }
  }
  if (!Array.isArray(desk.textAlternatives)) {
    errors.push(`Help desk ${desk.id} must declare textAlternatives array.`);
  } else {
    for (const alt of desk.textAlternatives) {
      if (!ALLOWED_CHANNELS.includes(alt.channel)) {
        errors.push(`Invalid textAlternative channel ${alt.channel} on ${desk.id}.`);
      }
      if (alt.url && !safeHttpUrl(alt.url)) {
        errors.push(`Unsafe textAlternative URL on ${desk.id}.`);
      }
    }
  }
  if (!Array.isArray(desk.conflicts)) {
    errors.push(`Help desk ${desk.id} must declare conflicts array.`);
  } else {
    if (desk.status === 'conflicting' && desk.conflicts.length === 0) {
      errors.push(`Conflicting help desk ${desk.id} must list at least one conflict detail.`);
    }
    for (const conflict of desk.conflicts) {
      if (!conflict.field || !conflict.sourceAValue || !conflict.sourceBValue) {
        errors.push(`Incomplete conflict entry on ${desk.id}.`);
      }
    }
  }
  if (!Array.isArray(desk.sourceIds) || desk.sourceIds.length === 0) {
    errors.push(`Help desk ${desk.id} must reference at least one official source.`);
  } else if (sourceIdSet) {
    for (const sid of desk.sourceIds) {
      if (!sourceIdSet.has(sid)) {
        errors.push(`Help desk ${desk.id} references unknown source id: ${sid}.`);
      }
    }
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates the local correction draft form.
 * Returns field-level plain-language messages for accessible inline feedback.
 */
export function validateCorrectionDraft(draft = {}) {
  const fieldErrors = {};
  const deskId = sanitizePlainText(draft.deskId || '', { max: 80, multiline: false });
  const role = sanitizePlainText(draft.submitterRole || '', { max: 60, multiline: false });
  const section = sanitizePlainText(draft.section || '', { max: 60, multiline: false });
  const currentIssue = sanitizePlainText(draft.currentIssue || '', { max: 1200, multiline: true });
  const proposedCorrection = sanitizePlainText(draft.proposedCorrection || '', {
    max: 1200,
    multiline: true,
  });
  const evidenceUrl = sanitizePlainText(draft.evidenceUrl || '', { max: 500, multiline: false });
  const observedDate = sanitizePlainText(draft.observedDate || '', { max: 20, multiline: false });

  if (!deskId) {
    fieldErrors.deskId = 'Select the help desk or control room record that needs a correction.';
  }
  if (!role) {
    fieldErrors.submitterRole = 'Choose your role (e.g. citizen, community volunteer, or official).';
  }
  if (!section) {
    fieldErrors.section = 'Select which field is outdated, unconfirmed, or conflicting.';
  }
  if (!observedDate || !isValidIsoDate(observedDate)) {
    fieldErrors.observedDate = 'Enter a valid observed date (YYYY-MM-DD).';
  }
  if (currentIssue.length < 15) {
    fieldErrors.currentIssue =
      'Describe what is outdated, unconfirmed, or conflicting (at least 15 characters).';
  }
  if (proposedCorrection.length < 15) {
    fieldErrors.proposedCorrection =
      'Provide the proposed update or verification note (at least 15 characters).';
  }
  if (evidenceUrl && !safeHttpUrl(evidenceUrl)) {
    fieldErrors.evidenceUrl =
      'Enter a valid http:// or https:// official source URL, or leave this blank.';
  }
  if (!draft.privacyConfirmed) {
    fieldErrors.privacyConfirmed =
      'Confirm that this draft omits caller names, personal phone numbers, and IDs.';
  }

  return {
    valid: Object.keys(fieldErrors).length === 0,
    fieldErrors,
  };
}
