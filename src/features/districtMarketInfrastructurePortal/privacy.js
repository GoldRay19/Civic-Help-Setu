/**
 * @file privacy.js
 * @description Role-based editorial review access boundaries, PII redaction,
 * forbidden-key stripping, and safe export builders for #5641.
 *
 * IMPORTANT SECURITY NOTE:
 * The UI role selector is strictly a client-side permission-boundary preview.
 * Production deployments MUST enforce role authorization from server-verified identity claims.
 */

import {
  CURRENT_SCHEMA_VERSION,
  FORBIDDEN_OUT_OF_SCOPE_KEYS,
  FORBIDDEN_PII_KEYS,
  isValidHttpsUrl,
} from './schemas.js';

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
  editor: 'Editor',
  maintainer: 'Maintainer',
});

export const PERMISSION_MATRIX = Object.freeze({
  public_viewer: Object.freeze([
    'read_public_records',
    'compare_versions',
    'export_official_references',
    'submit_correction',
  ]),
  contributor: Object.freeze([
    'read_public_records',
    'compare_versions',
    'export_official_references',
    'submit_correction',
    'view_correction_queue',
  ]),
  reviewer: Object.freeze([
    'read_public_records',
    'compare_versions',
    'export_official_references',
    'submit_correction',
    'view_correction_queue',
    'triage_correction',
    'verify_correction',
    'view_audit_trail',
  ]),
  editor: Object.freeze([
    'read_public_records',
    'compare_versions',
    'export_official_references',
    'submit_correction',
    'view_correction_queue',
    'triage_correction',
    'verify_correction',
    'view_audit_trail',
    'publish_overlay',
    'run_ingestion_batch',
    'supersede_version',
    'export_unverified_submissions',
  ]),
  maintainer: Object.freeze([
    'read_public_records',
    'compare_versions',
    'export_official_references',
    'submit_correction',
    'view_correction_queue',
    'triage_correction',
    'verify_correction',
    'view_audit_trail',
    'publish_overlay',
    'run_ingestion_batch',
    'supersede_version',
    'export_unverified_submissions',
    'archive_record',
  ]),
});

export const CORRECTION_STATUSES = Object.freeze([
  'open',
  'under_review',
  'needs_evidence',
  'verified_for_draft',
  'rejected',
  'archived',
]);

export const CORRECTION_CATEGORIES = Object.freeze([
  'broken_link',
  'stale_date',
  'conflicting_record',
  'missing_opening_notice',
  'wrong_amount',
  'other_factual_issue',
]);

const TRANSITION_PERMISSION = Object.freeze({
  under_review: 'triage_correction',
  needs_evidence: 'triage_correction',
  rejected: 'triage_correction',
  verified_for_draft: 'verify_correction',
  archived: 'archive_record',
});

/**
 * Resolves a role string strictly failing closed to `public_viewer` for unknown values.
 * @param {string} role
 * @returns {string}
 */
export function resolveEffectiveRole(role) {
  return ROLES.includes(role) ? role : 'public_viewer';
}

/**
 * Checks whether a role is permitted to perform an action (fail-closed).
 * @param {string} role
 * @param {string} action
 * @returns {boolean}
 */
export function canPerformAction(role, action) {
  const effective = resolveEffectiveRole(role);
  return (PERMISSION_MATRIX[effective] || []).includes(action);
}

const REDACTION_PATTERNS = [
  // Email addresses
  { regex: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, replacement: '[REDACTED_EMAIL]' },
  // PAN numbers (ABCDE1234F)
  { regex: /\b[A-Z]{5}\d{4}[A-Z]\b/g, replacement: '[REDACTED_PAN]' },
  // IFSC codes (SBIN0001234)
  { regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/g, replacement: '[REDACTED_IFSC]' },
  // Aadhaar-like 12-digit grouped or contiguous numbers
  { regex: /\b\d{4}[\s-]\d{4}[\s-]\d{4}\b/g, replacement: '[REDACTED_AADHAAR]' },
  // Indian mobile numbers (+91 or 10 digits starting with 6-9)
  { regex: /(?:\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b/g, replacement: '[REDACTED_PHONE]' },
  // Bank account / long numeric personal IDs (9-18 digits)
  { regex: /\b\d{9,18}\b/g, replacement: '[REDACTED_ID_OR_ACCOUNT]' },
  // Honorific-prefixed personal names
  { regex: /\b(?:Shri|Smt|Kum|Mr|Mrs|Ms|Dr)\.?\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+)?/g, replacement: '[REDACTED_NAME]' },
  // Bearer/API tokens or passwords
  { regex: /\b(?:password|passwd|secret|token|apikey)\s*[:=]\s*\S+/gi, replacement: '[REDACTED_CREDENTIAL]' },
];

