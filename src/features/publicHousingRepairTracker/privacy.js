/**
 * @file privacy.js
 * @description Role-based editorial access boundaries, PII & private-unit redaction safeguards,
 * CSV formula-injection neutralization, and safe export builders for the Public Municipal Public
 * Housing Common Area Repair Contract and Resident Notice Tracker (#5645).
 *
 * Production note:
 * Client-side role preview strictly demonstrates permission boundaries. Production deployments
 * MUST enforce authorization using server-verified identity claims — never client-supplied roles.
 */

export const EDITORIAL_ROLES = Object.freeze([
  'public_viewer',
  'contributor',
  'reviewer',
  'editor',
  'maintainer',
]);

export const ROLE_LABELS = Object.freeze({
  public_viewer: 'Public Viewer',
  contributor: 'Contributor',
  reviewer: 'Editorial Reviewer',
  editor: 'Senior Editor',
  maintainer: 'Registry Maintainer',
});

export const PERMISSIONS = Object.freeze({
  VIEW_PUBLIC_RECORDS: 'view_public_records',
  COMPARE_VERSIONS: 'compare_versions',
  EXPORT_PUBLIC_REFERENCES: 'export_public_references',
  SUBMIT_CORRECTION: 'submit_correction',
  VIEW_CORRECTION_QUEUE: 'view_correction_queue',
  TRIAGE_CORRECTION: 'triage_correction',
  VERIFY_CORRECTION_FOR_DRAFT: 'verify_correction_for_draft',
  VIEW_AUDIT_TRAIL: 'view_audit_trail',
  PUBLISH_OVERLAY: 'publish_overlay',
  RUN_INGESTION_BATCH: 'run_ingestion_batch',
  SUPERSEDE_VERSION: 'supersede_version',
  ARCHIVE_RECORD: 'archive_record',
  EXPORT_UNVERIFIED_SUBMISSIONS: 'export_unverified_submissions',
});

const ROLE_PERMISSION_MATRIX = Object.freeze({
  public_viewer: Object.freeze([
    PERMISSIONS.VIEW_PUBLIC_RECORDS,
    PERMISSIONS.COMPARE_VERSIONS,
    PERMISSIONS.EXPORT_PUBLIC_REFERENCES,
    PERMISSIONS.SUBMIT_CORRECTION,
  ]),
  contributor: Object.freeze([
    PERMISSIONS.VIEW_PUBLIC_RECORDS,
    PERMISSIONS.COMPARE_VERSIONS,
    PERMISSIONS.EXPORT_PUBLIC_REFERENCES,
    PERMISSIONS.SUBMIT_CORRECTION,
    PERMISSIONS.VIEW_CORRECTION_QUEUE,
  ]),
  reviewer: Object.freeze([
    PERMISSIONS.VIEW_PUBLIC_RECORDS,
    PERMISSIONS.COMPARE_VERSIONS,
    PERMISSIONS.EXPORT_PUBLIC_REFERENCES,
    PERMISSIONS.SUBMIT_CORRECTION,
    PERMISSIONS.VIEW_CORRECTION_QUEUE,
    PERMISSIONS.TRIAGE_CORRECTION,
    PERMISSIONS.VERIFY_CORRECTION_FOR_DRAFT,
    PERMISSIONS.VIEW_AUDIT_TRAIL,
  ]),
  editor: Object.freeze([
    PERMISSIONS.VIEW_PUBLIC_RECORDS,
    PERMISSIONS.COMPARE_VERSIONS,
    PERMISSIONS.EXPORT_PUBLIC_REFERENCES,
    PERMISSIONS.SUBMIT_CORRECTION,
    PERMISSIONS.VIEW_CORRECTION_QUEUE,
    PERMISSIONS.TRIAGE_CORRECTION,
    PERMISSIONS.VERIFY_CORRECTION_FOR_DRAFT,
    PERMISSIONS.VIEW_AUDIT_TRAIL,
    PERMISSIONS.PUBLISH_OVERLAY,
    PERMISSIONS.RUN_INGESTION_BATCH,
    PERMISSIONS.SUPERSEDE_VERSION,
    PERMISSIONS.EXPORT_UNVERIFIED_SUBMISSIONS,
  ]),
  maintainer: Object.freeze(Object.values(PERMISSIONS)),
});

/**
 * Normalizes any role input to a known least-privilege role. Unknown roles always fail closed
 * to `public_viewer`.
 */
export function resolveRole(role) {
  return EDITORIAL_ROLES.includes(role) ? role : 'public_viewer';
}

export function getPermissionsForRole(role) {
  return ROLE_PERMISSION_MATRIX[resolveRole(role)];
}

export function hasPermission(role, permission) {
  return getPermissionsForRole(role).includes(permission);
}

export function assertPermission(role, permission) {
  const effectiveRole = resolveRole(role);
  if (!hasPermission(effectiveRole, permission)) {
    throw new Error(
      `Access denied: role "${effectiveRole}" does not have permission "${permission}".`
    );
  }
  return effectiveRole;
}

