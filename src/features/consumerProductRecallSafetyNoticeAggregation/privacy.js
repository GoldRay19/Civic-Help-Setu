/**
 * @file privacy.js
 * @description Privacy minimization, sensitive-identifier redaction, HTTPS URL
 * guards, and CSV formula-injection neutralization for Consumer Product Recall
 * and Public Safety Notice Aggregation (#7488).
 */

import { minimizeForExternal, stripUrlForSharing } from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';
import {
  isValidIsoDate,
  MAX_AUDIT_ENTRIES,
  RECORD_ORIGINS,
  REVIEW_DECISIONS,
} from './schema.js';

const RECALL_EXTRA_REDACTION_PATTERNS = [
  // OTP / PIN codes
  [/\b(?:otp|pin|passcode)\s*[:=-]?\s*\d{4,8}\b/gi, '[REDACTED_OTP]'],
  // Retail invoice / order / complaint references
  [/\b(?:ORD|INV|BILL|RCP|REC|CMP|NCH|CCPA|FSSAI|CDSCO|BIS)[-/][A-Z0-9/-]{4,}\b/gi, '[REDACTED_REF]'],
  // UPI handles
  [/\b[A-Za-z0-9._-]{2,}@(?:ok(?:axis|hdfcbank|icici|sbi)|ybl|upi|ibl|paytm)\b/gi, '[REDACTED_UPI]'],
  // IFSC codes
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_IFSC]'],
  // Bank account numbers
  [/\b(?:acct?|account|a\/c)\s*(?:no\.?|number)?\s*[:#-]?\s*\d{6,18}\b/gi, '[REDACTED_ACCOUNT]'],
  // Indian vehicle registration numbers
  [/\b[A-Z]{2}[\s-]?\d{2}[\s-]?[A-Z]{1,2}[\s-]?\d{4}\b/gi, '[REDACTED_VEHICLE]'],
  // House / flat / door / plot addresses
  [/\b(?:house|flat|apt|apartment|door|plot|h\.?no\.?|s\.?no\.?)\s*[:#-]?\s*[A-Za-z0-9/-]{1,12}\b/gi, '[REDACTED_ADDRESS]'],
  // 15-digit IMEI numbers
  [/\b\d{15}\b/g, '[REDACTED_IMEI]'],
];

/**
 * Strips markup, credentials, personal identifiers, and order/complaint refs
 * before local persistence or export.
 */
export function redactRecallNote(value, { max = 600, multiline = true } = {}) {
  const cleaned = sanitizePlainText(value, { max: max * 2, multiline });
  let redacted = minimizeForExternal(cleaned);
  for (const [pattern, replacement] of RECALL_EXTRA_REDACTION_PATTERNS) {
    pattern.lastIndex = 0;
    redacted = redacted.replace(pattern, replacement);
    pattern.lastIndex = 0;
  }
  return redacted.trim().slice(0, max);
}

/**
 * Detects personal data, credentials, or order/device IDs inside free text
 * so the interface can display transparent redaction alerts.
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
  for (const [pattern, token] of RECALL_EXTRA_REDACTION_PATTERNS) {
    pattern.lastIndex = 0;
    if (pattern.test(cleaned)) {
      findings.push(token.replace(/^\[REDACTED_|\]$/g, '').toLowerCase());
    }
    pattern.lastIndex = 0;
  }
  return Array.from(new Set(findings));
}

/**
 * Allows only HTTPS URLs (rejects http:, javascript:, data:, file:, etc.).
 */
export function safeHttpsUrl(value) {
  const candidate = safeHttpUrl(value);
  if (!candidate || !candidate.startsWith('https://')) return '';
  return candidate;
}

/**
 * Strips query parameters and fragments before displaying/exporting URLs.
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
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

/**
 * Sanitizes an immutable audit trail entry before local storage.
 */
export function sanitizeAuditEntry(entry) {
  const safe = entry && typeof entry === 'object' ? entry : {};
  return {
    id: sanitizePlainText(safe.id || 'aud_item', { max: 64, multiline: false }),
    timestampDate: isValidIsoDate(safe.timestampDate) ? safe.timestampDate : '',
    actorRole: redactRecallNote(safe.actorRole || 'local_reviewer', { max: 60, multiline: false }),
    action: sanitizePlainText(safe.action || 'status_updated', { max: 60, multiline: false }),
    fromDecision: REVIEW_DECISIONS.includes(safe.fromDecision) ? safe.fromDecision : null,
    toDecision: REVIEW_DECISIONS.includes(safe.toDecision) ? safe.toDecision : null,
    rationale: redactRecallNote(safe.rationale || '', { max: 400, multiline: true }),
    referenceUrl: safeShareableHttpsUrl(safe.referenceUrl || ''),
  };
}

/**
 * Sanitizes a user-submitted citizen observation report before saving locally.
 * Forces `recordOrigin = 'user_report'` so it can never masquerade as official.
 */
export function sanitizeUserReportForStorage(report) {
  const safe = report && typeof report === 'object' ? report : {};
  const auditHistory = Array.isArray(safe.auditHistory)
    ? safe.auditHistory.slice(0, MAX_AUDIT_ENTRIES).map(sanitizeAuditEntry)
    : [];

  return {
    id: sanitizePlainText(safe.id || 'rep_item', { max: 64, multiline: false }),
    recordOrigin: RECORD_ORIGINS.USER_REPORT,
    categoryId: sanitizePlainText(safe.categoryId || 'kitchen_household', {
      max: 60,
      multiline: false,
    }),
    stateId: sanitizePlainText(safe.stateId || 'unknown', { max: 60, multiline: false }),
    productSummary: redactRecallNote(safe.productSummary || '', { max: 160, multiline: false }),
    observedBatchCode: redactRecallNote(safe.observedBatchCode || '', {
      max: 60,
      multiline: false,
    }),
    observationType: sanitizePlainText(safe.observationType || 'still_on_sale', {
      max: 60,
      multiline: false,
    }),
    observationNote: redactRecallNote(safe.observationNote || '', { max: 600, multiline: true }),
    submittedDate: isValidIsoDate(safe.submittedDate) ? safe.submittedDate : '',
    reviewDecision: REVIEW_DECISIONS.includes(safe.reviewDecision)
      ? safe.reviewDecision
      : 'pending_review',
    corroboratingOfficialUrl: safeShareableHttpsUrl(safe.corroboratingOfficialUrl || ''),
    redactedFindings: Array.isArray(safe.redactedFindings)
      ? safe.redactedFindings
          .filter((item) => typeof item === 'string')
          .map((item) => sanitizePlainText(item, { max: 40, multiline: false }))
          .slice(0, 10)
      : [],
    auditHistory,
  };
}

/**
 * Sanitizes a conflict review decision record before persistence.
 */
export function sanitizeConflictReviewRecord(record) {
  const safe = record && typeof record === 'object' ? record : {};
  const auditHistory = Array.isArray(safe.auditHistory)
    ? safe.auditHistory.slice(0, MAX_AUDIT_ENTRIES).map(sanitizeAuditEntry)
    : [];
  return {
    conflictId: sanitizePlainText(safe.conflictId || '', { max: 80, multiline: false }),
    reviewDecision: REVIEW_DECISIONS.includes(safe.reviewDecision)
      ? safe.reviewDecision
      : 'pending_review',
    selectedNoticeId: safe.selectedNoticeId
      ? sanitizePlainText(safe.selectedNoticeId, { max: 80, multiline: false })
      : null,
    rationale: redactRecallNote(safe.rationale || '', { max: 400, multiline: true }),
    referenceUrl: safeShareableHttpsUrl(safe.referenceUrl || ''),
    updatedDate: isValidIsoDate(safe.updatedDate) ? safe.updatedDate : '',
    auditHistory,
  };
}