/**
 * Redacts common personal identifiers and credentials from free text.
 * Note: automated redaction is a safeguard, not an absolute privacy guarantee.
 *
 * @param {string} input
 * @returns {{ redacted: string, changed: boolean }}
 */
export function redactSensitiveText(input) {
  if (typeof input !== 'string') return { redacted: '', changed: false };
  let output = input;
  REDACTION_PATTERNS.forEach(({ regex, replacement }) => {
    output = output.replace(regex, replacement);
  });
  return {
    redacted: output.trim(),
    changed: output.trim() !== input.trim(),
  };
}

/**
 * Validates and sanitizes a public correction submission.
 * Enforces strict separation (`dataLayer: 'public_submission'`, `isOfficialFinding: false`).
 *
 * @param {Record<string, any>} raw
 * @returns {{ ok: boolean, errors: string[], item: Record<string, any>|null }}
 */
export function sanitizeCorrectionSubmission(raw = {}) {
  const errors = [];
  const description = typeof raw.description === 'string' ? raw.description.trim() : '';
  const targetRecordId = typeof raw.targetRecordId === 'string' ? raw.targetRecordId.trim() : '';
  const projectId = typeof raw.projectId === 'string' ? raw.projectId.trim() : '';
  const evidenceUrl = typeof raw.evidenceUrl === 'string' ? raw.evidenceUrl.trim() : '';
  const issueCategory = CORRECTION_CATEGORIES.includes(raw.issueCategory) ? raw.issueCategory : 'other_factual_issue';

  if (description.length < 15) {
    errors.push('Please provide at least 15 characters describing the factual correction or source issue.');
  }
  if (!targetRecordId) {
    errors.push('Please select or enter a target record ID.');
  }
  if (evidenceUrl && !isValidHttpsUrl(evidenceUrl)) {
    errors.push('Optional evidence URL must be a valid HTTPS URL without credentials.');
  }
  if (raw.isOfficialFinding === true || raw.officialAccreditation || raw.complianceCertificate || raw.legalDecision) {
    errors.push('Public submissions cannot assert official findings, accreditations, certifications, or legal decisions.');
  }

  if (errors.length > 0) {
    return { ok: false, errors, item: null };
  }

  const { redacted, changed } = redactSensitiveText(description);
  const now = new Date().toISOString();

  return {
    ok: true,
    errors: [],
    item: {
      id: `COR-${now.slice(0, 4)}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
      dataLayer: 'public_submission',
      isOfficialFinding: false,
      verifiedFinding: false,
      targetEntityType: raw.targetEntityType || 'project',
      targetRecordId,
      projectId: projectId || targetRecordId,
      issueCategory,
      status: 'open',
      submittedAt: now,
      description: redacted,
      evidenceUrl: evidenceUrl || '',
      reviewNotes: [],
      redactionApplied: changed,
    },
  };
}

/**
 * Applies a role-gated editorial workflow transition to a correction queue item.
 * Official records are NEVER mutated by this function.
 *
 * @param {Record<string, any>} item
 * @param {string} nextStatus
 * @param {string} actorRole
 * @param {string} note
 */
export function applyEditorialReviewTransition(item, nextStatus, actorRole, note = '') {
  const effectiveRole = resolveEffectiveRole(actorRole);
  const requiredPermission = TRANSITION_PERMISSION[nextStatus];
  if (!requiredPermission) {
    throw new Error(`Unsupported correction transition status "${nextStatus}".`);
  }
  if (!canPerformAction(effectiveRole, requiredPermission)) {
    throw new Error(`Role "${effectiveRole}" lacks permission "${requiredPermission}" for status "${nextStatus}".`);
  }

  const { redacted, changed } = redactSensitiveText(note);
  const now = new Date().toISOString();
  const reviewEntry = {
    at: now,
    role: effectiveRole,
    action: nextStatus,
    note: redacted || `Status updated to ${nextStatus}.`,
    redactionApplied: changed,
  };

  return {
    item: {
      ...item,
      status: nextStatus,
      // Verified submissions remain draft-ready only; never auto-promoted to official findings.
      isOfficialFinding: false,
      verifiedFinding: nextStatus === 'verified_for_draft',
      reviewNotes: [...(item.reviewNotes || []), reviewEntry],
    },
    auditEntry: {
      id: `AUD-${Math.random().toString(36).slice(2, 9).toUpperCase()}`,
      at: now,
      role: effectiveRole,
      action: `transition:${nextStatus}`,
      targetId: item.id,
      detail: reviewEntry.note,
    },
  };
}

/**
 * Recursively strips forbidden PII and out-of-scope keys from any object before export.
 * @param {any} value
 * @returns {any}
 */
export function stripForbiddenKeysDeep(value) {
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map(stripForbiddenKeysDeep);
  const blocked = new Set([...FORBIDDEN_PII_KEYS, ...FORBIDDEN_OUT_OF_SCOPE_KEYS].map((k) => k.toLowerCase()));
  const out = {};
  Object.keys(value).forEach((key) => {
    if (blocked.has(key.toLowerCase())) return;
    out[key] = stripForbiddenKeysDeep(value[key]);
  });
  return out;
}

/**
 * Neutralizes spreadsheet formula-injection prefixes and escapes a CSV cell.
 * @param {unknown} rawValue
 * @returns {string}
 */
export function neutralizeCsvCell(rawValue) {
  const str = rawValue === null || rawValue === undefined ? '' : String(rawValue);
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${neutralized.replaceAll('"', '""')}"`;
}

/**
 * Builds a privacy-safe JSON export payload with strict separation of data layers.
 * Public submissions are excluded by default unless opted in by an authorized role.
 *
 * @param {Record<string, any[]>} catalog
 * @param {{ actorRole?: string, includePublicSubmissions?: boolean, derivedSummary?: Record<string, any> }} [options]
 */
export function buildSafeExportPayload(catalog, options = {}) {
  const effectiveRole = resolveEffectiveRole(options.actorRole);
  const wantSubmissions = Boolean(options.includePublicSubmissions);

  if (wantSubmissions && !canPerformAction(effectiveRole, 'export_unverified_submissions')) {
    throw new Error(`Role "${effectiveRole}" is not authorized to export unverified public submissions.`);
  }

  const payload = {
    exportMeta: {
      portal: 'Public District Agricultural Market Infrastructure Grant and Completion Verification Portal',
      issue: '#5641',
      schemaVersion: CURRENT_SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      includesPublicSubmissions: wantSubmissions,
      disclaimer:
        'Informational public-record reference only. Not an official accreditation, compliance certification, legal decision, or government transaction.',
    },
    official: {
      authorities: catalog?.authorities || [],
      services: catalog?.services || [],
      locations: catalog?.locations || [],
      projects: catalog?.projects || [],
      documents: catalog?.documents || [],
      statuses: catalog?.statuses || [],
    },
    derived: options.derivedSummary || {},
  };

  if (wantSubmissions) {
    payload.publicSubmissions = (catalog?.correctionQueue || []).map((item) => ({
      ...item,
      dataLayer: 'public_submission',
      isOfficialFinding: false,
    }));
  }

  return stripForbiddenKeysDeep(payload);
}

/**
 * Exports projects and lifecycle traceability columns as a formula-safe CSV string.
 * @param {Array<Record<string, any>>} rows
 * @returns {string}
 */
export function exportProjectsToCsv(rows = []) {
  const headers = [
    'Project ID',
    'Title',
    'State',
    'District',
    'Grant Ref',
    'Funding Stage',
    'Completion Stage',
    'Sanctioned Amount (INR)',
    'Source Health',
    'Missing Lifecycle Docs',
    'Data Layer',
    'Official Source URL',
    'Reviewed At',
    'Document Version',
  ];

  const lines = [headers.map(neutralizeCsvCell).join(',')];
  rows.forEach((row) => {
    const project = row.project || row;
    const health = row.health?.label || row.healthLabel || 'Unknown';
    const missing = Array.isArray(row.missingDocs)
      ? row.missingDocs.join('; ')
      : (row.missingDocs || '');
    lines.push(
      [
        project.id,
        project.title,
        project.state,
        project.district,
        project.grantReferenceCode || '',
        project.fundingStage,
        project.completionStage,
        project.sanctionedAmountInr ?? '',
        health,
        missing,
        project.dataLayer || 'official',
        project.provenance?.sourceUrl || '',
        project.provenance?.reviewedAt || '',
        project.provenance?.documentVersion || '',
      ].map(neutralizeCsvCell).join(',')
    );
  });

  return lines.join('\n');
}
