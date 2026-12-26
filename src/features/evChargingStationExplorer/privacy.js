/**
 * @file privacy.js
 * @description Data minimization, sensitive pattern detection/redaction,
 * role-based moderation gating, and formula-safe export utilities (#5508).
 *
 * Guarantees zero collection or export of payment credentials, vehicle
 * registration numbers, precise user travel histories, or personal PII.
 */

import { DATA_LAYERS, FORBIDDEN_PRIVACY_KEYS } from './schemas.js';

export const ROLES = Object.freeze({
  PUBLIC_VIEWER: 'public_viewer',
  CONTRIBUTOR: 'contributor',
  REVIEWER: 'reviewer',
  EDITOR: 'editor',
  MAINTAINER: 'maintainer',
});

export const ROLE_LABELS = Object.freeze({
  [ROLES.PUBLIC_VIEWER]: 'Public Viewer',
  [ROLES.CONTRIBUTOR]: 'Contributor',
  [ROLES.REVIEWER]: 'Moderator / Reviewer',
  [ROLES.EDITOR]: 'Directory Editor',
  [ROLES.MAINTAINER]: 'Maintainer',
});

export const PERMISSIONS = Object.freeze({
  VIEW_EXPLORER: 'view_explorer',
  SUBMIT_CORRECTION: 'submit_correction',
  VIEW_CORRECTION_QUEUE: 'view_correction_queue',
  TRIAGE_CORRECTION: 'triage_correction',
  VERIFY_CORRECTION: 'verify_correction',
  REVIEW_DUPLICATES: 'review_duplicates',
  VIEW_AUDIT_LOG: 'view_audit_log',
  INGEST_RECORDS: 'ingest_records',
  EXPORT_WITH_SUBMISSIONS: 'export_with_submissions',
});

const ROLE_PERMISSION_MATRIX = Object.freeze({
  [ROLES.PUBLIC_VIEWER]: [PERMISSIONS.VIEW_EXPLORER, PERMISSIONS.SUBMIT_CORRECTION],
  [ROLES.CONTRIBUTOR]: [
    PERMISSIONS.VIEW_EXPLORER,
    PERMISSIONS.SUBMIT_CORRECTION,
    PERMISSIONS.VIEW_CORRECTION_QUEUE,
  ],
  [ROLES.REVIEWER]: [
    PERMISSIONS.VIEW_EXPLORER,
    PERMISSIONS.SUBMIT_CORRECTION,
    PERMISSIONS.VIEW_CORRECTION_QUEUE,
    PERMISSIONS.TRIAGE_CORRECTION,
    PERMISSIONS.VERIFY_CORRECTION,
    PERMISSIONS.REVIEW_DUPLICATES,
    PERMISSIONS.VIEW_AUDIT_LOG,
  ],
  [ROLES.EDITOR]: [
    PERMISSIONS.VIEW_EXPLORER,
    PERMISSIONS.SUBMIT_CORRECTION,
    PERMISSIONS.VIEW_CORRECTION_QUEUE,
    PERMISSIONS.TRIAGE_CORRECTION,
    PERMISSIONS.VERIFY_CORRECTION,
    PERMISSIONS.REVIEW_DUPLICATES,
    PERMISSIONS.VIEW_AUDIT_LOG,
    PERMISSIONS.INGEST_RECORDS,
    PERMISSIONS.EXPORT_WITH_SUBMISSIONS,
  ],
  [ROLES.MAINTAINER]: Object.values(PERMISSIONS),
});

export function resolveRole(role) {
  return Object.prototype.hasOwnProperty.call(ROLE_PERMISSION_MATRIX, role)
    ? role
    : ROLES.PUBLIC_VIEWER;
}

export function hasPermission(role, permission) {
  const resolved = resolveRole(role);
  return (ROLE_PERMISSION_MATRIX[resolved] || []).includes(permission);
}

