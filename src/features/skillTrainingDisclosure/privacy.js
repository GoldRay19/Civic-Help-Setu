/**
 * @file privacy.js
 * @description Data minimization, sensitive-value redaction, least-privilege
 * role-based permissions, and safe CSV/JSON exports for issue #6099.
 *
 * Security note: Role checks here provide a client-side preview boundary only.
 * Production deployments must enforce authorization from server-verified claims.
 */

export const ROLES = Object.freeze([
  'public_viewer',
  'contributor',
  'reviewer',
  'editor',
  'maintainer',
]);

export const ROLE_LABELS = Object.freeze({
  public_viewer: 'Public Viewer (Resident)',
  contributor: 'Community Contributor',
  reviewer: 'Editorial Reviewer',
  editor: 'Record Editor',
  maintainer: 'Maintainer',
});

export const ROLE_PERMISSIONS = Object.freeze({
  public_viewer: Object.freeze([
    'read_public',
    'use_journey',
    'export_official',
    'export_private_summary',
  ]),
  contributor: Object.freeze([
    'read_public',
    'use_journey',
    'export_official',
    'export_private_summary',
    'submit_draft_record',
    'view_duplicates',
  ]),
  reviewer: Object.freeze([
    'read_public',
    'use_journey',
    'export_official',
    'export_private_summary',
    'submit_draft_record',
    'view_duplicates',
    'add_reviewer_note',
    'flag_record',
    'view_audit_log',
  ]),
  editor: Object.freeze([
    'read_public',
    'use_journey',
    'export_official',
    'export_private_summary',
    'submit_draft_record',
    'view_duplicates',
    'add_reviewer_note',
    'flag_record',
    'view_audit_log',
    'verify_record',
    'record_amendment',
    'export_unverified_records',
  ]),
  maintainer: Object.freeze([
    'read_public',
    'use_journey',
    'export_official',
    'export_private_summary',
    'submit_draft_record',
    'view_duplicates',
    'add_reviewer_note',
    'flag_record',
    'view_audit_log',
    'verify_record',
    'record_amendment',
    'export_unverified_records',
    'supersede_record',
  ]),
});

export const FORBIDDEN_PERSONAL_KEYS = Object.freeze([
  'password',
  'passwd',
  'otp',
  'pin',
  'aadhaar',
  'aadhar',
  'pan',
  'bankAccount',
  'accountNumber',
  'ifsc',
  'cvv',
  'cardNumber',
  'learnerName',
  'studentName',
  'rollNumber',
  'enrollmentId',
  'traineeId',
  'email',
  'phone',
  'mobile',
]);

