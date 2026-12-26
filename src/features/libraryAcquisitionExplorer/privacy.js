/**
 * Role-based editorial review boundaries, reading-history/PII safeguards,
 * correction workflow state machine, and safe export sanitizers (#5643).
 *
 * IMPORTANT: The role selector in the browser UI is strictly a client-side
 * preview of permission boundaries. Production deployments MUST enforce all
 * authorization checks using server-verified identity claims.
 */

import { FORBIDDEN_PATRON_KEYS, OUT_OF_SCOPE_CLAIMS } from './schemas.js';

export const ROLES = Object.freeze([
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
  editor: 'Disclosure Editor',
  maintainer: 'Schema Maintainer',
});

export const PERMISSIONS = Object.freeze({
  view_public_records: ['public_viewer', 'contributor', 'reviewer', 'editor', 'maintainer'],
  compare_versions: ['public_viewer', 'contributor', 'reviewer', 'editor', 'maintainer'],
  export_official_references: ['public_viewer', 'contributor', 'reviewer', 'editor', 'maintainer'],
  submit_correction: ['public_viewer', 'contributor', 'reviewer', 'editor', 'maintainer'],
  view_correction_queue: ['contributor', 'reviewer', 'editor', 'maintainer'],
  triage_submission: ['reviewer', 'editor', 'maintainer'],
  verify_submission: ['reviewer', 'editor', 'maintainer'],
  view_audit_trail: ['reviewer', 'editor', 'maintainer'],
  publish_overlay: ['editor', 'maintainer'],
  run_ingestion_batch: ['editor', 'maintainer'],
  supersede_version: ['editor', 'maintainer'],
  export_unverified_submissions: ['editor', 'maintainer'],
  archive_record: ['maintainer'],
});

export const CORRECTION_STATUSES = Object.freeze([
  'submitted',
  'under_review',
  'needs_evidence',
  'verified_for_draft',
  'rejected',
  'published_overlay',
]);

export const CORRECTION_TRANSITIONS = Object.freeze({
  submitted: ['under_review', 'needs_evidence', 'rejected'],
  under_review: ['needs_evidence', 'verified_for_draft', 'rejected'],
  needs_evidence: ['under_review', 'rejected'],
  verified_for_draft: ['published_overlay', 'rejected'],
  rejected: [],
  published_overlay: [],
});

export const CORRECTION_TYPES = Object.freeze([
  'broken_or_unavailable_link',
  'outdated_policy_or_budget',
  'conflicting_disclosure',
  'missing_catalogue_update',
  'provenance_or_date_error',
  'collection_gap_observation',
]);

/**
 * Resolves any unknown or invalid role fail-closed to 'public_viewer'.
 */
export function resolveRole(role) {
  if (typeof role === 'string' && ROLES.includes(role)) {
    return role;
  }
  return 'public_viewer';
}

/**
 * Least-privilege permission check; unknown roles/permissions fail closed.
 */
export function hasPermission(role, permission) {
  const resolved = resolveRole(role);
  const allowed = PERMISSIONS[permission];
  if (!Array.isArray(allowed)) return false;
  return allowed.includes(resolved);
}

