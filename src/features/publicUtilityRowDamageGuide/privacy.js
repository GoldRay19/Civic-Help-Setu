/**
 * @file privacy.js
 * @description Privacy minimization, redaction, safe HTTPS URL checks, and CSV
 * formula-injection protection for the Public Utility RoW Damage Compensation
 * Guide (#7313).
 */

import { minimizeForExternal, stripUrlForSharing } from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

const EXTRA_REDACTION_PATTERNS = [
  // OTP / PIN / verification codes
  [/\b(?:otp|pin|passcode)\s*[:=-]?\s*\d{4,8}\b/gi, '[REDACTED_OTP]'],
  // Indian vehicle registration numbers (e.g., MH 12 AB 1234, DL-01-CA-9999)
  [/\b[A-Z]{2}[\s-]?\d{2}[\s-]?[A-Z]{1,2}[\s-]?\d{4}\b/gi, '[REDACTED_VEHICLE]'],
  // IFSC codes (4 letters + 0 + 6 alphanumeric)
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_IFSC]'],
  // UPI handles (e.g., name@oksbi)
  [/\b[A-Za-z0-9._-]{2,}@(?:ok(?:axis|hdfcbank|icici|sbi)|ybl|upi|ibl|paytm)\b/gi, '[REDACTED_UPI]'],
  // House / flat / plot / survey / khasra / khata / gat numbers
  [/\b(?:house|flat|apt|apartment|door|plot|survey|khasra|khata|gat|h\.?no\.?|s\.?no\.?|sy\.?no\.?)\s*[:#-]?\s*[A-Za-z0-9/-]{1,14}\b/gi, '[REDACTED_PARCEL_ADDRESS]'],
  // Work-order / tender / permit / claim / RTI / complaint IDs
  [/\b(?:WO|TDR|CMP|COMP|CLM|RTI|ROW|PRM|DIG|CBUD|PWD|NHAI|DISCOM|PNGRB|CPG)[-/][A-Z0-9/-]{4,}\b/gi, '[REDACTED_REF]'],
  // Bank account numbers
  [/\b(?:acct?|account|a\/c)\s*(?:no\.?|number)?\s*[:#-]?\s*\d{6,18}\b/gi, '[REDACTED_ACCOUNT]'],
];

/**
 * Strips markup, secrets, personal identifiers, land parcel numbers, and work
 * order/claim reference IDs from free-text inputs before saving or exporting.
 */
export function redactCivicNote(value, { max = 1000, multiline = true } = {}) {
  const cleaned = sanitizePlainText(value, { max: max * 2, multiline });
  let redacted = minimizeForExternal(cleaned);
  for (const [pattern, replacement] of EXTRA_REDACTION_PATTERNS) {
    redacted = redacted.replace(pattern, replacement);
  }
  return redacted.trim().slice(0, max);
}

/**
 * Detects whether text contains patterns that will be redacted so the UI can
 * display a transparent privacy-shield alert.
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
      findings.push(label.replace(/^\[REDACTED_|\]$/g, '').toLowerCase().replace(/_/g, ' '));
    }
    pattern.lastIndex = 0;
  }
  return Array.from(new Set(findings));
}

/**
 * Allows only HTTPS URLs without embedded credentials or unsafe protocols.
 */
export function safeHttpsUrl(value) {
  const candidate = safeHttpUrl(value);
  if (!candidate || !candidate.startsWith('https://')) return '';
  return candidate;
}

/**
 * Strips query parameters and fragments before displaying/sharing an official URL.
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
 * Sanitizes a follow-up entry before local persistence or export.
 */
export function sanitizeFollowUpForStorage(entry) {
  return {
    id: sanitizePlainText(String(entry.id || ''), { max: 80, multiline: false }),
    shortLabel: redactCivicNote(entry.shortLabel || '', { max: 100, multiline: false }),
    areaHint: redactCivicNote(entry.areaHint || '', { max: 120, multiline: false }),
    stateId: sanitizePlainText(String(entry.stateId || ''), { max: 40, multiline: false }),
    utilityType: sanitizePlainText(String(entry.utilityType || 'unknown_unmarked_work'), { max: 40, multiline: false }),
    damageType: sanitizePlainText(String(entry.damageType || 'property_structure'), { max: 40, multiline: false }),
    landTenure: sanitizePlainText(String(entry.landTenure || 'unsure'), { max: 40, multiline: false }),
    stage: sanitizePlainText(String(entry.stage || 'evidence_collected'), { max: 40, multiline: false }),
    incidentDate: sanitizePlainText(String(entry.incidentDate || ''), { max: 10, multiline: false }),
    nextReviewDate: sanitizePlainText(String(entry.nextReviewDate || ''), { max: 10, multiline: false }),
    agencyRoleObserved: redactCivicNote(entry.agencyRoleObserved || '', { max: 120, multiline: false }),
    summaryNotes: redactCivicNote(entry.summaryNotes || '', { max: 600, multiline: true }),
    permitBoardSeen: Boolean(entry.permitBoardSeen),
    photosWithScaleTaken: Boolean(entry.photosWithScaleTaken),
    dataKind: 'local_draft_unverified',
    updatedAt: sanitizePlainText(String(entry.updatedAt || ''), { max: 25, multiline: false }),
  };
}
