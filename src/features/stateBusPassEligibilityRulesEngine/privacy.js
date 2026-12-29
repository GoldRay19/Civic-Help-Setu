/**
 * @file privacy.js
 * @description Data minimization, sensitive-identifier redaction, HTTPS URL
 * checks, and CSV formula-injection neutralization for the State Bus Pass
 * Eligibility and Renewal Rules Engine (#7286).
 */

import { minimizeForExternal, stripUrlForSharing } from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

const BUS_PASS_REDACTION_PATTERNS = [
  // OTP / PIN / passcode
  [/\b(?:otp|pin|passcode)\s*[:=-]?\s*\d{4,8}\b/gi, '[REDACTED_OTP]'],
  // Indian vehicle plate numbers
  [/\b[A-Z]{2}[\s-]?\d{2}[\s-]?[A-Z]{1,2}[\s-]?\d{4}\b/gi, '[REDACTED_VEHICLE]'],
  // IFSC codes
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_IFSC]'],
  // UPI handles
  [/\b[A-Za-z0-9._-]{2,}@(?:ok(?:axis|hdfcbank|icici|sbi)|ybl|upi|ibl|paytm)\b/gi, '[REDACTED_UPI]'],
  // House / flat / plot / door numbers
  [/\b(?:house|flat|apt|apartment|door|plot|h\.?no\.?|s\.?no\.?)\s*[:#-]?\s*[A-Za-z0-9/-]{1,12}\b/gi, '[REDACTED_ADDRESS]'],
  // Bus pass / smart card / UDID / SADAREM / application / ticket / docket refs
  [
    /\b(?:PASS|UDID|SADAREM|NCMC|DTC|BMTC|KSRTC|MSRTC|BEST|TNSTC|UPSRTC|GSRTC|TGSRTC|APSRTC|RSRTC|HRTC|TKT|PNR|APP|ACK|DOCKET|CMP|RTI)[-/][A-Z0-9/-]{4,}\b/gi,
    '[REDACTED_REF]',
  ],
  // Pass / card numbers written as "card no: 12345678" or "pass id 987654"
  [/\b(?:pass|card|udid|sadarem|ticket|receipt|emis|roll|student\s*id)\s*(?:no\.?|number|id|#)\s*[:=-]?\s*[A-Z0-9/-]{5,24}\b/gi, '[REDACTED_ID]'],
  // Bank account numbers
  [/\b(?:acct?|account|a\/c)\s*(?:no\.?|number)?\s*[:#-]?\s*\d{6,18}\b/gi, '[REDACTED_ACCOUNT]'],
];

/**
 * Strips HTML/control chars and redacts personal identifiers, pass/UDID numbers,
 * credentials, and references from free-text inputs before saving or exporting.
 */
export function redactPassNote(value, { max = 1000, multiline = true } = {}) {
  const cleaned = sanitizePlainText(value, { max: max * 2, multiline });
  let redacted = minimizeForExternal(cleaned);
  for (const [pattern, replacement] of BUS_PASS_REDACTION_PATTERNS) {
    redacted = redacted.replace(pattern, replacement);
  }
  return redacted.trim().slice(0, max);
}

/**
 * Detects sensitive patterns inside free text so the UI can warn citizens
 * transparently instead of silently storing personal data.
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
  for (const [pattern, label] of BUS_PASS_REDACTION_PATTERNS) {
    pattern.lastIndex = 0;
    if (pattern.test(cleaned)) {
      findings.push(label.replace(/^\[REDACTED_|\]$/g, '').toLowerCase().replace(/_/g, ' '));
    }
    pattern.lastIndex = 0;
  }
  return Array.from(new Set(findings));
}

/**
 * Allows HTTPS URLs only, rejecting http:, javascript:, data:, or credentialed URLs.
 */
export function safeHttpsUrl(value) {
  const candidate = safeHttpUrl(value);
  if (!candidate || !candidate.startsWith('https://')) return '';
  return candidate;
}

/**
 * Strips query strings and fragments before displaying or exporting external links.
 */
export function safeShareableHttpsUrl(value) {
  const valid = safeHttpsUrl(value);
  if (!valid) return '';
  const stripped = stripUrlForSharing(valid);
  return stripped && stripped.startsWith('https://') ? stripped : valid;
}

/**
 * Neutralizes CSV formula injection (`=`, `+`, `-`, `@`, tab, CR) and quotes cell.
 */
export function escapeCsvCell(value) {
  const str = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

/**
 * Sanitizes a correction draft before local persistence or export.
 */
export function sanitizeDraftForStorage(draft = {}) {
  return {
    id: sanitizePlainText(String(draft.id || ''), { max: 80, multiline: false }),
    operatorId: sanitizePlainText(String(draft.operatorId || ''), { max: 40, multiline: false }),
    passCategory: sanitizePlainText(String(draft.passCategory || 'student'), { max: 40, multiline: false }),
    issueCode: sanitizePlainText(String(draft.issueCode || 'none'), { max: 60, multiline: false }),
    incidentDate: sanitizePlainText(String(draft.incidentDate || ''), { max: 10, multiline: false }),
    shortSummary: redactPassNote(draft.shortSummary || '', { max: 400, multiline: true }),
    routeHint: redactPassNote(draft.routeHint || '', { max: 120, multiline: false }),
    hasWrittenRejection: Boolean(draft.hasWrittenRejection),
    hasPaymentReceipt: Boolean(draft.hasPaymentReceipt),
    dataKind: 'local_draft_unverified',
    updatedAt: sanitizePlainText(String(draft.updatedAt || ''), { max: 25, multiline: false }),
  };
}
