/**
 * @file privacy.js
 * @description Privacy minimization, PII redaction, role-based editorial review for
 * contradictions and sensitive disclosures, safe export sanitization, and retention policy
 * metadata for the Cultural Grant Evaluation Criteria & Award Disclosure Explorer (#5633).
 */

import { DATA_LAYERS, FORBIDDEN_KEYS_SET } from './schemas.js';

export const ROLES = Object.freeze({
  PUBLIC_VIEWER: 'public_viewer',
  CONTRIBUTOR: 'contributor',
  REVIEWER: 'reviewer',
  EDITOR: 'editor',
  MAINTAINER: 'maintainer',
});

export const ROLE_LIST = Object.freeze([
  ROLES.PUBLIC_VIEWER,
  ROLES.CONTRIBUTOR,
  ROLES.REVIEWER,
  ROLES.EDITOR,
  ROLES.MAINTAINER,
]);

export const ROLE_META = Object.freeze({
  [ROLES.PUBLIC_VIEWER]: {
    label: 'Public Viewer',
    description: 'Search, compare, verify provenance, export official/derived data, and submit sanitized corrections.',
  },
  [ROLES.CONTRIBUTOR]: {
    label: 'Contributor',
    description: 'Public viewer access plus visibility into the sanitized editorial review queue.',
  },
  [ROLES.REVIEWER]: {
    label: 'Editorial Reviewer',
    description: 'Triage contradictions and sensitive disclosures, request evidence, verify drafts, and view audit logs.',
  },
  [ROLES.EDITOR]: {
    label: 'Editor',
    description: 'Reviewer access plus batch ingestion validation, version superseding, and opt-in export of unverified submissions.',
  },
  [ROLES.MAINTAINER]: {
    label: 'Maintainer',
    description: 'Full preview permissions including archiving obsolete records.',
  },
});

const ROLE_PERMISSIONS = Object.freeze({
  [ROLES.PUBLIC_VIEWER]: new Set([
    'read_public',
    'export_official_derived',
    'submit_correction',
  ]),
  [ROLES.CONTRIBUTOR]: new Set([
    'read_public',
    'export_official_derived',
    'submit_correction',
    'view_review_queue',
  ]),
  [ROLES.REVIEWER]: new Set([
    'read_public',
    'export_official_derived',
    'submit_correction',
    'view_review_queue',
    'triage_submission',
    'flag_sensitive',
    'view_audit_log',
  ]),
  [ROLES.EDITOR]: new Set([
    'read_public',
    'export_official_derived',
    'submit_correction',
    'view_review_queue',
    'triage_submission',
    'flag_sensitive',
    'view_audit_log',
    'run_ingestion_batch',
    'supersede_version',
    'export_community_submissions',
  ]),
  [ROLES.MAINTAINER]: new Set([
    'read_public',
    'export_official_derived',
    'submit_correction',
    'view_review_queue',
    'triage_submission',
    'flag_sensitive',
    'view_audit_log',
    'run_ingestion_batch',
    'supersede_version',
    'export_community_submissions',
    'archive_record',
  ]),
});

/**
 * Resolves any unknown or invalid role to the least-privileged public_viewer (fail closed).
 */
export function resolveRole(role) {
  return ROLE_LIST.includes(role) ? role : ROLES.PUBLIC_VIEWER;
}

export function hasRolePermission(role, permission) {
  const resolved = resolveRole(role);
  return ROLE_PERMISSIONS[resolved].has(permission);
}

export const REVIEW_STATUSES = Object.freeze({
  PENDING_REVIEW: 'pending_review',
  UNDER_REVIEW: 'under_review',
  NEEDS_EVIDENCE: 'needs_evidence',
  FLAGGED_SENSITIVE: 'flagged_sensitive',
  VERIFIED_FOR_DRAFT: 'verified_for_draft',
  REJECTED: 'rejected',
  REDACTED_AND_CLOSED: 'redacted_and_closed',
});

