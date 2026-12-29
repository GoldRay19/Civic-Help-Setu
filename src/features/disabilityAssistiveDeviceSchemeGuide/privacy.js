/**
 * @file privacy.js
 * @description Data minimization, sensitive-identifier redaction, HTTPS-only URL
 * enforcement, and CSV formula-injection neutralization for the Disability
 * Assistive Device Scheme Assessment and Distribution Guide (#7294).
 */

import { minimizeForExternal, stripUrlForSharing } from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

const EXTRA_REDACTION_PATTERNS = [
  // UDID card numbers (2-letter state + 16 digits or UDID label)
  [/\b[A-Z]{2}\d{16}\b/gi, '[REDACTED_UDID]'],
  [/\budid\s*(?:no\.?|number|id)?\s*[:#-]?\s*[A-Z0-9/-]{6,22}\b/gi, '[REDACTED_UDID]'],
  // OTP / PIN / verification codes
  [/\b(?:otp|pin|passcode)\s*[:=-]?\s*\d{4,8}\b/gi, '[REDACTED_OTP]'],
  // IFSC codes
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_IFSC]'],
  // UPI handles
  [/\b[A-Za-z0-9._-]{2,}@(?:ok(?:axis|hdfcbank|icici|sbi)|ybl|upi|ibl|paytm)\b/gi, '[REDACTED_UPI]'],
  // Bank account numbers
  [/\b(?:acct?|account|a\/c)\s*(?:no\.?|number)?\s*[:#-]?\s*\d{6,18}\b/gi, '[REDACTED_ACCOUNT]'],
  // House / flat / plot / door numbers
  [/\b(?:house|flat|apt|apartment|door|plot|h\.?no\.?|ward\s*no\.?)\s*[:#-]?\s*[A-Za-z0-9/-]{1,12}\b/gi, '[REDACTED_ADDRESS]'],
  // Scheme / grievance / ticket / serial reference numbers
  [/\b(?:ADIP|RVY|ARJUN|ALIMCO|DDRC|CPGRAMS|CCPD|CMP|RTI|TICKET|SERIAL)[-/][A-Z0-9/-]{4,}\b/gi, '[REDACTED_REF]'],
  // Date of birth labels
  [/\b(?:dob|date of birth)\s*[:=-]?\s*\d{1,4}[-/]\d{1,2}[-/]\d{1,4}\b/gi, '[REDACTED_DOB]'],
];

/**
 * Strips HTML/markup, secrets, PII, UDID numbers, reference IDs, and addresses
 * before local storage or export.
 */
export function redactCivicText(value, { max = 800, multiline = true } = {}) {
  const cleaned = sanitizePlainText(value, { max: max * 2, multiline });
  let output = minimizeForExternal(cleaned);
  for (const [pattern, replacement] of EXTRA_REDACTION_PATTERNS) {
    output = output.replace(pattern, replacement);
  }
  return output.trim().slice(0, max);
}

/**
 * Detects sensitive patterns inside user-entered text so the UI can warn the
 * user transparently that sensitive data was redacted before saving/exporting.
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
    if (afterBase.includes('[REDACTED_LOCATION]')) findings.push('GPS coordinates');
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
 * Allows only credential-free HTTPS URLs. Rejects http:, javascript:, data:, etc.
 */
export function safeHttpsUrl(value) {
  const valid = safeHttpUrl(value);
  if (!valid || !valid.startsWith('https://')) return '';
  return valid;
}

/**
 * Strips query strings and fragments before sharing an external HTTPS link.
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
    shortLabel: redactCivicText(entry.shortLabel || '', { max: 100, multiline: false }),
    stateId: sanitizePlainText(String(entry.stateId || 'other_in'), { max: 40, multiline: false }),
    deviceCategory: sanitizePlainText(String(entry.deviceCategory || 'unsure'), { max: 40, multiline: false }),
    stage: sanitizePlainText(String(entry.stage || 'exploring_schemes'), { max: 40, multiline: false }),
    channelType: sanitizePlainText(String(entry.channelType || 'undecided'), { max: 40, multiline: false }),
    eventDate: sanitizePlainText(String(entry.eventDate || ''), { max: 10, multiline: false }),
    nextFollowUpDate: sanitizePlainText(String(entry.nextFollowUpDate || ''), { max: 10, multiline: false }),
    accessibilityNote: redactCivicText(entry.accessibilityNote || '', { max: 240, multiline: true }),
    functionalNote: redactCivicText(entry.functionalNote || '', { max: 400, multiline: true }),
    dataKind: 'local_draft_unverified',
    updatedAt: sanitizePlainText(String(entry.updatedAt || ''), { max: 25, multiline: false }),
  };
}

/**
 * Sanitizes an admin/maintainer draft before local storage or patch export.
 */
export function sanitizeMaintenanceDraftForStorage(draft) {
  return {
    id: sanitizePlainText(String(draft.id || ''), { max: 80, multiline: false }),
    targetSourceId: sanitizePlainText(String(draft.targetSourceId || ''), { max: 80, multiline: false }),
    issueType: sanitizePlainText(String(draft.issueType || 'expired_period'), { max: 40, multiline: false }),
    jurisdiction: redactCivicText(draft.jurisdiction || '', { max: 100, multiline: false }),
    authority: redactCivicText(draft.authority || '', { max: 160, multiline: false }),
    proposedStatus: sanitizePlainText(String(draft.proposedStatus || 'incomplete'), { max: 30, multiline: false }),
    proposedUrl: safeHttpsUrl(draft.proposedUrl || ''),
    verifiedDate: sanitizePlainText(String(draft.verifiedDate || ''), { max: 10, multiline: false }),
    proposedPeriodEnd: sanitizePlainText(String(draft.proposedPeriodEnd || ''), { max: 10, multiline: false }),
    summary: redactCivicText(draft.summary || '', { max: 600, multiline: true }),
    dataKind: 'local_draft_unverified',
    createdAt: sanitizePlainText(String(draft.createdAt || ''), { max: 25, multiline: false }),
  };
}
