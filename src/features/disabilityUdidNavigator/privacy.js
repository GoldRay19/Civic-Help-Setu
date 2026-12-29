/**
 * Privacy, redaction, and safe output helpers for Disability Certificate & UDID Navigator (#7271).
 * Reuses shared utilities from src/utils/dataMinimization.js and src/utils/safeContent.js.
 */

import { minimizeForExternal, stripUrlForSharing } from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

const EXTRA_SENSITIVE_PATTERNS = [
  // UDID card numbers are typically 18 alphanumeric chars (e.g., MH0123456789012345 or state code + 16 digits)
  [/\b[A-Z]{2}\d{16}\b/gi, '[REDACTED_UDID]'],
  // Explicitly labelled UDID / enrolment / certificate / MRN / OPD IDs
  [
    /\b(?:udid|enrol(?:l)?ment(?:\s*(?:id|no|number))?|cert(?:ificate)?(?:\s*(?:id|no|number))?|mrn|opd|uhid|abha)\s*[:=#-]?\s*[A-Z0-9/-]{6,}\b/gi,
    '[REDACTED_REF]',
  ],
  // OTP mentions
  [/\b(?:otp|one[\s-]?time[\s-]?password)\s*[:=#-]?\s*\d{4,8}\b/gi, '[REDACTED_OTP]'],
  // Bank IFSC code (4 letters + 0 + 6 alphanumeric)
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/g, '[REDACTED_IFSC]'],
  // Bank account numbers (9-18 consecutive digits when not already masked)
  [/\b\d{9,18}\b/g, '[REDACTED_NUMBER]'],
  // UPI handles
  [/\b[A-Za-z0-9._-]{2,}@(?:upi|ybl|oksbi|okhdfcbank|okaxis|okicici|paytm|ibl|axl)\b/gi, '[REDACTED_UPI]'],
];

/**
 * Strips HTML/control chars and redacts secrets, personal identifiers, UDID/certificate IDs,
 * OTPs, and bank/UPI identifiers before storing locally or generating shareable drafts.
 */
export function redactNavigatorText(value, { max = 2000, multiline = true } = {}) {
  let clean = sanitizePlainText(value, { max, multiline });
  clean = minimizeForExternal(clean);
  for (const [pattern, replacement] of EXTRA_SENSITIVE_PATTERNS) {
    clean = clean.replace(pattern, replacement);
  }
  return clean;
}

/**
 * Returns a safe HTTPS-only URL (no javascript:, data:, http:, or credentials), or ''.
 * Optionally strips query strings/fragments when preparing shareable references.
 */
export function safeOfficialHttpsUrl(rawUrl, { stripQuery = false } = {}) {
  const checked = safeHttpUrl(rawUrl);
  if (!checked) return '';
  try {
    const parsed = new URL(checked);
    if (parsed.protocol !== 'https:') return '';
    return stripQuery ? stripUrlForSharing(parsed.href) : parsed.href;
  } catch {
    return '';
  }
}

/**
 * Escapes a value for safe CSV export and neutralizes spreadsheet formula injection (=, +, -, @, \t, \r).
 */
export function escapeCsvCell(value) {
  const str = String(value ?? '').replace(/\r?\n/g, ' ');
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

/**
 * Recursively strips sensitive values from a checklist export payload.
 */
export function sanitizeChecklistState(raw = {}) {
  if (!raw || typeof raw !== 'object') return {};
  const allowedKeys = [
    'journey',
    'originStateCode',
    'destinationStateCode',
    'cardStatus',
    'percentageBand',
    'disabilityScope',
    'isMinor',
    'hasLegacyCert',
    'rejectionDate',
    'checkedItems',
    'updatedAt',
  ];
  const out = {};
  for (const key of allowedKeys) {
    if (key === 'checkedItems') {
      const items = raw.checkedItems && typeof raw.checkedItems === 'object' ? raw.checkedItems : {};
      const safeItems = {};
      for (const [itemId, val] of Object.entries(items)) {
        if (/^[a-z0-9_-]{1,64}$/i.test(itemId)) {
          safeItems[itemId] = Boolean(val);
        }
      }
      out.checkedItems = safeItems;
    } else if (key === 'isMinor' || key === 'hasLegacyCert') {
      out[key] = Boolean(raw[key]);
    } else if (raw[key] !== undefined && raw[key] !== null) {
      out[key] = redactNavigatorText(String(raw[key]), { max: 80, multiline: false });
    }
  }
  return out;
}
