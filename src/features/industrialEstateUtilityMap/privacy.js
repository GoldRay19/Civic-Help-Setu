/**
 * @file privacy.js
 * @description Role-based editorial review guards, private-business/PII redaction,
 * sensitive-disclosure screening, audit logging, and safe export sanitizers for the
 * Industrial Estate Common Utility Accountability Map (#5632).
 *
 * Security note:
 * The role selector in the browser UI is a client-side boundary preview only.
 * Any production deployment MUST enforce authorization using server-verified identity claims.
 */

import { FORBIDDEN_KEYS, isOfficialGovUrl } from './schemas.js';

export const ROLES = Object.freeze([
  'public_viewer',
  'contributor',
  'reviewer',
  'editor',
  'maintainer',
]);

export const ROLE_META = Object.freeze({
  public_viewer: {
    id: 'public_viewer',
    label: 'Public Viewer',
    description: 'Browse, filter, compare assets, inspect provenance, export official/derived records, and submit sanitized corrections.',
  },
  contributor: {
    id: 'contributor',
    label: 'Contributor',
    description: 'Public viewer access plus viewing the sanitized editorial review queue.',
  },
  reviewer: {
    id: 'reviewer',
    label: 'Editorial Reviewer',
    description: 'Triage contradictions, outage discrepancies, and sensitive disclosures; inspect audit logs.',
  },
  editor: {
    id: 'editor',
    label: 'Editor',
    description: 'Reviewer access plus running batch ingestion, superseding document versions, and opting into unverified community exports.',
  },
  maintainer: {
    id: 'maintainer',
    label: 'Maintainer',
    description: 'Full preview permissions including archiving records and managing editorial workflow closures.',
  },
});

const ROLE_PERMISSIONS = Object.freeze({
  public_viewer: new Set([
    'view_public',
    'export_official',
    'submit_correction',
  ]),
  contributor: new Set([
    'view_public',
    'export_official',
    'submit_correction',
    'view_review_queue',
  ]),
  reviewer: new Set([
    'view_public',
    'export_official',
    'submit_correction',
    'view_review_queue',
    'triage_review',
    'view_audit_log',
  ]),
  editor: new Set([
    'view_public',
    'export_official',
    'submit_correction',
    'view_review_queue',
    'triage_review',
    'view_audit_log',
    'run_ingestion',
    'export_community',
    'supersede_version',
  ]),
  maintainer: new Set([
    'view_public',
    'export_official',
    'submit_correction',
    'view_review_queue',
    'triage_review',
    'view_audit_log',
    'run_ingestion',
    'export_community',
    'supersede_version',
    'archive_record',
  ]),
});

/**
 * Fail-closed role normalization: any unknown or missing role resolves to `public_viewer`.
 */
export function resolveRole(role) {
  return ROLES.includes(role) ? role : 'public_viewer';
}

export function hasPermission(role, permission) {
  const safeRole = resolveRole(role);
  return ROLE_PERMISSIONS[safeRole].has(permission);
}

export const REVIEW_STATUSES = Object.freeze([
  'submitted',
  'under_review',
  'needs_evidence',
  'flagged_sensitive',
  'verified_for_draft',
  'rejected',
  'redacted_and_closed',
]);

export const REVIEW_TRANSITIONS = Object.freeze({
  submitted: ['under_review', 'needs_evidence', 'flagged_sensitive', 'rejected'],
  under_review: ['needs_evidence', 'flagged_sensitive', 'verified_for_draft', 'rejected'],
  needs_evidence: ['under_review', 'flagged_sensitive', 'rejected'],
  flagged_sensitive: ['redacted_and_closed', 'rejected'],
  verified_for_draft: ['redacted_and_closed', 'under_review'],
  rejected: [],
  redacted_and_closed: [],
});

export const SUBMISSION_TYPES = Object.freeze([
  'correction',
  'contradiction',
  'outage_update',
  'broken_link',
  'sensitive_disclosure',
]);

