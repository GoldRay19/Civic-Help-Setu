/**
 * @file governance.js
 * @description Least-privilege role checks (client-side preview), PHI/PII/triage auto-redaction,
 * sensitive-disclosure auto-hold, editorial review workflow with audit trail, retention policy,
 * and safe CSV/JSON export helpers for issue #5630.
 *
 * Production note: UI role switching is a client-side permission boundary preview only.
 * Production deployments must enforce authorization using server-verified identity claims.
 */

import {
  PROVENANCE_TYPES,
  isOfficialHttpsUrl,
  stripForbiddenKeys,
} from './models.js';
import { ingestSourceUpdate } from './ingestion.js';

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
  editor: 'Directory Editor',
  maintainer: 'Maintainer',
});

const ROLE_PERMISSIONS = Object.freeze({
  public_viewer: Object.freeze([
    'read_directory',
    'export_official',
    'submit_correction',
  ]),
  contributor: Object.freeze([
    'read_directory',
    'export_official',
    'submit_correction',
    'view_correction_queue',
  ]),
  reviewer: Object.freeze([
    'read_directory',
    'export_official',
    'submit_correction',
    'view_correction_queue',
    'triage_review',
    'verify_for_update',
    'view_audit_trail',
  ]),
  editor: Object.freeze([
    'read_directory',
    'export_official',
    'submit_correction',
    'view_correction_queue',
    'triage_review',
    'verify_for_update',
    'view_audit_trail',
    'promote_official_update',
    'export_with_community',
  ]),
  maintainer: Object.freeze([
    'read_directory',
    'export_official',
    'submit_correction',
    'view_correction_queue',
    'triage_review',
    'verify_for_update',
    'view_audit_trail',
    'promote_official_update',
    'export_with_community',
    'archive_record',
  ]),
});

/**
 * Checks whether a role is allowed to perform an action. Unknown roles fail closed to public_viewer.
 */
export function canPerformRoleAction(role, action) {
  const effectiveRole = ROLE_PERMISSIONS[role] ? role : 'public_viewer';
  return ROLE_PERMISSIONS[effectiveRole].includes(action);
}

