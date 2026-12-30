/**
 * Privacy-minimized redaction, coarse-location protection, upload blocking,
 * and URL safety helpers for Issue #8093.
 *
 * Reuses repository-level helpers (`src/utils/dataMinimization.js` and
 * `src/utils/safeContent.js`) and adds animal-reunification safeguards so
 * owners' private details and exact locations of vulnerable animals never enter
 * local drafts, unconfirmed community report drafts, or exported summaries.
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
  'image',
  'images',
  'petPhoto',
  'ownerPhoto',
  'idPhoto',
  'documentFile',
  'vetCertificateFile',
  'microchipScan',
  'blob',
  'dataUrl',
]);

const GPS_PAIR_PATTERN =
  /(?<!\d)-?\d{1,2}\.\d{3,}\s*[,;/]\s*-?\d{1,3}\.\d{3,}(?!\d)/g;

const EXACT_ADDRESS_PATTERNS = [
  // Door, house, flat, apartment, plot, unit, or street-number labels
  /\b(?:house|h\.?\s*no\.?|flat|apt\.?|apartment|door|plot|unit|room|shop|khasra|gali|lane|street|road)\s*(?:no\.?|number|#|:|-)?\s*\d+[A-Za-z0-9/-]*/gi,
  // Labelled postal / PIN codes
  /\b(?:pin(?:\s*code)?|postal(?:\s*code)?|zip)\s*[:#=-]?\s*\d{5,6}\b/gi,
];

const LABELLED_NAME_PATTERN =
  /\b(?:owner|guardian|caregiver|finder|reporter|caller|contact\s+name)\s*[:=-]\s*[A-Za-z][A-Za-z'.-]*(?:\s+(?!(?:phone|mobile|mob|tel|call|email|at|near|reported|contact|from|with|and|on|in|for|who|seen|found|lost)\b)[A-Za-z][A-Za-z'.-]*){0,2}/gi;

const PET_AND_OWNER_SENSITIVE_PATTERNS = [
  // Email or UPI / social handles (e.g., user@okaxis, @handle)
  [/\b[A-Za-z0-9._%+-]{2,}@[A-Za-z0-9.-]{2,}(?=\b|$)/g, '[REDACTED_CONTACT]'],
  // Labelled owner / guardian / reporter private names
  [LABELLED_NAME_PATTERN, '[REDACTED_NAME]'],
  // Microchip, RFID, collar/tag, kennel, licence, registration, or owner IDs
  [
    /\b(?:microchip|rfid|chip|collar|tag|licence|license|reg(?:istration)?|pet\s*id|owner\s*id|case|ref|ack|grv|tkt|camp|shelter)\s*(?:no\.?|num|number|id|#)?\s*[:#=-]?\s*[A-Z0-9-]{4,}\b/gi,
    '[REDACTED_ID]',
  ],
  // Medical, disability, ration, or health card IDs when explicitly labelled
  [
    /\b(?:udid|pmjay|pm-jay|abha|ration|bpl|apl|insurance|account|acct|a\/c|card)\s*(?:no\.?|num|number|id)?\s*[:#=-]?\s*[A-Z0-9-]{5,}\b/gi,
    '[REDACTED_ID]',
  ],
  // Bank IFSC codes
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_IFSC]'],
  // OTP, PIN, passcode, CVV
  [/\b(?:otp|passcode|cvv)\s*[:=-]?\s*\d{3,8}\b/gi, '[REDACTED_CODE]'],
  // 10 to 19 digit numeric strings (phones, microchips, bank accounts, IDs)
  [/\b\d{10,19}\b/g, '[REDACTED_NUMBER]'],
];

/**
 * Strips markup/control characters, secrets, owner personal identifiers,
 * exact addresses/GPS coordinates, and microchip/tag/account references.
 */
export function redactPetSensitiveText(
  value = '',
  { max = 1200, multiline = true } = {},
) {
  const cleaned = sanitizePlainText(String(value ?? ''), { max, multiline });
  let output = minimizeForExternal(cleaned);
  output = output.replace(GPS_PAIR_PATTERN, '[REDACTED_LOCATION]');
  for (const pattern of EXACT_ADDRESS_PATTERNS) {
    output = output.replace(pattern, '[REDACTED_ADDRESS]');
  }
  for (const [pattern, replacement] of PET_AND_OWNER_SENSITIVE_PATTERNS) {
    output = output.replace(pattern, replacement);
  }
  return output;
}

/**
 * Checks whether automatic redaction would modify user-supplied text and
 * reports which safeguard categories triggered.
 */
export function detectPetSensitiveData(value = '', options = {}) {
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
  for (const pattern of EXACT_ADDRESS_PATTERNS) {
    pattern.lastIndex = 0;
    if (pattern.test(raw)) {
      flags.push('exact_street_address');
      break;
    }
  }
  if (
    /\b(?:microchip|rfid|chip|collar|tag|licence|license|owner\s*id|pet\s*id)\b/i.test(raw)
  ) {
    const redactedCheck = redactPetSensitiveText(raw, options);
    if (redactedCheck.includes('[REDACTED_ID]') || redactedCheck.includes('[REDACTED_NUMBER]')) {
      flags.push('animal_or_owner_identifier');
    }
  }
  if (/\b(?:owner|guardian|caregiver|finder|reporter|caller|contact\s+name)\s*[:=-]/i.test(raw)) {
    flags.push('owner_or_contact_name');
  }

  const redacted = redactPetSensitiveText(raw, options);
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
 * Recursively strips disallowed upload keys and redacts all string leaves
 * before local persistence or export.
 */
export function redactDraftObject(input, depth = 0) {
  if (typeof input === 'string') {
    return redactPetSensitiveText(input, { max: 1500, multiline: true });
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

  const disallowed = new Set(DISALLOWED_UPLOAD_KEYS.map((k) => k.toLowerCase()));
  const out = {};
  for (const [key, val] of Object.entries(input)) {
    if (disallowed.has(key.toLowerCase())) continue;
    out[key] = redactDraftObject(val, depth + 1);
  }
  return out;
}

/**
 * Returns an origin+path HTTPS URL stripped of query strings and fragments,
 * or empty string if unsafe.
 */
export function safeStrippedUrl(value) {
  const safe = safeHttpUrl(value);
  if (!safe) return '';
  try {
    const parsed = new URL(safe);
    if (parsed.protocol !== 'https:') return '';
    return stripUrlForSharing(parsed.href);
  } catch {
    return '';
  }
}

/**
 * Masks any user-supplied coarse area text and rejects exact GPS or door/flat
 * numbers from being labelled safe for public display.
 */
export function sanitizeCoarseArea(value = '') {
  const raw = sanitizePlainText(String(value ?? ''), { max: 120, multiline: false });
  const detection = detectPetSensitiveData(raw, { max: 120, multiline: false });
  return {
    text: detection.redacted,
    wasRedacted: detection.hasSensitiveData,
    flags: detection.flags,
  };
}
