/**
 * Privacy-minimized redaction, validation, and URL safety helpers (#6961).
 *
 * Reuses repository-level utilities (`src/utils/dataMinimization.js` and
 * `src/utils/safeContent.js`) and adds shelter-directory-specific masking so
 * personal, medical, disability, identity, and exact-location data never enter
 * local drafts, exports, or correction report drafts.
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
  'documentFile',
  'idPhoto',
  'medicalRecord',
  'disabilityCertificateFile',
  'photo',
  'image',
  'blob',
  'dataUrl',
]);

const SHELTER_SENSITIVE_PATTERNS = [
  // Email or UPI handles (e.g., user@okaxis, citizen@domain.in)
  [/\b[A-Za-z0-9._%+-]{2,}@[A-Za-z0-9.-]{2,}(?=\b|$)/g, '[REDACTED_CONTACT]'],
  // Bank IFSC codes (4 letters + 0 + 6 alphanumeric)
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_IFSC]'],
  // Medical, disability, ration, and health card IDs when explicitly labelled
  [
    /\b(?:UDID|PMJAY|PM-JAY|ABHA|RATION|BPL|APL|DISABILITY|MEDICAL|INSURANCE|ACCOUNT|ACCT|A\/C|CARD)\s*(?:NO\.?|NUM|NUMBER|ID)?\s*[:#=-]?\s*[A-Z0-9-]{5,}\b/gi,
    '[REDACTED_ID]',
  ],
  // Shelter, camp, evacuation, relief, grievance, or official notice references
  [
    /\b(?:DDMA|SDMA|NDMA|SHL|SHELTER|CAMP|EVAC|RELIEF|CORR|NOTICE|REF|ACK|GRV|TKT|EMP|BADGE|WARD|CASE)-[A-Z0-9-]{3,}\b/gi,
    '[REDACTED_REF]',
  ],
  // OTP, PIN, or passcode mentions
  [/\b(?:otp|pin|passcode|cvv)\s*[:=-]?\s*\d{3,8}\b/gi, '[REDACTED_CODE]'],
  // 10 to 19 digit numeric strings (landline, bank account, card, ID numbers)
  [/\b\d{10,19}\b/g, '[REDACTED_NUMBER]'],
];

const GPS_PAIR_PATTERN =
  /(?<!\d)-?\d{1,2}\.\d{3,}\s*[,;/]\s*-?\d{1,3}\.\d{3,}(?!\d)/g;

/**
 * Strips markup/control characters, secrets, personal identifiers, sensitive
 * shelter/medical IDs, bank/IFSC/UPI details, and precise GPS coordinates.
 */
export function redactShelterSensitiveText(
  value = '',
  { max = 1200, multiline = true } = {},
) {
  const cleaned = sanitizePlainText(String(value ?? ''), { max, multiline });
  let output = minimizeForExternal(cleaned);
  output = output.replace(GPS_PAIR_PATTERN, '[REDACTED_LOCATION]');
  for (const [pattern, replacement] of SHELTER_SENSITIVE_PATTERNS) {
    output = output.replace(pattern, replacement);
  }
  return output;
}

/**
 * Detects whether automatic redaction would alter user-supplied text.
 */
export function detectShelterSensitiveData(value = '', options = {}) {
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
  const redacted = redactShelterSensitiveText(raw, options);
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
 * Removes disallowed upload keys and redacts string values recursively before
 * saving a local draft or exporting a summary.
 */
export function redactDraftObject(input, depth = 0) {
  if (typeof input === 'string') {
    return redactShelterSensitiveText(input, { max: 1500, multiline: true });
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
 * Validates that a value contains no blocked file-upload payload.
 */
export function hasDisallowedUploadFields(payload) {
  if (!payload || typeof payload !== 'object') return false;
  const blocked = new Set(DISALLOWED_UPLOAD_KEYS.map((k) => k.toLowerCase()));
  return Object.keys(payload).some((key) => blocked.has(key.toLowerCase()));
}

/**
 * Returns a clean http(s) URL without query strings or fragments.
 */
export function safeStrippedUrl(url = '') {
  const valid = safeHttpUrl(url);
  if (!valid) return '';
  return stripUrlForSharing(valid) || valid;
}
