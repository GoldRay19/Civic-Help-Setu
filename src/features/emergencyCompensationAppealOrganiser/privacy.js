/**
 * @file privacy.js
 * @description Privacy-by-design redaction, sensitive-identifier blocking,
 * official URL enforcement, and CSV formula-injection neutralization for
 * Issue #8060.
 *
 * Reuses repository-level helpers (`src/utils/dataMinimization.js` and
 * `src/utils/safeContent.js`). Raw Aadhaar, PAN, EPIC, Passport, phone, email,
 * UPI, IFSC, bank account numbers, OTP/PINs, GPS pairs, and unmasked claim IDs
 * are blocked from default storage and scrubbed from exports.
 */

import {
  minimizeForExternal,
  redactPersonalData,
  redactSecrets,
  stripUrlForSharing,
} from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';
import {
  ALLOWED_EXACT_OFFICIAL_HOSTS,
  ALLOWED_OFFICIAL_HOST_SUFFIXES,
} from './catalog.js';

export const DISALLOWED_KEYS = Object.freeze([
  '__proto__',
  'constructor',
  'prototype',
  'aadhaar',
  'pan',
  'bankAccount',
  'accountNumber',
  'ifsc',
  'upi',
  'phone',
  'mobile',
  'email',
  'otp',
  'pin',
  'password',
  'file',
  'files',
  'upload',
  'uploads',
  'attachment',
  'attachments',
  'photo',
  'photos',
  'rawReference',
  'fullClaimNumber',
  'policyNumber',
]);

const APPEAL_SENSITIVE_PATTERNS = [
  // Email or UPI handles (e.g., name@okaxis)
  [/\b[A-Za-z0-9._%+-]{2,}@[A-Za-z0-9.-]{2,}(?=\b|$)/g, '[REDACTED_CONTACT]'],
  // Bank IFSC codes
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_IFSC]'],
  // Labeled sensitive IDs / raw references
  [
    /\b(?:CLAIM|PANCHNAMA|SURVEY|FIR|GD|RATION|BPL|APL|PFMS|DBT|POLICY|ACCOUNT|ACCT|A\/C|UDID|PMJAY|PM-JAY|ABHA|CASE|ACK|REF|DDMA|SDMA|AADHAAR|UID|PAN)\s*(?:NO\.?|NUM|NUMBER|ID)?\s*[:#=-]?\s*[A-Z0-9/-]{4,}\b/gi,
    '[REDACTED_REF]',
  ],
  // Prefixed raw tracking IDs (unmasked)
  [/\b(?:CLM|PNH|FIR|DBT|PFMS|REL|SURV|DDMA|SDMA|ACK|GRV|TKT|POL)-[A-Z0-9-]{4,}\b/gi, '[REDACTED_REF]'],
  // OTP, PIN, passcode, CVV
  [/\b(?:otp|pin|passcode|cvv)\s*[:=-]?\s*\d{3,8}\b/gi, '[REDACTED_CODE]'],
  // Long numeric strings (bank accounts, policy numbers, landlines, Aadhaar without spaces)
  [/\b\d{10,19}\b/g, '[REDACTED_NUMBER]'],
];

const GPS_PAIR_PATTERN =
  /(?<!\d)-?\d{1,2}\.\d{3,}\s*[,;/]\s*-?\d{1,3}\.\d{3,}(?!\d)/g;

/**
 * Redacts HTML/control chars, secrets, personal identifiers, bank/UPI/IFSC,
 * raw claim/policy IDs, and GPS pairs.
 */
export function redactSensitiveText(
  value = '',
  { max = 1200, multiline = true } = {},
) {
  const cleaned = sanitizePlainText(String(value ?? ''), { max, multiline });
  let output = minimizeForExternal(cleaned);
  output = output.replace(GPS_PAIR_PATTERN, '[REDACTED_LOCATION]');
  for (const [pattern, replacement] of APPEAL_SENSITIVE_PATTERNS) {
    output = output.replace(pattern, replacement);
  }
  return output;
}

/**
 * Detects whether text contains sensitive identifiers without echoing raw values.
 */
