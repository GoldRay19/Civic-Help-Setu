/**
 * @file privacy.js
 * @description Privacy-by-design guards, personal-data redaction, official
 * transport HTTPS URL allowlisting, forbidden-key stripping, non-eligibility
 * enforcement, and CSV formula-injection neutralization (#5621).
 *
 * Reuses shared repository helpers without duplicating core sanitizers.
 */

import { TRANSIT_CONCESSION_RECORDS } from '../../data/transitConcessions.js';
import { minimizeForExternal, stripUrlForSharing } from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';
import { sanitizeErrorMessage } from '../../services/asyncRetryPolicyService.js';

function extractHostnames(records) {
  const hosts = new Set();
  for (const rec of records) {
    const clean = safeHttpUrl(rec?.sourceUrl);
    if (!clean) continue;
    try {
      hosts.add(new URL(clean).hostname.toLowerCase());
    } catch {
      // ignore invalid host
    }
  }
  return [...hosts];
}

const KNOWN_OPERATOR_HOSTS = Object.freeze([
  ...new Set([
    ...extractHostnames(TRANSIT_CONCESSION_RECORDS),
    'indianrailways.gov.in',
    'parivahan.gov.in',
    'morth.nic.in',
    'maharashtra.gov.in',
    'karnataka.gov.in',
    'delhi.gov.in',
    'tn.gov.in',
    'up.gov.in',
    'telangana.gov.in',
  ]),
]);

const OFFICIAL_DOMAIN_PATTERNS = Object.freeze([
  /\.gov\.in$/i,
  /\.nic\.in$/i,
  /\.ac\.in$/i,
  /\.edu\.in$/i,
  /\.org\.in$/i,
]);

export const FORBIDDEN_EXPORT_KEYS = Object.freeze([
  'aadhaar',
  'aadhaarNumber',
  'pan',
  'panNumber',
  'mobile',
  'mobileNumber',
  'phone',
  'phoneNumber',
  'email',
  'personalEmail',
  'passengerName',
  'applicantName',
  'fullName',
  'studentName',
  'guardianName',
  'dob',
  'dateOfBirth',
  'birthDate',
  'personalAge',
  'applicantAge',
  'annualIncome',
  'householdIncome',
  'income',
  'caste',
  'disabilityPercentage',
  'udid',
  'udidNumber',
  'disabilityCertificateNumber',
  'pensionNumber',
  'ppoNumber',
  'passNumber',
  'smartCardNumber',
  'cardUid',
  'rollNumber',
  'enrolmentNumber',
  'employeeId',
  'bankAccount',
  'ifsc',
  'upiId',
  'otp',
  'pin',
  'cvv',
  'password',
  'biometric',
  'homeAddress',
  'streetAddress',
  'latitude',
  'longitude',
  'exactLocation',
  'eligibilityDecision',
  'legalVerdict',
]);

export const PERSONAL_ELIGIBILITY_INPUT_KEYS = Object.freeze([
  'age',
  'personalAge',
  'applicantAge',
  'dob',
  'dateOfBirth',
  'income',
  'annualIncome',
  'caste',
  'gender',
  'disabilityPercentage',
  'udid',
  'aadhaar',
  'aadhaarNumber',
  'pan',
  'studentId',
  'rollNumber',
  'passNumber',
  'smartCardNumber',
  'passengerName',
  'applicantName',
  'email',
  'phone',
  'mobile',
]);

