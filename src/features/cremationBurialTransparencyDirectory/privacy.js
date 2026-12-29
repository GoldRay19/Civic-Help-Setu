/**
 * @file privacy.js
 * @description Defense-in-depth data minimization, PII/secret redaction, and upload
 * blocking helpers for the Cremation and Burial Ground Service Transparency Directory (#7326).
 * Reuses repository utilities from `src/utils/dataMinimization.js` and `src/utils/safeContent.js`.
 */

import { redactPersonalData, redactSecrets, stripUrlForSharing } from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

export const BLOCKED_UPLOAD_KEYS = new Set([
  'file',
  'files',
  'photo',
  'photos',
  'image',
  'images',
  'attachment',
  'attachments',
  'dataurl',
  'base64',
  'blob',
  'deathcertificate',
  'mccdfile',
  'aadhaarfile',
]);

const EXTRA_REDACTION_PATTERNS = [
  // OTP / PIN mentions
  [/\b(?:otp|pin|passcode)\s*[:=-]?\s*\d{4,8}\b/gi, '[REDACTED_OTP]'],
  // Bank IFSC
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/g, '[REDACTED_IFSC]'],
  // UPI IDs (simple pattern after email redaction safety)
  [/\b[A-Za-z0-9._-]{2,}@(?:upi|ybl|okaxis|okhdfcbank|okicici|oksbi|ibl|axl|paytm)\b/gi, '[REDACTED_UPI]'],
  // Payment card / long account numbers (9 to 18 digits)
  [/\b(?:\d[\s-]?){13,19}\b/g, '[REDACTED_CARD_OR_ACCOUNT]'],
  // Cremation/burial receipt or registration numbers when labeled
  [/\b(?:receipt|reg(?:istration)?|certificate|ticket|complaint|ref(?:erence)?|slip)\s*(?:no\.?|number|id|#)\s*[:=-]?\s*[A-Z0-9/-]{4,}\b/gi, '[REDACTED_ID]'],
  // Labeled personal / deceased / informant / caretaker names
  [/\b(?:deceased|informant|applicant|caretaker|staff|officer|name)\s*[:=-]\s*[A-Za-z][A-Za-z .'-]{1,40}/gi, '[REDACTED_NAME]'],
];

export function redactSensitiveText(input, { max = 2000 } = {}) {
  const cleaned = sanitizePlainText(input ?? '', { max, multiline: true });
  if (!cleaned) return { text: '', wasRedacted: false };

  let out = redactSecrets(redactPersonalData(cleaned));
  for (const [pattern, replacement] of EXTRA_REDACTION_PATTERNS) {
    out = out.replace(pattern, replacement);
  }
  return {
    text: out,
    wasRedacted: out !== cleaned,
  };
}

export function hasDisallowedUploadKeys(obj) {
  if (!obj || typeof obj !== 'object') return false;
  return Object.keys(obj).some((key) => BLOCKED_UPLOAD_KEYS.has(key.toLowerCase()));
}

export function sanitizeDraftFields(raw = {}) {
  const redactedFields = [];
  const cleanObject = {};
  if (!raw || typeof raw !== 'object') {
    return { draft: cleanObject, redactedFields, blockedUploads: false };
  }

  let blockedUploads = false;
  for (const [key, value] of Object.entries(raw)) {
    if (BLOCKED_UPLOAD_KEYS.has(key.toLowerCase())) {
      blockedUploads = true;
      continue;
    }
    if (typeof value === 'string') {
      const { text, wasRedacted } = redactSensitiveText(value);
      cleanObject[key] = text;
      if (wasRedacted) redactedFields.push(key);
    } else if (Array.isArray(value)) {
      cleanObject[key] = value
        .filter((item) => typeof item === 'string')
        .map((item) => redactSensitiveText(item).text);
    } else if (typeof value === 'boolean' || typeof value === 'number') {
      cleanObject[key] = value;
    }
  }

  return { draft: cleanObject, redactedFields, blockedUploads };
}

export function safeOfficialLink(url) {
  const safe = safeHttpUrl(url);
  if (!safe) return '';
  return stripUrlForSharing(safe);
}