export const REVIEW_STATUS_LABELS = Object.freeze({
  [REVIEW_STATUSES.PENDING_REVIEW]: 'Pending Review',
  [REVIEW_STATUSES.UNDER_REVIEW]: 'Under Review',
  [REVIEW_STATUSES.NEEDS_EVIDENCE]: 'Needs Evidence',
  [REVIEW_STATUSES.FLAGGED_SENSITIVE]: 'Flagged — Sensitive Disclosure',
  [REVIEW_STATUSES.VERIFIED_FOR_DRAFT]: 'Verified for Draft Update',
  [REVIEW_STATUSES.REJECTED]: 'Rejected',
  [REVIEW_STATUSES.REDACTED_AND_CLOSED]: 'Redacted & Closed',
});

export const ALLOWED_REVIEW_TRANSITIONS = Object.freeze({
  [REVIEW_STATUSES.PENDING_REVIEW]: [
    REVIEW_STATUSES.UNDER_REVIEW,
    REVIEW_STATUSES.NEEDS_EVIDENCE,
    REVIEW_STATUSES.FLAGGED_SENSITIVE,
    REVIEW_STATUSES.REJECTED,
  ],
  [REVIEW_STATUSES.UNDER_REVIEW]: [
    REVIEW_STATUSES.NEEDS_EVIDENCE,
    REVIEW_STATUSES.FLAGGED_SENSITIVE,
    REVIEW_STATUSES.VERIFIED_FOR_DRAFT,
    REVIEW_STATUSES.REJECTED,
    REVIEW_STATUSES.REDACTED_AND_CLOSED,
  ],
  [REVIEW_STATUSES.NEEDS_EVIDENCE]: [
    REVIEW_STATUSES.UNDER_REVIEW,
    REVIEW_STATUSES.FLAGGED_SENSITIVE,
    REVIEW_STATUSES.REJECTED,
    REVIEW_STATUSES.REDACTED_AND_CLOSED,
  ],
  [REVIEW_STATUSES.FLAGGED_SENSITIVE]: [
    REVIEW_STATUSES.UNDER_REVIEW,
    REVIEW_STATUSES.REDACTED_AND_CLOSED,
    REVIEW_STATUSES.REJECTED,
  ],
  [REVIEW_STATUSES.VERIFIED_FOR_DRAFT]: [
    REVIEW_STATUSES.UNDER_REVIEW,
    REVIEW_STATUSES.REDACTED_AND_CLOSED,
  ],
  [REVIEW_STATUSES.REJECTED]: [],
  [REVIEW_STATUSES.REDACTED_AND_CLOSED]: [],
});

