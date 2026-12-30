/**
 * @file privacy.js
 * @description Privacy-by-design controls reusing Civic Help Setu shared
 * safeContent and asyncRetryPolicy utilities. Enforces zero-PII inputs,
 * redaction of sensitive identifiers, safe external HTTPS URLs, and CSV
 * formula-injection neutralization.
 */

import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';
import { sanitizeErrorMessage } from '../../services/asyncRetryPolicyService.js';

const AADHAAR_PATTERN = /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g;
const PAN_PATTERN = /\b[A-Z]{5}\d{4}[A-Z]\b/gi;
const EMAIL_PATTERN = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const PHONE_PATTERN = /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g;
const RATION_CARD_LABELED_PATTERN =
  /\b(?:ration\s*card(?:\s*no\.?|\s*number)?|rc\s*no\.?|card\s*no\.?)\s*[:#-]?\s*[A-Z0-9/-]{8,20}\b/gi;
const RATION_CARD_RAW_PATTERN =
  /\b(?=[A-Z0-9]{10,16}\b)(?=.*\d{6})[A-Z]{0,4}\d{6,16}\b/gi;
const OTP_PATTERN = /\b(?:otp|pin|passcode|biometric\s*code)\s*[:#-]?\s*\d{4,8}\b/gi;
const LABELED_NAME_PATTERN =
  /\b(name|cardholder|beneficiary|complainant|applicant|contact|person|resident)\s*[:=-]\s*([A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2})/gi;

export function sanitizeText(value, max = 300, multiline = false) {
  return sanitizePlainText(value, { max, multiline });
}

export function sanitizePublicError(err, fallback = 'Action could not be completed safely.') {
  return sanitizeErrorMessage(err, fallback);
}

export function sanitizeMaskedCode(value, max = 32) {
  return sanitizePlainText(value, { max, multiline: false })
    .toUpperCase()
    .replace(/[^A-Z0-9/_-]/g, '');
}

/**
 * Detects whether a structured code or identifier field contains forbidden PII.
 */
export function containsSensitiveIdentifier(value) {
  if (typeof value !== 'string' || !value.trim()) return false;
  const text = value.trim();
  const patterns = [
    /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/,
    /(?:\+91[\s-]?)?\b[6-9]\d{9}\b/,
    /\b[A-Z]{5}\d{4}[A-Z]\b/i,
    /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i,
    /\b(?=[A-Z0-9]{10,16}\b)(?=.*\d{6})[A-Z]{0,4}\d{6,16}\b/i,
    /\b(?:aadhaar|otp|password|biometric|fingerprint)\b/i,
  ];
  return patterns.some((re) => re.test(text));
}

/**
 * Redacts Aadhaar, ration card numbers, PAN, emails, phones, OTPs, and labeled
 * personal names from free-text citizen drafts before local storage.
 */
export function redactSensitiveText(input, max = 600) {
  const original = typeof input === 'string' ? input : '';
  const redactions = [];
  let text = sanitizePlainText(original, { max: Math.max(max * 2, 1200), multiline: false });

  const apply = (pattern, token, label, replacer) => {
    text = text.replace(pattern, (...args) => {
      redactions.push(label);
      return replacer ? replacer(...args) : token;
    });
  };

  apply(AADHAAR_PATTERN, '[REDACTED-AADHAAR]', 'aadhaar');
  apply(RATION_CARD_LABELED_PATTERN, '[REDACTED-RATION-CARD]', 'ration_card');
  apply(PAN_PATTERN, '[REDACTED-PAN]', 'pan');
  apply(EMAIL_PATTERN, '[REDACTED-EMAIL]', 'email');
  apply(PHONE_PATTERN, '[REDACTED-PHONE]', 'phone');
  apply(OTP_PATTERN, '[REDACTED-OTP]', 'otp');
  apply(RATION_CARD_RAW_PATTERN, '[REDACTED-RATION-CARD]', 'ration_card');
  apply(LABELED_NAME_PATTERN, null, 'name', (_m, lbl) => `${lbl}: [REDACTED-NAME]`);

  return {
    sanitized: sanitizePlainText(text, { max, multiline: false }),
    redactions: [...new Set(redactions)],
  };
}

/**
 * Allows strictly https:// official links, reusing shared safeHttpUrl().
 */
export function getSafeHttpsUrl(value) {
  const normalized = safeHttpUrl(value);
  if (!normalized || !normalized.startsWith('https://')) return '';
  return normalized;
}

/**
 * Neutralizes CSV spreadsheet formula injection (=, +, -, @, tab, CR).
 */
export function escapeCsvCell(value) {
  const raw = value === null || value === undefined ? '' : String(value);
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${neutralized.replace(/"/g, '""')}"`;
}