const REDACTION_PATTERNS = Object.freeze([
  {
    type: 'password',
    regex: /\b(?:password|passwd|pwd)\s*[:=]\s*[^\s,;]+/gi,
    replacement: '[REDACTED-PASSWORD]',
  },
  {
    type: 'otp',
    regex: /\b(?:otp|one[- ]time[- ]pass(?:code|word)|verification\s*code)\s*[:=-]?\s*\d{4,8}\b/gi,
    replacement: '[REDACTED-OTP]',
  },
  {
    type: 'pan',
    regex: /\b[A-Z]{5}\d{4}[A-Z]\b/g,
    replacement: '[REDACTED-PAN]',
  },
  {
    type: 'ifsc',
    regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/g,
    replacement: '[REDACTED-IFSC]',
  },
  {
    type: 'aadhaar',
    regex: /\b\d{4}[\s-]\d{4}[\s-]\d{4}\b/g,
    replacement: '[REDACTED-AADHAAR]',
  },
  {
    type: 'email',
    regex: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
    replacement: '[REDACTED-EMAIL]',
  },
  {
    type: 'phone',
    regex: /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g,
    replacement: '[REDACTED-PHONE]',
  },
  {
    type: 'bank_account',
    regex: /\b(?:a\/c|acct|account(?:\s*no\.?|\s*number)?|bank\s*no\.?)\s*[:#=-]?\s*\d{9,18}\b/gi,
    replacement: '[REDACTED-BANK-ACCOUNT]',
  },
  {
    type: 'learner_id',
    regex: /\b(?:roll|enrol(?:l)?ment|trainee|learner|candidate)\s*(?:no\.?|id|#)?\s*[:=-]?\s*[A-Z0-9/-]{5,20}\b/gi,
    replacement: '[REDACTED-LEARNER-ID]',
  },
  {
    type: 'long_numeric_id',
    regex: /\b\d{12,18}\b/g,
    replacement: '[REDACTED-ID]',
  },
]);

/**
 * Resolves unknown roles conservatively to `public_viewer` (fail-closed).
 */
export function resolveRole(role) {
  if (typeof role !== 'string') return 'public_viewer';
  return ROLES.includes(role) ? role : 'public_viewer';
}

export function hasPermission(role, permission) {
  const safeRole = resolveRole(role);
  return ROLE_PERMISSIONS[safeRole].includes(permission);
}

/**
 * Redacts credentials, OTPs, full identity numbers, bank details, phone numbers,
 * emails, and learner IDs from free-text input.
 */
export function redactSensitiveText(input) {
  if (typeof input !== 'string') {
    return { text: '', redactedCount: 0, redactions: [] };
  }
  let text = input;
  const redactions = [];

  for (const { type, regex, replacement } of REDACTION_PATTERNS) {
    regex.lastIndex = 0;
    const matches = text.match(regex);
    if (matches && matches.length > 0) {
      redactions.push({ type, count: matches.length });
      text = text.replace(regex, replacement);
    }
  }

  const redactedCount = redactions.reduce((sum, item) => sum + item.count, 0);
  return { text, redactedCount, redactions };
}

/**
 * Recursively strips forbidden personal-data keys from objects before export or persistence.
 */
export function stripForbiddenKeys(value) {
  if (Array.isArray(value)) {
    return value.map(stripForbiddenKeys);
  }
  if (value && typeof value === 'object') {
    const clean = {};
    for (const [k, v] of Object.entries(value)) {
      if (FORBIDDEN_PERSONAL_KEYS.includes(k)) continue;
      clean[k] = stripForbiddenKeys(v);
    }
    return clean;
  }
  return value;
}

/**
 * Neutralizes spreadsheet formula-injection prefixes in CSV cells.
 */
export function neutralizeCsvCell(value) {
  const str = String(value ?? '');
  const trimmed = str.replace(/\r?\n/g, ' ');
  const safe = /^[=+\-@\t\r]/.test(trimmed) ? `'${trimmed}` : trimmed;
  return `"${safe.replaceAll('"', '""')}"`;
}

/**
 * Builds a safe export payload keeping official records distinct from user notes.
 * Unverified/user-entered items are never mixed into the officialRecords array.
 */
export function buildSafeExportPayload({
  records = [],
  userNotes = {},
  includeUnverified = false,
  role = 'public_viewer',
  exportedAt = new Date().toISOString(),
}) {
  const canExportUnverified =
    includeUnverified && hasPermission(role, 'export_unverified_records');

  const officialRecords = records
    .filter((r) => r && r.dataLayer === 'official')
    .filter((r) => (canExportUnverified ? true : r.verificationStatus === 'verified'))
    .map((r) => stripForbiddenKeys(r));

  const redactedNotes = Object.entries(userNotes || {}).reduce((acc, [key, val]) => {
    acc[key] = typeof val === 'string' ? redactSensitiveText(val).text : val;
    return acc;
  }, {});

  return {
    schemaVersion: '1.0.0',
    platformNotice:
      'Independent civic-information export. Not an official government record or decision.',
    exportedAt,
    includedUnverifiedOfficialRecords: canExportUnverified,
    officialRecords,
    userEnteredPrivateNotes: {
      isOfficialStatus: false,
      warning: 'User-entered notes are personal reminders only and never represent official case status.',
      notes: stripForbiddenKeys(redactedNotes),
    },
  };
}