const TRANSPORT_SENSITIVE_PATTERNS = Object.freeze([
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_IFSC]'],
  [/\b[A-Za-z0-9._-]{2,}@(?:upi|okhdfcbank|okaxis|okicici|oksbi|ybl|paytm|ibl|axl)\b/gi, '[REDACTED_UPI]'],
  [/\b(?:otp|pin|cvv|password|passcode)\s*[:=#-]?\s*\d{3,8}\b/gi, '[REDACTED_SECRET]'],
  [
    /\b(?:pass|smart\s*card|card|udid|ppo|pension|roll|enrol(?:l)?ment|student|ticket|receipt|pnr|employee|dl|licence)(?:\s*(?:no\.?|number|id|uid|#)\s*[:=-]?|\s*[:=-])\s*(?=[A-Z0-9/-]*\d)[A-Z0-9][A-Z0-9/-]{3,22}\b/gi,
    '[REDACTED_REF]',
  ],
  [
    /\b(?:passenger|applicant|student|commuter|guardian|parent|elder|name)\s*[:=-]\s*[A-Za-z][A-Za-z .'-]{1,48}/gi,
    '[REDACTED_NAME]',
  ],
  [/\b(?:Mr\.?|Mrs\.?|Ms\.?|Shri|Smt\.?|Km\.?|Dr\.?|Master|Baby)\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2}\b/g, '[REDACTED_NAME]'],
  [/\b(?:dob|date\s+of\s+birth)\s*[:=-]\s*[\d/-]{6,12}\b/gi, '[REDACTED_DOB]'],
  [/\b\d{8,16}\b/g, '[REDACTED_NUMBER]'],
]);

const SENSITIVE_DETECT_RE = new RegExp(
  [
    '\\[REDACTED_',
    '\\b\\d{4}[\\s-]?\\d{4}[\\s-]?\\d{4}\\b',
    '\\b[A-Z]{5}[0-9]{4}[A-Z]\\b',
    '(?<![\\d])(?:\\+?91[\\s-]?|0)?[6-9]\\d{4}[\\s-]?\\d{5}(?![\\d])',
    '\\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}\\b',
    '\\b(?:aadhaar|pan|otp|pin|password|udid|dob|pass\\s*no|smart\\s*card|ppo|roll\\s*no)\\s*(?:no\\.?|number|id|uid|#)?\\s*[:=-]',
    '\\b(?:passenger|applicant|student|commuter|guardian|name)\\s*[:=-]',
  ].join('|'),
  'i',
);

/**
 * Redacts personal data, secrets, and pass/identity numbers from free text.
 * @param {unknown} value
 * @param {{ max?: number, multiline?: boolean }} [options]
 * @returns {{ text: string, redacted: boolean }}
 */
export function redactTransportText(value, options = { max: 2000, multiline: true }) {
  const plain = sanitizePlainText(value, options);
  if (!plain) return { text: '', redacted: false };
  let scrubbed = minimizeForExternal(plain);
  for (const [pattern, replacement] of TRANSPORT_SENSITIVE_PATTERNS) {
    scrubbed = scrubbed.replace(pattern, replacement);
  }
  return {
    text: scrubbed.slice(0, options.max ?? 2000),
    redacted: scrubbed !== plain,
  };
}

/**
 * Returns true if the text appears to carry sensitive personal identifiers.
 */
export function containsSensitiveIdentifier(value) {
  if (typeof value !== 'string') return false;
  return SENSITIVE_DETECT_RE.test(value);
}

/**
 * Recursively strips forbidden personal/eligibility keys from objects/arrays.
 */
export function stripForbiddenKeys(value, depth = 0) {
  if (value === null || typeof value !== 'object') return value;
  if (depth >= 8) return Array.isArray(value) ? [] : {};
  if (Array.isArray(value)) {
    return value.map((item) => stripForbiddenKeys(item, depth + 1));
  }
  const forbiddenSet = new Set(FORBIDDEN_EXPORT_KEYS.map((k) => k.toLowerCase()));
  const out = {};
  for (const [key, item] of Object.entries(value)) {
    if (forbiddenSet.has(key.toLowerCase())) continue;
    out[key] = stripForbiddenKeys(item, depth + 1);
  }
  return out;
}

/**
 * Checks whether an object graph contains any forbidden export keys.
 */
export function findForbiddenKeys(value, path = '', depth = 0) {
  if (value === null || typeof value !== 'object' || depth >= 8) return [];
  const forbiddenSet = new Set(FORBIDDEN_EXPORT_KEYS.map((k) => k.toLowerCase()));
  const found = [];
  if (Array.isArray(value)) {
    value.forEach((item, idx) => {
      found.push(...findForbiddenKeys(item, `${path}[${idx}]`, depth + 1));
    });
    return found;
  }
  for (const [key, item] of Object.entries(value)) {
    const nextPath = path ? `${path}.${key}` : key;
    if (forbiddenSet.has(key.toLowerCase())) {
      found.push(nextPath);
    } else {
      found.push(...findForbiddenKeys(item, nextPath, depth + 1));
    }
  }
  return found;
}

/**
 * Explicit guard guaranteeing comparisons never accept or infer eligibility
 * from personal data.
 */
export function assertNoPersonalEligibilityFields(options = {}) {
  if (!options || typeof options !== 'object') return { ok: true, blockedFields: [] };
  const blockedSet = new Set(PERSONAL_ELIGIBILITY_INPUT_KEYS.map((k) => k.toLowerCase()));
  const blockedFields = Object.keys(options).filter(
    (key) => blockedSet.has(key.toLowerCase()) && options[key] !== undefined && options[key] !== null,
  );
  return {
    ok: blockedFields.length === 0,
    blockedFields,
  };
}

/**
 * Validates that a URL is HTTPS, credential-free, and belongs to an official
 * government domain or a verified operator host from the shared transit index.
 */
export function isOfficialTransportUrl(rawUrl) {
  const safe = safeHttpUrl(rawUrl);
  if (!safe) return false;
  try {
    const parsed = new URL(safe);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (KNOWN_OPERATOR_HOSTS.includes(host)) return true;
    return OFFICIAL_DOMAIN_PATTERNS.some((pattern) => pattern.test(host));
  } catch {
    return false;
  }
}

/**
 * Returns a safe official HTTPS href (query/fragment stripped for privacy), or ''.
 */
export function getSafeOfficialHref(rawUrl) {
  if (!isOfficialTransportUrl(rawUrl)) return '';
  const safe = safeHttpUrl(rawUrl);
  if (!safe) return '';
  return stripUrlForSharing(safe) || '';
}

/**
 * Neutralizes spreadsheet formula injection prefixes before quoting CSV cells.
 */
export function csvCell(value, { redact = true } = {}) {
  const raw = value === null || value === undefined ? '' : String(value);
  const prepared = redact
    ? redactTransportText(raw, { max: 2000, multiline: false }).text
    : sanitizePlainText(raw, { max: 2000, multiline: false });
  const neutralized = /^[=+\-@\t\r]/.test(prepared) ? `'${prepared}` : prepared;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

/**
 * Produces PII- and token-safe public error text reusing asyncRetryPolicyService.
 */
export function sanitizePublicError(err, fallback = 'Unable to load concession policy records. Please retry.') {
  return sanitizeErrorMessage(err, fallback);
}
