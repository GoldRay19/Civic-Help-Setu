/**
 * @file privacy.js
 * @description Role-based editorial review preview, privacy redaction for personal
 * candidate data, contradiction/sensitive-disclosure triage, retention policy metadata,
 * and safe JSON/CSV export builders for #5628.
 *
 * Production note:
 * Role permissions in this module define a least-privilege client-side preview boundary.
 * Production deployments MUST enforce authorization with server-verified identity claims.
 */

import { ALL_FORBIDDEN_KEYS, CURRENT_SCHEMA_VERSION, DATA_LAYERS } from './schemas.js';

export const ROLES = Object.freeze([
  'public_viewer',
  'contributor',
  'reviewer',
  'editor',
  'maintainer',
]);

export const ROLE_PERMISSIONS = Object.freeze({
  public_viewer: Object.freeze([
    'read_public',
    'compare_timelines',
    'export_official_derived',
    'submit_correction',
  ]),
  contributor: Object.freeze([
    'read_public',
    'compare_timelines',
    'export_official_derived',
    'submit_correction',
    'view_correction_queue',
  ]),
  reviewer: Object.freeze([
    'read_public',
    'compare_timelines',
    'export_official_derived',
    'submit_correction',
    'view_correction_queue',
    'triage_editorial_item',
    'view_audit_log',
  ]),
  editor: Object.freeze([
    'read_public',
    'compare_timelines',
    'export_official_derived',
    'export_with_community',
    'submit_correction',
    'view_correction_queue',
    'triage_editorial_item',
    'view_audit_log',
    'run_ingestion_batch',
    'supersede_version',
  ]),
  maintainer: Object.freeze([
    'read_public',
    'compare_timelines',
    'export_official_derived',
    'export_with_community',
    'submit_correction',
    'view_correction_queue',
    'triage_editorial_item',
    'view_audit_log',
    'run_ingestion_batch',
    'supersede_version',
    'archive_record',
  ]),
});

export function normalizeRole(role) {
  return ROLES.includes(role) ? role : 'public_viewer';
}

export function canPerform(role, permission) {
  const safeRole = normalizeRole(role);
  return ROLE_PERMISSIONS[safeRole].includes(permission);
}

export const EDITORIAL_STATUSES = Object.freeze([
  'pending_review',
  'under_review',
  'needs_official_source',
  'verified_for_draft',
  'redacted_and_archived',
  'rejected',
  'resolved_by_corrigendum',
]);

export const EDITORIAL_TRANSITIONS = Object.freeze({
  pending_review: Object.freeze(['under_review', 'needs_official_source', 'redacted_and_archived', 'rejected']),
  under_review: Object.freeze(['needs_official_source', 'verified_for_draft', 'redacted_and_archived', 'rejected', 'resolved_by_corrigendum']),
  needs_official_source: Object.freeze(['under_review', 'rejected', 'resolved_by_corrigendum']),
  verified_for_draft: Object.freeze(['resolved_by_corrigendum', 'redacted_and_archived']),
  redacted_and_archived: Object.freeze([]),
  rejected: Object.freeze([]),
  resolved_by_corrigendum: Object.freeze([]),
});

export const RETENTION_POLICY = Object.freeze({
  officialArchivedNotices: 'Retained permanently as historical public-record snapshots with superseding links and SHA-256 checksums.',
  derivedHealthSnapshots: 'Rolling 18 months for trend monitoring; superseded alerts archived with contradiction resolution references.',
  communityCorrectionSubmissions: 'Sanitized on intake; unverified entries purged after 180 days unless promoted via official corrigendum.',
  editorialAuditLogs: 'Retained 3 years referencing record IDs and role actions only (no submitter or candidate personal data).',
  candidatePersonalData: 'Zero retention — strictly rejected at ingestion, redacted in free-text submissions, and stripped before export.',
});

