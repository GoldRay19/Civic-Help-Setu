import { sanitizePlainText } from '../../utils/safeContent.js';

export const ROLES = Object.freeze({
  RESIDENT: 'resident',
  REVIEWER: 'reviewer',
  EDITOR: 'editor',
});

export const ROLE_LABELS = Object.freeze({
  [ROLES.RESIDENT]: 'Resident (Read + Personal Notes + Draft Submission)',
  [ROLES.REVIEWER]: 'Civic Reviewer (Add Reviewer Notes + Flag Issues)',
  [ROLES.EDITOR]: 'Catalog Editor (Verify Status + Manage Records)',
});

const ROLE_PERMISSIONS = Object.freeze({
  [ROLES.RESIDENT]: Object.freeze([
    'view_records',
    'save_personal_notes',
    'submit_draft_notice',
    'export_public_references',
  ]),
  [ROLES.REVIEWER]: Object.freeze([
    'view_records',
    'save_personal_notes',
    'submit_draft_notice',
    'export_public_references',
    'add_reviewer_note',
    'flag_record',
  ]),
  [ROLES.EDITOR]: Object.freeze([
    'view_records',
    'save_personal_notes',
    'submit_draft_notice',
    'export_public_references',
    'add_reviewer_note',
    'flag_record',
    'update_verification_status',
    'publish_revision',
  ]),
});

export function normalizeRole(role) {
  if (Object.values(ROLES).includes(role)) return role;
  return ROLES.RESIDENT;
}

export function canPerform(role, action) {
  const normalized = normalizeRole(role);
  return ROLE_PERMISSIONS[normalized].includes(action);
}

/**
 * Keys that must never be persisted or logged from user input or fixtures.
 */
export const FORBIDDEN_PII_KEYS = Object.freeze([
  'password',
  'otp',
  'pin',
  'aadhaar',
  'aadhaarNumber',
  'pan',
  'panNumber',
  'passport',
  'passportNumber',
  'voterId',
  'drivingLicense',
  'bankAccount',
  'accountNumber',
  'ifsc',
  'upi',
  'cardNumber',
  'cvv',
  'mobile',
  'phone',
  'email',
  'homeAddress',
  'dob',
  'dateOfBirth',
  'ownerName',
  'ownerPhone',
]);

const REDACTION_PATTERNS = Object.freeze([
  {
    name: 'aadhaar',
    regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g,
    replacement: '[REDACTED-ID]',
  },
  {
    name: 'pan',
    regex: /\b[A-Z]{5}\d{4}[A-Z]\b/gi,
    replacement: '[REDACTED-PAN]',
  },
  {
    name: 'email',
    regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
    replacement: '[REDACTED-EMAIL]',
  },
  {
    name: 'phone',
    regex: /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g,
    replacement: '[REDACTED-PHONE]',
  },
  {
    name: 'ifsc',
    regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/gi,
    replacement: '[REDACTED-IFSC]',
  },
  {
    name: 'upi',
    regex: /\b[A-Za-z0-9._-]{2,}@(?:upi|okaxis|okhdfcbank|okicici|oksbi|ybl|ibl|paytm|axl)\b/gi,
    replacement: '[REDACTED-UPI]',
  },
  {
    name: 'credential',
    regex: /\b(?:password|passwd|pwd|otp|one[- ]time[- ]password|pin|cvv)\s*[:=]\s*\S+/gi,
    replacement: '[REDACTED-CREDENTIAL]',
  },
  {
    name: 'bank_account',
    regex: /\b(?:account|acct|a\/c)\s*(?:no\.?|number|#)?\s*[:=-]?\s*\d{9,18}\b/gi,
    replacement: '[REDACTED-ACCOUNT]',
  },
]);

/**
 * Detects potential sensitive personal data or credentials inside free text.
 */
export function detectSensitiveData(text) {
  const input = typeof text === 'string' ? text : '';
  if (!input) return [];
  const findings = [];
  for (const rule of REDACTION_PATTERNS) {
    rule.regex.lastIndex = 0;
    if (rule.regex.test(input)) {
      findings.push(rule.name);
    }
    rule.regex.lastIndex = 0;
  }
  return findings;
}

/**
 * Redacts sensitive personal data and strips unsafe HTML tags/control chars.
 */
export function redactSensitiveText(text, options = {}) {
  const max = typeof options.max === 'number' ? options.max : 1500;
  let cleaned = sanitizePlainText(text, { max, multiline: options.multiline !== false });
  const redactedTypes = [];

  for (const rule of REDACTION_PATTERNS) {
    rule.regex.lastIndex = 0;
    if (rule.regex.test(cleaned)) {
      redactedTypes.push(rule.name);
      rule.regex.lastIndex = 0;
      cleaned = cleaned.replace(rule.regex, rule.replacement);
    }
    rule.regex.lastIndex = 0;
  }

  return {
    text: cleaned,
    wasRedacted: redactedTypes.length > 0,
    redactedTypes,
  };
}

/**
 * Recursively strips forbidden PII keys and redacts string values before logging or export.
 */
export function sanitizeForExportOrLog(value, depth = 0) {
  if (depth > 6) return '[TRUNCATED]';
  if (typeof value === 'string') {
    return redactSensitiveText(value, { max: 2000 }).text;
  }
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeForExportOrLog(item, depth + 1));
  }
  const out = {};
  for (const [key, entry] of Object.entries(value)) {
    if (FORBIDDEN_PII_KEYS.includes(key)) {
      out[key] = '[OMITTED-PII]';
    } else {
      out[key] = sanitizeForExportOrLog(entry, depth + 1);
    }
  }
  return out;
}
