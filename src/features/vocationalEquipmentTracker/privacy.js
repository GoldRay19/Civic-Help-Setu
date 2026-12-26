/**
 * @file privacy.js
 * @description Role-based editorial access boundaries, learner PII redaction,
 * public correction sanitization, and export safety (CSV formula-injection
 * neutralization & safe JSON exports) for issue #5644.
 *
 * Production note: Role checks here provide a least-privilege client-side
 * preview boundary. Server-side deployments must derive roles strictly from
 * verified identity claims.
 */

import { CORRECTION_STATES, FORBIDDEN_LEARNER_PII_KEYS } from './schemas.js';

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

export const ROLE_PERMISSIONS = Object.freeze({
  public_viewer: Object.freeze([
    'read_public',
    'compare_versions',
    'export_official',
    'submit_correction',
  ]),
  contributor: Object.freeze([
    'read_public',
    'compare_versions',
    'export_official',
    'submit_correction',
    'view_correction_queue',
  ]),
  reviewer: Object.freeze([
    'read_public',
    'compare_versions',
    'export_official',
    'submit_correction',
    'view_correction_queue',
    'triage_correction',
    'verify_correction',
    'view_audit_trail',
  ]),
  editor: Object.freeze([
    'read_public',
    'compare_versions',
    'export_official',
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
    'read_public',
    'compare_versions',
    'export_official',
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

/**
 * Resolves any unknown or invalid role conservatively to `public_viewer`.
 */
export function resolveRole(role) {
  if (typeof role !== 'string') return 'public_viewer';
  return ROLES.includes(role) ? role : 'public_viewer';
}

/**
 * Checks whether a role holds a specific permission (fail-closed for unknown roles).
 */
export function hasPermission(role, permission) {
  const safeRole = resolveRole(role);
  return ROLE_PERMISSIONS[safeRole].includes(permission);
}

const ALLOWED_TRANSITIONS = Object.freeze({
  queued: Object.freeze({
    under_review: 'triage_correction',
    needs_evidence: 'triage_correction',
    rejected: 'triage_correction',
  }),
  under_review: Object.freeze({
    needs_evidence: 'triage_correction',
    verified_for_draft: 'verify_correction',
    rejected: 'triage_correction',
  }),
  needs_evidence: Object.freeze({
    under_review: 'triage_correction',
    rejected: 'triage_correction',
  }),
  verified_for_draft: Object.freeze({
    published_overlay: 'publish_overlay',
    under_review: 'triage_correction',
    rejected: 'triage_correction',
  }),
  published_overlay: Object.freeze({}),
  rejected: Object.freeze({}),
});

/**
 * Validates whether a given role may transition a correction item from
 * `currentState` to `nextState`.
 */
export function canTransitionCorrectionState(role, currentState, nextState) {
  if (!CORRECTION_STATES.includes(currentState) || !CORRECTION_STATES.includes(nextState)) {
    return { allowed: false, reason: 'Invalid correction workflow state.' };
  }
  const requiredPerm = ALLOWED_TRANSITIONS[currentState]?.[nextState];
  if (!requiredPerm) {
    return {
      allowed: false,
      reason: `Transition from "${currentState}" to "${nextState}" is not permitted.`,
    };
  }
  if (!hasPermission(role, requiredPerm)) {
    return {
      allowed: false,
      reason: `Role "${resolveRole(role)}" lacks permission "${requiredPerm}".`,
    };
  }
  return { allowed: true, requiredPermission: requiredPerm };
}

/**
 * Patterns redacted from free-text public submissions and editorial notes so
 * learner personal data, credentials, and contact details never enter the queue.
 */
const REDACTION_RULES = Object.freeze([
  { label: 'email', regex: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, replacement: '[REDACTED_EMAIL]' },
  { label: 'aadhaar', regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, replacement: '[REDACTED_AADHAAR]' },
  { label: 'pan', regex: /\b[A-Z]{5}\d{4}[A-Z]\b/g, replacement: '[REDACTED_PAN]' },
  { label: 'phone', regex: /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g, replacement: '[REDACTED_PHONE]' },
  {
    label: 'learner_id',
    regex: /\b(?:roll|enrol(?:lment)?|trainee|student|reg(?:istration)?|hall[\s-]?ticket|ncvt\s*id)[\s#:.-]*(?:no\.?|number|id)?[\s#:.-]*[A-Z0-9/-]{4,20}\b/gi,
    replacement: '[REDACTED_LEARNER_ID]',
  },
  {
    label: 'credential',
    regex: /\b(?:bearer|token|api[\s_-]?key|password|secret)[\s:=]+[A-Za-z0-9._-]{6,}/gi,
    replacement: '[REDACTED_CREDENTIAL]',
  },
  {
    label: 'honorific_name',
    regex: /\b(?:Mr\.?|Mrs\.?|Ms\.?|Shri|Smt\.?|Kumari|Master)\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2}\b/g,
    replacement: '[REDACTED_NAME]',
  },
  { label: 'long_numeric_id', regex: /\b\d{9,}\b/g, replacement: '[REDACTED_ID]' },
]);

/**
 * Redacts personal identifiers, learner IDs, contact details, and secrets from text.
 */
export function redactSensitiveText(input) {
  if (typeof input !== 'string') {
    return { text: '', redactions: [] };
  }
  let sanitized = input.trim();
  const redactions = [];
  for (const rule of REDACTION_RULES) {
    const matches = sanitized.match(rule.regex);
    if (matches && matches.length > 0) {
      redactions.push({ type: rule.label, count: matches.length });
      sanitized = sanitized.replace(rule.regex, rule.replacement);
    }
  }
  return { text: sanitized, redactions };
}

/**
 * Sanitizes a user-submitted public correction report before placing it into the
 * isolated `public_submission` queue. Never mutates official records.
 */
export function sanitizePublicSubmission(rawSubmission = {}) {
  const summaryRes = redactSensitiveText(rawSubmission.summary || '');
  const evidenceNoteRes = redactSensitiveText(rawSubmission.evidenceNote || '');
  const submitterAliasRes = redactSensitiveText(rawSubmission.submitterRoleLabel || 'Public Observer');

  const rawUrl = typeof rawSubmission.evidenceUrl === 'string' ? rawSubmission.evidenceUrl.trim() : '';
  let safeUrl = '';
  if (rawUrl) {
    try {
      const parsed = new URL(rawUrl);
      if (parsed.protocol === 'https:') {
        safeUrl = parsed.toString();
      }
    } catch {
      safeUrl = '';
    }
  }

  const allRedactions = [...summaryRes.redactions, ...evidenceNoteRes.redactions];
  const timestamp = rawSubmission.submittedAt || new Date().toISOString();

  return {
    id: rawSubmission.id || `sub-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    dataLayer: 'public_submission',
    isOfficialFinding: false,
    verifiedFinding: false,
    projectId: typeof rawSubmission.projectId === 'string' ? rawSubmission.projectId.trim() : '',
    category: typeof rawSubmission.category === 'string' ? rawSubmission.category.trim() : 'status_mismatch',
    summary: summaryRes.text.slice(0, 600),
    evidenceNote: evidenceNoteRes.text.slice(0, 400),
    evidenceUrl: safeUrl,
    submitterRoleLabel: (submitterAliasRes.text || 'Public Observer').slice(0, 60),
    submittedAt: timestamp,
    status: 'queued',
    redactionCount: allRedactions.reduce((acc, item) => acc + item.count, 0),
    redactionTypes: [...new Set(allRedactions.map((item) => item.type))],
    reviewHistory: [
      {
        at: timestamp,
        actorRole: 'public_viewer',
        fromState: null,
        toState: 'queued',
        note: 'Public correction submitted to isolated review queue (unverified).',
      },
    ],
  };
}

export function sanitizeReviewNote(note) {
  return redactSensitiveText(note || '').text.slice(0, 400);
}

/**
 * Strips any forbidden learner PII keys recursively from export payloads.
 */
export function stripForbiddenFields(value) {
  if (Array.isArray(value)) {
    return value.map(stripForbiddenFields);
  }
  if (!value || typeof value !== 'object') {
    return value;
  }
  const clean = {};
  for (const [key, entry] of Object.entries(value)) {
    if (FORBIDDEN_LEARNER_PII_KEYS.includes(key)) continue;
    clean[key] = stripForbiddenFields(entry);
  }
  return clean;
}

/**
 * Neutralizes spreadsheet formula injection prefixes (=, +, -, @, \t, \r)
 * and safely RFC-4180 quotes CSV cells.
 */
export function csvEscapeCell(value) {
  const raw = value === null || value === undefined ? '' : String(value);
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  const escaped = neutralized.replace(/"/g, '""');
  return `"${escaped}"`;
}

/**
 * Builds a privacy-safe JSON export bundle. Unverified public submissions are
 * excluded by default and may only be included when explicitly requested by an
 * editor or maintainer.
 */
export function buildSafeJsonExport({
  role = 'public_viewer',
  includeUnverifiedSubmissions = false,
  exportedAt = new Date().toISOString(),
  authorities = [],
  services = [],
  locations = [],
  projects = [],
  documents = [],
  statuses = [],
  derivedSummary = {},
  publicSubmissions = [],
}) {
  const safeRole = resolveRole(role);
  const allowUnverified = Boolean(includeUnverifiedSubmissions) && hasPermission(safeRole, 'export_unverified_submissions');

  const payload = {
    schemaVersion: '1.0.0',
    exportedAt,
    exportedByRole: safeRole,
    disclaimer:
      'Public vocational training equipment procurement and commissioning reference export. Not an official accreditation, compliance certification, legal decision, or learner record. Learner personal data is excluded.',
    officialData: {
      authorities: authorities.filter((r) => r.dataLayer === 'official'),
      services: services.filter((r) => r.dataLayer === 'official'),
      locations: locations.filter((r) => r.dataLayer === 'official'),
      projects: projects.filter((r) => r.dataLayer === 'official'),
      documents: documents.filter((r) => r.dataLayer === 'official'),
      statuses: statuses.filter((r) => r.dataLayer === 'official'),
    },
    derivedInformation: {
      dataLayer: 'derived',
      summary: derivedSummary,
    },
  };

  if (allowUnverified) {
    payload.unverifiedPublicSubmissions = publicSubmissions.map((s) => ({
      ...s,
      dataLayer: 'public_submission',
      isOfficialFinding: false,
      verifiedFinding: false,
    }));
  }

  return stripForbiddenFields(payload);
}

/**
 * Builds a formula-safe CSV export string of equipment package records.
 */
export function buildSafeCsvExport(rows = []) {
  const headers = [
    'Project ID',
    'Version',
    'Data Layer',
    'Training Centre',
    'Lab / Workshop',
    'State',
    'District',
    'Trade',
    'Package Title',
    'Sanctioned Qty',
    'Installed Qty',
    'Commissioned Qty',
    'Procurement Status',
    'Operational Status',
    'Source Health',
    'Last Reviewed Date',
    'Official Source URL',
    'Document Version',
    'Award Value (INR)',
    'Vendor',
  ];

  const lines = [headers.map(csvEscapeCell).join(',')];
  for (const row of rows) {
    lines.push(
      [
        row.id,
        row.schemaVersion,
        row.dataLayer,
        row.centreName,
        row.labName,
        row.state,
        row.district,
        row.trade,
        row.title,
        row.sanctionedQuantity,
        row.installedQuantity ?? '',
        row.commissionedQuantity ?? '',
        row.procurementStatus,
        row.operationalStatus,
        row.sourceHealth,
        row.reviewedAt,
        row.sourceUrl,
        row.documentVersion,
        row.awardValueInr,
        row.vendorName,
      ]
        .map(csvEscapeCell)
        .join(',')
    );
  }
  return lines.join('\r\n');
}