const REDACTION_PATTERNS = [
  { key: 'email', label: '[REDACTED_EMAIL]', regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g },
  { key: 'gstin', label: '[REDACTED_GSTIN]', regex: /\b\d{2}[A-Z]{5}\d{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}\b/gi },
  { key: 'cin', label: '[REDACTED_CIN]', regex: /\b[LU]\d{5}[A-Z]{2}\d{4}[A-Z]{3}\d{6}\b/gi },
  { key: 'udyam', label: '[REDACTED_UDYAM]', regex: /\bUDYAM-[A-Z]{2}-\d{2}-\d{7}\b/gi },
  { key: 'aadhaar', label: '[REDACTED_AADHAAR]', regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g },
  { key: 'pan', label: '[REDACTED_PAN]', regex: /\b[A-Z]{5}\d{4}[A-Z]\b/g },
  { key: 'ifsc', label: '[REDACTED_IFSC]', regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/g },
  { key: 'upi', label: '[REDACTED_UPI]', regex: /\b[a-zA-Z0-9._-]{3,}@(okaxis|okhdfcbank|okicici|oksbi|ybl|ibl|axl|paytm|upi)\b/gi },
  { key: 'phone', label: '[REDACTED_PHONE]', regex: /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g },
  { key: 'token', label: '[REDACTED_TOKEN]', regex: /\b(?:Bearer\s+[A-Za-z0-9._~+/=-]{12,}|sk_[A-Za-z0-9]{12,}|AIza[0-9A-Za-z_-]{20,})/gi },
  { key: 'bank_account', label: '[REDACTED_ACCOUNT]', regex: /\b(?:account|acct|a\/c)\s*(?:no\.?|number|#|:)?\s*\d{9,18}\b/gi },
  { key: 'private_plot', label: '[REDACTED_PRIVATE_PLOT]', regex: /\b(?:plot|unit|shed|gala|factory)\s*(?:no\.?|number|#|:)\s*[A-Z0-9][A-Z0-9/\-]{1,12}\b/gi },
  { key: 'labeled_business', label: '[REDACTED_BUSINESS_INFO]', regex: /\b(?:tenant|allottee|owner|proprietor|firm|company|lessee|turnover|rent|lease)\s*(?:name|is|:|=)\s*[^.;,\n]{2,48}/gi },
  { key: 'honorific_name', label: '[REDACTED_NAME]', regex: /\b(?:Mr|Mrs|Ms|Shri|Smt|Dr)\.?\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2}\b/g },
  { key: 'long_numeric_id', label: '[REDACTED_ID]', regex: /\b\d{10,18}\b/g },
];

export function redactSensitiveText(input) {
  if (typeof input !== 'string') return { sanitized: '', redactions: [] };
  let sanitized = input;
  const redactions = [];
  for (const rule of REDACTION_PATTERNS) {
    const matches = sanitized.match(rule.regex);
    if (matches && matches.length > 0) {
      redactions.push({ type: rule.key, count: matches.length });
      sanitized = sanitized.replace(rule.regex, rule.label);
    }
  }
  return { sanitized, redactions };
}

export function detectSensitiveDisclosureSignals(input) {
  if (typeof input !== 'string' || !input.trim()) return [];
  const signals = [];
  for (const rule of REDACTION_PATTERNS) {
    if (rule.regex.test(input)) {
      signals.push(rule.key);
    }
    rule.regex.lastIndex = 0;
  }
  return Array.from(new Set(signals));
}

export function createAuditEntry({
  actorRole,
  action,
  targetId,
  reason = '',
  timestamp = new Date().toISOString(),
}) {
  const safeRole = resolveRole(actorRole);
  const { sanitized } = redactSensitiveText(String(reason || ''));
  return {
    id: `audit-${Date.parse(timestamp) || Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    actorRole: safeRole,
    action: String(action || 'unknown').slice(0, 64),
    targetId: String(targetId || 'unknown').slice(0, 120),
    reason: sanitized.slice(0, 400),
    timestamp,
  };
}

export function createCommunitySubmission({
  submissionType = 'correction',
  targetRecordId,
  estateCode = '',
  summary,
  evidenceUrl = '',
  submittedAt = new Date().toISOString(),
}) {
  const errors = [];
  if (!SUBMISSION_TYPES.includes(submissionType)) {
    errors.push(`Invalid submission type: ${submissionType}`);
  }
  if (!targetRecordId || typeof targetRecordId !== 'string' || !targetRecordId.trim()) {
    errors.push('targetRecordId is required (reference a public estate, asset, authority, or document ID).');
  }
  if (!summary || typeof summary !== 'string' || summary.trim().length < 10) {
    errors.push('Summary must be at least 10 characters and describe the public utility issue or source update.');
  }
  if (evidenceUrl && !isOfficialGovUrl(evidenceUrl)) {
    errors.push('Evidence URL must be an HTTPS .gov.in or .nic.in official URL when provided.');
  }
  if (errors.length > 0) {
    return { ok: false, errors, submission: null };
  }

  const signals = detectSensitiveDisclosureSignals(summary);
  const { sanitized, redactions } = redactSensitiveText(summary.trim());
  const isSensitive = signals.length > 0 || submissionType === 'sensitive_disclosure';

  const submission = {
    id: `sub-${Date.parse(submittedAt) || Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    dataLayer: 'community_submitted',
    isOfficialFinding: false,
    verifiedFinding: false,
    submissionType,
    targetRecordId: targetRecordId.trim().slice(0, 120),
    estateCode: String(estateCode || '').trim().slice(0, 60),
    summarySanitized: sanitized.slice(0, 800),
    redactionsApplied: redactions,
    sensitiveSignals: signals,
    evidenceUrl: evidenceUrl ? evidenceUrl.trim() : '',
    status: isSensitive ? 'flagged_sensitive' : 'submitted',
    reviewNote: '',
    submittedAt,
    updatedAt: submittedAt,
    history: [
      {
        status: isSensitive ? 'flagged_sensitive' : 'submitted',
        actorRole: 'public_viewer',
        note: isSensitive
          ? 'Auto-flagged for editorial review because sensitive or private-business patterns were detected and redacted.'
          : 'Submitted to editorial review queue.',
        timestamp: submittedAt,
      },
    ],
  };

  return { ok: true, errors: [], submission };
}

export function transitionReviewSubmission({
  submission,
  nextStatus,
  actorRole,
  note = '',
  timestamp = new Date().toISOString(),
}) {
  if (!hasPermission(actorRole, 'triage_review')) {
    return {
      ok: false,
      error: `Role "${resolveRole(actorRole)}" does not have permission to triage editorial review items.`,
      submission,
      auditEntry: null,
    };
  }
  if (!submission || !REVIEW_STATUSES.includes(nextStatus)) {
    return { ok: false, error: `Invalid target review status: ${nextStatus}`, submission, auditEntry: null };
  }
  const allowed = REVIEW_TRANSITIONS[submission.status] || [];
  if (!allowed.includes(nextStatus)) {
    return {
      ok: false,
      error: `Cannot transition from "${submission.status}" to "${nextStatus}". Allowed: ${allowed.join(', ') || 'none'}.`,
      submission,
      auditEntry: null,
    };
  }
  if ((nextStatus === 'rejected' || nextStatus === 'redacted_and_closed') && String(note || '').trim().length < 5) {
    return {
      ok: false,
      error: 'A brief redacted editorial rationale (at least 5 characters) is required to reject or close a report.',
      submission,
      auditEntry: null,
    };
  }

  const { sanitized } = redactSensitiveText(String(note || '').trim());
  const updated = {
    ...submission,
    status: nextStatus,
    reviewNote: sanitized.slice(0, 400),
    updatedAt: timestamp,
    history: [
      ...(Array.isArray(submission.history) ? submission.history : []),
      {
        status: nextStatus,
        actorRole: resolveRole(actorRole),
        note: sanitized.slice(0, 400),
        timestamp,
      },
    ],
  };

  const auditEntry = createAuditEntry({
    actorRole,
    action: `review_${nextStatus}`,
    targetId: submission.id,
    reason: sanitized || `Transitioned ${submission.status} -> ${nextStatus}`,
    timestamp,
  });

  return { ok: true, error: null, submission: updated, auditEntry };
}

/**
 * Recursively strips forbidden private-business, PII, and out-of-scope keys before export.
 */
export function stripForbiddenFields(value) {
  if (Array.isArray(value)) {
    return value.map((item) => stripForbiddenFields(item));
  }
  if (!value || typeof value !== 'object') {
    return value;
  }
  const forbiddenSet = new Set(FORBIDDEN_KEYS);
  const out = {};
  for (const [key, val] of Object.entries(value)) {
    if (forbiddenSet.has(key)) continue;
    out[key] = stripForbiddenFields(val);
  }
  return out;
}

/**
 * Neutralizes spreadsheet formula injection (CWE-1236) in CSV cells.
 */
export function escapeCsvCell(value) {
  const str = value === null || value === undefined ? '' : String(value);
  const trimmed = str.replace(/\r?\n/g, ' ');
  const neutralized = /^[=+\-@\t\r]/.test(trimmed) ? `'${trimmed}` : trimmed;
  if (/[",]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

export function buildSafeJsonExport({
  payload,
  actorRole = 'public_viewer',
  includeCommunitySubmissions = false,
  communitySubmissions = [],
  exportedAt = new Date().toISOString(),
}) {
  const canIncludeCommunity = Boolean(
    includeCommunitySubmissions && hasPermission(actorRole, 'export_community'),
  );
  const safePayload = stripForbiddenFields(payload);
  const exportDoc = {
    meta: {
      feature: 'industrial-estate-utility-accountability-map',
      issue: '#5632',
      exportedAt,
      actorRole: resolveRole(actorRole),
      communityIncluded: canIncludeCommunity,
      disclaimer:
        'Public civic accountability reference only. Not an official certification, legal entitlement decision, or government transaction. Zero private business data included.',
    },
    data: safePayload,
  };
  if (canIncludeCommunity) {
    exportDoc.communitySubmissions = stripForbiddenFields(
      communitySubmissions.map((s) => ({
        ...s,
        isOfficialFinding: false,
        verifiedFinding: false,
      })),
    );
  }
  return JSON.stringify(exportDoc, null, 2);
}

export function buildSafeCsvExport(columns, rows) {
  const header = columns.map((c) => escapeCsvCell(c.label)).join(',');
  const lines = rows.map((row) =>
    columns.map((c) => escapeCsvCell(typeof c.value === 'function' ? c.value(row) : row[c.key])).join(','),
  );
  return [header, ...lines].join('\n');
}

export const RETENTION_POLICY = Object.freeze([
  {
    category: 'Official Records & Provenance',
    storage: 'Catalog + browser sandbox (no remote upload)',
    retention: 'Active records retained while in force; superseded versions archived in archivedHistory with SHA-256 checksums.',
    rationale: 'Supports auditability of agency responsibility handoffs, SLA revisions, and maintenance contracts.',
  },
  {
    category: 'Outage & Service Interruption Notices',
    storage: 'Normalized document ledger',
    retention: 'Timestamped interruption logs retained for 24 months after restoration for trend transparency.',
    rationale: 'Enables comparison of planned vs unplanned disruptions across reporting periods.',
  },
  {
    category: 'Community Correction Drafts',
    storage: 'Local browser storage with in-memory fallback',
    retention: 'Recommended production purge after 90 days for rejected or sensitive-flagged reports.',
    rationale: 'Data minimization; prevents retention of unverified or accidentally submitted private details.',
  },
  {
    category: 'Editorial & Ingestion Audit Logs',
    storage: 'Append-only structured audit array',
    retention: 'Recommended production retention of 24 months; stores role, record ID, action, timestamp, and redacted rationale only.',
    rationale: 'Accountability without storing personal or private business identifiers.',
  },
  {
    category: 'Private Business / Tenant Data',
    storage: 'Never collected',
    retention: '0 days (rejected at ingestion & redacted on intake).',
    rationale: 'Strict privacy guarantee for Issue #5632.',
  },
]);
