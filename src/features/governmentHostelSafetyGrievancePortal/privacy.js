/**
 * @file privacy.js
 * @description Data-minimization, redaction, sensitive-content detection, and
 * safe export helpers for Government Hostel Safety and Grievance Escalation
 * Portal Guide (#7304).
 *
 * Reuses repository helpers in src/utils/dataMinimization.js and
 * src/utils/safeContent.js. Blocks personal data from correction reports and
 * redacts all notes before consent-gated local persistence or export.
 */

import { minimizeForExternal, stripUrlForSharing } from '../../utils/dataMinimization.js';
import { sanitizePlainText } from '../../utils/safeContent.js';
import { stripForbiddenKeys } from './schema.js';

const HOSTEL_PII_PATTERNS = [
  // OTP / PIN / CVV / password style numeric secrets
  [/\b(?:otp|pin|cvv|passcode|password)\s*[:=-]?\s*[A-Za-z0-9@#]{3,16}\b/gi, '[REDACTED_SECRET]'],
  // Student / roll / enrolment / mess / hostel admission identifiers
  [/\b(?:roll|enroll?ment|enrol|admission|student|hostel|mess|scholar|reg(?:istration)?)\s*(?:id|no\.?|number|#)\s*[:=-]?\s*[A-Z0-9/-]{3,20}\b/gi, '[REDACTED_STUDENT_REF]'],
  // Room / bed / wing / block references
  [/\b(?:room|bed|bunk|cubicle|flat|quarter)\s*(?:no\.?|number|#)?\s*[:=-]?\s*[A-Z0-9/-]{1,12}\b/gi, '[REDACTED_ROOM_REF]'],
  // Complaint / FIR / UGC / CPGRAMS / grievance tracking refs
  [/\b(?:fir|grievance|complaint|ticket|case|ugc|dpg|cpgrams)\s*(?:id|no\.?|number|ref|#)?\s*[:=-]?\s*[A-Z0-9/-]{4,24}\b/gi, '[REDACTED_CASE_REF]'],
  // IFSC codes (4 letters + 0 + 6 alphanumeric)
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_IFSC]'],
  // UPI handles (avoid matching ordinary .gov/.nic/.edu emails already caught)
  [/\b[A-Za-z0-9._-]{2,}@(?:okaxis|okhdfcbank|okicici|oksbi|ybl|ibl|axl|paytm|upi|apl)\b/gi, '[REDACTED_UPI]'],
  // Bank account numbers (9 to 18 digits)
  [/\b(?:a\/c|acct|account)\s*(?:no\.?|number|#)?\s*[:=-]?\s*\d{9,18}\b/gi, '[REDACTED_BANK_ACCT]'],
  // Labeled personal names (case-insensitive label, capitalized person name)
  [/\b(?:[Nn]ame|[Ss]tudent|[Rr]esident|[Ww]arden|[Cc]omplainant|[Ff]ather|[Mm]other|[Gg]uardian|[Aa]ccused)\s*[:=]\s*[A-Z][A-Za-z.'-]+(?:\s+[A-Z][A-Za-z.'-]+){0,3}/g, '[REDACTED_NAME]'],
];

const DETECTION_PATTERNS = [
  { code: 'email', label: 'email address', re: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/i },
  { code: 'phone', label: 'phone number', re: /(?<![\d])(?:\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?![\d])/ },
  { code: 'aadhaar', label: 'Aadhaar-like 12-digit number', re: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/ },
  { code: 'pan', label: 'PAN identifier', re: /\b[A-Z]{5}[0-9]{4}[A-Z]\b/i },
  { code: 'ifsc', label: 'IFSC code', re: /\b[A-Z]{4}0[A-Z0-9]{6}\b/i },
  { code: 'upi', label: 'UPI handle', re: /\b[A-Za-z0-9._-]{2,}@(?:okaxis|okhdfcbank|okicici|oksbi|ybl|ibl|axl|paytm|upi|apl)\b/i },
  { code: 'bank', label: 'bank account number', re: /\b(?:a\/c|acct|account)\s*(?:no\.?|number|#)?\s*[:=-]?\s*\d{9,18}\b/i },
  { code: 'student_ref', label: 'student, roll, or admission ID', re: /\b(?:roll|enroll?ment|enrol|admission|student|hostel|mess|scholar|reg(?:istration)?)\s*(?:id|no\.?|number|#)\s*[:=-]?\s*[A-Z0-9/-]{3,20}\b/i },
  { code: 'room_ref', label: 'room or bed identifier', re: /\b(?:room|bed|bunk|cubicle)\s*(?:no\.?|number|#)?\s*[:=-]?\s*[A-Z0-9/-]{1,12}\b/i },
  { code: 'case_ref', label: 'complaint or FIR reference number', re: /\b(?:fir|grievance|complaint|ticket|case|ugc|dpg|cpgrams)\s*(?:id|no\.?|number|ref|#)?\s*[:=-]?\s*[A-Z0-9/-]{4,24}\b/i },
  { code: 'secret', label: 'token, OTP, or password', re: /\b(?:otp|pin|cvv|passcode|password|api[_-]?key|access[_-]?token|bearer)\s*[:=\s-]\s*[A-Za-z0-9._~+/=-]{3,}/i },
  { code: 'labeled_name', label: 'labeled personal name', re: /\b(?:[Nn]ame|[Ss]tudent|[Rr]esident|[Ww]arden|[Cc]omplainant|[Ff]ather|[Mm]other|[Gg]uardian|[Aa]ccused)\s*[:=]\s*[A-Z][A-Za-z.'-]+(?:\s+[A-Z][A-Za-z.'-]+){0,3}/ },
];

/**
 * Redacts personal data, secrets, hostel/student IDs, room/bed references,
 * complaint/FIR numbers, and banking details from free text.
 */
export function redactHostelText(input = '') {
  if (input === null || input === undefined) return '';
  let out = sanitizePlainText(String(input), { max: 2000, multiline: true });
  out = minimizeForExternal(out);
  for (const [pattern, replacement] of HOSTEL_PII_PATTERNS) {
    out = out.replace(pattern, replacement);
  }
  return out.trim();
}

/**
 * Detects potential sensitive personal data categories in text WITHOUT ever
 * returning or echoing the matched values.
 */
export function detectSensitiveCategories(input = '') {
  if (!input || typeof input !== 'string') return [];
  const found = [];
  for (const rule of DETECTION_PATTERNS) {
    if (rule.re.test(input)) {
      found.push(rule.label);
    }
  }
  return [...new Set(found)];
}

/**
 * Returns a clean origin+path URL stripped of query strings and fragments.
 */
export function cleanPortalUrlForDisplay(url) {
  return stripUrlForSharing(url);
}

/**
 * Deeply strips forbidden keys and redacts string values inside persisted state
 * or exported JSON bundles.
 */
export function sanitizeStateForPersistence(state) {
  const stripped = stripForbiddenKeys(state);
  if (!stripped || typeof stripped !== 'object') return {};

  const safeStringArray = (arr, limit = 80) =>
    Array.isArray(arr)
      ? arr
          .map((item) => sanitizePlainText(String(item), { max: 100, multiline: false }))
          .filter(Boolean)
          .slice(0, limit)
      : [];

  return {
    institutionVariantId: sanitizePlainText(stripped.institutionVariantId || 'university_public_hostel', {
      max: 80,
      multiline: false,
    }),
    stateId: sanitizePlainText(stripped.stateId || 'maharashtra', { max: 80, multiline: false }),
    areaType: stripped.areaType === 'rural' ? 'rural' : 'urban',
    topicId: sanitizePlainText(stripped.topicId || 'admission', { max: 80, multiline: false }),
    residentProfile: sanitizePlainText(stripped.residentProfile || 'adult_student', {
      max: 60,
      multiline: false,
    }),
    confidentialMode: Boolean(stripped.confidentialMode),
    retaliationRisk: Boolean(stripped.retaliationRisk),
    immediateSafetyThreat: Boolean(stripped.immediateSafetyThreat),
    referenceDate: sanitizePlainText(stripped.referenceDate || '', { max: 20, multiline: false }),
    daysWaiting: sanitizePlainText(String(stripped.daysWaiting ?? ''), { max: 10, multiline: false }),
    checkedDocIds: safeStringArray(stripped.checkedDocIds, 100),
    completedStageIds: safeStringArray(stripped.completedStageIds, 40),
    notes: redactHostelText(stripped.notes || ''),
    correctionReports: Array.isArray(stripped.correctionReports)
      ? stripped.correctionReports.slice(0, 50).map((report) => ({
          id: sanitizePlainText(report.id || '', { max: 80, multiline: false }),
          issueType: sanitizePlainText(report.issueType || '', { max: 60, multiline: false }),
          targetRecordId: sanitizePlainText(report.targetRecordId || '', { max: 80, multiline: false }),
          jurisdictionScope: redactHostelText(report.jurisdictionScope || ''),
          officialUrl: sanitizePlainText(report.officialUrl || '', { max: 500, multiline: false }),
          summary: redactHostelText(report.summary || ''),
          status: sanitizePlainText(report.status || 'pending', { max: 30, multiline: false }),
          submittedAt: sanitizePlainText(report.submittedAt || '', { max: 30, multiline: false }),
          triageNote: redactHostelText(report.triageNote || ''),
          triagedAt: sanitizePlainText(report.triagedAt || '', { max: 30, multiline: false }),
        }))
      : [],
    adminOverrides: Array.isArray(stripped.adminOverrides)
      ? stripped.adminOverrides.slice(0, 50).map((ov) => ({
          id: sanitizePlainText(ov.id || '', { max: 80, multiline: false }),
          targetId: sanitizePlainText(ov.targetId || '', { max: 80, multiline: false }),
          targetType: ov.targetType === 'source' ? 'source' : 'disclosure',
          note: redactHostelText(ov.note || ''),
          sourceUrl: sanitizePlainText(ov.sourceUrl || '', { max: 500, multiline: false }),
          lastVerifiedAt: sanitizePlainText(ov.lastVerifiedAt || '', { max: 20, multiline: false }),
          status: sanitizePlainText(ov.status || 'verified', { max: 30, multiline: false }),
          reviewerRole: sanitizePlainText(ov.reviewerRole || 'Catalog Maintainer', { max: 80, multiline: false }),
          jurisdiction: redactHostelText(ov.jurisdiction || ''),
          updatedAt: sanitizePlainText(ov.updatedAt || '', { max: 30, multiline: false }),
        }))
      : [],
    auditLog: Array.isArray(stripped.auditLog)
      ? stripped.auditLog.slice(0, 100).map((entry) => ({
          id: sanitizePlainText(entry.id || '', { max: 80, multiline: false }),
          action: sanitizePlainText(entry.action || '', { max: 80, multiline: false }),
          targetId: sanitizePlainText(entry.targetId || '', { max: 80, multiline: false }),
          actorRole: sanitizePlainText(entry.actorRole || '', { max: 80, multiline: false }),
          detail: redactHostelText(entry.detail || ''),
          timestamp: sanitizePlainText(entry.timestamp || '', { max: 40, multiline: false }),
        }))
      : [],
  };
}

/**
 * Neutralizes spreadsheet formula injection for CSV exports and quotes cleanly.
 */
export function csvEscapeCell(value) {
  let str = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}