const REDACTION_PATTERNS = [
  { kind: 'email', regex: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, replacement: '[REDACTED_EMAIL]' },
  { kind: 'aadhaar', regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, replacement: '[REDACTED_AADHAAR]' },
  { kind: 'pan', regex: /\b[A-Z]{5}\d{4}[A-Z]\b/g, replacement: '[REDACTED_PAN]' },
  { kind: 'ifsc', regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/g, replacement: '[REDACTED_IFSC]' },
  { kind: 'phone', regex: /(?:\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b/g, replacement: '[REDACTED_PHONE]' },
  { kind: 'token', regex: /\b(?:bearer\s+[A-Za-z0-9._-]{12,}|eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,})/gi, replacement: '[REDACTED_TOKEN]' },
  { kind: 'roll_number', regex: /\b(?:roll|reg|registration|app|application|prn)(?:\s*(?:no|num|number|id)\.?\s*[:#-]?\s*|\s*[:#-]\s*)(?=[A-Z0-9/-]*\d)[A-Z0-9/-]{5,}\b/gi, replacement: '[REDACTED_CANDIDATE_ID]' },
  { kind: 'candidate_identity', regex: /\b(candidate|applicant|selected\s+candidate)(\s+name)?\s*[:=-]\s*[A-Za-z][A-Za-z\s.]{2,40}/gi, replacement: '$1: [REDACTED_NAME]' },
];

export function detectSensitiveDisclosure(text) {
  if (typeof text !== 'string' || !text) return [];
  const kinds = new Set();
  for (const rule of REDACTION_PATTERNS) {
    const fresh = new RegExp(rule.regex.source, rule.regex.flags);
    if (fresh.test(text)) kinds.add(rule.kind);
  }
  return Array.from(kinds);
}

export function redactSensitiveText(text) {
  if (typeof text !== 'string') return { sanitized: '', redactions: [] };
  let sanitized = text;
  const redactions = [];
  for (const rule of REDACTION_PATTERNS) {
    const fresh = new RegExp(rule.regex.source, rule.regex.flags);
    if (fresh.test(sanitized)) {
      redactions.push(rule.kind);
      sanitized = sanitized.replace(new RegExp(rule.regex.source, rule.regex.flags), rule.replacement);
    }
  }
  return { sanitized: sanitized.trim(), redactions };
}

/**
 * Sanitizes a community correction or sensitive-disclosure report so it never
 * stores submitter or candidate personal data and always carries community_submitted label.
 */
export function buildSanitizedCorrectionItem(input = {}, nowIso = '2026-12-26T00:00:00Z') {
  const summaryCheck = redactSensitiveText(String(input.summary || '').slice(0, 1200));
  const refUrl = typeof input.officialReferenceUrl === 'string' ? input.officialReferenceUrl.trim() : '';
  const safeUrl = refUrl.startsWith('https://') ? refUrl : '';

  const allRedactions = Array.from(new Set(summaryCheck.redactions));
  const containsSensitiveDisclosure = allRedactions.length > 0;

  return {
    id: input.id || `corr-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    dataLayer: DATA_LAYERS.COMMUNITY_SUBMITTED,
    isOfficialFinding: false,
    verifiedFinding: false,
    programmeId: String(input.programmeId || '').trim(),
    issueType: ['missing_corrigendum', 'stale_deadline', 'conflicting_count', 'broken_link', 'sensitive_disclosure', 'jurisdiction_error'].includes(input.issueType)
      ? input.issueType
      : 'missing_corrigendum',
    summary: summaryCheck.sanitized,
    officialReferenceUrl: safeUrl,
    submittedAt: nowIso,
    status: containsSensitiveDisclosure ? 'pending_review' : 'pending_review',
    sensitiveDisclosureFlag: containsSensitiveDisclosure,
    redactionsApplied: allRedactions,
    reviewerNote: '',
  };
}

/**
 * Applies an editorial review transition and appends an audit log entry.
 * Enforces role authorization and valid state transitions.
 */
export function applyEditorialTransition({
  role,
  item,
  nextStatus,
  reviewerNote = '',
  auditLog = [],
  nowIso = '2026-12-26T00:00:00Z',
}) {
  if (!canPerform(role, 'triage_editorial_item')) {
    return { ok: false, error: `Role "${normalizeRole(role)}" is not permitted to triage editorial items.` };
  }
  if (!item || !EDITORIAL_STATUSES.includes(nextStatus)) {
    return { ok: false, error: `Invalid editorial status "${nextStatus}".` };
  }
  const allowed = EDITORIAL_TRANSITIONS[item.status] || [];
  if (!allowed.includes(nextStatus)) {
    return { ok: false, error: `Transition "${item.status}" -> "${nextStatus}" is not allowed.` };
  }

  const redactedNote = redactSensitiveText(String(reviewerNote || '').slice(0, 600)).sanitized;
  const updatedItem = {
    ...item,
    status: nextStatus,
    reviewerNote: redactedNote,
    lastReviewedAt: nowIso,
  };

  const entry = {
    id: `audit-${Date.now()}-${auditLog.length + 1}`,
    at: nowIso,
    role: normalizeRole(role),
    itemId: item.id,
    programmeId: item.programmeId || null,
    fromStatus: item.status,
    toStatus: nextStatus,
    note: redactedNote,
    personalDataIncluded: false,
  };

  return {
    ok: true,
    item: updatedItem,
    auditLog: [entry, ...auditLog],
  };
}

/**
 * Recursively strips any forbidden PII or out-of-scope keys before exporting.
 */
export function stripForbiddenKeys(value) {
  if (Array.isArray(value)) {
    return value.map((item) => stripForbiddenKeys(item));
  }
  if (!value || typeof value !== 'object') {
    return value;
  }
  const forbidden = new Set(ALL_FORBIDDEN_KEYS.map((k) => k.toLowerCase()));
  const out = {};
  for (const [k, v] of Object.entries(value)) {
    if (forbidden.has(k.toLowerCase())) continue;
    out[k] = stripForbiddenKeys(v);
  }
  return out;
}

/**
 * Neutralizes spreadsheet formula injection prefixes (=, +, -, @, tab, CR).
 */
export function neutralizeCsvCell(value) {
  const str = value === null || value === undefined ? '' : String(value);
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

/**
 * Builds a privacy-safe JSON export with explicit provenance, checksums,
 * out-of-scope notice, and retention metadata. Excludes community_submitted items
 * unless editor/maintainer explicitly opts in.
 */
export function buildSafeJsonExport({
  role = 'public_viewer',
  includeCommunity = false,
  timelines = [],
  contradictions = [],
  communityItems = [],
  exportedAt = '2026-12-26T00:00:00Z',
}) {
  const allowCommunity = Boolean(includeCommunity && canPerform(role, 'export_with_community'));
  const layers = [DATA_LAYERS.OFFICIAL, DATA_LAYERS.DERIVED];
  if (allowCommunity) layers.push(DATA_LAYERS.COMMUNITY_SUBMITTED);

  const payload = {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    feature: 'Public District Government College Faculty Vacancy and Recruitment Notice Timeline (#5628)',
    exportedAt,
    dataLayersIncluded: layers,
    disclaimer:
      'Informational public-record timeline only. No official certification, legal entitlement decision, personal candidate data, or automatic government transaction.',
    retentionNotice: RETENTION_POLICY.officialArchivedNotices,
    timelines: stripForbiddenKeys(timelines),
    derivedContradictions: stripForbiddenKeys(contradictions),
    ...(allowCommunity
      ? { unverifiedCommunitySubmissions: stripForbiddenKeys(communityItems) }
      : {}),
  };

  return JSON.stringify(payload, null, 2);
}

/**
 * Builds an accessible, formula-safe CSV export of programme notice timelines.
 */
export function buildSafeCsvExport(rows = []) {
  const headers = [
    'programme_id',
    'data_layer',
    'college_name',
    'district',
    'state',
    'post_category',
    'department',
    'vacant_posts_reported',
    'application_open',
    'application_close',
    'cycle_status',
    'health_status',
    'stage_count',
    'archived_versions',
    'issuer_name',
    'issuer_url',
    'last_verified_date',
    'document_checksum_sha256',
    'conflict_flag',
  ];

  const lines = [headers.join(',')];
  for (const row of rows) {
    const values = [
      row.programmeId,
      row.dataLayer || DATA_LAYERS.OFFICIAL,
      row.collegeName,
      row.district,
      row.state,
      row.postCategory,
      row.department,
      row.vacantPostsReported ?? 'unavailable',
      row.applicationOpenAt || 'unavailable',
      row.applicationCloseAt || 'unavailable',
      row.cycleStatus || 'unavailable',
      row.healthStatus || 'missing_provenance',
      row.stageCount ?? 0,
      row.archivedVersionCount ?? 0,
      row.issuerName || '',
      row.issuerUrl || '',
      row.lastVerifiedDate || '',
      row.latestChecksumSha256 || 'unavailable',
      row.hasConflict ? 'CONFLICTING' : 'NO',
    ];
    lines.push(values.map(neutralizeCsvCell).join(','));
  }

  return lines.join('\n');
}
