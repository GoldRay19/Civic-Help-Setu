/**
 * @file privacy.js
 * @description Data-minimization, redaction, safe URL handling, and disallowed
 * upload guards for the RTI Second Appeal & Hearing Preparation guide (#6948).
 * Reuses shared repository utilities directly so security rules stay consistent.
 */

import {
  redactPersonalData,
  redactSecrets,
  stripUrlForSharing,
} from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

export { safeHttpUrl, sanitizePlainText, stripUrlForSharing };

export const DISALLOWED_UPLOAD_KEYS = Object.freeze([
  'file',
  'files',
  'attachment',
  'attachments',
  'upload',
  'uploads',
  'blob',
  'dataUrl',
  'dataURL',
  'base64',
  'documentFile',
  'idProof',
  'orderPdf',
  'appealPdf',
  'signature',
]);

const EXTRA_SENSITIVE_PATTERNS = [
  // OTP / PIN / passcode / CVV style entries
  [/\b(?:otp|pin|passcode|mpin|cvv)\s*(?:is|code|:|=|-)?\s*\d{3,8}\b/gi, '[REDACTED_OTP]'],
  // Bank account numbers (labeled)
  [/\b(?:a\/c|acct|account)\s*(?:no\.?|number|#|:|=)?\s*\d{9,18}\b/gi, '[REDACTED_ACCOUNT]'],
  // IFSC codes (4 letters + 0 + 6 alphanumeric)
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_IFSC]'],
  // UPI handles (common bank/PSP suffixes)
  [/\b[A-Za-z0-9._-]{2,}@(?:upi|ybl|okaxis|oksbi|okhdfcbank|okicici|paytm|ibl|axl|apl)\b/gi, '[REDACTED_UPI]'],
  // Card-like 13-19 digit groups
  [/\b(?:\d[ -]*?){13,19}\b/g, '[REDACTED_CARD]'],
  // Live CIC/SIC/DoPT/RTI file, appeal, or diary numbers
  [/\b(?:CIC|SIC|DOP&?T|RTI)\/[A-Z0-9&-]+\/[A-Z0-9&-]+\/\d{4}\/[A-Z0-9/-]+\b/gi, '[REDACTED_RTI_REF]'],
  [/\b(?:CIC|SIC|FA|SA|DA|DY|CP|COMP)[/-]\d{2,4}[/-][A-Z0-9/-]{3,}\b/gi, '[REDACTED_RTI_REF]'],
  [/\b(?:diary|appeal|file|registration|reg\.?)\s*(?:no\.?|number|id|#|:|=)\s*[A-Z0-9/-]{4,}\b/gi, '[REDACTED_RTI_REF]'],
  // Personal name labels (appellant, applicant, CPIO, SPIO, FAA, officer, name)
  [/\b(?:appellant|applicant|name|cpio|spio|pio|faa|commissioner|officer)\s*[:=-]\s*[A-Za-z][A-Za-z .]{1,40}/gi, '[REDACTED_NAME]'],
];

export function hasDisallowedUpload(value) {
  if (!value || typeof value !== 'object') return false;
  if (typeof File !== 'undefined' && value instanceof File) return true;
  if (typeof Blob !== 'undefined' && value instanceof Blob) return true;

  const stack = [value];
  const seen = new WeakSet();
  while (stack.length > 0) {
    const current = stack.pop();
    if (!current || typeof current !== 'object') continue;
    if (seen.has(current)) continue;
    seen.add(current);

    if (Array.isArray(current)) {
      for (const item of current) {
        if (item && typeof item === 'object') stack.push(item);
      }
      continue;
    }

    for (const [key, val] of Object.entries(current)) {
      if (DISALLOWED_UPLOAD_KEYS.includes(key)) {
        if (val !== null && val !== undefined && val !== '' && val !== false) {
          return true;
        }
      }
      if (typeof File !== 'undefined' && val instanceof File) return true;
      if (typeof Blob !== 'undefined' && val instanceof Blob) return true;
      if (typeof val === 'string' && /^data:[a-z0-9/+-]+;base64,/i.test(val.trim())) {
        return true;
      }
      if (val && typeof val === 'object') stack.push(val);
    }
  }
  return false;
}

export function detectSensitiveFindings(text) {
  if (typeof text !== 'string' || !text.trim()) return [];
  const findings = new Set();

  if (redactSecrets(text) !== text) findings.add('credential_or_token');
  if (redactPersonalData(text) !== text) findings.add('personal_identifier');

  if (/\b(?:otp|pin|passcode|mpin|cvv)\s*(?:is|code|:|=|-)?\s*\d{3,8}\b/i.test(text)) {
    findings.add('otp_or_pin');
  }
  if (/\b(?:a\/c|acct|account)\s*(?:no\.?|number|#|:|=)?\s*\d{9,18}\b/i.test(text)) {
    findings.add('bank_account');
  }
  if (/\b[A-Z]{4}0[A-Z0-9]{6}\b/i.test(text)) {
    findings.add('ifsc_code');
  }
  if (/\b[A-Za-z0-9._-]{2,}@(?:upi|ybl|okaxis|oksbi|okhdfcbank|okicici|paytm|ibl|axl|apl)\b/i.test(text)) {
    findings.add('upi_id');
  }
  if (/\b(?:\d[ -]*?){13,19}\b/.test(text)) {
    findings.add('card_number');
  }
  if (
    /\b(?:CIC|SIC|DOP&?T|RTI)\/[A-Z0-9&-]+\/[A-Z0-9&-]+\/\d{4}\/[A-Z0-9/-]+\b/i.test(text) ||
    /\b(?:CIC|SIC|FA|SA|DA|DY|CP|COMP)[/-]\d{2,4}[/-][A-Z0-9/-]{3,}\b/i.test(text) ||
    /\b(?:diary|appeal|file|registration|reg\.?)\s*(?:no\.?|number|id|#|:|=)\s*[A-Z0-9/-]{4,}\b/i.test(text)
  ) {
    findings.add('rti_reference_number');
  }
  if (/\b(?:appellant|applicant|name|cpio|spio|pio|faa|commissioner|officer)\s*[:=-]\s*[A-Za-z][A-Za-z .]{1,40}/i.test(text)) {
    findings.add('personal_name');
  }

  return Array.from(findings);
}

export function redactGuideText(input, { max = 2000, multiline = true } = {}) {
  const cleaned = sanitizePlainText(input, { max, multiline });
  if (!cleaned) return '';
  let out = redactSecrets(cleaned);
  out = redactPersonalData(out);
  for (const [pattern, replacement] of EXTRA_SENSITIVE_PATTERNS) {
    out = out.replace(pattern, replacement);
  }
  return out;
}

export function redactDraftObject(rawDraft = {}) {
  const redactedFields = [];
  const draft = {};

  for (const [key, value] of Object.entries(rawDraft || {})) {
    if (DISALLOWED_UPLOAD_KEYS.includes(key)) {
      redactedFields.push(key);
      continue;
    }
    if (typeof value === 'string') {
      const next = redactGuideText(value, { max: 2000, multiline: true });
      if (next !== sanitizePlainText(value, { max: 2000, multiline: true })) {
        redactedFields.push(key);
      }
      draft[key] = next;
    } else if (Array.isArray(value)) {
      draft[key] = value.map((item) =>
        typeof item === 'string' ? redactGuideText(item, { max: 400, multiline: false }) : item,
      );
    } else {
      draft[key] = value;
    }
  }

  return { draft, redactedFields };
}
