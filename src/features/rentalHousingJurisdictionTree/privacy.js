/**
 * @file privacy.js
 * @description Data minimization, rental-housing PII redaction, HTTPS-only URL
 * sanitization, and CSV formula-injection protection (#7487).
 * Reuses repository helpers in src/utils/dataMinimization.js and
 * src/utils/safeContent.js.
 */

import { minimizeForExternal, stripUrlForSharing } from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

const RENTAL_REDACTION_PATTERNS = [
  // OTP / verification / lock codes
  [/\b(?:otp|pin|passcode|door\s*code)\s*[:=-]?\s*\d{4,8}\b/gi, '[REDACTED_OTP]'],
  // Indian vehicle registration numbers
  [/\b[A-Z]{2}[\s-]?\d{2}[\s-]?[A-Z]{1,2}[\s-]?\d{4}\b/gi, '[REDACTED_VEHICLE]'],
  // IFSC codes (4 letters + 0 + 6 alphanumeric)
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_IFSC]'],
  // UPI handles
  [/\b[A-Za-z0-9._-]{2,}@(?:ok(?:axis|hdfcbank|icici|sbi)|ybl|upi|ibl|paytm|axl)\b/gi, '[REDACTED_UPI]'],
  // Flat, house, apartment, door, wing, plot, survey numbers
  [
    /\b(?:flat|house|apt|apartment|door|unit|room|plot|wing|tower|block|h\.?no\.?|s\.?no\.?|khata|survey)\s*[:#-]?\s*[A-Za-z0-9/-]{1,14}\b/gi,
    '[REDACTED_ADDRESS]',
  ],
  // Rental agreement, leave & license, sub-registrar, RERA, court, police verification IDs
  [
    /\b(?:RENT|RA|RC|RT|LNL|REG|DOC|SRO|MHR|RERA|CC|CS|FIR|GD|NCR|PV|CASE|EFILE|EJG)[-/][A-Z0-9/-]{4,}\b/gi,
    '[REDACTED_REF]',
  ],
  // Bank account numbers
  [/\b(?:acct?|account|a\/c)\s*(?:no\.?|number)?\s*[:#-]?\s*\d{6,18}\b/gi, '[REDACTED_ACCOUNT]'],
];

/**
 * Strips HTML/script markup, secrets, personal identifiers, exact unit addresses,
 * and rental/case reference IDs before local storage or export.
 */
export function redactRentalNote(value, { max = 1000, multiline = true } = {}) {
  const cleaned = sanitizePlainText(value, { max: max * 2, multiline });
  let redacted = minimizeForExternal(cleaned);
  for (const [pattern, replacement] of RENTAL_REDACTION_PATTERNS) {
    pattern.lastIndex = 0;
    redacted = redacted.replace(pattern, replacement);
    pattern.lastIndex = 0;
  }
  return redacted.trim().slice(0, max);
}

/**
 * Returns user-facing names of sensitive categories detected in free text so
 * the interface can transparently confirm redaction.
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

  for (const [pattern, label] of RENTAL_REDACTION_PATTERNS) {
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
 * Strips query strings and fragments before displaying or exporting external URLs.
 */
export function safeShareableHttpsUrl(value) {
  const valid = safeHttpsUrl(value);
  if (!valid) return '';
  const stripped = stripUrlForSharing(valid);
  return stripped && stripped.startsWith('https://') ? stripped : valid;
}

/**
 * Neutralizes CSV formula injection (=, +, -, @, tab, CR) and quotes safely.
 */
export function escapeCsvCell(value) {
  const str = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

/**
 * Sanitizes a user-submitted local report so it is always clearly tagged as
 * unverified local data and stripped of sensitive personal identifiers.
 */
export function sanitizeLocalReportForStorage(entry) {
  if (!entry || typeof entry !== 'object') {
    return {
      id: '',
      shortLabel: '',
      localityHint: '',
      stateId: 'other_ut',
      issueCategory: 'security_deposit',
      stage: 'fact_gathering',
      observedDate: '',
      nextCheckDate: '',
      evidenceSummary: '',
      officialDocumentHeld: false,
      hasWrittenNotice: false,
      dataKind: 'local_report_unverified',
      verificationLabel: 'Unverified user-submitted local record',
      updatedAt: '',
    };
  }
  return {
    id: sanitizePlainText(String(entry.id || ''), { max: 80, multiline: false }),
    shortLabel: redactRentalNote(entry.shortLabel || '', { max: 100, multiline: false }),
    localityHint: redactRentalNote(entry.localityHint || '', { max: 100, multiline: false }),
    stateId: sanitizePlainText(String(entry.stateId || 'other_ut'), { max: 40, multiline: false }),
    issueCategory: sanitizePlainText(String(entry.issueCategory || 'security_deposit'), { max: 50, multiline: false }),
    stage: sanitizePlainText(String(entry.stage || 'fact_gathering'), { max: 50, multiline: false }),
    observedDate: sanitizePlainText(String(entry.observedDate || ''), { max: 10, multiline: false }),
    nextCheckDate: sanitizePlainText(String(entry.nextCheckDate || ''), { max: 10, multiline: false }),
    evidenceSummary: redactRentalNote(entry.evidenceSummary || '', { max: 600, multiline: true }),
    officialDocumentHeld: Boolean(entry.officialDocumentHeld),
    hasWrittenNotice: Boolean(entry.hasWrittenNotice),
    dataKind: 'local_report_unverified',
    verificationLabel: 'Unverified user-submitted local record',
    updatedAt: sanitizePlainText(String(entry.updatedAt || ''), { max: 30, multiline: false }),
  };
}

/**
 * Sanitizes an append-only audit history record before storage/export.
 */
export function sanitizeAuditEntryForStorage(entry) {
  if (!entry || typeof entry !== 'object') return null;
  return {
    id: sanitizePlainText(String(entry.id || ''), { max: 80, multiline: false }),
    timestamp: sanitizePlainText(String(entry.timestamp || ''), { max: 30, multiline: false }),
    action: sanitizePlainText(String(entry.action || 'decision_evaluated'), { max: 40, multiline: false }),
    actorRole: sanitizePlainText(String(entry.actorRole || 'citizen_local'), { max: 30, multiline: false }),
    summary: redactRentalNote(entry.summary || '', { max: 240, multiline: false }),
    ruleVersion: sanitizePlainText(String(entry.ruleVersion || ''), { max: 30, multiline: false }),
    redactionApplied: Boolean(entry.redactionApplied),
    dataKind: 'derived_guidance',
  };
}

/**
 * Sanitizes a conflict review record before storage/export.
 */
export function sanitizeConflictReviewForStorage(review) {
  if (!review || typeof review !== 'object') return null;
  return {
    conflictId: sanitizePlainText(String(review.conflictId || ''), { max: 80, multiline: false }),
    resolutionStatus: sanitizePlainText(String(review.resolutionStatus || 'open_conflict'), { max: 50, multiline: false }),
    reviewerNote: redactRentalNote(review.reviewerNote || '', { max: 500, multiline: true }),
    reviewDate: sanitizePlainText(String(review.reviewDate || ''), { max: 10, multiline: false }),
    updatedAt: sanitizePlainText(String(review.updatedAt || ''), { max: 30, multiline: false }),
  };
}
