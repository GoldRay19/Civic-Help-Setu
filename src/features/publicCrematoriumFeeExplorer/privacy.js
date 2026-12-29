/**
 * @file privacy.js
 * @description Privacy minimization, sensitive reference redaction, disallowed upload
 * stripping, and export-safe sanitization for the Public Crematorium and Burial Ground
 * Service Standards and Fee Disclosure Explorer (#6438).
 *
 * Reuses repository helpers `redactPersonalData`, `redactSecrets`, and `stripUrlForSharing`
 * from `src/utils/dataMinimization.js` and `safeHttpUrl` / `sanitizePlainText` from
 * `src/utils/safeContent.js`.
 */

import {
  redactPersonalData,
  redactSecrets,
  stripUrlForSharing,
} from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

export const DISALLOWED_UPLOAD_KEYS = Object.freeze([
  'file',
  'files',
  'photo',
  'photos',
  'image',
  'images',
  'attachment',
  'attachments',
  'deathCertificate',
  'death_certificate',
  'mccdFile',
  'aadhaarFile',
  'idProof',
  'id_proof',
  'receiptImage',
  'receipt_image',
  'certificateFile',
  'documentFile',
  'dataUrl',
  'data_url',
  'base64',
  'blob',
]);

const DISALLOWED_KEY_SET = new Set(DISALLOWED_UPLOAD_KEYS.map((k) => k.toLowerCase()));

const EXTRA_PERSONAL_PATTERNS = [
  // Cremation/burial slips, death registration numbers, receipts, complaint tokens
  [
    /\b(?:CREM|BUR|CEM|DTH|RBD|RCPT|REC|SLIP|ACK|CMP|CPL|APP|MEMO)[-/][A-Z0-9][A-Z0-9-/]{3,}\b/gi,
    '[REDACTED_REF]',
  ],
  // Labeled reference values entered in free text
  [
    /\b(slip|receipt|death\s*reg(?:istration)?|certificate|registration|booking|token|complaint|grievance|acknowledgement|ack|challan|file|docket|reference|ref)\s*(?:no\.?|number|id|#)\s*[:=-]?\s*[A-Z0-9][A-Z0-9/_-]{2,}/gi,
    '$1 ref: [REDACTED_REF]',
  ],
  // UPI handles
  [
    /\b[A-Za-z0-9._-]{2,}@(?:upi|ybl|ibl|axl|okaxis|okhdfcbank|okicici|oksbi|paytm|apl|ikwik|pingpay|fbl|jupiteraxis)\b/gi,
    '[REDACTED_UPI]',
  ],
  // Indian IFSC codes
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/g, '[REDACTED_IFSC]'],
  // Labeled bank account numbers
  [
    /\b(bank\s*account|account|a\/c|acct)\s*(?:no\.?|number|#)?\s*[:=-]?\s*\d[\d\s-]{7,19}\d\b/gi,
    '$1: [REDACTED_ACCOUNT]',
  ],
  // Card-like 13-19 digit sequences (spaced/dashed or contiguous)
  [/(?<!\d)(?:\d[ -]?){12,18}\d(?!\d)/g, '[REDACTED_NUMBER]'],
  // Labeled STD landline phone numbers
  [
    /\b(tel|phone|call|helpline|mobile|contact)\s*[:=-]?\s*0\d{2,4}[\s-]\d{6,8}\b/gi,
    '$1: [REDACTED_PHONE]',
  ],
  // Labeled OTP or passcodes (avoid stripping bare street/ward numbers)
  [
    /\b(otp|passcode|mpin|pin\s*code\s*secret|verification\s*code)\s*[:=-]?\s*\d{4,8}\b/gi,
    '$1: [REDACTED_SECRET]',
  ],
  // Labeled personal names (deceased, informant, relative, applicant, staff, caretaker)
  [
    /\b(deceased(?:\s+name)?|informant(?:\s+name)?|applicant(?:\s+name)?|relative(?:\s+name)?|family\s+member|next\s+of\s+kin|caretaker|attendant|staff(?:\s+name)?|contractor(?:\s+name)?|officer(?:\s+name)?)\s*[:=-]\s*(?:(?:shri|smt|mr|mrs|ms|dr)\.?\s+)?[A-Za-z][A-Za-z.' ]{1,48}(?=[,;\n.]|$)/gi,
    '$1: [REDACTED_NAME]',
  ],
  // Street address markers with door/flat/house numbers
  [
    /\b(flat|house|h\.?\s*no\.?|door|plot|apartment|apt)\s*[:=-]?\s*[A-Z0-9/-]+(?:,\s*[^,;\n]{2,40})?/gi,
    '$1: [REDACTED_ADDRESS]',
  ],
];

const REDACTION_MARKER_RE =
  /\[REDACTED_(?:EMAIL|PHONE|AADHAAR|PAN|ID|REF|LOCATION|UPI|IFSC|ACCOUNT|NUMBER|SECRET|NAME|ADDRESS)\]/;

/**
 * Strips HTML/control chars and redacts secrets, personal identifiers, and user-entered
 * facility/complaint references. Returns both the cleaned text and whether redaction occurred.
 *
 * @param {unknown} input
 * @param {{ max?: number, multiline?: boolean }} [options]
 * @returns {{ text: string, wasRedacted: boolean, findings: string[] }}
 */
export function redactSensitiveInput(input, { max = 2500, multiline = true } = {}) {
  const plain = sanitizePlainText(input, { max, multiline });
  if (!plain) {
    return { text: '', wasRedacted: false, findings: [] };
  }

  let output = redactSecrets(plain);
  output = redactPersonalData(output);
  for (const [pattern, replacement] of EXTRA_PERSONAL_PATTERNS) {
    output = output.replace(pattern, replacement);
  }

  const findings = Array.from(
    new Set(
      (
        output.match(
          /\[REDACTED_(?:EMAIL|PHONE|AADHAAR|PAN|ID|REF|LOCATION|UPI|IFSC|ACCOUNT|NUMBER|SECRET|NAME|ADDRESS)\]/g,
        ) || []
      ).map((tag) => tag.replace(/^\[REDACTED_|\]$/g, '').toLowerCase()),
    ),
  );

  return {
    text: output,
    wasRedacted: output !== plain || REDACTION_MARKER_RE.test(output),
    findings,
  };
}

/**
 * Convenience helper returning only redacted text.
 * @param {unknown} input
 * @param {{ max?: number, multiline?: boolean }} [options]
 * @returns {string}
 */
export function scrubText(input, options) {
  return redactSensitiveInput(input, options).text;
}

/**
 * Detects whether a raw text string contains personal data or sensitive reference numbers.
 * @param {unknown} input
 * @returns {boolean}
 */
export function containsSensitiveData(input) {
  return redactSensitiveInput(input).wasRedacted;
}

/**
 * Returns any disallowed upload/attachment keys found in an object (case-insensitive).
 * @param {unknown} record
 * @returns {string[]}
 */
export function findDisallowedUploadKeys(record) {
  if (!record || typeof record !== 'object') return [];
  const found = [];
  const stack = [record];
  const seen = new Set();

  while (stack.length > 0) {
    const current = stack.pop();
    if (!current || typeof current !== 'object' || seen.has(current)) continue;
    seen.add(current);

    if (Array.isArray(current)) {
      for (const item of current) {
        if (item && typeof item === 'object') stack.push(item);
      }
      continue;
    }

    for (const [key, value] of Object.entries(current)) {
      if (DISALLOWED_KEY_SET.has(key.toLowerCase())) {
        found.push(key);
      } else if (value && typeof value === 'object') {
        stack.push(value);
      }
    }
  }

  return Array.from(new Set(found));
}

/**
 * Recursively strips disallowed upload keys and redacts strings prior to local storage
 * or export. Depth-bounded to guard against circular or pathological objects.
 *
 * @param {unknown} value
 * @param {number} [depth]
 * @returns {unknown}
 */
export function sanitizeRecordForStorage(value, depth = 0) {
  if (typeof value === 'string') return scrubText(value);
  if (value === null || typeof value !== 'object') return value;
  if (depth >= 8) return Array.isArray(value) ? [] : {};
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeRecordForStorage(item, depth + 1));
  }
  const clean = {};
  for (const [key, item] of Object.entries(value)) {
    if (DISALLOWED_KEY_SET.has(key.toLowerCase())) continue;
    clean[key] = sanitizeRecordForStorage(item, depth + 1);
  }
  return clean;
}

