/**
 * Privacy safeguards, PII redaction, editorial review queue state machine
 * (for conflicts, stale records, unavailable sources, and community submissions),
 * and safe CSV/JSON exports for Issue #5599.
 */

import {
  ALL_FORBIDDEN_KEYS,
  DATA_LAYERS,
  REVIEW_CATEGORIES,
  REVIEW_STATUSES,
  isSafeHttpUrl,
} from './schemas.js';

export const ROLES = Object.freeze({
  PUBLIC_VIEWER: 'public_viewer',
  CONTRIBUTOR: 'contributor',
  REVIEWER: 'reviewer',
  EDITOR: 'editor',
  MAINTAINER: 'maintainer',
});

export const ROLE_LABELS = Object.freeze({
  public_viewer: 'Public Viewer',
  contributor: 'Contributor',
  reviewer: 'Editorial Reviewer',
  editor: 'Editor',
  maintainer: 'Maintainer',
});

const ROLE_PERMISSION_MATRIX = Object.freeze({
  public_viewer: Object.freeze([
    'read_public_records',
    'inspect_provenance',
    'submit_community_note',
    'export_official_references',
  ]),
  contributor: Object.freeze([
    'read_public_records',
    'inspect_provenance',
    'submit_community_note',
    'export_official_references',
    'view_review_queue',
  ]),
  reviewer: Object.freeze([
    'read_public_records',
    'inspect_provenance',
    'submit_community_note',
    'export_official_references',
    'view_review_queue',
    'triage_review_item',
    'verify_review_item',
    'view_audit_log',
  ]),
  editor: Object.freeze([
    'read_public_records',
    'inspect_provenance',
    'submit_community_note',
    'export_official_references',
    'view_review_queue',
    'triage_review_item',
    'verify_review_item',
    'view_audit_log',
    'run_ingestion_batch',
    'resolve_review_item',
    'export_community_submissions',
  ]),
  maintainer: Object.freeze([
    'read_public_records',
    'inspect_provenance',
    'submit_community_note',
    'export_official_references',
    'view_review_queue',
    'triage_review_item',
    'verify_review_item',
    'view_audit_log',
    'run_ingestion_batch',
    'resolve_review_item',
    'export_community_submissions',
    'archive_record',
  ]),
});

const FORBIDDEN_KEY_SET = new Set(ALL_FORBIDDEN_KEYS.map((k) => k.toLowerCase()));

export function normalizeRole(role) {
  if (typeof role !== 'string') return ROLES.PUBLIC_VIEWER;
  const normalized = role.trim().toLowerCase();
  return Object.prototype.hasOwnProperty.call(ROLE_PERMISSION_MATRIX, normalized)
    ? normalized
    : ROLES.PUBLIC_VIEWER;
}

export function getRoleCapabilities(role) {
  return [...ROLE_PERMISSION_MATRIX[normalizeRole(role)]];
}

export function hasPermission(role, permission) {
  return ROLE_PERMISSION_MATRIX[normalizeRole(role)].includes(permission);
}

export const ALLOWED_REVIEW_TRANSITIONS = Object.freeze({
  queued: Object.freeze([
    'under_review',
    'needs_official_source',
    'held_sensitive',
    'conflict_unresolved',
    'rejected',
  ]),
  under_review: Object.freeze([
    'needs_official_source',
    'held_sensitive',
    'conflict_unresolved',
    'verified_for_update',
    'rejected',
  ]),
  needs_official_source: Object.freeze([
    'under_review',
    'verified_for_update',
    'rejected',
  ]),
  held_sensitive: Object.freeze(['under_review', 'rejected']),
  conflict_unresolved: Object.freeze(['under_review', 'verified_for_update', 'rejected']),
  verified_for_update: Object.freeze(['resolved_applied', 'under_review']),
  resolved_applied: Object.freeze([]),
  rejected: Object.freeze([]),
});

