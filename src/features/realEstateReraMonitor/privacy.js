/**
 * @file privacy.js
 * @description Privacy minimization, deterministic redaction, official HTTPS
 * URL verification, and CSV formula-injection protection for the Real Estate
 * Project Registration and Quarterly Disclosure Monitor (#7311).
 */

import { minimizeForExternal, stripUrlForSharing } from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

const EXTRA_REDACTION_PATTERNS = [
  // OTP / PIN / verification passcodes
  [/\b(?:otp|pin|passcode|cvv)\s*[:=-]?\s*\d{3,8}\b/gi, '[REDACTED_OTP]'],
  // IFSC codes (4 letters + 0 + 6 alphanumeric)
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_IFSC]'],
  // UPI handles
  [/\b[A-Za-z0-9._-]{2,}@(?:ok(?:axis|hdfcbank|icici|sbi)|ybl|upi|ibl|axl|paytm)\b/gi, '[REDACTED_UPI]'],
  // Bank / escrow account numbers
  [/\b(?:acct?|account|a\/c|escrow)\s*(?:no\.?|number|#)?\s*[:#-]?\s*\d{6,18}\b/gi, '[REDACTED_ACCOUNT]'],
  // Flat / unit / apartment / house / plot numbers
  [/\b(?:flat|unit|apt|apartment|house|door|plot|villa|h\.?no\.?|s\.?no\.?)\s*[:#-]?\s*[A-Za-z0-9/-]{1,12}\b/gi, '[REDACTED_UNIT]'],
  // RERA / complaint / appeal / RTI / certificate reference numbers
  [/\b(?:PR|PRM|UPRERA|HRERA|RC\/REP|RERA|MAHARERA|TNRERA|RAJ\/P|PBRERA|WBRERA|MPRERA|COMP|CMP|RTI|REAT)[-/][A-Z0-9/-]{4,}\b/gi, '[REDACTED_REF]'],
  // Compact MahaRERA-like registration numbers (e.g. P51800012345, A51800012345)
  [/\b[PA]\d{11}\b/gi, '[REDACTED_REF]'],
];

/**
 * Known authoritative suffixes and officially notified state RERA hosts.
 */
const OFFICIAL_EXACT_HOSTS = new Set([
  'www.up-rera.in',
  'up-rera.in',
]);

/**
 * Strips HTML markup, credentials, PII, unit numbers, and RERA/complaint IDs
 * from free text before saving locally or exporting.
 */
export function redactReraNote(value, { max = 1000, multiline = true } = {}) {
  const cleaned = sanitizePlainText(value, { max: max * 2, multiline });
  let redacted = minimizeForExternal(cleaned);
  for (const [pattern, replacement] of EXTRA_REDACTION_PATTERNS) {
    redacted = redacted.replace(pattern, replacement);
  }
  return redacted.trim().slice(0, max);
}

/**
 * Detects whether text contains sensitive patterns that will be redacted.
 */
export function detectSensitivePatterns(value) {
  if (typeof value !== 'string' || !value.trim()) return [];
  const findings = [];
  const cleaned = sanitizePlainText(value, { max: 2000, multiline: true });
  const afterBase = minimizeForExternal(cleaned);
  if (afterBase !== cleaned) {
    if (afterBase.includes('[REDACTED_EMAIL]')) findings.push('email address');
    if (afterBase.includes('[REDACTED_PHONE]')) findings.push('phone number');
    if (afterBase.includes('[REDACTED_AADHAAR]')) findings.push('Aadhaar-like number');
    if (afterBase.includes('[REDACTED_PAN]')) findings.push('PAN-like identifier');
    if (afterBase.includes('[REDACTED_LOCATION]')) findings.push('exact GPS coordinates');
    if (afterBase.includes('[REDACTED_REF]')) findings.push('reference ID');
    if (afterBase.includes('[REDACTED_SECRET]')) findings.push('token or credential');
    if (afterBase.includes('[REDACTED_ID]')) findings.push('ID document number');
  }
  for (const [pattern, label] of EXTRA_REDACTION_PATTERNS) {
    pattern.lastIndex = 0;
    if (pattern.test(cleaned)) {
      findings.push(label.replace(/^\[REDACTED_|\]$/g, '').toLowerCase());
    }
    pattern.lastIndex = 0;
  }
  return Array.from(new Set(findings));
}

/**
 * Allows only HTTPS URLs with no embedded credentials or dangerous schemes.
 */
export function safeHttpsUrl(value) {
  const candidate = safeHttpUrl(value);
  if (!candidate || !candidate.startsWith('https://')) return '';
  return candidate;
}

/**
 * Checks whether an HTTPS URL belongs to an authoritative `.gov.in`, `.nic.in`,
 * or officially notified state RERA domain.
 */
export function isOfficialReraHost(value) {
  const valid = safeHttpsUrl(value);
  if (!valid) return false;
  try {
    const host = new URL(valid).hostname.toLowerCase();
    return host.endsWith('.gov.in') || host.endsWith('.nic.in') || OFFICIAL_EXACT_HOSTS.has(host);
  } catch {
    return false;
  }
}

/**
 * Strips query strings and fragments before displaying/sharing an external URL.
 */
export function safeShareableHttpsUrl(value) {
  const valid = safeHttpsUrl(value);
  if (!valid) return '';
  const stripped = stripUrlForSharing(valid);
  return stripped && stripped.startsWith('https://') ? stripped : valid;
}

/**
 * Neutralizes spreadsheet formula injection (`=`, `+`, `-`, `@`, tab, CR).
 */
export function escapeCsvCell(value) {
  const str = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

/**
 * Sanitizes a local follow-up record before persisting or exporting.
 */
export function sanitizeFollowUpForStorage(entry) {
  return {
    id: sanitizePlainText(String(entry.id || ''), { max: 80, multiline: false }),
    shortLabel: redactReraNote(entry.shortLabel || '', { max: 100, multiline: false }),
    cityOrDistrictHint: redactReraNote(entry.cityOrDistrictHint || '', { max: 100, multiline: false }),
    stateId: sanitizePlainText(String(entry.stateId || ''), { max: 40, multiline: false }),
    haryanaBench: sanitizePlainText(String(entry.haryanaBench || 'unspecified'), { max: 20, multiline: false }),
    stage: sanitizePlainText(String(entry.stage || 'check_prepared'), { max: 40, multiline: false }),
    registryStatus: sanitizePlainText(String(entry.registryStatus || 'unknown_not_checked'), { max: 40, multiline: false }),
    observation: sanitizePlainText(String(entry.observation || 'missing_or_blank_fields'), { max: 45, multiline: false }),
    checkedDate: sanitizePlainText(String(entry.checkedDate || ''), { max: 10, multiline: false }),
    nextReviewDate: sanitizePlainText(String(entry.nextReviewDate || ''), { max: 10, multiline: false }),
    notes: redactReraNote(entry.notes || '', { max: 600, multiline: true }),
    dataKind: 'local_draft_unverified',
    updatedAt: sanitizePlainText(String(entry.updatedAt || ''), { max: 25, multiline: false }),
  };
}