/**
 * Sanitizes an external URL before placing it inside exported reports or share links.
 * Strips query parameters and fragments and enforces http/https only.
 * @param {unknown} url
 * @returns {string}
 */
export function sanitizeExportUrl(url) {
  const safe = safeHttpUrl(url);
  if (!safe) return '';
  return stripUrlForSharing(safe);
}

/**
 * Neutralizes spreadsheet formula injection (CWE-1236) and formats a CSV cell safely.
 * @param {unknown} value
 * @returns {string}
 */
export function sanitizeCsvCell(value) {
  const text = value === null || value === undefined ? '' : scrubText(String(value), { max: 4000 });
  const neutralized = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  const escaped = neutralized.replace(/"/g, '""');
  return `"${escaped}"`;
}

/**
 * Builds a non-identifying local draft marker without storing raw citizen reference numbers.
 * Preserves only the last 2 characters of an optional user-supplied reference (if length >= 6)
 * so the user can recognize which local slip/receipt they are tracking without persisting it.
 *
 * @param {unknown} rawReference
 * @returns {{ maskedRef: string, supplied: boolean, wasMasked: boolean }}
 */
export function maskUserReference(rawReference) {
  const cleaned = sanitizePlainText(rawReference, { max: 120, multiline: false });
  if (!cleaned) {
    return { maskedRef: '', supplied: false, wasMasked: false };
  }
  // If input looks like Aadhaar/email/phone/PAN, fully redact instead of leaking tail chars.
  const redaction = redactSensitiveInput(cleaned, { max: 120, multiline: false });
  if (
    redaction.findings.some((f) =>
      ['aadhaar', 'email', 'phone', 'pan', 'upi', 'ifsc', 'account', 'secret'].includes(f),
    )
  ) {
    return { maskedRef: '[REDACTED_SENSITIVE_REF]', supplied: true, wasMasked: true };
  }
  const compact = cleaned.replace(/[^A-Za-z0-9]/g, '');
  if (compact.length <= 2) {
    return { maskedRef: '••', supplied: true, wasMasked: true };
  }
  const tail = compact.slice(-2).toUpperCase();
  return { maskedRef: `••••${tail}`, supplied: true, wasMasked: true };
}