const TARGET_STATUS_PERMISSION = Object.freeze({
  under_review: 'triage_review_item',
  needs_official_source: 'triage_review_item',
  held_sensitive: 'triage_review_item',
  conflict_unresolved: 'triage_review_item',
  rejected: 'triage_review_item',
  verified_for_update: 'verify_review_item',
  resolved_applied: 'resolve_review_item',
});

export function canTransitionReview(role, currentStatus, nextStatus) {
  if (!REVIEW_STATUSES.includes(nextStatus)) return false;
  const allowed = ALLOWED_REVIEW_TRANSITIONS[currentStatus] || [];
  if (!allowed.includes(nextStatus)) return false;
  const neededPerm = TARGET_STATUS_PERMISSION[nextStatus];
  return neededPerm ? hasPermission(role, neededPerm) : false;
}

const REDACTION_PATTERNS = Object.freeze([
  {
    name: 'email',
    regex: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
    replacement: '[REDACTED_EMAIL]',
  },
  {
    name: 'aadhaar_spaced',
    regex: /\b\d{4}[\s-]\d{4}[\s-]\d{4}\b/g,
    replacement: '[REDACTED_AADHAAR]',
  },
  {
    name: 'aadhaar_compact',
    regex: /\b\d{12}\b/g,
    replacement: '[REDACTED_AADHAAR]',
  },
  {
    name: 'pan',
    regex: /\b[A-Z]{5}\d{4}[A-Z]\b/g,
    replacement: '[REDACTED_PAN]',
  },
  {
    name: 'ifsc',
    regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/g,
    replacement: '[REDACTED_IFSC]',
  },
  {
    name: 'upi_id',
    regex: /\b[a-z0-9._-]{2,}@(?:upi|okicici|okaxis|okhdfcbank|oksbi|ybl|paytm|ibl)\b/gi,
    replacement: '[REDACTED_UPI]',
  },
  {
    name: 'phone',
    regex: /(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b/g,
    replacement: '[REDACTED_PHONE]',
  },
  {
    name: 'labeled_person',
    regex: /\b(engineer|inspector|contractor\s*rep|complainant|resident|officer|witness|applicant|je|ae|ee)\s*[:=-]\s*[A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2}/gi,
    replacement: '$1: [REDACTED_NAME]',
  },
  {
    name: 'honorific_name',
    regex: /\b(?:Mr\.|Mrs\.|Ms\.|Shri|Smt\.|Dr\.)\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2}\b/g,
    replacement: '[REDACTED_NAME]',
  },
  {
    name: 'bearer_token',
    regex: /\b(Bearer\s+[A-Za-z0-9._-]+|sk_[A-Za-z0-9]{10,})\b/g,
    replacement: '[REDACTED_TOKEN]',
  },
  {
    name: 'long_numeric_id',
    regex: /\b\d{10,}\b/g,
    replacement: '[REDACTED_ID]',
  },
]);

export function redactSensitiveText(input) {
  if (typeof input !== 'string') return { text: '', redactions: [] };
  let text = input;
  const redactions = [];
  REDACTION_PATTERNS.forEach(({ name, regex, replacement }) => {
    const matches = text.match(regex);
    if (matches && matches.length > 0) {
      redactions.push({ type: name, count: matches.length });
      text = text.replace(regex, replacement);
    }
  });
  return { text, redactions };
}

export function stripForbiddenKeys(value) {
  if (Array.isArray(value)) return value.map(stripForbiddenKeys);
  if (!value || typeof value !== 'object') return value;
  const cleaned = {};
  Object.keys(value).forEach((key) => {
    if (FORBIDDEN_KEY_SET.has(key.toLowerCase())) return;
    cleaned[key] = stripForbiddenKeys(value[key]);
  });
  return cleaned;
}

const OUT_OF_SCOPE_PHRASES = [
  /official\s+endorsement/i,
  /automatic\s+government\s+submission/i,
  /legal\s+determination/i,
  /proof\s+of\s+irregularity/i,
];

/**
 * Validates and sanitizes a citizen/community observation or correction request.
 * Kept strictly in `dataLayer: 'community'` with `verifiedOfficial: false`.
 */
