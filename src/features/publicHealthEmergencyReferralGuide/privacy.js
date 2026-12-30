/**
 * Privacy minimization and URL/phone safety helpers (#8055).
 *
 * Reuses repository utilities (`src/utils/dataMinimization.js` and
 * `src/utils/safeContent.js`) and adds explicit warnings if someone accidentally
 * types symptoms, test results, or health IDs into search or local notes.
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

const EXTRA_HEALTH_PRIVACY_PATTERNS = [
  [/\b[A-Za-z0-9._%+-]{2,}@[A-Za-z0-9.-]{2,}(?=\b|$)/g, '[REDACTED_CONTACT]'],
  [/\b(?:ABHA|PMJAY|UDID|RATION|CASE|MRN|LAB|REF|TKT|ACK)\s*[:#=-]?\s*[A-Z0-9-]{4,}\b/gi, '[REDACTED_ID]'],
  [/\b\d{10,18}\b/g, '[REDACTED_NUMBER]'],
  [/\b(?:otp|pin|passcode)\s*[:=-]?\s*\d{3,8}\b/gi, '[REDACTED_CODE]'],
];

const SYMPTOM_OR_TEST_RESULT_PATTERN =
  /\b(?:symptom|symptoms|fever|cough|breathless|chest pain|rash|vomit|vomiting|diarrhoea|diarrhea|tested positive|tested negative|test result|rt-?pcr|rtpcr|antigen|lab report|blood test|biopsy|x-?ray|diagnosis|diagnosed|prescription|dosage)\b/i;

/**
 * Strips markup, control chars, personal data, secrets, and health/ration IDs.
 */
export function redactUserText(value = '', { max = 800, multiline = true } = {}) {
  const cleaned = sanitizePlainText(String(value ?? ''), { max, multiline });
  let masked = minimizeForExternal(cleaned);
  for (const [pattern, replacement] of EXTRA_HEALTH_PRIVACY_PATTERNS) {
    masked = masked.replace(pattern, replacement);
  }
  return masked;
}

/**
 * Returns whether automatic privacy redaction changed user input.
 */
export function detectSensitiveRedactions(value = '', options = {}) {
  const raw = sanitizePlainText(String(value ?? ''), {
    max: options.max ?? 800,
    multiline: options.multiline ?? true,
  });
  const redacted = redactUserText(raw, options);
  return {
    changed: redacted !== raw,
    redacted,
  };
}

/**
 * Flags potential symptom descriptions or medical test results so the UI can
 * remind users not to enter clinical information. Does NOT diagnose or store.
 */
export function detectHealthDataEntry(value = '') {
  const clean = sanitizePlainText(String(value ?? ''), { max: 800, multiline: true });
  return SYMPTOM_OR_TEST_RESULT_PATTERN.test(clean);
}

/**
 * Validates and strips query/fragment params from an external official URL.
 */
export function safeOfficialUrl(url = '') {
  const valid = safeHttpUrl(url);
  if (!valid) return '';
  return stripUrlForSharing(valid) || valid;
}

/**
 * Builds a safe `tel:` href only for verified phone strings.
 */
export function safeHelplineHref(phone = '') {
  return safeTelHref(phone);
}
