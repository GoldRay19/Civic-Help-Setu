/**
 * Privacy-by-design, official URL allowlist, PII detection/redaction,
 * credential-upload prompt blocker, prototype-pollution guard, and
 * CWE-1236 CSV formula neutralization for #7498.
 */

export const FORBIDDEN_OBJECT_KEYS = new Set([
  '__proto__',
  'constructor',
  'prototype',
]);

export const ALLOWED_OFFICIAL_HOSTS = Object.freeze([
  'cbse.gov.in',
  'www.cbse.gov.in',
  'cbseit.in',
  'cisce.org',
  'www.cisce.org',
  'mahahsscboard.in',
  'www.mahahsscboard.in',
  'upmsp.edu.in',
  'www.upmsp.edu.in',
  'dge.tn.gov.in',
  'www.dge.tn.gov.in',
  'digilocker.gov.in',
  'www.digilocker.gov.in',
  'nad.digilocker.gov.in',
  'results.digilocker.gov.in',
  'abc.gov.in',
  'www.abc.gov.in',
  'education.gov.in',
  'www.education.gov.in',
  'pgportal.gov.in',
  'www.pgportal.gov.in',
  'services.india.gov.in',
  'www.india.gov.in',
  'nios.ac.in',
  'www.nios.ac.in',
]);

const ALLOWED_HOST_SET = new Set(ALLOWED_OFFICIAL_HOSTS);

const CREDENTIAL_PROMPT_PATTERN =
  /\b(password|passcode|otp|one[- ]time password|pin number|portal login|digilocker pin|upload scan|upload pdf|attach marksheet|attach aadhaar|bank account|ifsc|cvv|debit card|credit card)\b/i;