export function sanitizeCommunitySubmission(rawForm = {}, timestamp = new Date().toISOString()) {
  const errors = [];
  const targetWorkOrderId = String(rawForm.targetWorkOrderId || '').trim();
  const category = REVIEW_CATEGORIES.includes(rawForm.category)
    ? rawForm.category
    : 'community_correction';
  const wardOrCorridor = String(rawForm.wardOrCorridor || '').trim();
  const summaryRaw = String(rawForm.summary || '').trim();
  const detailsRaw = String(rawForm.details || '').trim();
  const referenceUrl = String(rawForm.referenceUrl || '').trim();

  if (!targetWorkOrderId) errors.push('Please select a target public work order.');
  if (summaryRaw.length < 10) errors.push('Summary must be at least 10 characters.');
  if (referenceUrl && !isSafeHttpUrl(referenceUrl)) {
    errors.push('Reference URL must start with https:// or http://.');
  }

  const combined = `${summaryRaw} ${detailsRaw}`;
  if (OUT_OF_SCOPE_PHRASES.some((pattern) => pattern.test(combined))) {
    errors.push(
      'Submissions cannot request official endorsements, automatic government filings, or legal irregularity verdicts.'
    );
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  const wardClean = redactSensitiveText(wardOrCorridor);
  const summaryClean = redactSensitiveText(summaryRaw);
  const detailsClean = redactSensitiveText(detailsRaw);
  const redactionsApplied = [
    ...wardClean.redactions,
    ...summaryClean.redactions,
    ...detailsClean.redactions,
  ];
  const hadSensitiveRedactions = redactionsApplied.length > 0;
  const idSeed = `${targetWorkOrderId}-${timestamp}-${summaryClean.text.slice(0, 12)}`
    .replace(/[^a-zA-Z0-9]/g, '')
    .toLowerCase()
    .slice(0, 20);

  const submission = {
    id: `comm-${idSeed || 'note'}`,
    dataLayer: DATA_LAYERS.COMMUNITY,
    isOfficialFact: false,
    verifiedOfficial: false,
    targetWorkOrderId,
    category: hadSensitiveRedactions ? 'sensitive_redaction_hold' : category,
    wardOrCorridor: wardClean.text,
    summary: summaryClean.text,
    details: detailsClean.text,
    referenceUrl: referenceUrl || '',
    submittedAt: timestamp,
    redactionsApplied,
    status: hadSensitiveRedactions ? 'held_sensitive' : 'queued',
  };

  const reviewItem = createReviewItem({
    id: `rev-${submission.id}`,
    category: submission.category,
    workOrderId: targetWorkOrderId,
    targetRecordId: submission.id,
    summary: submission.summary,
    details: submission.details,
    status: submission.status,
    createdAt: timestamp,
    sourceDataLayer: DATA_LAYERS.COMMUNITY,
  });

  return { ok: true, submission, reviewItem, errors: [] };
}

export function createReviewItem({
  id,
  category = 'conflict',
  workOrderId = '',
  targetRecordId = '',
  summary = '',
  details = '',
  status = 'queued',
  createdAt = new Date().toISOString(),
  sourceDataLayer = DATA_LAYERS.DERIVED,
} = {}) {
  const safeCategory = REVIEW_CATEGORIES.includes(category) ? category : 'conflict';
  const safeStatus = REVIEW_STATUSES.includes(status) ? status : 'queued';
  return {
    id: id || `rev-${Date.now()}`,
    category: safeCategory,
    workOrderId,
    targetRecordId,
    summary: redactSensitiveText(summary).text,
    details: redactSensitiveText(details).text,
    status: safeStatus,
    sourceDataLayer,
    createdAt,
    updatedAt: createdAt,
    auditTrail: [
      {
        at: createdAt,
        actorRole: 'system_monitor',
        previousStatus: null,
        nextStatus: safeStatus,
        note: `Review item created (${safeCategory}).`,
      },
    ],
  };
}

export function transitionReviewItem(
  item,
  { role, nextStatus, note = '', timestamp = new Date().toISOString() }
) {
  const safeRole = normalizeRole(role);
  if (!item || !canTransitionReview(safeRole, item.status, nextStatus)) {
    return {
      ok: false,
      error: `Role "${ROLE_LABELS[safeRole]}" cannot transition from "${item?.status}" to "${nextStatus}".`,
    };
  }
  const cleanNote = redactSensitiveText(note || `Transitioned to ${nextStatus}`).text;
  const updated = {
    ...item,
    status: nextStatus,
    updatedAt: timestamp,
    auditTrail: [
      ...(item.auditTrail || []),
      {
        at: timestamp,
        actorRole: safeRole,
        previousStatus: item.status,
        nextStatus,
        note: cleanNote,
      },
    ],
  };
  return { ok: true, item: updated };
}

export function createAuditEntry({
  actorRole,
  action,
  targetId,
  previousStatus = null,
  nextStatus = null,
  note = '',
  timestamp = new Date().toISOString(),
}) {
  const safeRole = normalizeRole(actorRole);
  const cleanNote = redactSensitiveText(note).text;
  return {
    id: `aud-${String(timestamp).replace(/[^0-9]/g, '').slice(0, 14)}-${action}`,
    timestamp,
    actorRole: safeRole,
    action,
    targetId,
    previousStatus,
    nextStatus,
    note: cleanNote,
  };
}

export function neutralizeCsvCell(value) {
  const str = value === null || value === undefined ? '' : String(value);
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function exportWorkOrdersToCsv(nodes = []) {
  const headers = [
    'work_order_id',
    'work_order_number',
    'title',
    'authority_name',
    'jurisdiction_key',
    'work_order_status',
    'cc_status_official',
    'dlp_status_contract_fact',
    'dlp_duration_months',
    'derived_dlp_end_date',
    'handover_status',
    'source_health',
    'last_verified_date',
    'official_source_url',
  ];
  const rows = [headers.join(',')];

  nodes.forEach((node) => {
    const wo = node.workOrder;
    const dlp = node.defectLiabilityClauses?.[0] || null;
    rows.push(
      [
        wo.id,
        wo.workOrderNumber,
        wo.title,
        node.authority?.name || '',
        node.jurisdiction?.jurisdictionKey || '',
        wo.workOrderStatus,
        wo.completionCertificateStatus,
        wo.dlpStatusContractFact,
        dlp?.dlpDurationMonths ?? 'not_disclosed',
        node.derivedTimeline?.computedDlpEndDate || 'not_computed',
        wo.handoverStatus,
        node.health?.status || '',
        wo.provenance?.lastVerifiedDate || '',
        wo.provenance?.sourceUrl || '',
      ]
        .map(neutralizeCsvCell)
        .join(',')
    );
  });

  return rows.join('\n');
}

export function buildSafeExportPayload({
  records = [],
  communitySubmissions = [],
  reviewQueue = [],
  includeCommunitySubmissions = false,
  role = ROLES.PUBLIC_VIEWER,
  exportedAt = new Date().toISOString(),
}) {
  const allowCommunity =
    includeCommunitySubmissions && hasPermission(role, 'export_community_submissions');

  const officialRecords = stripForbiddenKeys(
    records.filter((r) => r.dataLayer === DATA_LAYERS.OFFICIAL)
  );
  const derivedAnalyses = stripForbiddenKeys(
    records.filter((r) => r.dataLayer === DATA_LAYERS.DERIVED)
  );

  const payload = {
    schemaVersion: records[0]?.schemaVersion || '1.0.0',
    exportedAt,
    nonEndorsementNotice:
      'Exploratory civic reference export only. No legal determination, irregularity verdict, or official government endorsement is implied.',
    officialRecords,
    derivedAnalyses,
    editorialReviewSummary: reviewQueue.map((item) => ({
      id: item.id,
      category: item.category,
      workOrderId: item.workOrderId,
      status: item.status,
      updatedAt: item.updatedAt,
    })),
  };

  if (allowCommunity) {
    payload.communitySubmissions = stripForbiddenKeys(communitySubmissions);
  }

  return payload;
}
