/**
 * Privacy-first redaction and URL safety helpers (#8053).
 *
 * Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js` and adds
 * school-reunification-specific masking so child names, school/student IDs,
 * guardian phone numbers, and circular codes never persist in local drafts or exports.
 */

import {
  minimizeForExternal,
  stripUrlForSharing,
} from '../../utils/dataMinimization.js';
import {
  safeHttpUrl,
  sanitizePlainText,
} from '../../utils/safeContent.js';

const EXTRA_SCHOOL_PATTERNS = [
  {
    kind: 'email_or_handle',
    label: 'email or messaging handle',
    pattern: /\b[A-Za-z0-9._%+-]{2,}@[A-Za-z0-9.-]{2,}(?=\b|$)/g,
    replacement: '[REDACTED_CONTACT]',
  },
  {
    kind: 'student_or_school_id',
    label: 'student or school ID',
    pattern:
      /\b(?:student|admission|roll|enrol(?:lment)?|apaar|udise|school|scholar|ward)\s*(?:id|no\.?|number|code)\s*[:=#-]?\s*[A-Z0-9/-]{3,24}\b/gi,
    replacement: '[REDACTED_SCHOOL_ID]',
  },
  {
    kind: 'prefixed_student_id',
    label: 'student or school ID',
    pattern:
      /\b(?:STU|ADM|ROLL|ENROL|APAAR|UDISE|SRN|SCHID|SID)-[A-Z0-9-]{3,}\b/gi,
    replacement: '[REDACTED_SCHOOL_ID]',
  },
  {
    kind: 'labeled_person_name',
    label: 'child or guardian name',
    pattern:
      /\b((?:child|student|pupil|ward|guardian|parent|mother|father)\s+name)\s*[:=-]\s*[^\n,;]{2,48}/gi,
    replacement: '$1: [REDACTED_NAME]',
  },
  {
    kind: 'official_reference_code',
    label: 'notice or circular reference code',
    pattern:
      /\b(?:DEO|BEO|DDMA|SDMA|CIRC|REV|SCH|NOTICE|REF|ACK|GRV|TKT|EMP)-[A-Z0-9-]{3,}\b/gi,
    replacement: '[REDACTED_REF]',
  },
  {
    kind: 'long_numeric_id',
    label: 'phone or numeric ID',
    pattern: /\b\d{10,18}\b/g,
    replacement: '[REDACTED_NUMBER]',
  },
  {
    kind: 'passcode',
    label: 'OTP or passcode',
    pattern: /\b(?:otp|pin|passcode)\s*[:=-]?\s*\d{3,8}\b/gi,
    replacement: '[REDACTED_CODE]',
  },
];

/**
 * Strips markup, control characters, credentials, personal identifiers,
 * child/guardian names, student IDs, and phone numbers from user-entered text.
 */
export function redactUserText(value = '', { max = 1200, multiline = true } = {}) {
  const cleaned = sanitizePlainText(String(value ?? ''), { max, multiline });
  let masked = minimizeForExternal(cleaned);
  for (const { pattern, replacement } of EXTRA_SCHOOL_PATTERNS) {
    masked = masked.replace(pattern, replacement);
  }
  return masked;
}

/**
 * Reports whether redaction changed user input and lists detected categories
 * so the UI can give plain-language feedback before local save.
 */
export function detectProhibitedPersonalData(value = '', options = {}) {
  const raw = sanitizePlainText(String(value ?? ''), {
    max: options.max ?? 1200,
    multiline: options.multiline ?? true,
  });
  const matchedKinds = [];

  if (minimizeForExternal(raw) !== raw) {
    if (/(?:\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}/.test(raw)) {
      matchedKinds.push('guardian or personal phone number');
    }
    if (/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/.test(raw)) {
      matchedKinds.push('Aadhaar-like 12-digit number');
    }
    if (matchedKinds.length === 0) {
      matchedKinds.push('personal identifier or secret');
    }
  }

  for (const { label, pattern } of EXTRA_SCHOOL_PATTERNS) {
    pattern.lastIndex = 0;
    if (pattern.test(raw) && !matchedKinds.includes(label)) {
      matchedKinds.push(label);
    }
    pattern.lastIndex = 0;
  }

  const redacted = redactUserText(raw, options);
  return {
    changed: redacted !== raw,
    redacted,
    categories: matchedKinds,
  };
}

/**
 * Masks circular / notice reference codes so only the last 4 characters appear.
 */
export function maskReferenceCode(rawRef = '') {
  const clean = sanitizePlainText(String(rawRef ?? ''), { max: 80, multiline: false });
  if (!clean) return '';
  if (clean.length <= 4) return '••••';
  return `••••${clean.slice(-4)}`;
}

/**
 * Returns a validated http(s) URL stripped of query strings and fragments.
 */
export function safeOfficialUrl(url = '') {
  const valid = safeHttpUrl(url);
  if (!valid) return '';
  return stripUrlForSharing(valid) || valid;
}