const AADHAAR_PATTERN = /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g;
const PAN_PATTERN = /\b[A-Z]{5}\d{4}[A-Z]\b/gi;
const EMAIL_PATTERN = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const PHONE_PATTERN = /\b(?:\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b/g;
const LONG_NUMERIC_ID_PATTERN = /\b\d{7,18}\b/g;
const DOB_PATTERN = /\b(?:\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|\d{4}-\d{2}-\d{2})\b/g;
const CERT_SERIAL_PATTERN =
  /\b(?:sr\.?\s*no\.?|serial\s*(?:no\.?|number)|roll\s*(?:no\.?|number)|reg\.?\s*(?:no\.?|number)|enrol(?:l)?ment\s*(?:no\.?|number))\s*[:#-]?\s*[A-Z0-9/-]{4,20}\b/gi;

const MASKED_REF_ALLOWED_PATTERN = /^[A-Z]{2,6}-[A-Z0-9]{2,8}-\d{4}-[A-Z0-9]{2,6}$/;
const UNSAFE_CSV_PREFIX = /^[=+\-@\t\r]/;

/**
 * Validates that a URL uses HTTPS, contains no credentials, and targets
 * an exact allowlisted official board or government domain.
 */
export function safeOfficialHttpsUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return null;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return null;
    if (parsed.username || parsed.password) return null;
    const host = parsed.hostname.toLowerCase();
    if (!ALLOWED_HOST_SET.has(host)) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * Detects whether text asks for credentials, OTPs, payment details,
 * or uploading personal certificate scans.
 */
export function detectCredentialOrUploadPrompt(text) {
  if (typeof text !== 'string' || !text.trim()) {
    return { blocked: false, matches: [] };
  }
  const matches = [];
  const regex = new RegExp(CREDENTIAL_PROMPT_PATTERN.source, 'gi');
  let match = regex.exec(text);
  while (match !== null) {
    matches.push(match[0]);
    match = regex.exec(text);
  }
  return {
    blocked: matches.length > 0,
    matches: Array.from(new Set(matches.map((m) => m.toLowerCase()))),
  };
}

/**
 * Detects sensitive personal data identifiers that must never be stored
 * in this informational planner.
 */
export function detectSensitiveData(text) {
  if (typeof text !== 'string' || !text.trim()) {
    return { hasSensitiveData: false, categories: [] };
  }
  const categories = [];
  if (new RegExp(AADHAAR_PATTERN.source, 'g').test(text)) categories.push('aadhaar_like');
  if (new RegExp(PAN_PATTERN.source, 'gi').test(text)) categories.push('pan_like');
  if (new RegExp(EMAIL_PATTERN.source, 'gi').test(text)) categories.push('email');
  if (new RegExp(PHONE_PATTERN.source, 'g').test(text)) categories.push('phone');
  if (new RegExp(CERT_SERIAL_PATTERN.source, 'gi').test(text)) {
    categories.push('roll_or_certificate_id');
  }
  if (new RegExp(DOB_PATTERN.source, 'g').test(text)) categories.push('date_of_birth');
  if (new RegExp(LONG_NUMERIC_ID_PATTERN.source, 'g').test(text)) {
    categories.push('long_numeric_id');
  }
  return {
    hasSensitiveData: categories.length > 0,
    categories: Array.from(new Set(categories)),
  };
}

/**
 * Redacts PII, roll/serial numbers, emails, phones, and DOBs from free text.
 */
export function redactSensitiveText(text, maxLength = 420) {
  if (typeof text !== 'string') return '';
  const cleaned = text
    .replace(AADHAAR_PATTERN, '[REDACTED-ID]')
    .replace(PAN_PATTERN, '[REDACTED-PAN]')
    .replace(EMAIL_PATTERN, '[REDACTED-EMAIL]')
    .replace(PHONE_PATTERN, '[REDACTED-PHONE]')
    .replace(CERT_SERIAL_PATTERN, '[REDACTED-EXAM-ID]')
    .replace(DOB_PATTERN, '[REDACTED-DATE]')
    .replace(LONG_NUMERIC_ID_PATTERN, '[REDACTED-NUM]')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned.slice(0, maxLength);
}

/**
 * Validates a non-identifying masked case reference (e.g. PEC-CBSE-2026-01).
 * Rejects Aadhaar/PAN/phone/long numeric IDs.
 */
export function validateMaskedCaseReference(rawRef) {
  if (typeof rawRef !== 'string' || !rawRef.trim()) {
    return {
      valid: false,
      normalized: '',
      error: 'Enter a masked reference such as PEC-CBSE-2026-05.',
    };
  }
  const normalized = rawRef.trim().toUpperCase();
  if (normalized.length > 32) {
    return {
      valid: false,
      normalized,
      error: 'Masked reference must be 32 characters or fewer.',
    };
  }
  const piiCheck = detectSensitiveData(normalized);
  if (piiCheck.hasSensitiveData) {
    return {
      valid: false,
      normalized,
      error: `Do not enter personal IDs in the reference (${piiCheck.categories.join(', ')}).`,
    };
  }
  if (!MASKED_REF_ALLOWED_PATTERN.test(normalized)) {
    return {
      valid: false,
      normalized,
      error: 'Use masked format PREFIX-BOARD-YYYY-XX (e.g., PEC-CBSE-2026-05).',
    };
  }
  return { valid: true, normalized, error: '' };
}

/**
 * Checks whether an object graph contains prototype-pollution keys.
 */
export function stripForbiddenKeys(value) {
  if (Array.isArray(value)) {
    return value.map((item) => stripForbiddenKeys(item));
  }
  if (value && typeof value === 'object') {
    const out = {};
    for (const [key, val] of Object.entries(value)) {
      if (FORBIDDEN_OBJECT_KEYS.has(key)) continue;
      out[key] = stripForbiddenKeys(val);
    }
    return out;
  }
  return value;
}

/**
 * Neutralizes spreadsheet formula injection (CWE-1236) and escapes CSV cell.
 */
export function csvSafeCell(value) {
  const str = value === null || value === undefined ? '' : String(value);
  const redacted = str.replace(/\r?\n/g, ' ');
  const neutralized = UNSAFE_CSV_PREFIX.test(redacted) ? `'${redacted}` : redacted;
  const escaped = neutralized.replace(/"/g, '""');
  return `"${escaped}"`;
}