const REDACTION_PATTERNS = [
  { signal: 'email', regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, replacement: '[REDACTED_EMAIL]' },
  { signal: 'aadhaar', regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, replacement: '[REDACTED_AADHAAR]' },
  { signal: 'pan', regex: /\b[A-Z]{5}\d{4}[A-Z]\b/g, replacement: '[REDACTED_PAN]' },
  { signal: 'ifsc', regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/g, replacement: '[REDACTED_IFSC]' },
  { signal: 'upi', regex: /\b[a-zA-Z0-9._-]{2,}@(?:okaxis|okhdfcbank|okicici|oksbi|ybl|ibl|paytm|upi|axl)\b/gi, replacement: '[REDACTED_UPI]' },
  { signal: 'phone', regex: /(?:\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b/g, replacement: '[REDACTED_PHONE]' },
  { signal: 'token', regex: /\b(?:Bearer\s+[A-Za-z0-9\-._~+/]+=*|sk_[A-Za-z0-9]{12,}|pk_[A-Za-z0-9]{12,}|AIza[0-9A-Za-z\-_]{16,})\b/g, replacement: '[REDACTED_TOKEN]' },
  { signal: 'bank_or_id', regex: /\b(?:A\/C|Account(?:\s+No\.?)?|Acct\.?)\s*[:#-]?\s*\d{6,18}\b/gi, replacement: '[REDACTED_ACCOUNT]' },
  { signal: 'long_id', regex: /\b\d{10,18}\b/g, replacement: '[REDACTED_ID]' },
  {
    signal: 'personal_name_label',
    regex: /\b(Applicant|Artist|Beneficiary|Complainant|Submitter|Contact|Individual)(?:\s+Name)?\s*:\s*([A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2})/g,
    replacement: '$1: [REDACTED_NAME]',
  },
  {
    signal: 'honorific_name',
    regex: /\b(Shri|Smt\.?|Kum\.?|Dr\.?|Mr\.?|Mrs\.?|Ms\.?)\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2}/g,
    replacement: '$1 [REDACTED_NAME]',
  },
];

/**
 * Detects potential sensitive personal disclosure patterns in free text before publishing/saving.
 */
export function detectSensitiveDisclosureSignals(text) {
  if (typeof text !== 'string' || !text.trim()) return [];
  const signals = new Set();
  REDACTION_PATTERNS.forEach(({ signal, regex }) => {
    const matcher = new RegExp(regex.source, regex.flags);
    if (matcher.test(text)) {
      signals.add(signal);
    }
  });
  return Array.from(signals);
}

/**
 * Automatically redacts common personal applicant details and secrets from free text.
 */
export function redactSensitiveText(text) {
  if (typeof text !== 'string') return '';
  let output = text;
  REDACTION_PATTERNS.forEach(({ regex, replacement }) => {
    const matcher = new RegExp(regex.source, regex.flags);
    output = output.replace(matcher, replacement);
  });
  return output;
}

/**
 * Recursively removes forbidden PII and out-of-scope ranking/certification keys.
 */
export function stripForbiddenKeys(value) {
  if (Array.isArray(value)) {
    return value.map((item) => stripForbiddenKeys(item));
  }
  if (value && typeof value === 'object') {
    const cleaned = {};
    Object.keys(value).forEach((key) => {
      if (FORBIDDEN_KEYS_SET.has(key)) return;
      cleaned[key] = stripForbiddenKeys(value[key]);
    });
    return cleaned;
  }
  return value;
}

/**
 * Sanitizes a community correction or contradiction report before entering editorial review.
 */
export function sanitizeCommunitySubmission(rawInput = {}, existingId = null) {
  const rawDescription = String(rawInput.description || '').trim();
  const rawSummary = String(rawInput.summary || '').trim();
  const detectedSignals = Array.from(
    new Set([
      ...detectSensitiveDisclosureSignals(rawSummary),
      ...detectSensitiveDisclosureSignals(rawDescription),
    ])
  );
  const hasSensitiveFlag = detectedSignals.length > 0;
  const referenceUrl = String(rawInput.referenceUrl || '').trim();
  const safeUrl =
    referenceUrl && referenceUrl.startsWith('https://') ? referenceUrl : '';

  return {
    id: existingId || rawInput.id || `sub-${Date.now()}`,
    dataLayer: DATA_LAYERS.COMMUNITY_SUBMITTED,
    isOfficialFinding: false,
    verifiedFinding: false,
    submissionType: rawInput.submissionType || 'criteria_correction',
    targetRecordId: String(rawInput.targetRecordId || '').trim() || 'general',
    jurisdictionCode: String(rawInput.jurisdictionCode || 'IN').trim().toUpperCase(),
    summary: redactSensitiveText(rawSummary).slice(0, 180),
    description: redactSensitiveText(rawDescription).slice(0, 2000),
    referenceUrl: safeUrl,
    sensitiveSignals: detectedSignals,
    reviewStatus: hasSensitiveFlag
      ? REVIEW_STATUSES.FLAGGED_SENSITIVE
      : REVIEW_STATUSES.PENDING_REVIEW,
    submittedAt: rawInput.submittedAt || new Date().toISOString(),
    reviewerNote: '',
  };
}

/**
 * Validates and transitions a review item under role-based editorial controls.
 */
export function transitionSubmissionReview(submission, nextStatus, { role, note = '', timestamp }) {
  if (!hasRolePermission(role, 'triage_submission')) {
    return {
      ok: false,
      error: `Role "${resolveRole(role)}" does not have permission to triage editorial review items.`,
    };
  }
  const allowed = ALLOWED_REVIEW_TRANSITIONS[submission.reviewStatus] || [];
  if (!allowed.includes(nextStatus)) {
    return {
      ok: false,
      error: `Transition from "${submission.reviewStatus}" to "${nextStatus}" is not permitted.`,
    };
  }
  const updated = {
    ...submission,
    reviewStatus: nextStatus,
    reviewerNote: redactSensitiveText(String(note || '')).slice(0, 500),
    reviewedAt: timestamp || new Date().toISOString(),
  };
  const auditEntry = createAuditEntry({
    action: 'editorial_review_transition',
    actorRole: resolveRole(role),
    recordId: submission.id,
    previousStatus: submission.reviewStatus,
    nextStatus,
    reason: updated.reviewerNote || `Status updated to ${nextStatus}`,
    timestamp: updated.reviewedAt,
  });
  return { ok: true, submission: updated, auditEntry };
}

export function createAuditEntry({
  action,
  actorRole,
  recordId,
  previousStatus = null,
  nextStatus = null,
  reason = '',
  timestamp = new Date().toISOString(),
}) {
  return {
    id: `aud-${recordId}-${timestamp}`,
    action,
    actorRole: resolveRole(actorRole),
    recordId,
    previousStatus,
    nextStatus,
    reason: redactSensitiveText(String(reason || '')).slice(0, 300),
    timestamp,
  };
}

/**
 * Neutralizes spreadsheet formula injection in CSV cell values.
 */
export function escapeCsvCell(value) {
  let str = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  const escaped = str.replace(/"/g, '""');
  return `"${escaped}"`;
}

/**
 * Filters and recursively strips forbidden keys before export.
 * Unverified community submissions are excluded unless an authorized editor/maintainer opts in.
 */
export function sanitizeExportRecords(records = [], options = {}) {
  const { role = ROLES.PUBLIC_VIEWER, includeCommunitySubmissions = false } = options;
  const allowCommunity =
    includeCommunitySubmissions && hasRolePermission(role, 'export_community_submissions');

  return records
    .filter((record) => {
      if (!record || typeof record !== 'object') return false;
      if (record.dataLayer === DATA_LAYERS.COMMUNITY_SUBMITTED) {
        return allowCommunity;
      }
      return true;
    })
    .map((record) => stripForbiddenKeys(record));
}

export const RETENTION_POLICY = Object.freeze({
  browserPreviewStorage:
    'Local browser sandbox state (correction queue, editorial preview actions, sandbox ingestions) persists only in localStorage/memory on this device; nothing is transmitted to remote servers.',
  officialVersionHistory:
    'Superseded official documents (scheme rules, criteria rubrics, notices, award disclosures) remain archived with version strings, retrieval timestamps, and SHA-256 checksums for historical auditability.',
  communitySubmissions:
    'Raw personal applicant details are redacted at intake before storage. Rejected or sensitive-flagged community drafts should be purged after 90 days in production deployments.',
  auditLog:
    'Editorial review transitions and ingestion rejections store only role identifiers, record IDs, timestamps, and redacted reasons (recommended production retention: 24 months).',
  prohibitedPersonalData:
    'Aadhaar, PAN, bank account numbers, IFSC codes, UPI IDs, personal phone numbers, emails, residential addresses, dates of birth, and personal applicant rankings are prohibited and stripped/rejected automatically.',
});
