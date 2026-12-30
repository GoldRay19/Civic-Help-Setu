/**
 * Privacy minimization and URL safety helpers for the Emergency Control Room
 * Contact Registry (#8049).
 *
 * Reuses repository utilities (`src/utils/dataMinimization.js` and
 * `src/utils/safeContent.js`) and adds extra masking for personal staff
 * details, landlines, employee/badge numbers, and verification reference codes
 * before storing local review records or exporting audit summaries.
 */

import {
  minimizeForExternal,
  stripUrlForSharing,
} from '../../utils/dataMinimization.js';
import {
  safeHttpUrl,
  safeTelHref,
  sanitizePlainText,
} from '../../utils/safeContent.js';

const EXTRA_STAFF_AND_REF_PATTERNS = [
  // Email / UPI-like handles
  [/\b[A-Za-z0-9._%+-]{2,}@[A-Za-z0-9.-]{2,}(?=\b|$)/g, '[REDACTED_CONTACT]'],
  // Direct staff/officer labels followed by names (best-effort minimization)
  [
    /\b(?:nodal officer|duty officer|staff name|officer name|contact person|spoc)\s*[:=-]\s*[A-Za-z][A-Za-z.\s'-]{2,40}/gi,
    '[REDACTED_STAFF_ROLE_ONLY]',
  ],
  // Employee, badge, ticket, notice, and internal IDs
  [
    /\b(?:EMP|BADGE|STAFF|TKT|GRV|REF|ACK|NOTICE|ORDER|ID)-[A-Z0-9-]{3,}\b/gi,
    '[REDACTED_REF]',
  ],
  // Long digit strings (10-18 digits: personal mobile, landline w/ STD, account IDs)
  [/\b\d{10,18}\b/g, '[REDACTED_NUMBER]'],
  // Formatted landline/STD patterns such as 0674-2395398 or (011) 2345-6789
  [/\b(?:\(0\d{2,4}\)|0\d{2,4})[\s-]\d{6,8}\b/g, '[REDACTED_NUMBER]'],
  // OTP / PIN / passcode snippets
  [/\b(?:otp|pin|passcode)\s*[:=-]?\s*\d{3,8}\b/gi, '[REDACTED_CODE]'],
];

/**
 * Strips markup, control characters, secrets, and personal staff data from
 * free-text notes before persistence or export.
 */
export function redactReviewerText(
  value = '',
  { max = 1000, multiline = true } = {},
) {
  const cleaned = sanitizePlainText(String(value ?? ''), { max, multiline });
  let masked = minimizeForExternal(cleaned);
  for (const [pattern, replacement] of EXTRA_STAFF_AND_REF_PATTERNS) {
    masked = masked.replace(pattern, replacement);
  }
  return masked;
}

/**
 * Returns whether redaction modified the provided text and the redacted output.
 */
export function detectSensitiveRedactions(value = '', options = {}) {
  const raw = sanitizePlainText(String(value ?? ''), {
    max: options.max ?? 1000,
    multiline: options.multiline ?? true,
  });
  const redacted = redactReviewerText(raw, options);
  return {
    changed: redacted !== raw,
    redacted,
  };
}

/**
 * Masks reference numbers so only the last 4 characters appear in summaries.
 */
export function maskReferenceCode(rawRef = '') {
  const clean = sanitizePlainText(String(rawRef ?? ''), {
    max: 80,
    multiline: false,
  });
  if (!clean) return '';
  if (clean.length <= 4) return '••••';
  return `••••${clean.slice(-4)}`;
}

/**
 * Validates an official http(s) URL and strips query strings and fragments.
 */
export function safeOfficialUrl(url = '') {
  const valid = safeHttpUrl(url);
  if (!valid) return '';
  return stripUrlForSharing(valid) || valid;
}

/**
 * Produces a `tel:` href only for verified, active, non-synthetic official
 * emergency numbers (short public codes or 1800 toll-free channels).
 */
export function safeOfficialDialHref(channelValue = '', { allowDial = false } = {}) {
  if (!allowDial) return '';
  const clean = sanitizePlainText(String(channelValue ?? ''), {
    max: 32,
    multiline: false,
  });
  if (!clean) return '';
  if (/^(?:DEMO|SYNTH|TEST|PENDING)/i.test(clean)) return '';
  const digitsOnly = clean.replace(/[\s()-]/g, '');
  if (!/^(?:\d{3,6}|1800\d{6,7})$/.test(digitsOnly)) return '';
  return safeTelHref(digitsOnly);
}
