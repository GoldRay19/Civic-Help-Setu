/**
 * Privacy-minimizing redaction and URL safety helpers (#8040).
 *
 * Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js`,
 * adding distribution-report masking for reference codes, card IDs,
 * handles, and long numeric strings before local storage or export.
 */

import {
  minimizeForExternal,
  stripUrlForSharing,
} from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

const EXTRA_RELIEF_PATTERNS = [
  // Email / UPI-like handles
  [/\b[A-Za-z0-9._%+-]{2,}@[A-Za-z0-9.-]{2,}(?=\b|$)/g, '[REDACTED_CONTACT]'],
  // Official / local distribution notice, ticket, and badge references
  [/\b(?:DDMA|SDMA|EFW|CKN|WTR|RPT|NOTICE|REF|ACK|GRV|TKT|EMP|ID)-[A-Z0-9-]{3,}\b/gi, '[REDACTED_REF]'],
  // Ration, NFSA, UDID, PMJAY, ABHA card IDs
  [/\b(?:RATION|NFSA|ONORC|UDID|PMJAY|ABHA)\s*[:#=-]?\s*[A-Z0-9-]{6,}\b/gi, '[REDACTED_ID]'],
  // Long numeric identifiers (landlines, accounts, card numbers)
  [/\b\d{10,18}\b/g, '[REDACTED_NUMBER]'],
  // OTP / passcode mentions
  [/\b(?:otp|pin|passcode)\s*[:=-]?\s*\d{3,8}\b/gi, '[REDACTED_CODE]'],
];

/**
 * Strips markup, control characters, personal data, secrets, and reference IDs
 * from user-entered report notes before preview, local save, or export.
 */
export function redactUserText(value = '', { max = 900, multiline = true } = {}) {
  const cleaned = sanitizePlainText(String(value ?? ''), { max, multiline });
  let masked = minimizeForExternal(cleaned);
  for (const [pattern, replacement] of EXTRA_RELIEF_PATTERNS) {
    masked = masked.replace(pattern, replacement);
  }
  return masked;
}

/**
 * Detects whether automatic redaction modified user input.
 */
export function detectSensitiveRedactions(value = '', options = {}) {
  const raw = sanitizePlainText(String(value ?? ''), {
    max: options.max ?? 900,
    multiline: options.multiline ?? true,
  });
  const redacted = redactUserText(raw, options);
  return {
    changed: redacted !== raw,
    redacted,
  };
}

/**
 * Masks a notice or report reference code so only the last 4 characters remain.
 */
export function maskReferenceId(rawRef = '') {
  const clean = sanitizePlainText(String(rawRef ?? ''), { max: 80, multiline: false });
  if (!clean) return '';
  if (clean.length <= 4) return '••••';
  return `••••${clean.slice(-4)}`;
}

/**
 * Returns a validated http(s) URL stripped of query strings and fragments.
 */
export function safeOfficialUrl(url = '') {
  const valid = safeHttpUrl(url);
  if (!valid) return '';
  return stripUrlForSharing(valid) || valid;
}

/**
 * Escapes one CSV field (RFC 4180) and neutralizes spreadsheet formula injection.
 */
export function escapeCsvCell(value = '') {
  const text = sanitizePlainText(String(value ?? ''), { max: 1000, multiline: false });
  const formulaSafe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  if (/[",\n\r]/.test(formulaSafe)) {
    return `"${formulaSafe.replace(/"/g, '""')}"`;
  }
  return formulaSafe;
}
