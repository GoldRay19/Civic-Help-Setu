/**
 * Privacy, student-data minimization, URL safety, and CSV export helpers for #7303.
 *
 * Reuses repository-standard utilities (`src/utils/dataMinimization.js` and
 * `src/utils/safeContent.js`) and adds extra safeguards tailored to school and
 * disability contexts (UDID, roll/admission numbers, diagnosis keywords, school
 * or student reference IDs).
 */

import { minimizeForExternal } from '../../utils/dataMinimization.js';
import { sanitizePlainText, safeHttpUrl } from '../../utils/safeContent.js';

const EXTRA_STUDENT_PATTERNS = [
  // UDID card numbers (e.g. MH1234567890123456 or 18-char alphanumeric IDs)
  [/\b[A-Z]{2}\d{14,16}\b/gi, '[REDACTED_UDID]'],
  // Generic labeled student / admission / roll / certificate / grievance identifiers
  [
    /\b(?:roll|admission|adm|enrol(?:l)?ment|reg(?:istration)?|student\s*id|udid|apaar|pen|cert(?:ificate)?|case|docket|grievance|complaint|rti)\s*(?:no\.?|number|id|#|:)\s*[:=-]?\s*[A-Z0-9/-]{3,24}\b/gi,
    '[REDACTED_REF_ID]',
  ],
  // OTP / PIN patterns
  [/\b(?:otp|pin|passcode)\s*[:=-]?\s*\d{4,8}\b/gi, '[REDACTED_SECRET]'],
  // Bank account / IFSC / UPI
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/g, '[REDACTED_IFSC]'],
  [/\b[a-zA-Z0-9._-]{2,}@[a-zA-Z]{2,}\b/g, '[REDACTED_UPI_OR_EMAIL]'],
  // Labeled student name or parent name hints
  [
    /\b(?:student\s*name|child(?:'s)?\s*name|my\s+(?:son|daughter|child)\s+is|ward\s*name|father(?:'s)?\s*name|mother(?:'s)?\s*name)\s*[:=-]?\s*[A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2}/gi,
    '[REDACTED_NAME]',
  ],
  // Date of birth labels
  [
    /\b(?:dob|date\s+of\s+birth|born\s+on)\s*[:=-]?\s*\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\b/gi,
    '[REDACTED_DOB]',
  ],
  // Medical/diagnostic disclosure warning markers (redact explicit values after "diagnosis:")
  [
    /\b(?:diagnosis|diagnosed\s+with|disability\s+type|condition|medical\s+report)\s*[:=-]\s*[^.,;\n]{3,60}/gi,
    '[REDACTED_MEDICAL_NOTE]',
  ],
];

const SENSITIVE_HINT_RE =
  /\b(?:aadhaar|udid|apaar|diagnosis|diagnosed|roll\s*(?:no|number)|admission\s*(?:no|number)|student\s*name|child(?:'s)?\s*name|certificate\s*(?:no|number)|medical\s+report|dob|date\s+of\s+birth|phone|mobile|email|@\w+\.\w+)\b/i;

const LONG_DIGIT_RE = /\b\d{9,}\b/;

/**
 * Strips HTML tags / control characters and caps length.
 */
export function sanitizeText(value, options = {}) {
  return sanitizePlainText(value, options);
}

/**
 * Returns a normalized https:// URL or '' (rejects http://, javascript:, data:, credentials).
 */
export function isSafeHttpsUrl(value) {
  const safe = safeHttpUrl(value);
  if (!safe) return false;
  try {
    return new URL(safe).protocol === 'https:';
  } catch {
    return false;
  }
}

export function getSafeHttpsUrl(value) {
  return isSafeHttpsUrl(value) ? safeHttpUrl(value) : '';
}

/**
 * Redacts personal data, secrets, student identifiers, and explicit medical labels.
 */
export function redactStudentAndPersonalData(rawText = '') {
  let out = sanitizePlainText(String(rawText ?? ''), { max: 5000, multiline: true });
  out = minimizeForExternal(out);
  for (const [pattern, replacement] of EXTRA_STUDENT_PATTERNS) {
    out = out.replace(pattern, replacement);
  }
  return out;
}

/**
 * Inspects free text before local save/draft/export and flags potential student PII or medical notes.
 */
export function inspectPrivacyRisks(rawText = '') {
  const text = String(rawText ?? '');
  const flags = [];
  if (SENSITIVE_HINT_RE.test(text)) {
    flags.push('Possible student identifier, contact detail, or medical/diagnostic label detected.');
  }
  if (LONG_DIGIT_RE.test(text.replace(/[\s-]/g, ''))) {
    flags.push('Long numeric identifier detected (could be phone, Aadhaar, UDID, or account number).');
  }
  const redacted = redactStudentAndPersonalData(text);
  const wasRedacted = redacted !== sanitizePlainText(text, { max: 5000, multiline: true });
  if (wasRedacted && flags.length === 0) {
    flags.push('Pattern matched sensitive personal or secret data and will be redacted.');
  }
  return {
    hasRisk: flags.length > 0 || wasRedacted,
    flags,
    redacted,
  };
}

/**
 * Escapes CSV cell values to prevent spreadsheet formula injection (OWASP CSV injection).
 */
export function escapeCsvCell(value) {
  const str = String(value ?? '').replace(/\r?\n/g, ' ');
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

/**
 * Builds a formula-safe CSV string from header names and row arrays.
 */
export function buildSafeCsv(headers, rows) {
  const headerLine = headers.map(escapeCsvCell).join(',');
  const bodyLines = rows.map((row) => row.map(escapeCsvCell).join(','));
  return [headerLine, ...bodyLines].join('\n');
}
