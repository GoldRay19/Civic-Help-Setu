/**
 * Pure validators for ISO dates, official sources, relief fund records,
 * and local resident verification / suspected-impersonation prep notes (#8047).
 */

import { detectCredentialRisk } from './privacy.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value.trim())) return false;
  const parsed = new Date(`${value.trim()}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return false;
  return parsed.toISOString().slice(0, 10) === value.trim();
}

export function validateOfficialSource(source) {
  const errors = [];
  if (!source || typeof source !== 'object') {
    return { valid: false, errors: ['Source record must be an object.'] };
  }
  if (!sanitizePlainText(source.id, { max: 80, multiline: false })) {
    errors.push('Missing source id.');
  }
  if (!sanitizePlainText(source.title, { max: 200, multiline: false })) {
    errors.push('Missing source title.');
  }
  if (!sanitizePlainText(source.jurisdictionLabel || source.state, { max: 120, multiline: false })) {
    errors.push('Missing jurisdiction.');
  }
  const safeUrl = safeHttpUrl(source.sourceUrl);
  if (!safeUrl || !safeUrl.startsWith('https://')) {
    errors.push('Source URL must be a valid https:// URL.');
  }
  if (!isValidIsoDate(source.lastVerifiedAt)) {
    errors.push('Source lastVerifiedAt must be a valid YYYY-MM-DD date.');
  }
  return { valid: errors.length === 0, errors };
}

export function validateChannelRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Channel record must be an object.'] };
  }
  if (!sanitizePlainText(record.institution, { max: 200, multiline: false })) {
    errors.push('Missing institution name.');
  }
  if (!sanitizePlainText(record.publishedPaymentDetails, { max: 600, multiline: true })) {
    errors.push('Missing published payment details note.');
  }
  const hasSource = Boolean(safeHttpUrl(record.sourceUrl));
  if (record.dataKind === 'official_reference') {
    if (!hasSource || !record.sourceUrl.startsWith('https://')) {
      errors.push('Official reference records require an https:// source URL.');
    }
    if (!isValidIsoDate(record.notificationDate)) {
      errors.push('Official reference records require a valid notification date.');
    }
    if (!isValidIsoDate(record.lastVerifiedAt)) {
      errors.push('Official reference records require a valid last-verified date.');
    }
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates optional local-only note for verification or suspected-impersonation prep.
 * Actively blocks saving payment credentials (OTP/PIN/CVV/card/bank account/password).
 */
export function validateVerificationNote(draft = {}) {
  const errors = {};
  const warnings = [];

  const institution = sanitizePlainText(draft.institution || '', { max: 200, multiline: false });
  const receivedUrl = sanitizePlainText(draft.receivedUrl || '', { max: 500, multiline: false });
  const notificationDate = sanitizePlainText(draft.notificationDate || '', { max: 20, multiline: false });
  const notes = sanitizePlainText(draft.notes || '', { max: 1000, multiline: true });

  if (!institution) {
    errors.institution = 'Enter the institution or fund name shown in the appeal.';
  }

  if (receivedUrl) {
    const parsed = safeHttpUrl(receivedUrl);
    if (!parsed) {
      errors.receivedUrl = 'Enter a valid http:// or https:// web address, or leave this blank.';
    }
  }

  if (notificationDate && !isValidIsoDate(notificationDate)) {
    errors.notificationDate = 'Use YYYY-MM-DD format for the notification date.';
  }

  const credCheck = detectCredentialRisk(`${institution} ${draft.paymentDetailLabel || ''} ${notes}`);
  if (credCheck.hasCredentialRisk) {
    errors.credentials = `Remove sensitive payment credentials before saving (${credCheck.matchedTypes.join(', ')}). Never enter OTP, PIN, CVV, card, password, or bank account numbers.`;
  }

  if (!notes) {
    warnings.push('Add a brief non-sensitive description (such as where you saw the appeal) to make your local checklist clearer.');
  }

  if (draft.arrivedViaForward) {
    warnings.push('Forwarded message flagged: verify directly on the official portal and do not transfer funds based on the forward.');
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    warnings,
  };
}
