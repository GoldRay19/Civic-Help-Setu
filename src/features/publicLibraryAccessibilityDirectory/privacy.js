/**
 * @file privacy.js
 * @description Privacy minimization, sensitive data / borrowing-history
 * guardrails, HTTPS-only URL sanitization, and CSV formula escaping (#7305).
 */

import { minimizeForExternal, stripUrlForSharing } from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

const EXTRA_REDACTION_PATTERNS = [
  // OTP / PIN codes
  [/\b(?:otp|pin|passcode)\s*[:=-]?\s*\d{4,8}\b/gi, '[REDACTED_OTP]'],
  // Library card / borrower / member IDs
  [
    /\b(?:library\s*card|member(?:ship)?\s*(?:id|no\.?|number)|borrower\s*(?:id|no\.?|number)|reader\s*card)\s*[:#-]?\s*[A-Z0-9/-]{3,20}\b/gi,
    '[REDACTED_LIBRARY_CARD]',
  ],
  // Grievance / RTI / complaint reference IDs
  [/\b(?:CPGRAMS|PGPORTAL|RTI|LIB|COMP|CCPD|RPWD)[-/][A-Z0-9/-]{4,}\b/gi, '[REDACTED_REF]'],
  // House / flat / door / plot numbers
  [
    /\b(?:house|flat|apt|apartment|door|plot|h\.?no\.?)\s*[:#-]?\s*[A-Za-z0-9/-]{1,12}\b/gi,
    '[REDACTED_ADDRESS]',
  ],
  // IFSC codes
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_IFSC]'],
  // UPI handles
  [
    /\b[A-Za-z0-9._-]{2,}@(?:ok(?:axis|hdfcbank|icici|sbi)|ybl|upi|ibl|paytm)\b/gi,
    '[REDACTED_UPI]',
  ],
];

const READING_HISTORY_PATTERNS = [
  /\b(?:borrowing\s+history|borrowed\s+books?|reading\s+history|reading\s+preferences?|checkout\s+log|loan\s+history)\b/i,
  /\b(?:my\s+borrowed\s+title|book\s+i\s+borrowed|books\s+i\s+read)\b/i,
];

/**
 * Redacts personal data, library card IDs, credentials, and HTML tags before
 * storing locally or exporting.
 */
export function redactLibraryNote(value, { max = 600, multiline = true } = {}) {
  const cleaned = sanitizePlainText(value, { max: max * 2, multiline });
  let output = minimizeForExternal(cleaned);
  for (const [pattern, replacement] of EXTRA_REDACTION_PATTERNS) {
    output = output.replace(pattern, replacement);
  }
  return output.trim().slice(0, max);
}

/**
 * Detects personal identifiers or reading-history phrases so the UI can block
 * or transparently warn the user.
 */
export function detectPrivacyWarnings(value) {
  if (typeof value !== 'string' || !value.trim()) return [];
  const findings = [];
  const cleaned = sanitizePlainText(value, { max: 2000, multiline: true });
  const afterBase = minimizeForExternal(cleaned);

  if (afterBase !== cleaned) {
    if (afterBase.includes('[REDACTED_EMAIL]')) findings.push('email address');
    if (afterBase.includes('[REDACTED_PHONE]')) findings.push('phone number');
    if (afterBase.includes('[REDACTED_AADHAAR]')) findings.push('Aadhaar-like number');
    if (afterBase.includes('[REDACTED_PAN]')) findings.push('PAN-like identifier');
    if (afterBase.includes('[REDACTED_ID]')) findings.push('government ID number');
    if (afterBase.includes('[REDACTED_SECRET]')) findings.push('token or secret');
    if (afterBase.includes('[REDACTED_LOCATION]')) findings.push('exact coordinates');
    if (afterBase.includes('[REDACTED_REF]')) findings.push('reference ID');
  }

  for (const [pattern, token] of EXTRA_REDACTION_PATTERNS) {
    pattern.lastIndex = 0;
    if (pattern.test(cleaned)) {
      findings.push(token.replace(/^\[REDACTED_|\]$/g, '').replace(/_/g, ' ').toLowerCase());
    }
    pattern.lastIndex = 0;
  }

  for (const pattern of READING_HISTORY_PATTERNS) {
    if (pattern.test(cleaned)) {
      findings.push('reading or borrowing history');
      break;
    }
  }

  return Array.from(new Set(findings));
}

export function containsReadingHistoryReference(value) {
  if (typeof value !== 'string' || !value.trim()) return false;
  return READING_HISTORY_PATTERNS.some((pattern) => pattern.test(value));
}

/**
 * Validates and returns an HTTPS-only URL, blocking javascript:, data:, http:,
 * or credential-bearing links.
 */
export function safeHttpsUrl(value) {
  const candidate = safeHttpUrl(value);
  if (!candidate || !candidate.startsWith('https://')) return '';
  return candidate;
}

/**
 * Strips query parameters and fragments from HTTPS links before display/export.
 */
export function safeShareableHttpsUrl(value) {
  const valid = safeHttpsUrl(value);
  if (!valid) return '';
  const stripped = stripUrlForSharing(valid);
  return stripped && stripped.startsWith('https://') ? stripped : valid;
}

/**
 * Escapes CSV cells and neutralizes spreadsheet formula injection.
 */
export function escapeCsvCell(value) {
  const str = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function sanitizeCorrectionForStorage(entry) {
  if (!entry || typeof entry !== 'object') return null;
  return {
    id: sanitizePlainText(String(entry.id || ''), { max: 80, multiline: false }),
    libraryId: sanitizePlainText(String(entry.libraryId || ''), { max: 100, multiline: false }),
    libraryName: sanitizePlainText(String(entry.libraryName || ''), { max: 160, multiline: false }),
    issueType: sanitizePlainText(String(entry.issueType || ''), { max: 60, multiline: false }),
    summary: redactLibraryNote(entry.summary || '', { max: 600, multiline: true }),
    evidenceUrl: safeShareableHttpsUrl(entry.evidenceUrl || ''),
    observedDate: sanitizePlainText(String(entry.observedDate || ''), { max: 12, multiline: false }),
    status: sanitizePlainText(String(entry.status || 'pending'), { max: 24, multiline: false }),
    submittedAt: sanitizePlainText(String(entry.submittedAt || ''), { max: 24, multiline: false }),
    reviewerNote: redactLibraryNote(entry.reviewerNote || '', { max: 400, multiline: true }),
    reviewedAt: sanitizePlainText(String(entry.reviewedAt || ''), { max: 24, multiline: false }),
  };
}

export function sanitizeFollowUpForStorage(entry) {
  if (!entry || typeof entry !== 'object') return null;
  return {
    id: sanitizePlainText(String(entry.id || ''), { max: 80, multiline: false }),
    libraryId: sanitizePlainText(String(entry.libraryId || ''), { max: 100, multiline: false }),
    intent: sanitizePlainText(String(entry.intent || 'membership'), { max: 40, multiline: false }),
    title: redactLibraryNote(entry.title || '', { max: 140, multiline: false }),
    status: sanitizePlainText(String(entry.status || 'preparing_documents'), { max: 40, multiline: false }),
    targetDate: sanitizePlainText(String(inputDateOrEmpty(entry.targetDate)), { max: 12, multiline: false }),
    notes: redactLibraryNote(entry.notes || '', { max: 400, multiline: true }),
    updatedAt: sanitizePlainText(String(entry.updatedAt || ''), { max: 24, multiline: false }),
  };
}

function inputDateOrEmpty(value) {
  return typeof value === 'string' ? value : '';
}
