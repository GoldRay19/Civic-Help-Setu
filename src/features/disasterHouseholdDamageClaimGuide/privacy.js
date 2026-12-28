/**
 * @file privacy.js
 * @description Privacy-minimized redaction, upload-blocking, and URL safety
 * helpers for the Disaster Relief Household Damage Claim Guide (#7322).
 *
 * Reuses repository-level helpers (`src/utils/dataMinimization.js` and
 * `src/utils/safeContent.js`) and adds claim-specific masking so Aadhaar,
 * bank/IFSC/UPI, OTPs, live claim/panchnama/FIR IDs, and GPS coordinates
 * never enter local drafts, exports, or correction report drafts.
 */

import {
  minimizeForExternal,
  redactPersonalData,
  redactSecrets,
  stripUrlForSharing,
} from '../../utils/dataMinimization.js';
import {
  safeHttpUrl,
  sanitizePlainText,
} from '../../utils/safeContent.js';

export const DISALLOWED_UPLOAD_KEYS = Object.freeze([
  'file',
  'files',
  'upload',
  'uploads',
  'attachment',
  'attachments',
  'photo',
  'photos',
  'damagePhoto',
  'image',
  'images',
  'documentFile',
  'bankPassbook',
  'rationCard',
  'idProof',
  'blob',
  'dataUrl',
]);

const CLAIM_SENSITIVE_PATTERNS = [
  // Email or UPI handles (e.g., name@okaxis)
  [/\b[A-Za-z0-9._%+-]{2,}@[A-Za-z0-9.-]{2,}(?=\b|$)/g, '[REDACTED_CONTACT]'],
  // Bank IFSC codes
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_IFSC]'],
  // Disaster claim / panchnama / FIR / ration / house / bank references
  [
    /\b(?:CLAIM|PANCHNAMA|SURVEY|FIR|GD|RATION|BPL|APL|PFMS|DBT|ACCOUNT|ACCT|A\/C|UDID|PMJAY|PM-JAY|ABHA|ACK|REF|CASE|DDMA|SDMA)\s*(?:NO\.?|NUM|NUMBER|ID)?\s*[:#=-]?\s*[A-Z0-9/-]{4,}\b/gi,
    '[REDACTED_REF]',
  ],
  // Prefixed IDs (CLM-..., PNH-..., FIR-..., DBT-...)
  [/\b(?:CLM|PNH|FIR|DBT|PFMS|REL|SURV|DDMA|SDMA|ACK|GRV|TKT)-[A-Z0-9-]{3,}\b/gi, '[REDACTED_REF]'],
  // OTP, PIN, passcode, CVV
  [/\b(?:otp|pin|passcode|cvv)\s*[:=-]?\s*\d{3,8}\b/gi, '[REDACTED_CODE]'],
  // Long numeric strings (bank accounts, landlines, ration IDs, policy IDs)
  [/\b\d{10,19}\b/g, '[REDACTED_NUMBER]'],
];

const GPS_PAIR_PATTERN =
  /(?<!\d)-?\d{1,2}\.\d{3,}\s*[,;/]\s*-?\d{1,3}\.\d{3,}(?!\d)/g;

/**
 * Strips markup/control chars, credentials, personal identifiers, sensitive
 * disaster/bank/claim references, and GPS coordinates.
 */
export function redactClaimSensitiveText(
  value = '',
  { max = 1200, multiline = true } = {},
) {
  const cleaned = sanitizePlainText(String(value ?? ''), { max, multiline });
  let output = minimizeForExternal(cleaned);
  output = output.replace(GPS_PAIR_PATTERN, '[REDACTED_LOCATION]');
  for (const [pattern, replacement] of CLAIM_SENSITIVE_PATTERNS) {
    output = output.replace(pattern, replacement);
  }
  return output;
}

/**
 * Detects whether sensitive data would be masked without returning raw secrets.
 */
export function detectClaimSensitiveData(value = '', options = {}) {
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
  if (GPS_PAIR_PATTERN.test(raw)) {
    GPS_PAIR_PATTERN.lastIndex = 0;
    flags.push('precise_coordinates');
  }

  const redacted = redactClaimSensitiveText(raw, options);
  if (redacted !== raw && flags.length === 0) {
    flags.push('sensitive_reference_or_contact');
  }

  return {
    hasSensitiveData: redacted !== raw,
    flags: Array.from(new Set(flags)),
    redacted,
  };
}

/**
 * Recursively removes disallowed upload keys and redacts string values.
 */
export function redactDraftObject(input, depth = 0) {
  if (typeof input === 'string') {
    return redactClaimSensitiveText(input, { max: 1500, multiline: true });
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

  const blocked = new Set(DISALLOWED_UPLOAD_KEYS.map((k) => k.toLowerCase()));
  const out = {};
  for (const [key, value] of Object.entries(input)) {
    if (blocked.has(key.toLowerCase())) continue;
    out[key] = redactDraftObject(value, depth + 1);
  }
  return out;
}

/**
 * Returns true if an object contains any disallowed upload payload key.
 */
export function hasDisallowedUploadFields(payload) {
  if (!payload || typeof payload !== 'object') return false;
  const blocked = new Set(DISALLOWED_UPLOAD_KEYS.map((k) => k.toLowerCase()));
  return Object.keys(payload).some((key) => blocked.has(key.toLowerCase()));
}

/**
 * Strips query string and fragment from a valid http(s) URL.
 */
export function safeStrippedUrl(url = '') {
  const valid = safeHttpUrl(url);
  if (!valid) return '';
  return stripUrlForSharing(valid) || valid;
}