const REDACTION_RULES = [
  {
    type: 'credential',
    pattern: /\b(?:otp|password|passwd|token|api[_\s-]?key|secret)\s*[:=]\s*\S+/gi,
    replacement: '[REDACTED_CREDENTIAL]',
  },
  {
    type: 'email',
    pattern: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g,
    replacement: '[REDACTED_EMAIL]',
  },
  {
    type: 'aadhaar',
    pattern: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g,
    replacement: '[REDACTED_ID]',
  },
  {
    type: 'pan',
    pattern: /\b[A-Z]{5}\d{4}[A-Z]\b/g,
    replacement: '[REDACTED_PAN]',
  },
  {
    type: 'phone',
    pattern: /(?:\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b/g,
    replacement: '[REDACTED_PHONE]',
  },
  {
    type: 'private_unit',
    pattern:
      /\b(?:flat|unit|apt|apartment|door|house|room|quarter|qtr)\s*(?:no\.?|number|#)?\s*[:=-]?\s*(?:[A-Za-z]{1,3}[-/])?\d+[A-Za-z0-9/-]*\b/gi,
    replacement: '[REDACTED_PRIVATE_UNIT]',
  },
  {
    type: 'resident_identity',
    pattern:
      /\b(?:Mr|Mrs|Ms|Dr|Shri|Smt|Kum)\.?\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2}\b/g,
    replacement: '[REDACTED_NAME]',
  },
  {
    type: 'long_numeric_id',
    pattern: /\b\d{9,}\b/g,
    replacement: '[REDACTED_NUMBER]',
  },
];

/**
 * Redacts resident identities, private unit/flat/door details, phone numbers, emails, IDs,
 * and credentials from free-text submissions or review notes.
 */
export function redactSensitiveText(input) {
  if (typeof input !== 'string') {
    return { text: '', redactions: [], wasRedacted: false };
  }
  let sanitized = input;
  const redactions = [];

  for (const rule of REDACTION_RULES) {
    const matches = sanitized.match(rule.pattern);
    if (matches && matches.length > 0) {
      redactions.push({ type: rule.type, count: matches.length });
      sanitized = sanitized.replace(rule.pattern, rule.replacement);
    }
  }

  return {
    text: sanitized.trim(),
    redactions,
    wasRedacted: redactions.length > 0,
  };
}

/**
 * Checks whether raw text appears to contain private unit or personal identity details.
 */
export function detectPrivateUnitOrIdentity(input) {
  const result = redactSensitiveText(input);
  return {
    flagged: result.wasRedacted,
    categories: result.redactions.map((r) => r.type),
  };
}

/**
 * Neutralizes spreadsheet formula-injection prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`)
 * and properly quotes RFC 4180 CSV cells.
 */
export function sanitizeCsvCell(value) {
  const raw = value === null || value === undefined ? '' : String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  const escaped = safe.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function buildSafeCsv(headers, rows) {
  const headerLine = headers.map((h) => sanitizeCsvCell(h.label)).join(',');
  const bodyLines = rows.map((row) => headers.map((h) => sanitizeCsvCell(row[h.key])).join(','));
  return [headerLine, ...bodyLines].join('\n');
}

const PRIVATE_EXPORT_KEYS = new Set([
  'residentname',
  'tenantname',
  'allotteename',
  'ownername',
  'occupantname',
  'flatnumber',
  'unitnumber',
  'apartmentnumber',
  'doornumber',
  'roomnumber',
  'housenumber',
  'unitid',
  'aadhaar',
  'pan',
  'phone',
  'mobile',
  'email',
  'submittedbycontact',
]);

function stripPrivateFields(value) {
  if (Array.isArray(value)) return value.map(stripPrivateFields);
  if (!value || typeof value !== 'object') return value;
  const clean = {};
  for (const [k, v] of Object.entries(value)) {
    if (PRIVATE_EXPORT_KEYS.has(k.toLowerCase())) continue;
    clean[k] = stripPrivateFields(v);
  }
  return clean;
}

/**
 * Builds a privacy-safe JSON export package. Unverified public submissions are excluded
 * by default unless explicitly opted in AND the caller holds export permission.
 */
export function buildSafeJsonExport({
  records = [],
  includePublicSubmissions = false,
  role = 'public_viewer',
  metadata = {},
} = {}) {
  const effectiveRole = resolveRole(role);
  const allowSubmissions =
    includePublicSubmissions &&
    hasPermission(effectiveRole, PERMISSIONS.EXPORT_UNVERIFIED_SUBMISSIONS);

  const filtered = records
    .filter((rec) => {
      if (!rec || typeof rec !== 'object') return false;
      if (rec.dataLayer === 'public_submission') {
        return allowSubmissions;
      }
      return true;
    })
    .map(stripPrivateFields);

  return {
    exportMetadata: {
      exportedAt: metadata.exportedAt || new Date().toISOString(),
      schemaVersion: metadata.schemaVersion || '1.0.0',
      scope: 'public_common_area_facilities_only',
      nonCertificationNotice:
        'Reference compilation only. Not an official accreditation, compliance certification, legal decision, or government transaction.',
      includesUnverifiedPublicSubmissions: allowSubmissions,
      recordCount: filtered.length,
    },
    records: filtered,
  };
}
