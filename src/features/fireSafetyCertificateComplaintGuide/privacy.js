/**
 * Privacy, redaction, and upload-blocking helpers for Fire Safety Certificate
 * Verification and Building Inspection Complaint Guide (#6960).
 *
 * Reuses repository-wide helpers from `dataMinimization.js` and `safeContent.js`,
 * plus domain-specific detectors for fire-certificate serials, flat/unit details,
 * grievance/ticket numbers, OTPs, and payment/bank details.
 */

import {
  redactPersonalData,
  redactSecrets,
  stripUrlForSharing,
} from '../../utils/dataMinimization.js';
import { sanitizePlainText, safeHttpUrl } from '../../utils/safeContent.js';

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
  'video',
  'pdf',
  'documentBlob',
  'certificateFile',
  'idProof',
]);

const DOMAIN_SENSITIVE_PATTERNS = [
  {
    code: 'otp',
    label: 'One-time password (OTP)',
    pattern: /\b(?:otp|one[\s-]?time[\s-]?pass(?:word|code))\s*(?:is|:|=)?\s*\d{4,8}\b/gi,
    replacement: '[REDACTED_OTP]',
  },
  {
    code: 'bank_ifsc_upi',
    label: 'Bank IFSC / UPI / card identifier',
    pattern: /\b(?:[A-Z]{4}0[A-Z0-9]{6}|[A-Za-z0-9._-]{2,}@(?:okaxis|okhdfcbank|okicici|oksbi|ybl|paytm|upi|ibl|axl))\b/gi,
    replacement: '[REDACTED_PAYMENT]',
  },
  {
    code: 'card_number',
    label: 'Payment card number',
    pattern: /\b(?:\d{4}[\s-]){3}\d{4}\b/g,
    replacement: '[REDACTED_CARD]',
  },
  {
    code: 'fire_cert_serial',
    label: 'Fire NOC / certificate serial or reference number',
    pattern: /\b(?:FSC|NOC|FCC|CFO|DFO|FS)[/-](?:20\d{2}|[A-Z]{2,5})[/-][A-Z0-9/-]{3,}\b/gi,
    replacement: '[REDACTED_CERT_REF]',
  },
  {
    code: 'complaint_ticket',
    label: 'Complaint / grievance ticket reference',
    pattern: /\b(?:CPG|IGRS|PGMS|MCGM|BBMP|CMP|REQ|ACK)[/-][A-Z0-9/-]{4,}\b/gi,
    replacement: '[REDACTED_TICKET]',
  },
  {
    code: 'unit_number',
    label: 'Private flat, apartment, or house number',
    pattern: /\b(?:flat|apt|apartment|unit|house|h\.?\s*no\.?|door)\s*(?:no\.?|#|:)?\s*[A-Z0-9-]{1,10}\b/gi,
    replacement: '[REDACTED_UNIT]',
  },
];

const GENERIC_PATTERNS = [
  { code: 'email', label: 'Email address', pattern: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g },
  { code: 'phone', label: 'Mobile / phone number', pattern: /(?<![\d])(?:\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?![\d])/g },
  { code: 'aadhaar', label: 'Aadhaar-like 12-digit ID', pattern: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g },
  { code: 'pan', label: 'PAN-like identifier', pattern: /\b[A-Z]{5}[0-9]{4}[A-Z]\b/gi },
  { code: 'coordinates', label: 'GPS coordinates', pattern: /-?\d{1,3}\.\d{3,}\s*,\s*-?\d{1,3}\.\d{3,}/g },
  { code: 'secret', label: 'Credential, password, or token', pattern: /\b(?:password|token|secret|api[_-]?key|Bearer)\s*[:=]?\s*[^\s"',;&]+/gi },
];

/**
 * Detects potentially sensitive personal data, secrets, or fire-certificate IDs
 * without retaining the matched raw values in the returned summary.
 */
export function detectSensitiveData(text = '') {
  const safeInput = typeof text === 'string' ? text : '';
  if (!safeInput.trim()) return { hasSensitive: false, findings: [] };

  const found = new Map();
  for (const item of [...DOMAIN_SENSITIVE_PATTERNS, ...GENERIC_PATTERNS]) {
    const matcher = new RegExp(item.pattern.source, item.pattern.flags);
    if (matcher.test(safeInput)) {
      found.set(item.code, item.label);
    }
  }

  return {
    hasSensitive: found.size > 0,
    findings: Array.from(found.entries()).map(([code, label]) => ({ code, label })),
  };
}

/**
 * Redacts personal identifiers, secrets, OTPs, payment identifiers, certificate serials,
 * complaint ticket numbers, and private unit numbers, then sanitizes plain text.
 */
export function redactFireGuideText(text = '', { max = 2000 } = {}) {
  const raw = typeof text === 'string' ? text : '';
  let out = redactSecrets(raw);
  for (const item of DOMAIN_SENSITIVE_PATTERNS) {
    const matcher = new RegExp(item.pattern.source, item.pattern.flags);
    out = out.replace(matcher, item.replacement);
  }
  out = redactPersonalData(out);
  return sanitizePlainText(out, { max, multiline: true });
}

/**
 * Strips disallowed upload fields and recursively redacts all string fields in a draft object.
 */
export function stripUploadsAndRedactDraft(draft = {}) {
  if (!draft || typeof draft !== 'object' || Array.isArray(draft)) {
    return {};
  }
  const disallowed = new Set(DISALLOWED_UPLOAD_KEYS.map((k) => k.toLowerCase()));
  const cleaned = {};

  for (const [key, value] of Object.entries(draft)) {
    if (disallowed.has(key.toLowerCase())) continue;
    if (typeof value === 'string') {
      cleaned[key] = redactFireGuideText(value);
    } else if (Array.isArray(value)) {
      cleaned[key] = value
        .filter((entry) => entry === null || typeof entry !== 'object' || !('size' in entry && 'type' in entry))
        .map((entry) => (typeof entry === 'string' ? redactFireGuideText(entry, { max: 300 }) : entry));
    } else if (value && typeof value === 'object') {
      cleaned[key] = stripUploadsAndRedactDraft(value);
    } else {
      cleaned[key] = value;
    }
  }

  return cleaned;
}

/**
 * Returns true if an object contains any disallowed file/upload field names.
 */
export function hasDisallowedUploadField(obj = {}) {
  if (!obj || typeof obj !== 'object') return false;
  const disallowed = new Set(DISALLOWED_UPLOAD_KEYS.map((k) => k.toLowerCase()));
  return Object.keys(obj).some((k) => disallowed.has(k.toLowerCase()));
}

/**
 * Sanitizes an external URL for safe display/linking while removing query strings & fragments.
 */
export function cleanShareableUrl(url = '') {
  const safe = safeHttpUrl(url);
  if (!safe) return '';
  return stripUrlForSharing(safe);
}