const REDACTION_PATTERNS = Object.freeze([
  {
    type: 'email',
    label: '[REDACTED_EMAIL]',
    regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
  },
  {
    type: 'aadhaar',
    label: '[REDACTED_AADHAAR]',
    regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g,
  },
  {
    type: 'pan',
    label: '[REDACTED_PAN]',
    regex: /\b[A-Z]{5}\d{4}[A-Z]\b/g,
  },
  {
    type: 'phone',
    label: '[REDACTED_PHONE]',
    regex: /(?<!\d)(?:\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?!\d)/g,
  },
  {
    type: 'library_card_or_patron_id',
    label: '[REDACTED_PATRON_ID]',
    regex: /\b(?:patron|card|member(?:ship)?|borrower|reader|ticket)\s*(?:no\.?|number|id|#)?\s*[:=-]?\s*[A-Z0-9-]{4,20}\b/gi,
  },
  {
    type: 'reading_history',
    label: '[REDACTED_READING_HISTORY]',
    regex: /\b(?:i|she|he|they|patron|member|user)\s+(?:borrowed|checked\s*out|read|returned|renewed)\s+["']?[^.;\n]{2,60}/gi,
  },
  {
    type: 'credential',
    label: '[REDACTED_CREDENTIAL]',
    regex: /\b(?:password|passwd|secret|api[_-]?key|token)\s*[:=]\s*\S+/gi,
  },
  {
    type: 'honorific_name',
    label: '[REDACTED_NAME]',
    regex: /\b(?:Mr|Mrs|Ms|Shri|Smt|Dr|Prof)\.?\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+)?\b/g,
  },
  {
    type: 'long_numeric_id',
    label: '[REDACTED_ID]',
    regex: /\b\d{10,18}\b/g,
  },
]);

/**
 * Redacts personal reading history, patron/card numbers, PII, and credentials
 * from free-text submissions or editorial review notes.
 */
export function redactSensitiveText(input) {
  if (typeof input !== 'string') {
    return { sanitizedText: '', redactions: [], hadRedactions: false };
  }
  let sanitized = input;
  const redactions = [];

  REDACTION_PATTERNS.forEach(({ type, label, regex }) => {
    const matcher = new RegExp(regex.source, regex.flags);
    let count = 0;
    sanitized = sanitized.replace(matcher, () => {
      count += 1;
      return label;
    });
    if (count > 0) {
      redactions.push({ type, count });
    }
  });

  return {
    sanitizedText: sanitized.trim(),
    redactions,
    hadRedactions: redactions.length > 0,
  };
}

/**
 * Detects whether a free-text input mentions personal reading/borrowing history
 * or sensitive patron identifiers.
 */
export function containsReadingHistoryOrPii(input) {
  const result = redactSensitiveText(input);
  return {
    detected: result.hadRedactions,
    types: result.redactions.map((r) => r.type),
  };
}

/**
 * Creates a sanitized, unverified public correction request.
 * Never mutates official records and never collects personal reading history.
 */
export function createCorrectionSubmission({
  targetRecordId,
  correctionType = 'outdated_policy_or_budget',
  description = '',
  referenceUrl = '',
  now = new Date().toISOString(),
  id = `corr-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
} = {}) {
  const safeType = CORRECTION_TYPES.includes(correctionType)
    ? correctionType
    : 'outdated_policy_or_budget';

  const descResult = redactSensitiveText(description);
  const urlTrimmed = String(referenceUrl || '').trim();
  const isSafeHttpsUrl = urlTrimmed === '' || /^https:\/\//i.test(urlTrimmed);

  const errors = [];
  if (!String(targetRecordId || '').trim()) {
    errors.push('Target record ID is required.');
  }
  if (descResult.sanitizedText.length < 15) {
    errors.push('Description must be at least 15 characters after redacting sensitive details.');
  }
  if (!isSafeHttpsUrl) {
    errors.push('Reference URL must start with https:// or be left blank.');
  }

  if (errors.length > 0) {
    return { ok: false, errors, submission: null };
  }

  return {
    ok: true,
    errors: [],
    submission: {
      id,
      dataLayer: 'public_submission',
      isOfficialDecision: false,
      verifiedFinding: false,
      targetRecordId: String(targetRecordId).trim(),
      correctionType: safeType,
      description: descResult.sanitizedText,
      referenceUrl: urlTrimmed,
      redactionsApplied: descResult.redactions,
      status: 'submitted',
      reviewNotes: [],
      submittedAt: now,
      updatedAt: now,
    },
  };
}

/**
 * Evaluates and applies a role-gated editorial state transition on a correction
 * submission, appending an immutable audit log entry.
 */
export function transitionCorrectionStatus({
  submission,
  nextStatus,
  actorRole,
  note = '',
  now = new Date().toISOString(),
}) {
  const role = resolveRole(actorRole);
  if (!submission || typeof submission !== 'object') {
    return { ok: false, error: 'Submission record is required.', submission: null, auditEntry: null };
  }
  if (!CORRECTION_STATUSES.includes(nextStatus)) {
    return { ok: false, error: `Unknown target status: ${nextStatus}`, submission: null, auditEntry: null };
  }

  const requiredPermission =
    nextStatus === 'published_overlay'
      ? 'publish_overlay'
      : nextStatus === 'verified_for_draft'
        ? 'verify_submission'
        : 'triage_submission';

  if (!hasPermission(role, requiredPermission)) {
    return {
      ok: false,
      error: `Role "${role}" does not have permission "${requiredPermission}".`,
      submission: null,
      auditEntry: null,
    };
  }

  const allowedNext = CORRECTION_TRANSITIONS[submission.status] || [];
  if (!allowedNext.includes(nextStatus)) {
    return {
      ok: false,
      error: `Transition "${submission.status}" → "${nextStatus}" is not allowed.`,
      submission: null,
      auditEntry: null,
    };
  }

  const noteRedaction = redactSensitiveText(note);
  const nextNote = noteRedaction.sanitizedText
    ? {
        at: now,
        actorRole: role,
        status: nextStatus,
        note: noteRedaction.sanitizedText,
        redactionsApplied: noteRedaction.redactions,
      }
    : null;

  const updated = {
    ...submission,
    status: nextStatus,
    verifiedFinding: nextStatus === 'verified_for_draft' || nextStatus === 'published_overlay',
    reviewNotes: nextNote ? [...(submission.reviewNotes || []), nextNote] : [...(submission.reviewNotes || [])],
    updatedAt: now,
  };

  const auditEntry = {
    id: `aud-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    at: now,
    action: `correction.${nextStatus}`,
    actorRole: role,
    targetId: submission.id,
    targetRecordId: submission.targetRecordId,
    fromStatus: submission.status,
    toStatus: nextStatus,
    noteRedacted: noteRedaction.hadRedactions,
  };

  return { ok: true, error: null, submission: updated, auditEntry };
}

/**
 * Neutralizes spreadsheet formula-injection prefixes in CSV cells.
 */
export function sanitizeCsvCell(value) {
  const str = value === null || value === undefined ? '' : String(value);
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

const FORBIDDEN_EXPORT_SET = new Set([
  ...FORBIDDEN_PATRON_KEYS.map((k) => k.toLowerCase()),
  ...OUT_OF_SCOPE_CLAIMS.map((k) => k.toLowerCase()),
]);

/**
 * Recursively strips forbidden patron/reading-history and out-of-scope keys
 * before serialization.
 */
export function stripForbiddenKeys(value) {
  if (Array.isArray(value)) {
    return value.map((item) => stripForbiddenKeys(item));
  }
  if (!value || typeof value !== 'object') {
    return value;
  }
  const clean = {};
  Object.entries(value).forEach(([key, val]) => {
    if (FORBIDDEN_EXPORT_SET.has(key.toLowerCase())) {
      return;
    }
    clean[key] = stripForbiddenKeys(val);
  });
  return clean;
}

/**
 * Builds a privacy-safe JSON export payload. Unverified public submissions are
 * excluded unless explicitly requested AND the caller holds export permission.
 */
export function buildSafeJsonExport({
  records = [],
  submissions = [],
  role = 'public_viewer',
  includeUnverifiedSubmissions = false,
  exportedAt = new Date().toISOString(),
}) {
  const canExportUnverified =
    includeUnverifiedSubmissions && hasPermission(role, 'export_unverified_submissions');

  const safeOfficial = records
    .filter((r) => r && r.dataLayer === 'official')
    .map((r) => stripForbiddenKeys(r));

  const safeDerived = records
    .filter((r) => r && r.dataLayer === 'derived')
    .map((r) => stripForbiddenKeys(r));

  const payload = {
    schemaVersion: '1.0.0',
    exportedAt,
    disclaimer:
      'Public disclosure reference export only. Not official accreditation, compliance certification, legal advice, or a government transaction. Zero personal reading history is included.',
    layerCounts: {
      official: safeOfficial.length,
      derived: safeDerived.length,
      public_submission: canExportUnverified ? submissions.length : 0,
    },
    officialRecords: safeOfficial,
    derivedRecords: safeDerived,
  };

  if (canExportUnverified) {
    payload.unverifiedPublicSubmissions = submissions.map((s) =>
      stripForbiddenKeys({
        ...s,
        isOfficialDecision: false,
        verifiedFinding: Boolean(s.verifiedFinding),
      })
    );
  }

  return payload;
}
