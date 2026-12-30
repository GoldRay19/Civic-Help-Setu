/**
 * @file privacy.js
 * @description Data-minimization, PDS-specific redaction, safe HTTPS URL
 * sanitization, and CSV formula neutralization for #6914.
 *
 * Reuses shared repository utilities from src/utils/dataMinimization.js and
 * src/utils/safeContent.js instead of duplicating baseline patterns.
 */

import {
  minimizeForExternal,
  stripUrlForSharing,
} from '../../utils/dataMinimization.js';
import {
  safeHttpUrl,
  sanitizePlainText,
} from '../../utils/safeContent.js';

const PDS_EXTRA_PATTERNS = [
  // Labeled ration card numbers / household IDs
  [
    /\b(?:ration\s*(?:card|id|no\.?)|rc\s*(?:no\.?|number|id)?|hhid|src\s*id)\s*[:#=-]?\s*[A-Z0-9/-]{6,22}\b/gi,
    '[REDACTED_RATION_CARD]',
  ],
  // FPS dealer codes / shop IDs
  [
    /\b(?:fps|shop|dealer)\s*(?:id|code|no\.?|number)\s*[:#=-]?\s*[A-Z0-9/-]{4,20}\b/gi,
    '[REDACTED_FPS_CODE]',
  ],
  // PDS / ONORC / DGRO / SFC / RTI / CPGRAMS reference numbers
  [
    /\b(?:PDS|ONORC|DGRO|SFC|CPGRAMS|RTI|IMPDS|TXN|EPOS|ACK)[-/][A-Z0-9/-]{4,24}\b/gi,
    '[REDACTED_REF_ID]',
  ],
  // Explicit OTP / PIN / passcode values
  [
    /\b(?:otp|pin|passcode|verification\s*code)\s*[:#=-]?\s*\d{4,8}\b/gi,
    '[REDACTED_OTP]',
  ],
  // IFSC codes (4 letters, literal 0, 6 alphanumerics)
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_IFSC]'],
  // UPI handles (name@bank)
  [/\b[A-Za-z0-9._-]{2,}@(?:upi|ybl|ibl|axl|okaxis|okhdfcbank|okicici|oksbi|paytm|apl)\b/gi, '[REDACTED_UPI]'],
  // Bank account numbers when labeled
  [
    /\b(?:a\/c|acct|account)\s*(?:no\.?|number|#)?\s*[:#=-]?\s*\d{9,18}\b/gi,
    '[REDACTED_BANK_ACCT]',
  ],
  // House / flat / door / plot identifiers
  [
    /\b(?:house|h\.?\s*no\.?|flat|apt|door|plot|room)\s*[:#=-]?\s*[A-Z0-9/-]{1,12}\b/gi,
    '[REDACTED_ADDRESS]',
  ],
  // Labeled personal names
  [
    /\b(?:name|applicant|beneficiary|cardholder|member|dealer\s*name|officer)\s*[:=]\s*[A-Za-z][A-Za-z .'-]{1,40}(?=[,.;\n]|$)/gi,
    '[REDACTED_NAME]',
  ],
];

// Generic standalone 10-to-18 digit catch-all runs AFTER shared Aadhaar/phone redaction
// so those keep their specific labels.
const GENERIC_NUMBER_PATTERN = /(?<!\d)\d{10,18}(?!\d)/g;

const SENSITIVE_MARKERS = [
  { label: 'email address', pattern: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/ },
  { label: 'phone number', pattern: /(?<!\d)(?:\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?!\d)/ },
  { label: 'Aadhaar-like number', pattern: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/ },
  { label: 'PAN-like identifier', pattern: /\b[A-Z]{5}[0-9]{4}[A-Z]\b/i },
  { label: 'OTP/passcode', pattern: /\b(?:otp|pin|passcode)\s*[:#=-]?\s*\d{4,8}\b/i },
  { label: 'IFSC code', pattern: /\b[A-Z]{4}0[A-Z0-9]{6}\b/i },
  { label: 'ration card number', pattern: /\b(?:ration\s*(?:card|no\.?)|rc\s*(?:no\.?|id)|hhid)\s*[:#=-]?\s*[A-Z0-9/-]{6,22}\b/i },
  { label: 'long numeric ID', pattern: /(?<!\d)\d{10,18}(?!\d)/ },
];

/**
 * Redacts personal data, secrets, OTPs, ration card numbers, banking strings,
 * labeled names, and reference IDs while preserving plain procedural text.
 */
export function redactPdsText(value, { max = 1200, multiline = true } = {}) {
  const cleaned = sanitizePlainText(value, { max, multiline });
  if (!cleaned) return '';
  let out = PDS_EXTRA_PATTERNS.reduce(
    (acc, [pattern, replacement]) => acc.replace(pattern, replacement),
    cleaned
  );
  // Run shared minimization before generic digit catch-all so Aadhaar/PAN/phone/email/JWT
  // retain their accurate labels.
  out = minimizeForExternal(out);
  out = out.replace(GENERIC_NUMBER_PATTERN, '[REDACTED_NUMBER]');
  return out;
}

/**
 * Detects whether unredacted text appears to contain sensitive identifiers.
 * Used for user warnings and pre-save verification.
 */
export function detectSensitiveData(value) {
  if (typeof value !== 'string' || !value.trim()) return [];
  const hits = [];
  for (const check of SENSITIVE_MARKERS) {
    if (check.pattern.test(value)) {
      hits.push(check.label);
    }
  }
  return hits;
}

/**
 * Accepts only HTTPS URLs, strips query strings and fragments to prevent
 * leaking tokens or search parameters, and returns '' on any invalid/non-HTTPS URL.
 */
export function sanitizeOfficialHttpsUrl(value) {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed) return '';
  const checked = safeHttpUrl(trimmed);
  if (!checked || !checked.toLowerCase().startsWith('https://')) {
    return '';
  }
  const stripped = stripUrlForSharing(checked);
  if (!stripped || !stripped.toLowerCase().startsWith('https://')) {
    return '';
  }
  return stripped;
}

/**
 * Neutralizes CSV formula injection (Excel/LibreOffice/Sheets) by prefixing
 * values starting with =, +, -, @, tab, or carriage return with a single quote.
 */
export function neutralizeCsvCell(value) {
  const raw = value === null || value === undefined ? '' : String(value);
  const redacted = redactPdsText(raw, { max: 500, multiline: false });
  const safe = /^[=+\-@\t\r]/.test(redacted) ? `'${redacted}` : redacted;
  return `"${safe.replace(/"/g, '""')}"`;
}
