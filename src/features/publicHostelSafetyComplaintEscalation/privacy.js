/**
 * @file privacy.js
 * @description Data-minimization, upload-field stripping, and sensitive-content
 * redaction layer for Public Hostel Safety, Maintenance and Student Complaint
 * Escalation (#6942).
 *
 * Reuses shared helpers from src/utils/dataMinimization.js and
 * src/utils/safeContent.js so nothing sensitive is stored, exported, or echoed.
 */

import { minimizeForExternal, stripUrlForSharing } from '../../utils/dataMinimization.js';
import { sanitizePlainText } from '../../utils/safeContent.js';

export const DISALLOWED_UPLOAD_KEYS = Object.freeze([
  'file',
  'files',
  'attachment',
  'attachments',
  'document',
  'documents',
  'photo',
  'photos',
  'video',
  'videos',
  'audio',
  'recording',
  'image',
  'scan',
  'scans',
  'selfie',
  'biometric',
  'fingerprint',
  'iris',
  'idCard',
  'hostelCard',
  'studentId',
  'rollNumber',
  'enrolmentNumber',
  'admissionNumber',
  'roomNumber',
  'aadhaarNumber',
  'aadhaarCopy',
  'panNumber',
  'passportNumber',
  'voterIdNumber',
  'phone',
  'mobile',
  'parentPhone',
  'guardianPhone',
  'wardenPhone',
  'email',
  'medicalReport',
  'prescription',
  'firCopy',
  'otp',
  'pin',
  'password',
  'cvv',
  'bankAccount',
  'upiId',
  'token',
  'secret',
]);

const EXTRA_SENSITIVE_RULES = Object.freeze([
  // Student, enrolment, hostel, room, and mess card identifiers
  {
    label: 'STUDENT_ID',
    re: /\b(?:roll\s*(?:no|number|id)|enrol(?:l)?ment\s*(?:no|number|id)|reg(?:istration)?\s*(?:no|number|id)|admission\s*(?:no|number|id)|student\s*id|prn|usn|hostel\s*(?:id|card|no|number)|mess\s*(?:card|id|no|number)|allotment\s*(?:id|no|number))\s*[:#=-]?\s*[A-Z0-9/-]{3,24}\b/gi,
    replacement: '[REDACTED_STUDENT_ID]',
  },
  // Specific room / bed / wing references that could identify a vulnerable resident
  {
    label: 'ROOM_REF',
    re: /\b(?:room|bed|bunk|flat|quarter|block|wing)\s*(?:no\.?|number|#|:|-)?\s*[A-Z]?\d{1,5}[A-Z]?\b/gi,
    replacement: '[REDACTED_ROOM]',
  },
  // Complaint / grievance / FIR / UGC / CPGRAMS / RTI / receipt reference numbers
  {
    label: 'CASE_REF',
    re: /\b(?:UGC|SAM|ARG|CPG|PGP|FIR|NCR|DDR|GDR|GRV|CMP|RTI|NCW|NHRC|FSSAI|FEE|RCP|CHQ|UTR|TXN)-[A-Z0-9-]{4,}\b/gi,
    replacement: '[REDACTED_REF]',
  },
  // Bank account numbers (9 to 18 digits), IFSC, and UPI handles
  {
    label: 'IFSC',
    re: /\b[A-Z]{4}0[A-Z0-9]{6}\b/g,
    replacement: '[REDACTED_IFSC]',
  },
  {
    label: 'UPI',
    re: /\b[A-Za-z0-9._-]{2,}@(?:upi|ybl|ibl|axl|okaxis|okhdfcbank|okicici|oksbi|paytm|apl)\b/gi,
    replacement: '[REDACTED_UPI]',
  },
  {
    label: 'BANK_ACCOUNT',
    re: /\b(?:account|acct|a\/c)\s*(?:no\.?|number|#|:|-)?\s*\d{9,18}\b/gi,
    replacement: '[REDACTED_ACCOUNT]',
  },
  // Card-like 13-19 digit strings
  {
    label: 'CARD_NUMBER',
    re: /\b(?:\d[ -]?){13,19}\b/g,
    replacement: '[REDACTED_CARD]',
  },
  // OTP / PIN / CVV labeled values
  {
    label: 'OTP_PIN',
    re: /\b(?:otp|pin|cvv|mpin|passcode)\s*(?:is|:|=|-)?\s*\d{3,8}\b/gi,
    replacement: '[REDACTED_SECRET]',
  },
  // Labeled personal names (student, complainant, resident, warden, accused, parent, witness)
  {
    label: 'PERSON_NAME',
    re: /\b(?:name|student|complainant|resident|warden|superintendent|accused|witness|parent|guardian|father|mother)\s*[:=]\s*[A-Za-z][A-Za-z .'-]{2,48}/gi,
    replacement: '[REDACTED_NAME]',
  },
]);

/**
 * Removes disallowed upload, credential, biometric, and direct-ID keys deeply.
 */
export function stripDisallowedKeys(value, depth = 0) {
  if (value === null || typeof value !== 'object') return value;
  if (depth >= 6) return Array.isArray(value) ? [] : {};
  if (Array.isArray(value)) {
    return value.map((item) => stripDisallowedKeys(item, depth + 1));
  }
  const blocked = new Set(DISALLOWED_UPLOAD_KEYS.map((k) => k.toLowerCase()));
  const out = {};
  for (const [key, item] of Object.entries(value)) {
    if (blocked.has(key.toLowerCase())) continue;
    out[key] = stripDisallowedKeys(item, depth + 1);
  }
  return out;
}

/**
 * Redacts personal identifiers, secrets, room/hostel/student IDs, and case references.
 */
export function redactSensitiveText(rawText = '', { max = 1500 } = {}) {
  const plain = sanitizePlainText(rawText, { max: Math.max(max * 2, 1000) });
  if (!plain) return '';
  let redacted = minimizeForExternal(plain);
  for (const rule of EXTRA_SENSITIVE_RULES) {
    redacted = redacted.replace(rule.re, rule.replacement);
  }
  return redacted.slice(0, max);
}

/**
 * Returns the list of sensitive categories detected in text without echoing the values.
 */
export function detectSensitiveCategories(rawText = '') {
  if (typeof rawText !== 'string' || !rawText.trim()) return [];
  const categories = new Set();
  const baseRedacted = minimizeForExternal(rawText);
  if (baseRedacted.includes('[REDACTED_EMAIL]')) categories.add('email');
  if (baseRedacted.includes('[REDACTED_PHONE]')) categories.add('phone');
  if (baseRedacted.includes('[REDACTED_AADHAAR]')) categories.add('aadhaar');
  if (baseRedacted.includes('[REDACTED_PAN]')) categories.add('pan');
  if (baseRedacted.includes('[REDACTED_ID]')) categories.add('identity_document');
  if (baseRedacted.includes('[REDACTED_SECRET]')) categories.add('secret_or_token');
  if (baseRedacted.includes('[REDACTED_REF]')) categories.add('reference_id');
  if (baseRedacted.includes('[REDACTED_LOCATION]')) categories.add('coordinates');

  for (const rule of EXTRA_SENSITIVE_RULES) {
    const matcher = new RegExp(rule.re.source, rule.re.flags);
    if (matcher.test(rawText)) {
      categories.add(rule.label.toLowerCase());
    }
  }
  return Array.from(categories);
}

export function containsSensitiveData(rawText = '') {
  return detectSensitiveCategories(rawText).length > 0;
}

/**
 * Strips query parameters and fragments from a URL before sharing or exporting.
 */
export function cleanReferenceUrl(url = '') {
  return stripUrlForSharing(url);
}
