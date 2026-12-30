/**
 * @file privacy.js
 * @description Data-minimization, sensitive-data detection/redaction, official-host allowlisting,
 * public/private record isolation, and CWE-1236 safe CSV escaping for Issue #6911.
 *
 * Reuses repository-level helpers from `src/utils/dataMinimization.js` and `src/utils/safeContent.js`.
 */

import { redactPersonalData, redactSecrets } from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';
import {
  ALLOWED_OFFICIAL_HOSTS,
  MAX_NOTES_LENGTH,
  MAX_REFERENCE_LENGTH,
} from './schema.js';

const EXTRA_SENSITIVE_PATTERNS = Object.freeze([
  [/\b(?:otp|pin|cvv|passcode|password|pwd|secret|token)\b(?:\s*[:=\-#]\s*[A-Za-z0-9@!#$%^&*._-]{3,32}|\s+(?=[A-Za-z0-9]*\d)[A-Za-z0-9]{3,16})/gi, '[REDACTED_SECRET]'],
  [/\b[A-Z]{2}\d{14,18}[A-Z0-9]{0,2}\b/gi, '[REDACTED_UDID]'],
  [/\b(?:udid|enrol(?:l)?ment(?:\s*(?:id|no|number))?|cert(?:ificate)?\s*(?:id|no|number)|mrn|opd|uhid|abha|ration\s*(?:card|no)|ppo)(?:\s*[:=#]\s*[A-Za-z0-9/_-]{5,28}|\s*-\s*(?=[A-Za-z0-9/_-]*\d)[A-Za-z0-9/_-]{5,28})/gi, '[REDACTED_ID]'],
  [/\b\d{2}[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, '[REDACTED_ABHA]'],
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_IFSC]'],
  [/\b[A-Za-z0-9._-]{2,}@(?:okaxis|okhdfcbank|okicici|oksbi|ybl|ibl|axl|paytm|upi|apl|waicici|fbl)\b/gi, '[REDACTED_UPI]'],
  [/\b\d{9,18}\b/g, '[REDACTED_NUMBER]'],
]);

const SENSITIVE_CHECK_PATTERNS = Object.freeze([
  { id: 'email', label: 'email address', pattern: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/ },
  { id: 'phone', label: 'phone number', pattern: /(?<![\d])(?:\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?![\d])/ },
  { id: 'aadhaar', label: 'Aadhaar/VID-like number', pattern: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/ },
  { id: 'abha', label: 'ABHA-like number', pattern: /\b\d{2}[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/ },
  { id: 'udid', label: 'UDID/enrolment-like ID', pattern: /\b[A-Z]{2}\d{14,18}[A-Z0-9]{0,2}\b/i },
  { id: 'labeled_id', label: 'labelled medical/identity ID', pattern: /\b(?:udid|enrol(?:l)?ment(?:\s*(?:id|no|number))?|cert(?:ificate)?\s*(?:id|no|number)|mrn|opd|uhid|abha|ration\s*(?:card|no)|ppo)(?:\s*[:=#]\s*[A-Za-z0-9/_-]{5,28}|\s*-\s*(?=[A-Za-z0-9/_-]*\d)[A-Za-z0-9/_-]{5,28})/i },
  { id: 'pan', label: 'PAN-like identifier', pattern: /\b[A-Z]{5}[0-9]{4}[A-Z]\b/i },
  { id: 'ifsc', label: 'IFSC code', pattern: /\b[A-Z]{4}0[A-Z0-9]{6}\b/i },
  { id: 'upi', label: 'UPI ID', pattern: /\b[A-Za-z0-9._-]{2,}@(?:okaxis|okhdfcbank|okicici|oksbi|ybl|ibl|axl|paytm|upi|apl|waicici|fbl)\b/i },
  { id: 'secret', label: 'password/OTP/token', pattern: /\b(?:otp|pin|cvv|passcode|password|pwd|secret|token|bearer)\b(?:\s*[:=\-#]\s*[A-Za-z0-9._~+/-]{3,}|\s+(?=[A-Za-z0-9]*\d)[A-Za-z0-9]{3,16})/i },
  { id: 'long_number', label: 'long account/ID number', pattern: /\b\d{9,18}\b/ },
]);

const ALLOWED_HOST_SET = new Set(ALLOWED_OFFICIAL_HOSTS.map((h) => h.toLowerCase()));

/**
 * Removes control characters, HTML tags, secrets, and personal/medical identifiers.
 */
export function redactSensitiveText(value, maxLength = MAX_NOTES_LENGTH) {
  let clean = sanitizePlainText(value, { max: maxLength * 2, multiline: true });
  if (!clean) return '';
  clean = redactSecrets(clean);
  for (const [pattern, replacement] of EXTRA_SENSITIVE_PATTERNS) {
    clean = clean.replace(pattern, replacement);
  }
  clean = redactPersonalData(clean);
  return clean.slice(0, maxLength).trim();
}

/**
 * Reports sensitive identifier categories found in free text without returning raw secrets.
 */
export function detectSensitiveData(value) {
  if (typeof value !== 'string' || !value.trim()) {
    return { hasSensitiveData: false, findings: [] };
  }
  const findings = [];
  for (const entry of SENSITIVE_CHECK_PATTERNS) {
    if (entry.pattern.test(value)) {
      findings.push(entry.label);
    }
  }
  return {
    hasSensitiveData: findings.length > 0,
    findings,
  };
}

/**
 * Masks an optional tracking reference to keep only the last 4 alphanumeric characters visible.
 */
export function maskReferenceId(value) {
  const cleaned = sanitizePlainText(value, { max: MAX_REFERENCE_LENGTH, multiline: false })
    .replace(/[^A-Za-z0-9-]/g, '');
  if (!cleaned) return '';
  if (cleaned.length <= 4) return '****';
  return `****${cleaned.slice(-4)}`;
}

/**
 * Validates that a URL is HTTPS, has no embedded credentials, and matches ALLOWED_OFFICIAL_HOSTS.
 */
export function isAllowedOfficialHttpsUrl(value) {
  const safe = safeHttpUrl(value);
  if (!safe) return false;
  try {
    const parsed = new URL(safe);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    return ALLOWED_HOST_SET.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

/**
 * Returns an origin + pathname allowlisted HTTPS URL, or '' if disallowed/unverified/non-HTTPS.
 */
export function getSafeOfficialUrl(value) {
  if (!isAllowedOfficialHttpsUrl(value)) return '';
  try {
    const parsed = new URL(value.trim());
    return `${parsed.origin}${parsed.pathname}`;
  } catch {
    return '';
  }
}

/**
 * Neutralizes CSV formula injection (CWE-1236) and applies RFC 4180 quoting.
 */
export function escapeCsvCell(value) {
  let str = value === null || value === undefined ? '' : String(value);
  // eslint-disable-next-line no-control-regex -- strip control chars safely before export
  str = str.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, ' ');
  if (/^[\s]*[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    str = `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Isolates public catalog records from private/user-submitted/sensitive/unvetted entries.
 */
export function toPublicCatalogRecord(record) {
  if (!record || typeof record !== 'object') return null;
  if (record.isPublicView === false || record.isUserSubmitted === true || record.private === true) {
    return null;
  }
  if (record.notes || record.referenceId || record.maskedReferenceId || record.personalNotes) {
    return null;
  }
  if (record.url && !isAllowedOfficialHttpsUrl(record.url)) {
    return null;
  }

  const combinedText = [
    record.id,
    record.title,
    record.authority,
    record.geography,
    record.ruleOrNoticeVersion,
    record.summary,
    record.conflictOrGapNote,
  ]
    .filter(Boolean)
    .join(' ');

  if (detectSensitiveData(combinedText).hasSensitiveData) {
    return null;
  }

  return Object.freeze({
    id: sanitizePlainText(record.id, { max: 80, multiline: false }),
    title: sanitizePlainText(record.title, { max: 200, multiline: false }),
    authority: sanitizePlainText(record.authority, { max: 200, multiline: false }),
    jurisdictionLevel: sanitizePlainText(record.jurisdictionLevel, { max: 40, multiline: false }),
    geography: sanitizePlainText(record.geography, { max: 120, multiline: false }),
    sourceKind: sanitizePlainText(record.sourceKind, { max: 40, multiline: false }),
    ruleOrNoticeVersion: sanitizePlainText(record.ruleOrNoticeVersion, { max: 120, multiline: false }),
    lastVerifiedDate: record.lastVerifiedDate || '',
    verificationStatus: sanitizePlainText(record.verificationStatus, { max: 30, multiline: false }),
    url: record.url ? getSafeOfficialUrl(record.url) : '',
    isPublicView: true,
  });
}
