/**
 * @file privacy.js
 * @description Child-identity protection, automatic redaction, masked grievance
 * reference handling, and disallowed-upload checks for #7330.
 *
 * Reuses Civic Help Setu shared utilities (`dataMinimization.js` and `safeContent.js`).
 */

import {
  redactPersonalData,
  redactSecrets,
  stripUrlForSharing,
} from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

export { safeHttpUrl, sanitizePlainText, stripUrlForSharing };

const DISALLOWED_UPLOAD_KEYS = new Set([
  'photo',
  'photos',
  'image',
  'images',
  'file',
  'files',
  'attachment',
  'attachments',
  'childPhoto',
  'medicalRecord',
  'upload',
  'uploads',
  'blob',
  'dataUrl',
]);

const CHILD_AND_SENSITIVE_PATTERNS = [
  // Roll / admission / PEN / APAAR / student ID numbers (run before name pattern)
  [
    /\b(?:roll|admission|adm|enrol(?:l)?ment|student\s*id|pen|apaar|udise\s*student)\s*(?:no\.?|number|#)?\s*[:=-]?\s*[A-Z0-9-]{3,20}/gi,
    '[REDACTED_STUDENT_ID]',
  ],
  // Labeled date of birth (run before name pattern)
  [
    /\b(?:dob|date\s+of\s+birth|born\s+on)\s*[:=-]?\s*(?:\d{4}-\d{2}-\d{2}|\d{1,2}[/-]\d{1,2}[/-]\d{2,4})/gi,
    '[REDACTED_DOB]',
  ],
  // OTP / PIN / passcode
  [
    /\b(?:otp|pin|passcode|mpin)\s*[:=-]?\s*\d{4,8}\b/gi,
    '[REDACTED_SECRET]',
  ],
  // Labeled student / child / parent / guardian names (stop before next label or token)
  [
    /\b(?:child|student|pupil|kid|boy|girl|ward|daughter|son|mother|father|parent|guardian|teacher|cook)\s*(?:name)?\s*[:=-]\s*(?!\[REDACTED)[A-Za-z][A-Za-z'-]*(?:\s+(?!\[REDACTED|(?:roll|admission|adm|dob|phone|mobile|email|aadhaar|pan|upi|ifsc|otp|pin|ref)\b)[A-Za-z][A-Za-z'-]*){0,2}/gi,
    '[REDACTED_NAME]',
  ],
  // UPI handles
  [
    /\b[A-Za-z0-9._-]{2,64}@[A-Za-z]{2,20}\b/g,
    '[REDACTED_UPI]',
  ],
  // IFSC codes
  [
    /\b[A-Z]{4}0[A-Z0-9]{6}\b/g,
    '[REDACTED_IFSC]',
  ],
  // Payment cards (13-19 digits)
  [
    /(?<!\d)(?:\d[ -]?){13,19}(?!\d)/g,
    '[REDACTED_CARD]',
  ],
  // Grievance/portal reference codes in free text
  [
    /\b(?:PGMS|CPGRAMS|MDM|JANSUNWAI|CMCELL|AAPLE|FSSAI|FOSCOS|NCPCR|GRV|TKN)[-/ ]?(?:20\d{2}[-/ ]?)?[A-Z0-9]{4,12}\b/gi,
    '[REDACTED_REF]',
  ],
];

const REDACTION_TOKENS = [
  '[REDACTED_NAME]',
  '[REDACTED_STUDENT_ID]',
  '[REDACTED_DOB]',
  '[REDACTED_SECRET]',
  '[REDACTED_UPI]',
  '[REDACTED_IFSC]',
  '[REDACTED_CARD]',
  '[REDACTED_REF]',
  '[REDACTED_EMAIL]',
  '[REDACTED_PHONE]',
  '[REDACTED_AADHAAR]',
  '[REDACTED_PAN]',
  '[REDACTED_ID]',
  '[REDACTED_LOCATION]',
];

/**
 * Redacts personal identifiers, child identifiers, financial data, and secrets.
 */
export function redactChildAndSensitiveText(input = '') {
  if (input === null || input === undefined) return '';
  let out = sanitizePlainText(String(input), { max: 4000 });
  out = redactSecrets(out);
  out = redactPersonalData(out);
  out = CHILD_AND_SENSITIVE_PATTERNS.reduce(
    (acc, [pattern, token]) => acc.replace(pattern, token),
    out,
  );
  return out;
}

/**
 * Detects whether raw text contained sensitive identifiers that get redacted.
 */
export function detectSensitiveData(input = '') {
  if (!input || typeof input !== 'string') {
    return { hasSensitive: false, findings: [], redacted: '' };
  }
  const redacted = redactChildAndSensitiveText(input);
  const findings = REDACTION_TOKENS.filter((token) => redacted.includes(token));
  return {
    hasSensitive: findings.length > 0,
    findings,
    redacted,
  };
}

/**
 * Masks a user-entered complaint reference code so only the last 4 chars remain.
 * Never returns an unmasked code.
 */
export function maskReferenceCode(raw = '') {
  const cleaned = sanitizePlainText(String(raw || ''), { max: 60, multiline: false })
    .replace(/\s+/g, '')
    .toUpperCase();
  if (!cleaned) return '';
  // Preserve an already-masked code without re-masking its last 4 characters.
  if (/^\*+[A-Z0-9]{0,4}$/.test(cleaned)) {
    return cleaned;
  }
  const safeChars = cleaned.replace(/[^A-Z0-9/-]/g, '');
  if (!safeChars) return '';
  if (safeChars.length <= 4) {
    return `****${'*'.repeat(Math.max(0, 4 - safeChars.length))}`;
  }
  const tail = safeChars.slice(-4);
  return `${'*'.repeat(Math.min(12, safeChars.length - 4))}${tail}`;
}

/**
 * Verifies an object does not attempt to store disallowed file/photo uploads.
 */
export function assertNoDisallowedUploads(payload) {
  if (!payload || typeof payload !== 'object') return { ok: true, blockedKeys: [] };
  const blockedKeys = Object.keys(payload).filter((key) =>
    DISALLOWED_UPLOAD_KEYS.has(key),
  );
  return {
    ok: blockedKeys.length === 0,
    blockedKeys,
  };
}

/**
 * Sanitizes a draft object strictly for local opt-in persistence or export.
 */
export function sanitizeDraftForStorage(draft = {}) {
  const uploadCheck = assertNoDisallowedUploads(draft);
  if (!uploadCheck.ok) {
    throw new Error(
      `Disallowed media/upload fields rejected: ${uploadCheck.blockedKeys.join(', ')}`,
    );
  }
  return {
    stateId: sanitizePlainText(draft.stateId || 'unlisted', { max: 40, multiline: false }),
    districtLabel: redactChildAndSensitiveText(draft.districtLabel || '').slice(0, 80),
    schoolType: sanitizePlainText(draft.schoolType || 'government', { max: 40, multiline: false }),
    concernId: sanitizePlainText(draft.concernId || 'meal_quality', { max: 40, multiline: false }),
    observedDate: sanitizePlainText(draft.observedDate || '', { max: 12, multiline: false }),
    mealSession: sanitizePlainText(draft.mealSession || 'Midday Meal (Noon)', {
      max: 40,
      multiline: false,
    }),
    suspectedIllness: Boolean(draft.suspectedIllness),
    retaliationConcern: Boolean(draft.retaliationConcern),
    maskedReference: maskReferenceCode(draft.maskedReference || draft.referenceCode || ''),
    summary: redactChildAndSensitiveText(draft.summary || '').slice(0, 1500),
    checkedIds: Array.isArray(draft.checkedIds)
      ? draft.checkedIds
          .filter((id) => typeof id === 'string')
          .map((id) => sanitizePlainText(id, { max: 60, multiline: false }))
          .slice(0, 20)
      : [],
  };
}
