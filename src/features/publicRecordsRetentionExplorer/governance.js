/**
 * Privacy-by-default PII protection, official/derived/community layer isolation,
 * editorial review queues for conflicts and stale data, and safe exports (#5597).
 */

import {
  ALL_FORBIDDEN_KEYS,
  DATA_LAYERS,
  REVIEW_ISSUE_TYPES,
  REVIEW_STATUSES,
  findForbiddenOutOfScopePhrases,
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
  contributor: 'Research Contributor',
  reviewer: 'Editorial Reviewer',
  editor: 'Records Editor',
  maintainer: 'Schema Maintainer',
});

const ROLE_PERMISSION_MATRIX = Object.freeze({
  public_viewer: Object.freeze([
    'read_official_schedules',
    'inspect_provenance',
    'submit_community_note',
    'export_official_records',
  ]),
  contributor: Object.freeze([
    'read_official_schedules',
    'inspect_provenance',
    'submit_community_note',
    'export_official_records',
    'view_editorial_queue',
  ]),
  reviewer: Object.freeze([
    'read_official_schedules',
    'inspect_provenance',
    'submit_community_note',
    'export_official_records',
    'view_editorial_queue',
    'triage_review',
    'verify_review',
    'view_audit_log',
  ]),
  editor: Object.freeze([
    'read_official_schedules',
    'inspect_provenance',
    'submit_community_note',
    'export_official_records',
    'view_editorial_queue',
    'triage_review',
    'verify_review',
    'view_audit_log',
    'run_ingestion_adapter',
    'export_community_submissions',
  ]),
  maintainer: Object.freeze([
    'read_official_schedules',
    'inspect_provenance',
    'submit_community_note',
    'export_official_records',
    'view_editorial_queue',
    'triage_review',
    'verify_review',
    'view_audit_log',
    'run_ingestion_adapter',
    'export_community_submissions',
    'resolve_conflict',
  ]),
});

export const ALLOWED_REVIEW_TRANSITIONS = Object.freeze({
  queued: Object.freeze([
    'under_review',
    'needs_evidence',
    'escalated_conflict',
    'referred_to_authority',
    'rejected',
  ]),
  under_review: Object.freeze([
    'needs_evidence',
    'escalated_conflict',
    'referred_to_authority',
    'verified_for_update',
    'rejected',
    'resolved',
  ]),
  needs_evidence: Object.freeze([
    'under_review',
    'referred_to_authority',
    'rejected',
    'resolved',
  ]),
  escalated_conflict: Object.freeze([
    'under_review',
    'referred_to_authority',
    'verified_for_update',
    'resolved',
  ]),
  referred_to_authority: Object.freeze([
    'under_review',
    'verified_for_update',
    'resolved',
    'rejected',
  ]),
  verified_for_update: Object.freeze(['resolved', 'escalated_conflict']),
  resolved: Object.freeze([]),
  rejected: Object.freeze([]),
});

export const RETENTION_AND_PRIVACY_POLICY = Object.freeze([
  Object.freeze({
    category: 'Official retention schedules, authority orders & archival rules',
    retentionRule: 'Permanent versioned reference archive with immutable versionHistory[]',
    privacyNote: 'Contains institutional record-class metadata only; zero personal citizen identifiers.',
  }),
  Object.freeze({
    category: 'Destruction notices (proposed vs completed)',
    retentionRule: 'Retained permanently as transparency & accountability provenance',
    privacyNote: 'Tracks batch periods, file class codes, and supervising officer roles — never individual citizen names.',
  }),
  Object.freeze({
    category: 'Community submissions & editorial queue actions (local browser sandbox)',
    retentionRule: 'Stored locally until user clears sandbox state (90-day local review recommended)',
    privacyNote: 'Live PII scrubber strips Aadhaar, PAN, passport, voter ID, email, phone, bank/UPI, and labeled personal names before saving.',
  }),
  Object.freeze({
    category: 'Restricted personal record classes (e.g., MLC/hospital/student registers)',
    retentionRule: 'Governed by linked official schedule only',
    privacyNote: 'Marked restricted_personal; explorer shows retention/disposal schedule metadata without exposing underlying case records.',
  }),
]);

