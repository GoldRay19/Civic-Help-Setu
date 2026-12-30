/**
 * Privacy-conscious redaction, URL safety, and safe CSV export helpers (#8040).
 *
 * Reuses repository helpers (`src/utils/dataMinimization.js` and
 * `src/utils/safeContent.js`) and adds distribution-point redaction patterns
 * plus spreadsheet formula-injection neutralization for low-bandwidth CSV exports.
 */

import {
  minimizeForExternal,
  stripUrlForSharing,
} from '../../utils/dataMinimization.js';
import {
  safeHttpUrl,
  sanitizePlainText,
} from '../../utils/safeContent.js';

const EXTRA_DISTRIBUTION_PATTERNS = [
  // Email or UPI handles
  [/\b[A-Za-z0-9._%+-]{2,}@[A-Za-z0-9.-]{2,}(?=\b|$)/g, '[REDACTED_CONTACT]'],
  // Official / local notice, review, food, water, ration memo references
  [/\b(?:DDMA|SDMA|DEOC|FDS|WTR|KIT|REV|NOTICE|MEMO|REF|ACK|GRV|TKT|EMP|ID)-[A-Z0-9-]{3,}\b/gi, '[REDACTED_REF]'],
  // Ration / UDID / PMJAY / ABHA / BPL card IDs
  [/\b(?:UDID|PMJAY|ABHA|RATION|BPL|AAY|PHH)\s*[:#=-]?\s*[A-Z0-9-]{5,}\b/gi, '[REDACTED_ID]'],
  // 10+ consecutive digits (landline/account/ID strings missed by mobile pattern)
  [/\b\d{10,18}\b/g, '[REDACTED_NUMBER]'],
  // OTP / PIN / passcode mentions
  [/\b(?:otp|pin|passcode)\s*[:=-]?\s*\d{3,8}\b/gi, '[REDACTED_CODE]'],
];

/**
 * Strips markup, control characters, personal data, secrets, and reference IDs
 * before local storage, preview, or export.
 */
export function redactUserText(value = '', { max = 1000, multiline = true } = {}) {
  const cleaned = sanitizePlainText(String(value ?? ''), { max, multiline });
  let masked = minimizeForExternal(cleaned);
  for (const [pattern, replacement] of EXTRA_DISTRIBUTION_PATTERNS) {
    masked = masked.replace(pattern, replacement);
  }
  return masked;
}

/**
 * Detects whether automatic privacy redaction changed user input.
 */
export function detectSensitiveRedactions(value = '', options = {}) {
  const raw = sanitizePlainText(String(value ?? ''), {
    max: options.max ?? 1000,
    multiline: options.multiline ?? true,
  });
  const redacted = redactUserText(raw, options);
  return {
    changed: redacted !== raw,
    redacted,
  };
}

/**
 * Masks a user-entered reference code so only the last 4 characters stay visible.
 */
export function maskReferenceId(rawRef = '') {
  const clean = sanitizePlainText(String(rawRef ?? ''), { max: 80, multiline: false });
  if (!clean) return '';
  if (clean.length <= 4) return '••••';
  return `••••${clean.slice(-4)}`;
}

/**
 * Returns a validated http(s) URL stripped of query parameters and fragments.
 */
export function safeOfficialUrl(url = '') {
  const valid = safeHttpUrl(url);
  if (!valid) return '';
  return stripUrlForSharing(valid) || valid;
}

/**
 * Escapes one CSV cell per RFC 4180 and neutralizes spreadsheet formula injection
 * (leading =, +, -, @, tab, or carriage return).
 */
export function escapeCsvCell(value = '') {
  let str = String(value ?? '').replace(/\r\n/g, ' ').replace(/[\r\n]/g, ' ');
  if (/^[=+\-@\t]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Sanitizes a generated download filename so only safe ASCII characters remain.
 */
export function safeDownloadFilename(rawName = 'export.txt') {
  return (
    String(rawName)
      .toLowerCase()
      .replace(/\.\.+/g, '-')
      .replace(/[^a-z0-9._-]+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^[-.]+|[-.]+$/g, '')
      .slice(0, 80) || 'export.txt'
  );
}
