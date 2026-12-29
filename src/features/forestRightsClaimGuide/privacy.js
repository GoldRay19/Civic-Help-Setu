/**
 * @file privacy.js
 * @description Privacy minimization, sensitive personal/community-location detection
 * and redaction, reference masking, and CSV formula neutralization for #7319.
 * Reuses repository-shared helpers from src/utils/dataMinimization.js and src/utils/safeContent.js.
 */

import { minimizeForExternal } from '../../utils/dataMinimization.js';
import { sanitizePlainText } from '../../utils/safeContent.js';

const EXTRA_REDACTION_PATTERNS = [
  // OTP / PIN mentions
  [/\b(?:otp|pin|passcode)\s*[:=#-]?\s*\d{4,8}\b/gi, '[REDACTED_OTP]'],
  // IFSC codes (4 letters + 0 + 6 alphanumeric)
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_IFSC]'],
  // UPI handles
  [/\b[a-zA-Z0-9._-]{2,}@(?:upi|ybl|oksbi|okhdfcbank|okaxis|okicici|paytm|ibl|axl)\b/gi, '[REDACTED_UPI]'],
  // Bank account numbers (9-18 contiguous digits)
  [/(?<!\d)\d{9,18}(?!\d)/g, '[REDACTED_ACCOUNT]'],
  // DMS GPS coordinates e.g. 20°15'12"N 85°49'40"E
  [/\b\d{1,3}\s*°\s*\d{1,2}\s*['′]\s*\d{1,2}(?:\.\d+)?\s*["″]?\s*[NS]\s*,?\s*\d{1,3}\s*°\s*\d{1,2}\s*['′]\s*\d{1,2}(?:\.\d+)?\s*["″]?\s*[EW]\b/gi, '[REDACTED_LOCATION]'],
  // Forest compartment, beat, range plot, khasra, survey, or khata numbers
  [/\b(?:compartment|comp\.?|beat|khasra|survey|plot|khata|gat|dag)\s*(?:no\.?|number|#|:|-)?\s*[A-Z0-9/-]{1,16}\b/gi, '[REDACTED_PARCEL_REF]'],
  // Explicit claimant name cues
  [/\b(?:claimant|applicant|father|husband|mother|wife|s\/o|d\/o|w\/o)\s*(?:name)?\s*[:=-]\s*[^\n.;,]{2,48}/gi, '[REDACTED_NAME]'],
  // Sacred grove / burial / shrine location descriptors
  [/\b(?:sacred grove|devrai|sarna|jaher|burial ground|shrine)\s*(?:at|near|behind|beside|:)?\s*[^\n.;,]{2,48}/gi, '[REDACTED_SACRED_SITE]'],
];

const SENSITIVE_HINT_CHECKS = [
  { key: 'aadhaar', label: 'Aadhaar-like 12-digit number', pattern: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/ },
  { key: 'pan', label: 'PAN-like identifier', pattern: /\b[A-Z]{5}[0-9]{4}[A-Z]\b/i },
  { key: 'voter_id', label: 'Voter ID (EPIC)-like code', pattern: /\b[A-Z]{3}[0-9]{7}\b/ },
  { key: 'phone', label: 'phone number', pattern: /(?<![\d])(?:\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?![\d])/ },
  { key: 'email', label: 'email address', pattern: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/ },
  { key: 'bank', label: 'bank account / IFSC / UPI detail', pattern: /\b[A-Z]{4}0[A-Z0-9]{6}\b|(?<!\d)\d{9,18}(?!\d)|@[a-z]*upi\b/i },
  {
    key: 'gps',
    label: 'GPS coordinates (do not share exact household or resource coordinates)',
    pattern: /-?\d{1,3}\.\d{3,}\s*,\s*-?\d{1,3}\.\d{3,}|\b\d{1,3}\s*°\s*\d{1,2}\s*['′]/i,
  },
  {
    key: 'parcel',
    label: 'compartment / beat / khasra / survey reference',
    pattern: /\b(?:compartment|comp\.?|beat|khasra|survey|plot|khata|gat|dag)\s*(?:no\.?|number|#|:|-)?\s*[A-Z0-9/-]{1,16}\b/i,
  },
  {
    key: 'name_cue',
    label: 'claimant or family name cue',
    pattern: /\b(?:claimant|applicant|father|husband|mother|wife|s\/o|d\/o|w\/o)\s*(?:name)?\s*[:=-]/i,
  },
  {
    key: 'sacred_site',
    label: 'sacred grove or cultural site location cue',
    pattern: /\b(?:sacred grove|devrai|sarna|jaher|burial ground|shrine)\b/i,
  },
];

/**
 * Detects potentially sensitive personal or community-site details without storing them.
 * @param {string} text
 * @returns {Array<{ key: string, label: string }>}
 */
export function detectSensitiveData(text = '') {
  if (typeof text !== 'string' || !text.trim()) return [];
  const findings = [];
  for (const check of SENSITIVE_HINT_CHECKS) {
    if (check.pattern.test(text)) {
      findings.push({ key: check.key, label: check.label });
    }
  }
  return findings;
}

/**
 * Sanitizes HTML/control characters, secrets, PII, and sensitive forest parcel/site cues.
 */
export function redactSensitiveText(input = '', options = {}) {
  const cleaned = sanitizePlainText(input, options);
  if (!cleaned) return '';
  let out = minimizeForExternal(cleaned);
  for (const [pattern, replacement] of EXTRA_REDACTION_PATTERNS) {
    out = out.replace(pattern, replacement);
  }
  return out;
}

/**
 * Masks an optional claim/docket reference so only trailing characters stay visible.
 */
export function maskReferenceCode(rawRef = '', visibleTail = 4) {
  const cleaned = sanitizePlainText(rawRef, { max: 40, multiline: false }).replace(/\s+/g, '');
  if (!cleaned) return '';
  const tail = Math.max(2, Math.min(4, visibleTail));
  if (cleaned.length <= tail) return '*'.repeat(cleaned.length);
  return `${'*'.repeat(Math.min(8, cleaned.length - tail))}${cleaned.slice(-tail)}`;
}

/**
 * Neutralizes spreadsheet formula injection prefixes (=, +, -, @, tab, CR) and quotes CSV cells.
 */
export function safeCsvCell(value = '') {
  const raw = redactSensitiveText(String(value ?? ''), { max: 2000, multiline: false });
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

/**
 * Sanitizes and checks a free-text note before local persistence or plain-text export.
 */
export function sanitizeDraftNote(rawNote = '') {
  const raw = typeof rawNote === 'string' ? rawNote : '';
  const findings = detectSensitiveData(raw);
  const redacted = redactSensitiveText(raw, { max: 1500, multiline: true });
  return {
    redacted,
    findings,
    hasRedactions: redacted !== sanitizePlainText(raw, { max: 1500, multiline: true }) || findings.length > 0,
  };
}
