/**
 * @file privacy.js
 * @description Privacy-by-design redaction, sensitive-identifier blocking,
 * official URL validation, and CSV formula-injection neutralization for #8060.
 *
 * Reuses repository-level helpers from `src/utils/dataMinimization.js` and
 * `src/utils/safeContent.js`.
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

const EXTRA_SENSITIVE_PATTERNS = [
  // Email or UPI handle (e.g., citizen@oksbi)
  [/\b[A-Za-z0-9._%+-]{2,}@[A-Za-z0-9.-]{2,}(?=\b|$)/g, '[REDACTED_CONTACT]'],
  // Indian bank IFSC code
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_IFSC]'],
  // Labeled raw IDs / claim / survey / bank / policy numbers
  [
    /\b(?:CLAIM|PANCHNAMA|SURVEY|FIR|GD|RATION|BPL|APL|PFMS|DBT|POLICY|ACCOUNT|ACCT|A\/C|UDID|PMJAY|PM-JAY|ABHA|CASE|ACK|REF|DDMA|SDMA|AADHAAR|UID|PAN)\s*(?:NO\.?|NUM|NUMBER|ID)?\s*[:#=-]?\s*[A-Z0-9/-]{4,}\b/gi,
    '[REDACTED_REF]',
  ],
  // Prefixed unmasked ticket/tracking numbers
  [/\b(?:CLM|PNH|FIR|DBT|PFMS|REL|SURV|DDMA|SDMA|ACK|GRV|TKT|POL)-[A-Z0-9-]{4,}\b/gi, '[REDACTED_REF]'],
  // OTP, PIN, passcode, CVV
  [/\b(?:otp|pin|passcode|cvv)\s*[:=-]?\s*\d{3,8}\b/gi, '[REDACTED_CODE]'],
  // Long raw numeric strings (bank account, policy, unspaced Aadhaar, phone)
  [/\b\d{10,19}\b/g, '[REDACTED_NUMBER]'],
];

const GPS_PAIR_RE =
  /(?<!\d)-?\d{1,2}\.\d{3,}\s*[,;/]\s*-?\d{1,3}\.\d{3,}(?!\d)/g;

/**
 * Strips HTML/control chars and redacts secrets, personal identifiers,
 * UPI/IFSC/bank numbers, raw claim IDs, and precise coordinates.
 */
export function redactSensitiveText(
  value = '',
  { max = 1200, multiline = true } = {},
) {
  const cleaned = sanitizePlainText(String(value ?? ''), { max, multiline });
  let output = minimizeForExternal(cleaned);
  output = output.replace(GPS_PAIR_RE, '[REDACTED_LOCATION]');
  for (const [pattern, label] of EXTRA_SENSITIVE_PATTERNS) {
    output = output.replace(pattern, label);
  }
  return output;
}

/**
 * Detects sensitive identifiers without echoing raw values back to UI/storage.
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
  GPS_PAIR_RE.lastIndex = 0;
  if (GPS_PAIR_RE.test(raw)) {
    GPS_PAIR_RE.lastIndex = 0;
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
 * Validates a user-entered masked reference label (e.g., "FL-****-42").
 * Accepts empty input as missing reference so residents can track without one.
 */
export function validateMaskedReferenceLabel(raw = '') {
  const cleaned = sanitizePlainText(String(raw ?? ''), {
    max: 60,
    multiline: false,
  });
  if (!cleaned) {
    return { ok: true, isMissing: true, sanitized: '', reason: '' };
  }

  const check = detectSensitiveData(cleaned, { max: 60, multiline: false });
  if (check.hasSensitiveData) {
    return {
      ok: false,
      isMissing: false,
      sanitized: check.redacted,
      reason:
        'Unmasked sensitive identifier detected. Use a masked label like "FL-****-42" or "Tehsil-Oct-Slip" instead of raw Aadhaar, phone, bank, policy, or full claim numbers.',
    };
  }

  if (/\d{6,}/.test(cleaned)) {
    return {
      ok: false,
      isMissing: false,
      sanitized: cleaned.replace(/\d{6,}/g, '****'),
      reason:
        'Long digit sequence rejected so full official IDs are not stored. Mask middle digits (e.g., "****-42").',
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
 * Rejects raw JSON strings containing prototype-polluting keys.
 */
export function hasUnsafeObjectKeys(rawJson = '') {
  if (typeof rawJson !== 'string') return false;
  return /"(?:__proto__|constructor|prototype)"\s*:/.test(rawJson);
}

/**
 * Ensures an official source URL uses HTTPS with no credentials, query string,
 * or fragment and resides on an allowlisted government/statutory host.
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
 * Returns a stripped HTTPS href for rendering an approved official source link.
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
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}