export function detectSensitiveData(value = '', options = {}) {
  const raw = sanitizePlainText(String(value ?? ''), {
    max: options.max ?? 1200,
    multiline: options.multiline ?? true,
  });
  if (!raw) {
    return { hasSensitiveData: false, flags: [], redacted: '' };
  }

  const flags = [];
  if (redactSecrets(raw) !== raw) flags.push('credentials_or_tokens');
  if (redactPersonalData(raw) !== raw) flags.push('personal_identifier');
  GPS_PAIR_PATTERN.lastIndex = 0;
  if (GPS_PAIR_PATTERN.test(raw)) {
    GPS_PAIR_PATTERN.lastIndex = 0;
    flags.push('precise_coordinates');
  }

  const redacted = redactSensitiveText(raw, options);
  if (redacted !== raw && flags.length === 0) {
    flags.push('sensitive_reference_or_financial');
  }

  return {
    hasSensitiveData: redacted !== raw,
    flags: Array.from(new Set(flags)),
    redacted,
  };
}

/**
 * Validates a user-entered masked reference hint (e.g., "EX-****-108", "Tehsil slip").
 * Rejects unmasked long digit sequences, Aadhaar/PAN/phone/email/IFSC/UPI, and
 * labeled raw claim IDs. Returns { ok, sanitized, reason }.
 */
export function validateMaskedReferenceHint(raw = '') {
  const cleaned = sanitizePlainText(String(raw ?? ''), {
    max: 60,
    multiline: false,
  });
  if (!cleaned) {
    return { ok: true, isMissing: true, sanitized: '', reason: '' };
  }

  const detection = detectSensitiveData(cleaned, { max: 60, multiline: false });
  if (detection.hasSensitiveData) {
    return {
      ok: false,
      isMissing: false,
      sanitized: detection.redacted,
      reason:
        'Unmasked sensitive identifier detected. Use a masked label like "FL-****-108" or "Tehsil-Oct-Slip" instead of raw Aadhaar, phone, bank, policy, or full claim numbers.',
    };
  }

  if (/\d{6,}/.test(cleaned)) {
    return {
      ok: false,
      isMissing: false,
      sanitized: cleaned.replace(/\d{6,}/g, '****'),
      reason:
        'Long numeric sequence rejected to avoid storing full official IDs. Mask the middle digits (for example, "****-42").',
    };
  }

  return { ok: true, isMissing: false, sanitized: cleaned, reason: '' };
}

/**
 * Recursively strips disallowed/prototype-polluting keys and redacts strings.
 */
export function redactDraftObject(input, depth = 0) {
  if (typeof input === 'string') {
    return redactSensitiveText(input, { max: 1500, multiline: true });
  }
  if (input === null || typeof input !== 'object') {
    return input;
  }
  if (depth >= 6) {
    return Array.isArray(input) ? [] : {};
  }
  if (Array.isArray(input)) {
    return input.map((item) => redactDraftObject(item, depth + 1));
  }

  const blocked = new Set(DISALLOWED_KEYS.map((k) => k.toLowerCase()));
  const out = {};
  for (const [key, value] of Object.entries(input)) {
    if (blocked.has(key.toLowerCase())) continue;
    out[key] = redactDraftObject(value, depth + 1);
  }
  return out;
}

/**
 * Returns true if an object contains prototype-polluting keys at any depth.
 */
export function hasUnsafeObjectKeys(rawJson = '') {
  if (typeof rawJson !== 'string') return false;
  return /"(?:__proto__|constructor|prototype)"\s*:/.test(rawJson);
}

/**
 * Validates that a source URL is HTTPS, has no embedded credentials, and
 * matches an approved government (.gov.in / .nic.in) or exact statutory host.
 */
export function isValidOfficialUrl(rawUrl = '') {
  const safe = safeHttpUrl(rawUrl);
  if (!safe) return false;
  try {
    const parsed = new URL(safe);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    if (parsed.search || parsed.hash) return false;
    const host = parsed.hostname.toLowerCase();
    if (ALLOWED_EXACT_OFFICIAL_HOSTS.includes(host)) return true;
    return ALLOWED_OFFICIAL_HOST_SUFFIXES.some(
      (suffix) => host.endsWith(suffix) && host.length > suffix.length,
    );
  } catch {
    return false;
  }
}

/**
 * Strips query string and fragment for safe external link rendering.
 */
export function getSafeOfficialHref(rawUrl = '') {
  if (!isValidOfficialUrl(rawUrl)) return '';
  return stripUrlForSharing(rawUrl) || '';
}

/**
 * Neutralizes spreadsheet formula injection (CWE-1236) and quotes CSV cells.
 */
export function sanitizeCsvCell(value = '') {
  const str = String(value ?? '').replace(/\r?\n/g, ' ');
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${neutralized.replace(/"/g, '""')}"`;
}
