/**
 * @file privacy.js
 * @description Privacy minimization, sensitive-data detection, upload blocking,
 * and safe URL helpers for the Disaster Relief Camp Registration Navigator (#8039).
 *
 * Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js`.
 */

import {
  minimizeForExternal,
  redactPersonalData,
  redactSecrets,
  stripUrlForSharing,
} from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

export const DISALLOWED_UPLOAD_KEYS = Object.freeze([
  'file',
  'files',
  'upload',
  'uploads',
  'attachment',
  'attachments',
  'photo',
  'photos',
  'documentFile',
  'documentCopy',
  'bankPassbook',
  'aadhaarCopy',
  'rationCardCopy',
  'blob',
  'dataUrl',
]);

const NAVIGATOR_SENSITIVE_PATTERNS = [
  [/\b[A-Za-z0-9._%+-]{2,}@[A-Za-z0-9.-]{2,}(?=\b|$)/g, '[REDACTED_CONTACT]'],
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_IFSC]'],
  [
    /\b(?:AADHAAR|UID|PAN|EPIC|PASSPORT|RATION|BPL|APL|BANK|ACCOUNT|ACCT|A\/C|IFSC|PFMS|DBT|CLAIM|CAMP|ACK|REF|CASE|DDMA|SDMA|FIR|UDID|ABHA|PMJAY|PM-JAY)\s*(?:NO\.?|NUM|NUMBER|ID)?\s*[:#=-]?\s*[A-Z0-9/-]{4,}\b/gi,
    '[REDACTED_REF]',
  ],
  [/\b(?:CAMP|CLM|ACK|REF|GRV|TKT|PFMS|DBT|DDMA|SDMA)-[A-Z0-9-]{3,}\b/gi, '[REDACTED_REF]'],
  [/\b(?:otp|pin|passcode|cvv)\s*[:=-]?\s*\d{3,8}\b/gi, '[REDACTED_CODE]'],
  [/\b\d{10,19}\b/g, '[REDACTED_NUMBER]'],
];

const GPS_PAIR_RE = /(?<!\d)-?\d{1,2}\.\d{3,}\s*[,;/]\s*-?\d{1,3}\.\d{3,}(?!\d)/g;

export function redactUserNote(value = '', { max = 1000, multiline = true } = {}) {
  const cleaned = sanitizePlainText(String(value ?? ''), { max, multiline });
  let output = minimizeForExternal(cleaned);
  output = output.replace(GPS_PAIR_RE, '[REDACTED_LOCATION]');
  for (const [pattern, replacement] of NAVIGATOR_SENSITIVE_PATTERNS) {
    output = output.replace(pattern, replacement);
  }
  return output;
}

export function inspectSensitiveInput(value = '', options = {}) {
  const raw = sanitizePlainText(String(value ?? ''), {
    max: options.max ?? 1000,
    multiline: options.multiline ?? true,
  });
  if (!raw) {
    return { hasSensitiveData: false, flags: [], redacted: '' };
  }

  const flags = [];
  if (redactSecrets(raw) !== raw) flags.push('credentials_or_tokens');
  if (redactPersonalData(raw) !== raw) flags.push('identity_or_contact');
  if (GPS_PAIR_RE.test(raw)) {
    GPS_PAIR_RE.lastIndex = 0;
    flags.push('precise_coordinates');
  }

  const redacted = redactUserNote(raw, options);
  if (redacted !== raw && flags.length === 0) {
    flags.push('id_bank_or_reference_number');
  }

  return {
    hasSensitiveData: redacted !== raw,
    flags: Array.from(new Set(flags)),
    redacted,
  };
}

export function hasDisallowedUploadFields(payload) {
  if (!payload || typeof payload !== 'object') return false;
  const blocked = new Set(DISALLOWED_UPLOAD_KEYS.map((key) => key.toLowerCase()));
  return Object.keys(payload).some((key) => blocked.has(key.toLowerCase()));
}

export function sanitizeDraftObject(input, depth = 0) {
  if (typeof input === 'string') {
    return redactUserNote(input, { max: 1200, multiline: true });
  }
  if (input === null || typeof input !== 'object') {
    return input;
  }
  if (depth >= 6) {
    return Array.isArray(input) ? [] : {};
  }
  if (Array.isArray(input)) {
    return input.map((item) => sanitizeDraftObject(item, depth + 1));
  }

  const blocked = new Set(DISALLOWED_UPLOAD_KEYS.map((key) => key.toLowerCase()));
  const out = {};
  for (const [key, value] of Object.entries(input)) {
    if (blocked.has(key.toLowerCase())) continue;
    out[key] = sanitizeDraftObject(value, depth + 1);
  }
  return out;
}

export function safeOfficialUrl(rawUrl = '') {
  const valid = safeHttpUrl(rawUrl);
  if (!valid) return '';
  return stripUrlForSharing(valid) || valid;
}
