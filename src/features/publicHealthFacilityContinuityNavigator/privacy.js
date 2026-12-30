/**
 * Privacy minimization, forbidden-field detection, and safe link helpers for
 * the Public Health Facility Continuity Navigator (#8350).
 *
 * Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js`.
 */

import {
  minimizeForExternal,
  stripUrlForSharing,
} from '../../utils/dataMinimization.js';
import {
  safeHttpUrl,
  safeTelHref,
  sanitizePlainText,
} from '../../utils/safeContent.js';

const EXTRA_HEALTH_PATTERNS = [
  // Email / UPI-like handles
  [/\b[A-Za-z0-9._%+-]{2,}@[A-Za-z0-9.-]{2,}(?=\b|$)/g, '[REDACTED_CONTACT]'],
  // Health / patient identifiers (require separator or alphanumeric token with digit)
  [
    /\b(?:ABHA|PMJAY|UHID|MRN|IPD|OPD|EMR|PHR|AADHAAR|UID)(?:\s*[:#=-]\s*[A-Z0-9-]{4,}|-[A-Z0-9-]{4,}|\s+(?=[A-Z0-9-]*\d)[A-Z0-9-]{4,})\b/gi,
    '[REDACTED_ID]',
  ],
  // Case / referral / grievance tracking IDs with explicit separators
  [/\b(?:CASE|TKT|GRV|REF|ACK|NOTICE|PAT)\s*[:#=-]\s*[A-Z0-9-]{3,}\b/gi, '[REDACTED_ID]'],
  // Long numeric strings (phones, Aadhaar, account IDs)
  [/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, '[REDACTED_NUMBER]'],
  [/\b\d{10,18}\b/g, '[REDACTED_NUMBER]'],
  // OTP / passcode mentions
  [/\b(?:otp|pin|passcode)\s*[:=-]?\s*\d{3,8}\b/gi, '[REDACTED_CODE]'],
];

const CLINICAL_ADVICE_PATTERNS = [
  /\b(?:diagnosed with|diagnosis is|prescribed|dosage|take \d+\s*mg|blood report shows|my symptoms are|hiv positive|tb positive)\b/gi,
];

/**
 * Strips markup, control characters, personal/medical IDs, secrets, and
 * contact details from text before preview or browser-local storage.
 */
export function redactUserText(value = '', { max = 600, multiline = true } = {}) {
  const cleaned = sanitizePlainText(String(value ?? ''), { max, multiline });
  let masked = minimizeForExternal(cleaned);
  for (const [pattern, replacement] of EXTRA_HEALTH_PATTERNS) {
    masked = masked.replace(pattern, replacement);
  }
  return masked;
}

/**
 * Reports whether privacy redaction modified supplied text and flags possible
 * sensitive medical-history phrasing so the UI can warn residents not to enter it.
 */
export function detectSensitiveHealthContent(value = '', options = {}) {
  const raw = sanitizePlainText(String(value ?? ''), {
    max: options.max ?? 600,
    multiline: options.multiline ?? true,
  });
  let redacted = redactUserText(raw, options);
  let hasClinicalPhrase = false;
  for (const pattern of CLINICAL_ADVICE_PATTERNS) {
    if (pattern.test(redacted)) {
      hasClinicalPhrase = true;
      pattern.lastIndex = 0;
      redacted = redacted.replace(pattern, '[REDACTED_HEALTH_NOTE]');
    }
    pattern.lastIndex = 0;
  }
  return {
    changed: redacted !== raw || hasClinicalPhrase,
    hasClinicalPhrase,
    redacted,
  };
}

/**
 * Returns a validated http(s) URL stripped of query params and fragments.
 */
export function safeOfficialUrl(url = '') {
  const valid = safeHttpUrl(url);
  if (!valid) return '';
  return stripUrlForSharing(valid) || valid;
}

/**
 * Builds a safe `tel:` href for verified public emergency/helpline numbers.
 */
export function safeEmergencyTelHref(number = '') {
  return safeTelHref(String(number ?? ''));
}