export const SECURITY_SAFEGUARDS = Object.freeze([
  'Read-only static client workspace: zero automatic government submissions or remote tracking.',
  'React escaped text rendering only (zero dangerouslySetInnerHTML, innerHTML, eval, or document.write).',
  'HTTPS government domain validation (.gov.in / .nic.in / .gov / .nic) for official sources.',
  'Default PII scrubber masks Aadhaar, PAN, passport, voter ID, email, phone, IFSC, UPI, bank accounts, and labeled citizen/patient/applicant names.',
  'Formula-injection-safe CSV export escapes leading =, +, -, @, tab, and CR characters.',
  'Strict dataLayer isolation: community submissions never mutate official retention schedules.',
]);

const FORBIDDEN_KEY_SET = new Set(ALL_FORBIDDEN_KEYS.map((key) => key.toLowerCase()));

const PII_RULES = Object.freeze([
  {
    key: 'aadhaar',
    label: 'Aadhaar',
    regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g,
    replacement: '[REDACTED-AADHAAR]',
  },
  {
    key: 'pan',
    label: 'PAN',
    regex: /\b[A-Z]{5}\d{4}[A-Z]\b/gi,
    replacement: '[REDACTED-PAN]',
  },
  {
    key: 'email',
    label: 'Email',
    regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/gi,
    replacement: '[REDACTED-EMAIL]',
  },
  {
    key: 'phone',
    label: 'Phone',
    regex: /(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b/g,
    replacement: '[REDACTED-PHONE]',
  },
  {
    key: 'ifsc',
    label: 'IFSC',
    regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/gi,
    replacement: '[REDACTED-IFSC]',
  },
  {
    key: 'upi',
    label: 'UPI ID',
    regex: /\b[a-zA-Z0-9._-]{2,}@(?:upi|ybl|oksbi|okhdfcbank|okicici|paytm|ibl)\b/gi,
    replacement: '[REDACTED-UPI]',
  },
  {
    key: 'bank_account',
    label: 'Bank Account',
    regex: /\b(?:a\/c|acct|account)[\s:#-]*(?:no\.?[\s:#-]*)?\d{9,18}\b/gi,
    replacement: '[REDACTED-ACCOUNT]',
  },
  {
    key: 'personal_id',
    label: 'Personal Document ID',
    regex: /\b(?:passport|epic|voter|dl|abha|rti[\s-]*applicant|patient|case[\s-]*party)[\s:#-]*(?:no\.?|id|#)?\s*[:=-]?\s*[A-Z0-9/-]{5,20}\b/gi,
    replacement: '[REDACTED-ID]',
  },
  {
    key: 'labeled_person',
    label: 'Labeled Personal Name',
    regex: /\b(applicant|patient|petitioner|taxpayer|complainant|citizen|student|employee)\s*[:=-]\s*[A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2}/gi,
    replacement: '$1: [REDACTED-NAME]',
  },
  {
    key: 'honorific_name',
    label: 'Honorific Name',
    regex: /\b(?:Mr\.|Mrs\.|Ms\.|Shri|Smt\.|Dr\.)\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2}\b/g,
    replacement: '[REDACTED-NAME]',
  },
]);

/**
 * Unknown roles fail closed to public_viewer.
 */
export function normalizeRole(role) {
  if (typeof role !== 'string') return ROLES.PUBLIC_VIEWER;
  const cleaned = role.trim().toLowerCase();
  return Object.prototype.hasOwnProperty.call(ROLE_PERMISSION_MATRIX, cleaned)
    ? cleaned
    : ROLES.PUBLIC_VIEWER;
}

export function hasPermission(role, permission) {
  const safeRole = normalizeRole(role);
  return ROLE_PERMISSION_MATRIX[safeRole].includes(permission);
}

/**
 * Scrub sensitive personal identifiers from text before display or storage.
 */
export function redactSensitiveText(rawText) {
  if (typeof rawText !== 'string') {
    return { sanitized: '', redactions: [], hadSensitiveData: false };
  }
  let sanitized = rawText;
  const redactions = [];

  PII_RULES.forEach((rule) => {
    const matches = sanitized.match(rule.regex);
    if (matches && matches.length > 0) {
      redactions.push({ type: rule.key, label: rule.label, count: matches.length });
      sanitized = sanitized.replace(rule.regex, rule.replacement);
    }
  });

  return {
    sanitized,
    redactions,
    hadSensitiveData: redactions.length > 0,
  };
}

/**
 * Recursively strip forbidden PII and out-of-scope keys from arbitrary objects.
 */
export function stripForbiddenKeysDeep(value) {
  if (Array.isArray(value)) {
    return value.map((item) => stripForbiddenKeysDeep(item));
  }
  if (!value || typeof value !== 'object') return value;
  const cleaned = {};
  Object.entries(value).forEach(([key, val]) => {
    if (FORBIDDEN_KEY_SET.has(key.toLowerCase())) return;
    cleaned[key] = stripForbiddenKeysDeep(val);
  });
  return cleaned;
}

/**
 * Create a strictly isolated community submission (never mutates official schedules).
 */
export function createCommunitySubmission({
  recordClassId = '',
  jurisdictionId = '',
  category = 'missing_schedule_tip',
  summary = '',
  sourceReferenceUrl = '',
  timestamp = new Date().toISOString(),
}) {
  const trimmed = typeof summary === 'string' ? summary.trim() : '';
  if (trimmed.length < 10) {
    return { ok: false, error: 'Submission note must be at least 10 characters.' };
  }
  if (findForbiddenOutOfScopePhrases(trimmed).length > 0) {
    return {
      ok: false,
      error:
        'Submissions cannot claim legal determinations, automatic government filings, or official endorsement.',
    };
  }
  const cleanUrl = typeof sourceReferenceUrl === 'string' ? sourceReferenceUrl.trim() : '';
  if (cleanUrl && !isSafeHttpUrl(cleanUrl)) {
    return { ok: false, error: 'Reference URL must start with https:// or http://.' };
  }

  const { sanitized, redactions, hadSensitiveData } = redactSensitiveText(trimmed);

  const submission = {
    id: `comm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    dataLayer: DATA_LAYERS.COMMUNITY,
    isOfficialSource: false,
    verifiedOfficial: false,
    recordClassId: recordClassId || null,
    jurisdictionId: jurisdictionId || null,
    category,
    summary: sanitized,
    sourceReferenceUrl: cleanUrl || null,
    submittedAt: timestamp,
    hadSensitiveData,
    redactions,
    triageStatus: hadSensitiveData ? 'queued_sensitive_hold' : 'queued',
  };

  return { ok: true, submission };
}

/**
 * Create an editorial review queue item for conflicts, stale records,
 * missing schedules, or sensitive intake holds.
 */
export function createEditorialReviewItem({
  targetRecordId,
  issueType = 'stale_verification',
  jurisdictionId = '',
  summary = '',
  timestamp = new Date().toISOString(),
}) {
  if (!targetRecordId || !String(targetRecordId).trim()) {
    return { ok: false, error: 'targetRecordId is required.' };
  }
  const safeIssueType = REVIEW_ISSUE_TYPES.includes(issueType)
    ? issueType
    : 'stale_verification';
  const { sanitized, hadSensitiveData } = redactSensitiveText(summary);
  if (!sanitized || sanitized.trim().length < 8) {
    return { ok: false, error: 'Review summary must be at least 8 characters.' };
  }

  return {
    ok: true,
    reviewItem: {
      id: `rev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      targetRecordId: String(targetRecordId).trim(),
      issueType: safeIssueType,
      jurisdictionId: jurisdictionId || null,
      status: safeIssueType === 'schedule_conflict' ? 'escalated_conflict' : 'queued',
      summary: sanitized.trim(),
      hadSensitiveData,
      createdAt: timestamp,
      updatedAt: timestamp,
      auditTrail: [
        {
          at: timestamp,
          from: null,
          to: safeIssueType === 'schedule_conflict' ? 'escalated_conflict' : 'queued',
          actor: 'editorial_intake',
          note: 'Queued for editorial verification against official primary source.',
        },
      ],
    },
  };
}

/**
 * Transition an editorial review queue item strictly according to ALLOWED_REVIEW_TRANSITIONS.
 */
export function transitionEditorialReview(
  reviewItem,
  nextStatus,
  {
    role = ROLES.REVIEWER,
    actor = 'editorial_reviewer',
    note = '',
    timestamp = new Date().toISOString(),
  } = {}
) {
  if (!reviewItem || typeof reviewItem !== 'object') {
    return { ok: false, error: 'Review record is required.' };
  }
  if (!REVIEW_STATUSES.includes(nextStatus)) {
    return { ok: false, error: `Unknown review status: ${nextStatus}.` };
  }
  const neededPermission = nextStatus === 'resolved' ? 'resolve_conflict' : 'triage_review';
  if (!hasPermission(role, neededPermission) && !hasPermission(role, 'verify_review')) {
    return { ok: false, error: `Role "${normalizeRole(role)}" lacks permission for "${nextStatus}".` };
  }
  if (nextStatus === 'resolved' && !hasPermission(role, 'resolve_conflict')) {
    return { ok: false, error: 'Only Schema Maintainer role can mark items resolved.' };
  }

  const allowed = ALLOWED_REVIEW_TRANSITIONS[reviewItem.status] || [];
  if (!allowed.includes(nextStatus)) {
    return {
      ok: false,
      error: `Transition "${reviewItem.status}" -> "${nextStatus}" is not allowed.`,
    };
  }

  const { sanitized: cleanNote } = redactSensitiveText(note || '');
  return {
    ok: true,
    reviewItem: {
      ...reviewItem,
      status: nextStatus,
      updatedAt: timestamp,
      auditTrail: [
        ...(Array.isArray(reviewItem.auditTrail) ? reviewItem.auditTrail : []),
        {
          at: timestamp,
          from: reviewItem.status,
          to: nextStatus,
          actor: `${actor} (${normalizeRole(role)})`,
          note: cleanNote || `Moved to ${nextStatus}.`,
        },
      ],
    },
  };
}

function escapeCsvCell(value) {
  const str = String(value ?? '');
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

export function exportSchedulesCsv(chains = []) {
  const headers = [
    'recordClassId',
    'recordClassTitle',
    'department',
    'jurisdictionKey',
    'scheduleStatus',
    'retentionYears',
    'disposalAction',
    'disposalStageSummary',
    'authorityOrderNumber',
    'sourceHealth',
    'officialSourceUrl',
    'lastVerifiedDate',
    'dataLayer',
  ];

  const rows = chains.map((chain) => [
    chain.recordClass.id,
    chain.recordClass.title,
    chain.recordClass.department,
    chain.jurisdiction?.jurisdictionKey || 'unknown',
    chain.recordClass.scheduleStatus,
    chain.schedule?.retentionYears ?? 'unknown',
    chain.schedule?.disposalAction || 'unknown',
    chain.disposalSummaryLabel,
    chain.authorityOrders.map((o) => o.orderNumber).join('; ') || 'unknown',
    chain.health.status,
    chain.primarySourceUrl || '',
    chain.lastVerifiedDate || '',
    chain.recordClass.dataLayer,
  ]);

  return [headers, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\n');
}

export function exportExplorerJson(
  { chains = [], editorialReviews = [], communitySubmissions = [] },
  { includeCommunitySubmissions = false, role = ROLES.PUBLIC_VIEWER } = {}
) {
  const canIncludeCommunity =
    Boolean(includeCommunitySubmissions) && hasPermission(role, 'export_community_submissions');

  const payload = {
    exportedAt: new Date().toISOString(),
    disclaimer:
      'Informational transparency extract only. Not a legal determination, government filing, or official endorsement.',
    officialRecords: chains.map((chain) => ({
      recordClassId: chain.recordClass.id,
      title: chain.recordClass.title,
      department: chain.recordClass.department,
      jurisdictionKey: chain.jurisdiction?.jurisdictionKey || null,
      scheduleStatus: chain.recordClass.scheduleStatus,
      retentionYears: chain.schedule?.retentionYears ?? null,
      disposalAction: chain.schedule?.disposalAction || 'unknown',
      proposedNotices: chain.proposedNotices.map((n) => n.noticeNumber),
      completedNotices: chain.completedNotices.map((n) => n.noticeNumber),
      authorityOrders: chain.authorityOrders.map((o) => o.orderNumber),
      archivalTransferRule: chain.archivalRule?.title || null,
      sourceUrl: chain.primarySourceUrl || null,
      lastVerifiedDate: chain.lastVerifiedDate || null,
      healthStatus: chain.health.status,
      dataLayer: chain.recordClass.dataLayer,
    })),
    derivedSignals: chains.map((chain) => ({
      dataLayer: DATA_LAYERS.DERIVED,
      isOfficialSource: false,
      recordClassId: chain.recordClass.id,
      disposalSummaryLabel: chain.disposalSummaryLabel,
      hasConflict: chain.conflicts.length > 0,
      healthStatus: chain.health.status,
    })),
    editorialReviewsCount: editorialReviews.length,
    ...(canIncludeCommunity
      ? {
          communitySubmissions: communitySubmissions.map((sub) => ({
            ...sub,
            verifiedOfficial: false,
          })),
        }
      : {
          communitySubmissionsExcludedNote:
            'Unverified community submissions excluded by default; requires Editor/Maintainer export opt-in.',
        }),
  };

  return JSON.stringify(stripForbiddenKeysDeep(payload), null, 2);
}

export function exportProvenanceBriefText(chain) {
  if (!chain) return '';
  const lines = [
    `Record Class: ${chain.recordClass.title} (${chain.recordClass.id})`,
    `Department: ${chain.recordClass.department}`,
    `Jurisdiction: ${chain.jurisdiction?.name || 'Unknown'} (${chain.jurisdiction?.jurisdictionKey || 'n/a'})`,
    `Schedule Status: ${chain.recordClass.scheduleStatus.toUpperCase()}`,
    `Retention Rule: ${
      chain.schedule?.scheduleStatus === 'known'
        ? `${chain.schedule.retentionYears} (${chain.schedule.retentionTrigger})`
        : 'Unknown — no official retention schedule linked'
    }`,
    `Authority Orders: ${
      chain.authorityOrders.map((o) => `${o.orderNumber} (eff. ${o.effectiveFrom})`).join('; ') ||
      'None linked'
    }`,
    `Archival Transfer Rule: ${chain.archivalRule?.title || 'None / Not disclosed'}`,
    `Proposed Destruction Notices: ${chain.proposedNotices.length}`,
    `Completed Disposal Notices: ${chain.completedNotices.length}`,
    `Source URL: ${chain.primarySourceUrl || 'Unavailable'}`,
    `Last Verified Date: ${chain.lastVerifiedDate || 'Unknown'}`,
    `Source Health: ${chain.health.status}`,
    '',
    'Disclaimer: Informational transparency summary only. No legal determination, government filing, or official endorsement.',
  ];
  return lines.join('\n');
}
