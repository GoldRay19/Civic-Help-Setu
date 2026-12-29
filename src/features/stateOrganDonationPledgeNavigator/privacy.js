/**
 * privacy.js
 *
 * Privacy-preserving sanitization, reference masking, medical-eligibility
 * boundary detection, forbidden-key stripping, and formula-safe CSV helpers
 * for Issue #6443.
 */

import { FORBIDDEN_DATA_KEYS } from './schema.js';

const SENSITIVE_PII_PATTERNS = Object.freeze([
  { label: 'ABHA', regex: /\b\d{2}[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, replacement: '[REDACTED-ABHA]' },
  { label: 'AADHAAR', regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, replacement: '[REDACTED-AADHAAR]' },
  { label: 'PAN', regex: /\b[A-Z]{5}\d{4}[A-Z]\b/gi, replacement: '[REDACTED-PAN]' },
  { label: 'EMAIL', regex: /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, replacement: '[REDACTED-EMAIL]' },
  { label: 'MOBILE', regex: /\b(?:\+91[\s-]?)?[6-9]\d{9}\b/g, replacement: '[REDACTED-PHONE]' },
  {
    label: 'SECRET',
    regex: /\b(?:otp|pin|password|passcode|cvv)\s*[:=-]?\s*[A-Z0-9]{4,12}\b/gi,
    replacement: '[REDACTED-SECRET]',
  },
  {
    label: 'UPI',
    regex: /\b[a-zA-Z0-9._-]{2,}@(?:okaxis|okicici|oksbi|okhdfcbank|ybl|paytm|upi|ibl)\b/gi,
    replacement: '[REDACTED-UPI]',
  },
  {
    label: 'DL_NO',
    regex: /\b[A-Z]{2}[-\s]?\d{2}[-\s]?(?:19|20)\d{2}\d{7}\b/gi,
    replacement: '[REDACTED-DL]',
  },
  {
    label: 'HOUSE_ADDR',
    regex: /\b(?:flat|house|door|plot|apartment|apt|h\.?\s*no\.?)\s*[:#-]?\s*[A-Z0-9/-]{1,16}\b/gi,
    replacement: '[REDACTED-ADDRESS]',
  },
]);

const SENSITIVE_HEALTH_PATTERNS = Object.freeze([
  {
    label: 'BLOOD_GROUP',
    regex: /\b(?:blood\s*group|blood\s*type)\s*[:=-]?\s*(?:AB|A|B|O)[+-]?\b/gi,
    replacement: '[REDACTED-HEALTH-DETAIL]',
  },
  {
    label: 'HEALTH_CONDITION',
    regex: /\b(?:diagnosed\s+with|suffering\s+from|history\s+of|on\s+medication|insulin|chemotherapy|dialysis|hiv\s*(?:positive|negative|\+|-)?|hepatitis\s*[abc]?|hbv|hcv|creatinine|hba1c|biopsy)\b[^.;\n]*/gi,
    replacement: '[REDACTED-HEALTH-DETAIL]',
  },
]);

const MEDICAL_ELIGIBILITY_QUERY_PATTERNS = Object.freeze([
  /\b(am i|can i|could i|is my|would i be)\b.*\b(eligible|fit|qualified|suitable|able)\b.*\b(donat|pledg)/i,
  /\bmedical\s+eligibility\b/i,
  /\b(guarantee|promise)\b.*\b(organ|tissue|donat)/i,
  /\b(diabetes|hypertension|cancer|hepatitis|hiv|asthma|kidney disease|liver disease|heart disease|blood group|tb|tuberculosis)\b/i,
  /\b(too old|age limit|maximum age)\b.*\b(donat|organ|tissue)/i,
  /\b(pre-?screen|check if my organs)\b/i,
]);

/**
 * Strips any forbidden PII, medical, or fake-submission keys recursively.
 */
export function stripForbiddenKeys(value) {
  if (Array.isArray(value)) {
    return value.map((item) => stripForbiddenKeys(item));
  }
  if (!value || typeof value !== 'object') {
    return value;
  }
  const forbiddenSet = new Set(FORBIDDEN_DATA_KEYS);
  const out = {};
  for (const [key, val] of Object.entries(value)) {
    if (forbiddenSet.has(key)) continue;
    out[key] = stripForbiddenKeys(val);
  }
  return out;
}

/**
 * Detects whether free text looks like it contains PII, credentials, or
 * sensitive personal health disclosures.
 */
export function detectSensitiveContent(text) {
  if (typeof text !== 'string' || !text.trim()) {
    return { hasSensitive: false, categories: [] };
  }
  const categories = [];
  for (const rule of [...SENSITIVE_PII_PATTERNS, ...SENSITIVE_HEALTH_PATTERNS]) {
    rule.regex.lastIndex = 0;
    if (rule.regex.test(text)) {
      categories.push(rule.label);
    }
  }
  return {
    hasSensitive: categories.length > 0,
    categories,
  };
}

/**
 * Redacts personal identifiers, secrets, addresses, and sensitive health details
 * from user-entered text before keeping it in local memory or exports.
 */
export function redactSensitiveText(text) {
  if (typeof text !== 'string') {
    return { sanitizedText: '', redactedCategories: [] };
  }
  let clean = text;
  const redactedCategories = [];

  for (const rule of [...SENSITIVE_PII_PATTERNS, ...SENSITIVE_HEALTH_PATTERNS]) {
    rule.regex.lastIndex = 0;
    if (rule.regex.test(clean)) {
      redactedCategories.push(rule.label);
      rule.regex.lastIndex = 0;
      clean = clean.replace(rule.regex, rule.replacement);
    }
  }

  return {
    sanitizedText: clean.trim(),
    redactedCategories,
  };
}

/**
 * Masks any citizen-entered acknowledgment/pledge reference code so only the
 * trailing 4 alphanumeric characters remain visible (never storing full IDs).
 */
export function maskReferenceCode(rawRef) {
  if (typeof rawRef !== 'string') return '';
  const cleaned = rawRef.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  if (!cleaned) return '';
  const suffix = cleaned.length <= 4 ? cleaned : cleaned.slice(-4);
  return `[MASKED_REF:***${suffix}]`;
}

/**
 * Checks whether a user's question or note asks for medical eligibility
 * screening or donor-suitability promises.
 */
export function detectsMedicalEligibilityRequest(text) {
  if (typeof text !== 'string' || !text.trim()) {
    return { requested: false, matchedReason: '' };
  }
  for (const pattern of MEDICAL_ELIGIBILITY_QUERY_PATTERNS) {
    if (pattern.test(text)) {
      return {
        requested: true,
        matchedReason:
          'Medical eligibility and organ/tissue suitability cannot be checked here; authorized clinicians evaluate suitability at the relevant time.',
      };
    }
  }
  return { requested: false, matchedReason: '' };
}

/**
 * Neutralizes spreadsheet formula prefixes (=, +, -, @, tab, CR) so CSV
 * exports cannot trigger formula injection when opened in spreadsheet tools.
 */
export function sanitizeCsvCell(value) {
  const str = String(value ?? '');
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

/**
 * Sanitizes a user-entered reference note into a privacy-safe local record.
 */
export function buildSanitizedReferenceRecord(rawEntry, nowIso = '2026-12-29') {
  const safe = stripForbiddenKeys(rawEntry || {});
  const labelRedaction = redactSensitiveText(safe.referenceLabel || '');
  const noteRedaction = redactSensitiveText(safe.note || '');
  const districtRedaction = redactSensitiveText(safe.district || '');
  const customStateRedaction = redactSensitiveText(safe.customStateName || '');
  const medicalCheck = detectsMedicalEligibilityRequest(
    `${safe.referenceLabel || ''} ${safe.note || ''}`
  );
  const redactedCategories = Array.from(
    new Set([
      ...labelRedaction.redactedCategories,
      ...noteRedaction.redactedCategories,
      ...districtRedaction.redactedCategories,
      ...customStateRedaction.redactedCategories,
    ])
  );

  return {
    id:
      typeof safe.id === 'string' && safe.id.trim()
        ? safe.id.trim()
        : `REF-LOCAL-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
    layer: 'local_note',
    verifiedOfficial: false,
    stateCode: typeof safe.stateCode === 'string' ? safe.stateCode : 'other_state_ut',
    customStateName: customStateRedaction.sanitizedText,
    district: districtRedaction.sanitizedText,
    serviceId: typeof safe.serviceId === 'string' ? safe.serviceId : 'new_pledge_online',
    referenceLabel: labelRedaction.sanitizedText,
    maskedReference: maskReferenceCode(safe.referenceCode || ''),
    note: noteRedaction.sanitizedText,
    savedDate: nowIso,
    redactedCategories,
    medicalEligibilityFlagged: medicalCheck.requested,
  };
}