const REDACTION_RULES = [
  { flag: 'otp_or_token', regex: /\b(?:otp|token|password|pin)\s*[:=-]?\s*[a-z0-9_-]{4,}\b/gi, token: '[REDACTED_CREDENTIAL]' },
  { flag: 'email', regex: /\b[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}\b/gi, token: '[REDACTED_EMAIL]' },
  { flag: 'abha_or_health_id', regex: /\b\d{2}-\d{4}-\d{4}-\d{4}\b|\b(?:abha|uhid|mrn|opd|ipd)\s*(?:id|no|number|#)?\s*[:=-]?\s*[a-z0-9-]{4,}\b/gi, token: '[REDACTED_HEALTH_ID]' },
  { flag: 'aadhaar', regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, token: '[REDACTED_AADHAAR]' },
  { flag: 'pan', regex: /\b[A-Z]{5}\d{4}[A-Z]\b/g, token: '[REDACTED_PAN]' },
  { flag: 'phone', regex: /(?:\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b/g, token: '[REDACTED_PHONE]' },
  { flag: 'patient_name', regex: /\b(?:patient|mr\.?|mrs\.?|ms\.?|shri|smt\.?)\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+)?/g, token: '[REDACTED_PERSON]' },
  { flag: 'long_numeric_id', regex: /\b\d{9,}\b/g, token: '[REDACTED_ID]' },
];

const CLINICAL_TRIAGE_CUE_RE =
  /\b(?:chest pain|shortness of breath|fever for \d+|diagnose|my symptoms|lab report|prescription|positive for|blood pressure is \d+)\b/i;

/**
 * Redacts personal health information, patient identifiers, credentials, and personal contact
 * data from free-text submissions. Also flags clinical/triage cues so the submission can be
 * isolated for sensitive-disclosure review.
 */
export function redactHealthAndPiiText(rawText = '') {
  let sanitized = String(rawText || '');
  const flags = new Set();

  for (const rule of REDACTION_RULES) {
    rule.regex.lastIndex = 0;
    if (rule.regex.test(sanitized)) {
      flags.add(rule.flag);
      rule.regex.lastIndex = 0;
      sanitized = sanitized.replace(rule.regex, rule.token);
    }
  }

  const containsClinicalCue = CLINICAL_TRIAGE_CUE_RE.test(sanitized);
  if (containsClinicalCue) {
    flags.add('clinical_or_triage_cue');
  }

  return {
    sanitized: sanitized.trim(),
    redactionApplied: flags.size > 0,
    flags: Array.from(flags),
    containsClinicalCue,
  };
}

/**
 * Sanitizes a community correction submission, automatically isolating submissions containing
 * redacted PHI/PII or clinical cues in status `held_sensitive`.
 */
export function sanitizeCorrectionSubmission(input = {}, nowIso = new Date().toISOString()) {
  const titleCheck = redactHealthAndPiiText(input.title || '');
  const summaryCheck = redactHealthAndPiiText(input.summary || '');
  const allFlags = Array.from(new Set([...titleCheck.flags, ...summaryCheck.flags]));
  const redactionApplied = allFlags.length > 0;
  const rawUrl = String(input.referenceUrl || '').trim();
  const hasValidOfficialUrl = rawUrl ? isOfficialHttpsUrl(rawUrl) : false;

  const submissionId = input.id || `comm-${Date.now()}`;
  const status = redactionApplied ? 'held_sensitive' : 'submitted';

  const communityReport = {
    id: submissionId,
    title: titleCheck.sanitized || 'Untitled directory correction',
    summary: summaryCheck.sanitized,
    targetRecordId: String(input.targetRecordId || '').trim(),
    correctionType: input.correctionType || 'referral_route_change',
    referenceUrl: hasValidOfficialUrl ? rawUrl : '',
    submittedAt: nowIso,
    status,
    redactionApplied,
    redactionFlags: allFlags,
    isOfficialRecord: false,
    provenance: PROVENANCE_TYPES.COMMUNITY,
  };

  const reviewItem = {
    id: `rev-${submissionId}`,
    reviewType: redactionApplied ? 'sensitive_disclosure' : 'correction',
    targetRecordId: submissionId,
    relatedRecordIds: communityReport.targetRecordId ? [communityReport.targetRecordId] : [],
    status,
    severity: redactionApplied ? 'high' : 'normal',
    summary: redactionApplied
      ? `Auto-held due to redacted sensitive patterns (${allFlags.join(', ')}). Must remain isolated from official records.`
      : `Community correction queued for verification against official portal sources.`,
    createdAt: nowIso,
    updatedAt: nowIso,
    auditTrail: [
      {
        at: nowIso,
        role: redactionApplied ? 'system_guard' : 'public_viewer',
        action: redactionApplied ? 'auto_hold_sensitive' : 'submitted',
        note: redactionApplied
          ? `Redacted fields: ${allFlags.join(', ')}.`
          : hasValidOfficialUrl
            ? 'Official HTTPS reference link attached for reviewer check.'
            : 'No official HTTPS reference attached yet.',
      },
    ],
  };

  return {
    communityReport,
    reviewItem,
    urlRejected: Boolean(rawUrl) && !hasValidOfficialUrl,
    redactionApplied,
    flags: allFlags,
  };
}

const ALLOWED_REVIEW_TRANSITIONS = Object.freeze({
  mark_under_review: 'under_review',
  needs_official_source: 'needs_official_source',
  verify_for_update: 'verified_for_update',
  reject: 'rejected',
  hold_sensitive: 'held_sensitive',
});

/**
 * Transitions an editorial review item according to role permissions and appends an
 * immutable audit-trail entry.
 */
export function transitionReviewStatus(
  reviewItem,
  action,
  role,
  note = '',
  nowIso = new Date().toISOString(),
) {
  const requiredPerm = action === 'verify_for_update' ? 'verify_for_update' : 'triage_review';
  if (!canPerformRoleAction(role, requiredPerm)) {
    return { ok: false, error: `Role "${role}" lacks permission "${requiredPerm}".` };
  }
  const nextStatus = ALLOWED_REVIEW_TRANSITIONS[action];
  if (!nextStatus) {
    return { ok: false, error: `Unsupported review action "${action}".` };
  }
  const safeNote = redactHealthAndPiiText(note || `Transitioned via ${action}.`).sanitized;
  const updated = {
    ...reviewItem,
    status: nextStatus,
    updatedAt: nowIso,
    auditTrail: [
      ...(reviewItem.auditTrail || []),
      {
        at: nowIso,
        role,
        action,
        note: safeNote,
      },
    ],
  };
  return { ok: true, reviewItem: updated };
}

/**
 * Promotes a verified review item into a new official document version only when the caller
 * has editor/maintainer permission and supplies an official HTTPS source URL.
 */
export function promoteCorrectionToOfficialUpdate(
  existingDocuments,
  reviewItem,
  updatePayload,
  role,
  nowIso = new Date().toISOString(),
) {
  if (!canPerformRoleAction(role, 'promote_official_update')) {
    return {
      ok: false,
      error: `Role "${role}" lacks permission to promote official updates.`,
      documents: existingDocuments,
    };
  }
  if (!reviewItem || reviewItem.status !== 'verified_for_update') {
    return {
      ok: false,
      error: 'Review item must be in "verified_for_update" status before promotion.',
      documents: existingDocuments,
    };
  }
  if (!updatePayload?.sourceUrl || !isOfficialHttpsUrl(updatePayload.sourceUrl)) {
    return {
      ok: false,
      error: 'Official HTTPS (.gov.in / .nic.in) sourceUrl is mandatory for promotion.',
      documents: existingDocuments,
    };
  }

  const result = ingestSourceUpdate(existingDocuments, {
    ...updatePayload,
    provenance: PROVENANCE_TYPES.OFFICIAL,
  });
  if (result.status === 'rejected') {
    return { ok: false, error: result.reason, documents: existingDocuments };
  }

  const updatedReview = {
    ...reviewItem,
    status: 'promoted',
    updatedAt: nowIso,
    auditTrail: [
      ...(reviewItem.auditTrail || []),
      {
        at: nowIso,
        role,
        action: 'promote_official_update',
        note: `Promoted as v${result.record.version} (${result.record.sourceUrl}).`,
      },
    ],
  };

  return {
    ok: true,
    ingestStatus: result.status,
    documents: result.documents,
    record: result.record,
    reviewItem: updatedReview,
  };
}

/**
 * Neutralizes spreadsheet formula injection characters before quoting a CSV cell.
 */
export function sanitizeCsvCell(rawValue) {
  const str = String(rawValue ?? '').replace(/\r?\n/g, ' ');
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

export function buildSafeCsvExport(rows = [], columns = []) {
  const headerLine = columns.map((col) => sanitizeCsvCell(col.label)).join(',');
  const dataLines = rows.map((row) =>
    columns.map((col) => sanitizeCsvCell(row[col.key])).join(','),
  );
  return [headerLine, ...dataLines].join('\n');
}

/**
 * Builds a privacy-safe JSON export stripping all forbidden PHI/clinical/verdict keys
 * and excluding unverified community submissions unless explicitly permitted by editor/maintainer.
 */
export function buildSafeJsonExport(
  dataset,
  { includeCommunity = false, role = 'public_viewer' } = {},
) {
  const allowCommunity = includeCommunity && canPerformRoleAction(role, 'export_with_community');
  const cleanBase = stripForbiddenKeys({
    exportedAt: new Date().toISOString(),
    schemaVersion: dataset.schemaVersion,
    referenceDate: dataset.referenceDate,
    nonClinicalNotice:
      'Official process reference only. Not medical advice, triage, diagnosis, certification, or legal entitlement determination.',
    authorities: dataset.authorities || [],
    locations: dataset.locations || [],
    assets: dataset.assets || [],
    facilities: dataset.facilities || [],
    referralRoutes: dataset.referralRoutes || [],
    diagnosticServices: dataset.diagnosticServices || [],
    grievanceChannels: dataset.grievanceChannels || [],
    documents: dataset.documents || [],
    reportingPeriods: dataset.reportingPeriods || [],
    ...(allowCommunity ? { communityReports: dataset.communityReports || [] } : {}),
  });
  return JSON.stringify(cleanBase, null, 2);
}

export const RETENTION_POLICY = Object.freeze([
  {
    category: 'Official Published Documents & Version History',
    retention: 'Retained in archivedHistory indefinitely for public auditability; never overwritten.',
    storage: 'Directory catalog / read-only archive snapshots',
  },
  {
    category: 'Community Corrections (Verified / Public)',
    retention: 'Redacted summaries retained during triage and until superseded or resolved.',
    storage: 'Isolated community queue (never auto-merged into official records)',
  },
  {
    category: 'Held Sensitive Disclosures (held_sensitive)',
    retention: 'Redacted excerpt only; 7-working-day editorial review SLA, then purge or close without publishing.',
    storage: 'Restricted editorial queue (hidden from official exports)',
  },
  {
    category: 'Local Browser Workspace State',
    retention: 'Persisted locally in browser localStorage (no remote PHI transmission); user-clearable anytime.',
    storage: 'civic_district_health_referral_v1_* with in-memory fallback',
  },
]);
