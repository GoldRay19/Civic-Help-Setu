/**
 * @file privacy.js
 * @description Privacy minimization, sensitive-data redaction, HTTPS URL checks,
 * and CSV formula-injection neutralization for the PDS Ration Portability and
 * Entitlement Dispute Assistant (#7274).
 */

import { minimizeForExternal, stripUrlForSharing } from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

const EXTRA_REDACTION_PATTERNS = [
  // OTP / PIN / passcode values
  [/\b(?:otp|pin|passcode|mpin)\s*[:=-]?\s*\d{4,8}\b/gi, '[REDACTED_OTP]'],
  // Ration card numbers (common prefixes or labelled alphanumeric 8–16 chars)
  [
    /\b(?:ration\s*card(?:\s*(?:no|num|number|#))?|rc\s*(?:no|num|number|#)?)\s*[:#=-]?\s*[A-Z0-9-]{6,20}\b/gi,
    '[REDACTED_RATION_CARD]',
  ],
  // FPS dealer license identifiers when pasted with label
  [
    /\b(?:fps\s*(?:code|id|no|number)|dealer\s*id)\s*[:#=-]?\s*[A-Z0-9/-]{5,20}\b/gi,
    '[REDACTED_FPS_ID]',
  ],
  // IFSC codes (4 letters + 0 + 6 alphanumeric)
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_IFSC]'],
  // UPI handles
  [/\b[A-Za-z0-9._-]{2,}@(?:ok(?:axis|hdfcbank|icici|sbi)|ybl|upi|ibl|paytm)\b/gi, '[REDACTED_UPI]'],
  // Bank account numbers
  [/\b(?:acct?|account|a\/c)\s*(?:no\.?|number)?\s*[:#-]?\s*\d{6,18}\b/gi, '[REDACTED_ACCOUNT]'],
  // House / flat / door / plot numbers
  [/\b(?:house|flat|apt|apartment|door|plot|h\.?no\.?|s\.?no\.?)\s*[:#-]?\s*[A-Za-z0-9/-]{1,12}\b/gi, '[REDACTED_ADDRESS]'],
  // Grievance / DGRO / SFC / RTI reference identifiers
  [/\b(?:DGRO|SFC|PDS|ONORC|RTI|CMP|COMP|EPOS)[-/][A-Z0-9/-]{4,}\b/gi, '[REDACTED_REF]'],
];

/**
 * Strips markup, secrets, personal identifiers, ration card numbers, OTPs, and
 * reference IDs from free-text inputs before local storage or export.
 */
export function redactPdsNote(value, { max = 1000, multiline = true } = {}) {
  const cleaned = sanitizePlainText(value, { max: max * 2, multiline });
  let redacted = minimizeForExternal(cleaned);
  for (const [pattern, replacement] of EXTRA_REDACTION_PATTERNS) {
    redacted = redacted.replace(pattern, replacement);
  }
  return redacted.trim().slice(0, max);
}

/**
 * Detects whether a text string contains sensitive data patterns so the UI can
 * warn the user transparently instead of silently keeping personal data.
 */
export function detectSensitiveData(value) {
  if (typeof value !== 'string' || !value.trim()) return [];
  const findings = [];
  const cleaned = sanitizePlainText(value, { max: 2000, multiline: true });
  const afterBase = minimizeForExternal(cleaned);
  if (afterBase !== cleaned) {
    if (afterBase.includes('[REDACTED_EMAIL]')) findings.push('email address');
    if (afterBase.includes('[REDACTED_PHONE]')) findings.push('phone number');
    if (afterBase.includes('[REDACTED_AADHAAR]')) findings.push('Aadhaar-like number');
    if (afterBase.includes('[REDACTED_PAN]')) findings.push('PAN-like identifier');
    if (afterBase.includes('[REDACTED_LOCATION]')) findings.push('GPS coordinates');
    if (afterBase.includes('[REDACTED_REF]')) findings.push('reference ID');
    if (afterBase.includes('[REDACTED_SECRET]')) findings.push('token or secret');
    if (afterBase.includes('[REDACTED_ID]')) findings.push('ID document number');
  }
  for (const [pattern, label] of EXTRA_REDACTION_PATTERNS) {
    pattern.lastIndex = 0;
    if (pattern.test(cleaned)) {
      findings.push(label.replace(/^\[REDACTED_|\]$/g, '').replace(/_/g, ' ').toLowerCase());
    }
    pattern.lastIndex = 0;
  }
  return Array.from(new Set(findings));
}

/**
 * Allows only valid HTTPS URLs with no embedded credentials or control chars.
 */
export function safeHttpsUrl(value) {
  const candidate = safeHttpUrl(value);
  if (!candidate || !candidate.startsWith('https://')) return '';
  return candidate;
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
 * Neutralizes CSV formula injection (`=`, `+`, `-`, `@`, tab, CR) and quotes cell.
 */
export function escapeCsvCell(value) {
  const str = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

/**
 * Sanitizes a follow-up entry before saving locally or exporting.
 */
export function sanitizeFollowUpForStorage(entry) {
  return {
    id: sanitizePlainText(String(entry.id || ''), { max: 80, multiline: false }),
    shortLabel: redactPdsNote(entry.shortLabel || '', { max: 100, multiline: false }),
    issueType: sanitizePlainText(String(entry.issueType || 'portability'), { max: 40, multiline: false }),
    homeStateId: sanitizePlainText(String(entry.homeStateId || 'other'), { max: 40, multiline: false }),
    destinationStateId: sanitizePlainText(String(entry.destinationStateId || 'other'), { max: 40, multiline: false }),
    cardCategory: sanitizePlainText(String(entry.cardCategory || 'unknown'), { max: 30, multiline: false }),
    stage: sanitizePlainText(String(entry.stage || 'draft_prepared'), { max: 40, multiline: false }),
    incidentDate: sanitizePlainText(String(entry.incidentDate || ''), { max: 10, multiline: false }),
    nextActionDate: sanitizePlainText(String(entry.nextActionDate || ''), { max: 10, multiline: false }),
    notes: redactPdsNote(entry.notes || '', { max: 500, multiline: true }),
    offlineReceiptAvailable: Boolean(entry.offlineReceiptAvailable),
    dataKind: 'local_draft_unverified',
    updatedAt: sanitizePlainText(String(entry.updatedAt || ''), { max: 25, multiline: false }),
  };
}
