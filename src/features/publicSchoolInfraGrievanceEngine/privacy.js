/**
 * Privacy & data-minimization layer for the Public School Infrastructure
 * Grievance and Authority Mapping Engine (#7496).
 *
 * Reuses repository-wide helpers from src/utils/dataMinimization.js and
 * src/utils/safeContent.js, adding school-domain redaction rules to minimize
 * personal data collection and protect students, parents, and staff.
 */

import { minimizeForExternal } from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

export const DISALLOWED_UPLOAD_KEYS = Object.freeze([
  'photo',
  'photos',
  'image',
  'images',
  'video',
  'videos',
  'attachment',
  'attachments',
  'file',
  'files',
  'selfie',
  'studentPhoto',
  'aadhaarFile',
  'gps',
  'latitude',
  'longitude',
  'coordinates',
]);

const DOMAIN_REDACTION_PATTERNS = Object.freeze([
  // Named student/child/parent/teacher/principal/contractor cues
  [
    /\b(?:student|child|pupil|boy|girl|ward|son|daughter|parent|mother|father|guardian|teacher|headmaster|principal|contractor|worker)\s+(?:named|name\s*[:=-]?|is)\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2}/gi,
    '[REDACTED_PERSON]',
  ],
  // Roll, admission, PEN, APAAR, student registration identifiers
  [
    /\b(?:roll|adm(?:ission)?|pen|apaar|srn|student\s*id|reg(?:istration)?)\s*(?:no\.?|number|id)?\s*[:=#-]?\s*[A-Z0-9-]{4,}/gi,
    '[REDACTED_STUDENT_ID]',
  ],
  // Bank account numbers, IFSC, UPI IDs
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/g, '[REDACTED_IFSC]'],
  [/\b[A-Za-z0-9._-]{2,}@(?:okaxis|okhdfcbank|okicici|oksbi|ybl|ibl|axl|paytm|upi)\b/gi, '[REDACTED_UPI]'],
  [/\b(?:a\/c|acct|account)\s*(?:no\.?|number)?\s*[:=#-]?\s*\d{6,18}\b/gi, '[REDACTED_ACCOUNT]'],
  // OTP / PIN codes
  [/\b(?:otp|pin|passcode)\s*[:=#-]?\s*\d{4,8}\b/gi, '[REDACTED_SECRET]'],
  // Explicit date of birth cues
  [/\b(?:dob|date\s+of\s+birth)\s*[:=-]?\s*\d{1,4}[-/]\d{1,2}[-/]\d{1,4}\b/gi, '[REDACTED_DOB]'],
  // Grievance / work-order docket codes
  [/\b(?:PGMS|IGRS|CPGRAMS|DOEPG|UDISE|WO|TND|SCH)-[A-Z0-9-]{4,}\b/gi, '[REDACTED_DOCKET]'],
]);

const REDACTION_TOKEN_REGEX = /\[REDACTED_[A-Z_]+\]/g;

/**
 * Redacts personal data, secrets, school-specific student/staff identifiers,
 * payment tokens, and unsafe HTML markup from plain text.
 *
 * @param {unknown} raw
 * @param {{ max?: number, multiline?: boolean }} [options]
 * @returns {string}
 */
export function redactSchoolInfraText(raw, options = {}) {
  const cleaned = sanitizePlainText(raw, {
    max: options.max ?? 1200,
    multiline: options.multiline ?? true,
  });
  if (!cleaned) return '';

  let out = minimizeForExternal(cleaned);
  for (const [pattern, replacement] of DOMAIN_REDACTION_PATTERNS) {
    out = out.replace(pattern, replacement);
  }
  return out;
}

/**
 * Counts redaction tokens present in a processed text string.
 * @param {string} text
 * @returns {number}
 */
export function countRedactions(text) {
  if (typeof text !== 'string' || !text) return 0;
  const matches = text.match(REDACTION_TOKEN_REGEX);
  return matches ? matches.length : 0;
}

/**
 * Redacts text and returns both the safe string and the number of redactions made.
 * @param {unknown} raw
 * @param {{ max?: number, multiline?: boolean }} [options]
 * @returns {{ text: string, redactionCount: number, hadRedactions: boolean }}
 */
export function redactWithAudit(raw, options = {}) {
  const text = redactSchoolInfraText(raw, options);
  const redactionCount = countRedactions(text);
  return {
    text,
    redactionCount,
    hadRedactions: redactionCount > 0,
  };
}

/**
 * Masks any user-provided grievance or work-order reference to the last 4 characters.
 * @param {unknown} raw
 * @returns {string}
 */
export function maskReferenceCode(raw) {
  const cleaned = sanitizePlainText(raw, { max: 40, multiline: false }).replace(/\s+/g, '');
  if (!cleaned) return '';
  if (cleaned.length <= 4) return '****';
  return `${'*'.repeat(Math.min(cleaned.length - 4, 8))}${cleaned.slice(-4)}`;
}

/**
 * Validates that an official source URL is HTTPS and hosted on `.gov.in` or `.nic.in`.
 * @param {unknown} rawUrl
 * @returns {string}
 */
export function safeOfficialUrl(rawUrl) {
  const safe = safeHttpUrl(rawUrl);
  if (!safe) return '';
  try {
    const parsed = new URL(safe);
    if (parsed.protocol !== 'https:') return '';
    const host = parsed.hostname.toLowerCase();
    if (host === 'gov.in' || host === 'nic.in' || host.endsWith('.gov.in') || host.endsWith('.nic.in')) {
      return parsed.href;
    }
    return '';
  } catch {
    return '';
  }
}

/**
 * Detects any forbidden upload / media / location keys in an untrusted payload.
 * @param {Record<string, unknown>} payload
 * @returns {string[]}
 */
export function findDisallowedPayloadKeys(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return [];
  const lowerSet = new Set(DISALLOWED_UPLOAD_KEYS.map((key) => key.toLowerCase()));
  return Object.keys(payload).filter((key) => lowerSet.has(key.toLowerCase()));
}