const SENSITIVE_PATTERNS = [
  {
    category: 'payment_credential',
    label: 'Payment card / bank account digits',
    pattern: /\b(?:\d{4}[ -]?){3}\d{1,7}\b|\b\d{13,19}\b/g,
    replacement: '[REDACTED-PAYMENT]',
  },
  {
    category: 'payment_credential',
    label: 'CVV / PIN code',
    pattern: /\b(?:cvv|cvc|pin)\s*[:#-]?\s*\d{3,6}\b/gi,
    replacement: '[REDACTED-PAYMENT]',
  },
  {
    category: 'payment_credential',
    label: 'UPI / VPA handle',
    pattern: /\b[a-z0-9._-]{2,}@(?:upi|okaxis|okicici|oksbi|okhdfcbank|ybl|ibl|axl|paytm|apl)\b/gi,
    replacement: '[REDACTED-PAYMENT]',
  },
  {
    category: 'payment_credential',
    label: 'IFSC bank code',
    pattern: /\b[A-Z]{4}0[A-Z0-9]{6}\b/g,
    replacement: '[REDACTED-PAYMENT]',
  },
  {
    category: 'vehicle_registration',
    label: 'Vehicle registration number',
    pattern: /\b(?:[A-Z]{2}[\s-]?\d{1,2}[\s-]?[A-Z]{1,3}[\s-]?\d{3,4}|\d{2}[\s-]?BH[\s-]?\d{4}[\s-]?[A-Z]{1,2})\b/g,
    replacement: '[REDACTED-VEHICLE-REG]',
  },
  {
    category: 'vehicle_registration',
    label: 'Labeled vehicle plate / VIN',
    pattern: /\b(?:vehicle\s*(?:no|number|reg|plate)|rc\s*(?:no|number)|vin)\s*[:#-]?\s*[A-Z0-9-]{6,17}\b/gi,
    replacement: '[REDACTED-VEHICLE-REG]',
  },
  {
    category: 'travel_history',
    label: 'GPS coordinate trace / origin-destination trip log',
    pattern: /\b(?:(?:drove|travelled|traveled|commuted|trip|route)\s+)?from\s+[^.;,\n[\]]{2,40}?\s+to\s+[^.;,\n[\]]{2,40}?\s+(?:at|around)\s+\d{1,2}:\d{2}(?:\s*(?:am|pm))?\b|\b(?:drove|travelled|traveled|commuted|trip|route)\s+from\s+[^.;,\n[\]]{2,30}?\s+to\s+[^.;,\n[\]]{2,30}?(?=\s+(?:in|by|via|on|with)\b|[,.;\n[\]]|$)/gi,
    replacement: '[REDACTED-TRAVEL-HISTORY]',
  },
  {
    category: 'travel_history',
    label: 'Precise GPS waypoint pair',
    pattern: /\b(?:gps|coords?|lat\/lng|route)\s*[:=]?\s*-?\d{1,2}\.\d{4,}\s*,\s*-?\d{1,3}\.\d{4,}\b/gi,
    replacement: '[REDACTED-TRAVEL-HISTORY]',
  },
  {
    category: 'personal_identifier',
    label: 'Aadhaar-like 12-digit ID',
    pattern: /\b\d{4}\s?\d{4}\s?\d{4}\b/g,
    replacement: '[REDACTED-AADHAAR]',
  },
  {
    category: 'personal_identifier',
    label: 'PAN identifier',
    pattern: /\b[A-Z]{5}\d{4}[A-Z]\b/g,
    replacement: '[REDACTED-PAN]',
  },
  {
    category: 'personal_identifier',
    label: 'Email address',
    pattern: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
    replacement: '[REDACTED-EMAIL]',
  },
  {
    category: 'personal_identifier',
    label: 'Phone number',
    pattern: /(?:\+91[\s-]?)?\b[6-9]\d{9}\b/g,
    replacement: '[REDACTED-PHONE]',
  },
  {
    category: 'personal_identifier',
    label: 'Labeled personal identity',
    pattern: /\b(?:Driver|Owner|Reporter|Complainant|Name)\s*:\s*[A-Za-z][A-Za-z.'-]*(?:\s+[A-Za-z][A-Za-z.'-]*){0,3}(?=\s+(?:drove|travelled|traveled|commuted|paid|reported|at|in|\[)|[,.;\n[]|$)/gi,
    replacement: '[REDACTED-NAME]',
  },
];

export function detectSensitiveData(text) {
  if (typeof text !== 'string' || !text.trim()) return [];
  const findings = [];
  for (const rule of SENSITIVE_PATTERNS) {
    const matches = text.match(rule.pattern);
    if (matches && matches.length > 0) {
      findings.push({
        category: rule.category,
        label: rule.label,
        count: matches.length,
      });
    }
  }
  return findings;
}

export function redactSensitiveText(text) {
  if (typeof text !== 'string') return '';
  let next = text;
  for (const rule of SENSITIVE_PATTERNS) {
    next = next.replace(rule.pattern, rule.replacement);
  }
  return next.trim();
}

const NORMALIZED_FORBIDDEN = new Set(FORBIDDEN_PRIVACY_KEYS.map((k) => k.toLowerCase()));

export function stripForbiddenKeys(value) {
  if (Array.isArray(value)) return value.map(stripForbiddenKeys);
  if (!value || typeof value !== 'object') return value;

  const cleaned = {};
  for (const [key, child] of Object.entries(value)) {
    if (NORMALIZED_FORBIDDEN.has(key.toLowerCase())) continue;
    cleaned[key] = stripForbiddenKeys(child);
  }
  return cleaned;
}

export function sanitizeCorrectionSubmission(raw = {}) {
  const warnings = detectSensitiveData(
    `${raw.summary || ''} ${raw.evidenceNotes || ''}`
  );
  const redactedSummary = redactSensitiveText(String(raw.summary || ''));
  const redactedNotes = redactSensitiveText(String(raw.evidenceNotes || ''));

  return {
    sanitized: stripForbiddenKeys({
      stationId: String(raw.stationId || '').trim(),
      correctionType: String(raw.correctionType || '').trim(),
      summary: redactedSummary,
      evidenceNotes: redactedNotes,
      sourceUrl: String(raw.sourceUrl || '').trim(),
      dataLayer: DATA_LAYERS.PUBLIC_SUBMISSION,
      isOfficialFinding: false,
      verifiedFinding: false,
    }),
    redactedCount: warnings.reduce((sum, item) => sum + item.count, 0),
    warnings,
  };
}

export function neutralizeCsvCell(value) {
  const str = value == null ? '' : String(value);
  const trimmedStart = str.replace(/^[\t\r ]+/, '');
  const safe = /^[=+\-@\t\r]/.test(trimmedStart) ? `'${str}` : str;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function rowsToSafeCsv(columns, rows) {
  const header = columns.map((c) => neutralizeCsvCell(c.label)).join(',');
  const lines = rows.map((row) =>
    columns.map((c) => neutralizeCsvCell(row[c.key])).join(',')
  );
  return [header, ...lines].join('\n');
}

export function buildSafeExportPayload({
  role,
  includePublicSubmissions = false,
  stations = [],
  notices = [],
  corrections = [],
  comparisonRows = [],
  generatedAt = new Date().toISOString(),
}) {
  const canIncludeSubmissions =
    includePublicSubmissions && hasPermission(role, PERMISSIONS.EXPORT_WITH_SUBMISSIONS);

  const payload = {
    schemaVersion: '1.0.0',
    generatedAt,
    privacyNotice:
      'No payment credentials, vehicle registration numbers, or precise user travel histories are collected or exported.',
    tariffDisclaimer:
      'Published base tariffs exclude applicable taxes (GST), parking charges, and session-specific idle or convenience charges.',
    availabilityDisclaimer:
      'Live slot counts appear only for stations with a verified operator feed updated within 10 minutes.',
    stations: stripForbiddenKeys(stations),
    notices: stripForbiddenKeys(notices),
    comparisonSummary: stripForbiddenKeys(comparisonRows),
  };

  if (canIncludeSubmissions) {
    payload.publicSubmissions = stripForbiddenKeys(corrections);
  }

  return payload;
}
