/**
 * @file privacy.js
 * @description Data-minimization, redaction, safe URL checks, disallowed upload
 * guards, and CSV formula-injection escaping for the RTI Application Fee
 * Exemption and First Appeal Preparation Assistant (#7306).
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
  'bplCardFile',
  'idProof',
  'orderPdf',
  'appealPdf',
  'receiptFile',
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
  // Ration / BPL card identifiers (labeled or prefixed, must contain at least one digit)
  [/\b(?:bpl|ration|antyodaya|aay|phh)\s*(?:card\s*(?:no\.?|number|id|#|:|=)?|(?:no\.?|number|id|#|:|=))\s*(?=[A-Z0-9/-]*\d)[A-Z0-9/-]{4,}\b/gi, '[REDACTED_BPL_REF]'],
  [/\b(?:BPL|AAY|PHH)[/-](?=[A-Z0-9/-]*\d)[A-Z0-9/-]{4,}\b/gi, '[REDACTED_BPL_REF]'],
  // Live RTI / DoPT / CIC / SIC registration, diary, appeal, or file numbers
  [/\b(?:CIC|SIC|DOP&?T|RTI)\/[A-Z0-9&-]+\/[A-Z0-9&-]+\/\d{4}\/[A-Z0-9/-]+\b/gi, '[REDACTED_RTI_REF]'],
  [/\b(?:CIC|SIC|FA|SA|DA|DY|CP|COMP)[/-]\d{2,4}[/-][A-Z0-9/-]{3,}\b/gi, '[REDACTED_RTI_REF]'],
  [/\b(?:diary|appeal|file|registration|reg\.?|ipo|challan|receipt)\s*(?:no\.?|number|id|#|:|=)\s*[A-Z0-9/-]{4,}\b/gi, '[REDACTED_RTI_REF]'],
  // Postal/residential address lines (labeled)
  [/\b(?:house|flat|plot|door)\s*(?:no\.?|number|#|:|=)\s*[A-Z0-9/-]{1,12}\b/gi, '[REDACTED_ADDRESS]'],
  // Labeled personal / officer names
  [/\b(?:appellant|applicant|name|cpio|spio|pio|apio|faa|commissioner|officer)\s*[:=-]\s*[A-Za-z][A-Za-z .]{1,40}/gi, '[REDACTED_NAME]'],
];

const OFFICIAL_DOMAIN_SUFFIXES = ['.gov.in', '.nic.in'];

/**
 * Returns true only for HTTPS URLs hosted on official Indian government domains
 * (*.gov.in or *.nic.in) with no embedded credentials.
 */
export function isOfficialGovUrl(rawUrl) {
  const safe = safeHttpUrl(rawUrl);
  if (!safe) return false;
  try {
    const parsed = new URL(safe);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return OFFICIAL_DOMAIN_SUFFIXES.some(
      (suffix) => host === suffix.slice(1) || host.endsWith(suffix),
    );
  } catch {
    return false;
  }
}

/**
 * Deep check for disallowed file uploads, Blobs, or base64 data URLs.
 */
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

/**
 * Detects whether plain text contains likely sensitive personal data or secrets
 * without echoing the matched secret back to callers.
 */
export function findSensitiveDataCategories(text = '') {
  if (typeof text !== 'string' || !text.trim()) return [];
  const findings = new Set();

  if (redactSecrets(text) !== text) findings.add('secret_or_token');
  if (/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/.test(text)) findings.add('email');
  if (/(?<![\d])(?:\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?![\d])/.test(text)) findings.add('phone');
  if (/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/.test(text)) findings.add('aadhaar_like');
  if (/\b[A-Z]{5}[0-9]{4}[A-Z]\b/i.test(text)) findings.add('pan_like');
  if (/\b[A-Z]{3}[0-9]{7}\b/i.test(text)) findings.add('voter_id_like');
  if (/\b(?:otp|pin|passcode|mpin|cvv)\s*(?:is|code|:|=|-)?\s*\d{3,8}\b/i.test(text)) findings.add('otp_or_pin');
  if (/\b(?:a\/c|acct|account)\s*(?:no\.?|number|#|:|=)?\s*\d{9,18}\b/i.test(text)) findings.add('bank_account');
  if (/\b[A-Z]{4}0[A-Z0-9]{6}\b/i.test(text)) findings.add('ifsc');
  if (/\b[A-Za-z0-9._-]{2,}@(?:upi|ybl|okaxis|oksbi|okhdfcbank|okicici|paytm|ibl|axl|apl)\b/i.test(text)) {
    findings.add('upi');
  }
  if (
    /\b(?:bpl|ration|antyodaya|aay|phh)\s*(?:card\s*(?:no\.?|number|id|#|:|=)?|(?:no\.?|number|id|#|:|=))\s*(?=[A-Z0-9/-]*\d)[A-Z0-9/-]{4,}\b/i.test(text) ||
    /\b(?:BPL|AAY|PHH)[/-](?=[A-Z0-9/-]*\d)[A-Z0-9/-]{4,}\b/i.test(text)
  ) {
    findings.add('bpl_card_ref');
  }
  if (/\b(?:CIC|SIC|DOP&?T|RTI)\/[A-Z0-9&-]+\/[A-Z0-9&-]+\/\d{4}\/[A-Z0-9/-]+\b/i.test(text)) {
    findings.add('rti_ref');
  }
  if (/\b(?:diary|appeal|file|registration|reg\.?|ipo|challan|receipt)\s*(?:no\.?|number|id|#|:|=)\s*[A-Z0-9/-]{4,}\b/i.test(text)) {
    findings.add('rti_ref');
  }
  if (/\b(?:appellant|applicant|name|cpio|spio|pio|apio|faa|commissioner|officer)\s*[:=-]\s*[A-Za-z][A-Za-z .]{1,40}/i.test(text)) {
    findings.add('personal_name');
  }

  return Array.from(findings);
}

/**
 * Redacts personal data, secrets, RTI references, BPL card IDs, and HTML tags.
 */
export function redactGuideText(value, { max = 4000, multiline = true } = {}) {
  const cleaned = sanitizePlainText(value, { max, multiline });
  if (!cleaned) return '';
  let output = redactPersonalData(redactSecrets(cleaned));
  for (const [pattern, replacement] of EXTRA_SENSITIVE_PATTERNS) {
    output = output.replace(pattern, replacement);
  }
  return output;
}

/**
 * Recursively strips disallowed upload keys and redacts string values inside
 * objects before saving to localStorage or exporting.
 */
export function redactDraftObject(value, depth = 0) {
  if (typeof value === 'string') return redactGuideText(value);
  if (value === null || typeof value !== 'object') return value;
  if (depth >= 5) return Array.isArray(value) ? [] : {};
  if (Array.isArray(value)) {
    return value.map((item) => redactDraftObject(item, depth + 1));
  }
  const out = {};
  for (const [key, item] of Object.entries(value)) {
    if (DISALLOWED_UPLOAD_KEYS.includes(key)) continue;
    out[key] = redactDraftObject(item, depth + 1);
  }
  return out;
}

/**
 * Neutralizes spreadsheet formula injection (=, +, -, @, \t, \r) and properly
 * quotes CSV cells.
 */
export function escapeCsvCell(value) {
  const raw = value === null || value === undefined ? '' : redactGuideText(String(value), { max: 1000, multiline: false });
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${neutralized.replace(/"/g, '""')}"`;
}
