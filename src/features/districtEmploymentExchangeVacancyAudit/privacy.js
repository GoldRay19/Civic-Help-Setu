/**
 * @file privacy.js
 * @description Privacy-by-design safeguards, RBAC editorial boundary previews,
 * guarded editorial workflow transitions, and safe evidence bundle exporters for
 * the Public District Employment Exchange Vacancy Notice & Employer Response Audit
 * Trail (#5617).
 *
 * Reuses repository-standard minimization & content-safety helpers:
 * - src/utils/dataMinimization.js (minimizeForExternal, stripUrlForSharing)
 * - src/utils/safeContent.js (sanitizePlainText, safeHttpUrl)
 */

import { minimizeForExternal, stripUrlForSharing } from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';
import {
  CURRENT_SCHEMA_VERSION,
  DATA_LAYERS,
  FORBIDDEN_PERSONAL_AND_SCOPE_KEYS,
  isApprovedOfficialUrl,
  isValidDateOrTimestamp,
} from './schemas.js';

export const ROLES = Object.freeze([
  'public_viewer',
  'contributor',
  'reviewer',
  'editor',
  'maintainer',
]);

export const ROLE_LABELS = Object.freeze({
  public_viewer: 'Public Viewer (Read-Only)',
  contributor: 'Contributor (Submit Observations)',
  reviewer: 'Editorial Reviewer (Triage & Hold)',
  editor: 'Editor (Ingest & Supersede)',
  maintainer: 'Maintainer (Full Preview Controls)',
});

export const ROLE_PERMISSIONS = Object.freeze({
  public_viewer: Object.freeze([
    'view_timelines',
    'compare_versions',
    'export_official_bundle',
    'submit_observation',
  ]),
  contributor: Object.freeze([
    'view_timelines',
    'compare_versions',
    'export_official_bundle',
    'submit_observation',
    'view_editorial_queue',
  ]),
  reviewer: Object.freeze([
    'view_timelines',
    'compare_versions',
    'export_official_bundle',
    'submit_observation',
    'view_editorial_queue',
    'triage_editorial',
    'escalate_conflict',
    'hold_legal_ambiguity',
    'view_audit_log',
    'export_community_observations',
  ]),
  editor: Object.freeze([
    'view_timelines',
    'compare_versions',
    'export_official_bundle',
    'submit_observation',
    'view_editorial_queue',
    'triage_editorial',
    'escalate_conflict',
    'hold_legal_ambiguity',
    'view_audit_log',
    'export_community_observations',
    'ingest_records',
    'supersede_versions',
  ]),
  maintainer: Object.freeze([
    'view_timelines',
    'compare_versions',
    'export_official_bundle',
    'submit_observation',
    'view_editorial_queue',
    'triage_editorial',
    'escalate_conflict',
    'hold_legal_ambiguity',
    'view_audit_log',
    'export_community_observations',
    'ingest_records',
    'supersede_versions',
    'archive_records',
  ]),
});

/**
 * Unknown roles fail closed to public_viewer.
 * Production note: enforce authorization server-side using verified identity claims.
 */
export function resolveEffectiveRole(role) {
  return ROLES.includes(role) ? role : 'public_viewer';
}

export function canPerform(role, action) {
  const effectiveRole = resolveEffectiveRole(role);
  return ROLE_PERMISSIONS[effectiveRole].includes(action);
}

export const EDITORIAL_CATEGORIES = Object.freeze([
  'conflict_report',
  'sensitive_content',
  'legal_ambiguity',
  'stale_notice',
  'missing_official_source',
  'employer_response_mismatch',
]);

export const EDITORIAL_CATEGORY_LABELS = Object.freeze({
  conflict_report: 'Conflicting Disclosures',
  sensitive_content: 'Sensitive / Personal Content',
  legal_ambiguity: 'Legal / Eligibility Ambiguity',
  stale_notice: 'Stale or Expired Notice',
  missing_official_source: 'Missing Official Source',
  employer_response_mismatch: 'Employer Response Mismatch',
});

export const EDITORIAL_TRANSITIONS = Object.freeze({
  pending_review: Object.freeze([
    'under_review',
    'needs_official_source',
    'conflict_escalated',
    'legal_ambiguity_hold',
    'redacted_and_archived',
    'rejected',
  ]),
  under_review: Object.freeze([
    'needs_official_source',
    'conflict_escalated',
    'legal_ambiguity_hold',
    'redacted_and_archived',
    'rejected',
    'resolved_by_corrigendum',
  ]),
  needs_official_source: Object.freeze([
    'under_review',
    'resolved_by_corrigendum',
    'rejected',
  ]),
  conflict_escalated: Object.freeze([
    'under_review',
    'legal_ambiguity_hold',
    'resolved_by_corrigendum',
    'rejected',
  ]),
  legal_ambiguity_hold: Object.freeze([
    'under_review',
    'needs_official_source',
    'resolved_by_corrigendum',
    'redacted_and_archived',
  ]),
  redacted_and_archived: Object.freeze([]),
  rejected: Object.freeze([]),
  resolved_by_corrigendum: Object.freeze([]),
});

export const RETENTION_POLICY = Object.freeze([
  {
    category: 'Official Archived Notices & Corrigenda',
    retention: 'Retained permanently as immutable snapshots',
    rationale: 'Preserves full audit lineage and superseded notice traceability.',
  },
  {
    category: 'Derived Timeline, Diff & Health Snapshots',
    retention: 'Rolling 18 months',
    rationale: 'Recomputable from official snapshots and provenance timestamps.',
  },
  {
    category: 'User-Submitted Observations (Unverified)',
    retention: 'Sanitized on intake; unverified entries purged after 180 days',
    rationale: 'Keeps public feedback separate from authority-published records.',
  },
  {
    category: 'Editorial Review Audit Log',
    retention: '3 years (record IDs, roles, actions, and dates only)',
    rationale: 'Demonstrates human oversight without storing personal data.',
  },
  {
    category: 'Applicant Personal Data (PII / Credentials)',
    retention: 'Zero retention (blocked at ingestion, redacted on intake, stripped on export)',
    rationale: 'Privacy-by-design: no applicant profiles, IDs, or scores are collected.',
  },
]);

const FORBIDDEN_KEY_SET = new Set(
  FORBIDDEN_PERSONAL_AND_SCOPE_KEYS.map((key) => key.toLowerCase()),
);

const DOMAIN_SENSITIVE_PATTERNS = Object.freeze([
  {
    category: 'ifsc_code',
    regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/g,
    replacement: '[REDACTED_IFSC]',
  },
  {
    category: 'upi_handle',
    regex: /\b[A-Za-z0-9._-]{2,}@(okaxis|oksbi|okhdfcbank|okicici|ybl|ibl|paytm|upi|apl)\b/gi,
    replacement: '[REDACTED_UPI]',
  },
  {
    category: 'employment_reg_id',
    regex: /\b(?:EXCH|EMP|REG|JOBSEEKER|ROLL|APP)[-/][A-Z0-9]{2,}(?:[-/][A-Z0-9]{2,})+\b/gi,
    replacement: '[REDACTED_REG_ID]',
  },
  {
    category: 'labeled_personal_field',
    regex:
      /\b(applicant(?:\s+name)?|candidate(?:\s+name)?|roll\s*(?:no|number)|registration\s*(?:no|id|number)|application\s*(?:no|id)|job\s*seeker\s*id|aadhaar|pan|ifsc|mobile|phone|dob|date\s+of\s+birth)\s*[:=-]\s*[^\n,;]{2,80}/gi,
    replacement: '$1: [REDACTED_PII]',
  },
  {
    category: 'bank_or_long_numeric_id',
    regex: /(?<![a-fA-F0-9])\b\d{11,18}\b(?![a-fA-F0-9])/g,
    replacement: '[REDACTED_NUMERIC_ID]',
  },
]);

const SHARED_REDACTION_MARKERS = Object.freeze([
  ['[REDACTED_EMAIL]', 'email'],
  ['[REDACTED_PHONE]', 'phone'],
  ['[REDACTED_AADHAAR]', 'aadhaar'],
  ['[REDACTED_PAN]', 'pan'],
  ['[REDACTED_ID]', 'government_id'],
  ['[REDACTED_REF]', 'application_ref'],
  ['[REDACTED_LOCATION]', 'coordinates'],
  ['[REDACTED_SECRET]', 'credential_or_secret'],
]);

/**
 * Recursively finds any forbidden personal-data or out-of-scope keys.
 */
export function findForbiddenKeysDeep(value, path = '', seen = new WeakSet(), depth = 0) {
  if (depth > 10 || value === null || typeof value !== 'object') return [];
  if (seen.has(value)) return [];
  seen.add(value);

  const hits = [];
  if (Array.isArray(value)) {
    value.forEach((item, index) => {
      hits.push(...findForbiddenKeysDeep(item, `${path}[${index}]`, seen, depth + 1));
    });
    return hits;
  }

  for (const key of Object.keys(value)) {
    const nextPath = path ? `${path}.${key}` : key;
    if (FORBIDDEN_KEY_SET.has(key.toLowerCase())) {
      hits.push(nextPath);
    }
    hits.push(...findForbiddenKeysDeep(value[key], nextPath, seen, depth + 1));
  }
  return hits;
}

/**
 * Recursively strips forbidden keys from objects before storage or export.
 */
export function stripForbiddenKeysDeep(value, seen = new WeakSet(), depth = 0) {
  if (depth > 10 || value === null || typeof value !== 'object') return value;
  if (seen.has(value)) return undefined;
  seen.add(value);

  if (Array.isArray(value)) {
    return value
      .map((item) => stripForbiddenKeysDeep(item, seen, depth + 1))
      .filter((item) => item !== undefined);
  }

  const out = {};
  for (const [key, item] of Object.entries(value)) {
    if (FORBIDDEN_KEY_SET.has(key.toLowerCase())) continue;
    const cleaned = stripForbiddenKeysDeep(item, seen, depth + 1);
    if (cleaned !== undefined) out[key] = cleaned;
  }
  return out;
}

/**
 * Detects and redacts personal identifiers, credentials, and domain-specific IDs.
 * Combines repository-standard minimizeForExternal() with employment-exchange guards.
 */
export function detectSensitiveContent(rawText) {
  const plain = sanitizePlainText(rawText, { max: 4000, multiline: true });
  if (!plain) {
    return { hasSensitive: false, categories: [], redacted: '' };
  }

  const categories = new Set();
  let working = plain;

  // Domain patterns first so labeled candidate names & exchange IDs are masked clearly.
  for (const rule of DOMAIN_SENSITIVE_PATTERNS) {
    rule.regex.lastIndex = 0;
    if (rule.regex.test(working)) {
      categories.add(rule.category);
      rule.regex.lastIndex = 0;
      working = working.replace(rule.regex, rule.replacement);
    }
  }

  const minimized = minimizeForExternal(working);
  for (const [marker, category] of SHARED_REDACTION_MARKERS) {
    if (minimized.includes(marker)) categories.add(category);
  }

  return {
    hasSensitive: categories.size > 0 || minimized !== plain,
    categories: Array.from(categories).sort(),
    redacted: minimized,
  };
}

export function sanitizeSubmissionText(rawText, max = 1200) {
  const detection = detectSensitiveContent(rawText);
  return {
    text: detection.redacted.slice(0, max),
    hasSensitive: detection.hasSensitive,
    categories: detection.categories,
  };
}

/**
 * Creates a strictly separated, sanitized user-submitted observation record.
 * Never mutates or promotes directly into official records.
 */
export function buildSanitizedObservation(input = {}, { now = new Date().toISOString() } = {}) {
  const errors = [];
  const targetRecordId = sanitizePlainText(input.targetRecordId || '', {
    max: 120,
    multiline: false,
  });
  if (!targetRecordId) {
    errors.push('Select a vacancy notice or programme to attach this observation to.');
  }

  const category = EDITORIAL_CATEGORIES.includes(input.category)
    ? input.category
    : 'conflict_report';

  const summaryCheck = sanitizeSubmissionText(input.summary || '', 800);
  if (summaryCheck.text.length < 12) {
    errors.push('Provide at least 12 characters describing the discrepancy or update.');
  }

  const rawSourceUrl = String(input.referenceUrl || '').trim();
  let sanitizedSourceUrl = '';
  let sourceUrlApproved = false;
  if (rawSourceUrl) {
    const safeUrl = safeHttpUrl(rawSourceUrl);
    if (!safeUrl) {
      errors.push('Reference URL must use http:// or https:// without embedded credentials.');
    } else {
      sanitizedSourceUrl = stripUrlForSharing(safeUrl);
      sourceUrlApproved = isApprovedOfficialUrl(sanitizedSourceUrl);
    }
  }

  if (errors.length > 0) {
    return { ok: false, errors, item: null };
  }

  const safeDate = isValidDateOrTimestamp(now) ? now : new Date().toISOString();
  const idSeed = `${targetRecordId}-${category}-${safeDate}`;
  let hash = 2166136261;
  for (let i = 0; i < idSeed.length; i += 1) {
    hash ^= idSeed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const shortHash = (hash >>> 0).toString(16).padStart(8, '0');

  const initialStatus = 'pending_review';

  const item = {
    id: `obs-${shortHash}`,
    dataLayer: DATA_LAYERS.COMMUNITY_SUBMITTED,
    isOfficialRecord: false,
    verified: false,
    targetRecordId,
    category,
    summary: summaryCheck.text,
    referenceUrl: sanitizedSourceUrl,
    referenceUrlIsOfficialDomain: sourceUrlApproved,
    submittedAt: safeDate,
    editorialStatus: initialStatus,
    sensitiveContentDetected: summaryCheck.hasSensitive,
    sensitiveCategories: summaryCheck.categories,
    requiresHumanReview: true,
    reviewNotes: [],
  };

  return { ok: true, errors: [], item };
}

/**
 * Applies a guarded human editorial review transition with RBAC check,
 * rationale validation, sensitive-data redaction, and non-PII audit output.
 */
export function applyEditorialTransition(
  item,
  {
    targetStatus,
    role = 'public_viewer',
    note = '',
    resolutionUrl = '',
    reviewedAt = new Date().toISOString(),
  } = {},
) {
  if (!item || typeof item !== 'object') {
    return { ok: false, errors: ['Invalid editorial item.'] };
  }

  const effectiveRole = resolveEffectiveRole(role);
  if (!canPerform(effectiveRole, 'triage_editorial')) {
    return {
      ok: false,
      errors: [`Role "${effectiveRole}" does not have permission to review editorial items.`],
    };
  }

  if (targetStatus === 'conflict_escalated' && !canPerform(effectiveRole, 'escalate_conflict')) {
    return {
      ok: false,
      errors: [`Role "${effectiveRole}" cannot escalate conflict items.`],
    };
  }

  if (targetStatus === 'legal_ambiguity_hold' && !canPerform(effectiveRole, 'hold_legal_ambiguity')) {
    return {
      ok: false,
      errors: [`Role "${effectiveRole}" cannot place legal ambiguity holds.`],
    };
  }

  const allowed = EDITORIAL_TRANSITIONS[item.editorialStatus] || [];
  if (!allowed.includes(targetStatus)) {
    return {
      ok: false,
      errors: [
        `Transition "${item.editorialStatus}" -> "${targetStatus}" is not allowed by editorial policy.`,
      ],
    };
  }

  const noteCheck = sanitizeSubmissionText(note, 600);
  if (noteCheck.text.length < 10) {
    return {
      ok: false,
      errors: ['Reviewer rationale must be at least 10 characters.'],
    };
  }

  const trimmedUrl = String(resolutionUrl || '').trim();
  let safeResolutionUrl = '';
  if (trimmedUrl) {
    if (!isApprovedOfficialUrl(trimmedUrl)) {
      return {
        ok: false,
        errors: ['Resolution source URL must be an approved HTTPS official domain (.gov.in / .nic.in / .ac.in / .edu.in).'],
      };
    }
    safeResolutionUrl = stripUrlForSharing(safeHttpUrl(trimmedUrl));
  }

  if (targetStatus === 'resolved_by_corrigendum' && !safeResolutionUrl) {
    return {
      ok: false,
      errors: ['Resolving by corrigendum requires an approved HTTPS official source URL.'],
    };
  }

  const timestamp = isValidDateOrTimestamp(reviewedAt) ? reviewedAt : new Date().toISOString();
  const reviewRecord = {
    at: timestamp,
    role: effectiveRole,
    fromStatus: item.editorialStatus,
    toStatus: targetStatus,
    note: noteCheck.text,
    sensitiveContentRedacted: noteCheck.hasSensitive,
    ...(safeResolutionUrl ? { resolutionUrl: safeResolutionUrl } : {}),
  };

  const updatedItem = {
    ...item,
    editorialStatus: targetStatus,
    lastReviewedAt: timestamp,
    lastReviewedByRole: effectiveRole,
    sensitiveContentDetected: Boolean(item.sensitiveContentDetected || noteCheck.hasSensitive),
    reviewNotes: [...(item.reviewNotes || []), reviewRecord],
    ...(safeResolutionUrl ? { resolutionUrl: safeResolutionUrl } : {}),
  };

  const auditEntry = {
    id: `audit-${item.id}-${timestamp.replace(/[^0-9]/g, '').slice(0, 14)}`,
    at: timestamp,
    actorRole: effectiveRole,
    itemId: item.id,
    targetRecordId: item.targetRecordId,
    action: `${item.editorialStatus}_to_${targetStatus}`,
    sensitiveContentRedacted: noteCheck.hasSensitive,
    hasOfficialResolutionUrl: Boolean(safeResolutionUrl),
  };

  return { ok: true, errors: [], item: updatedItem, auditEntry };
}

/**
 * Neutralizes spreadsheet formula injection prefixes before RFC 4180 CSV quoting.
 */
export function escapeCsvCell(value) {
  const raw = value === null || value === undefined ? '' : String(value);
  const sanitized = detectSensitiveContent(raw).redacted;
  const formulaSafe = /^[=+\-@\t\r]/.test(sanitized) ? `'${sanitized}` : sanitized;
  return `"${formulaSafe.replace(/"/g, '""')}"`;
}

export function buildSafeCsvExport(rows = [], columns = []) {
  const header = columns.map((col) => escapeCsvCell(col.label)).join(',');
  const lines = rows.map((row) =>
    columns
      .map((col) => {
        const val = typeof col.getter === 'function' ? col.getter(row) : row[col.key];
        return escapeCsvCell(val);
      })
      .join(','),
  );
  return [header, ...lines].join('\n');
}

/**
 * Recursively redacts string values inside an object while leaving SHA-256 hex
 * checksums and URL fields clean.
 */
function redactObjectStrings(value, keyName = '', seen = new WeakSet(), depth = 0) {
  if (depth > 10 || value === null || value === undefined) return value;
  if (typeof value === 'string') {
    if (keyName === 'checksumSha256') return value;
    if (keyName === 'sourceUrl' || keyName === 'officialPortalUrl' || keyName === 'resolutionUrl' || keyName === 'referenceUrl') {
      const safe = safeHttpUrl(value);
      return safe ? stripUrlForSharing(safe) : '';
    }
    return detectSensitiveContent(value).redacted;
  }
  if (typeof value !== 'object') return value;
  if (seen.has(value)) return undefined;
  seen.add(value);
  if (Array.isArray(value)) {
    return value
      .map((item) => redactObjectStrings(item, keyName, seen, depth + 1))
      .filter((item) => item !== undefined);
  }
  const out = {};
  for (const [k, v] of Object.entries(value)) {
    const cleaned = redactObjectStrings(v, k, seen, depth + 1);
    if (cleaned !== undefined) out[k] = cleaned;
  }
  return out;
}

/**
 * Builds a privacy-safe, provenance-complete JSON evidence bundle.
 * Excludes unverified user-submitted observations by default unless explicitly
 * opted in by a role permitted to export them.
 */
export function buildEvidenceBundleJson({
  timelines = [],
  conflicts = [],
  healthSummary = {},
  auditLog = [],
  communityObservations = [],
  includeCommunityObservations = false,
  role = 'public_viewer',
  exportedAt = new Date().toISOString(),
  filterSummary = {},
} = {}) {
  const effectiveRole = resolveEffectiveRole(role);
  const allowCommunity =
    Boolean(includeCommunityObservations) &&
    canPerform(effectiveRole, 'export_community_observations');

  const payload = {
    bundleType: 'district-employment-exchange-vacancy-audit-evidence',
    schemaVersion: CURRENT_SCHEMA_VERSION,
    exportedAt,
    exportedByRolePreview: effectiveRole,
    disclaimer:
      'Informational public-record audit bundle only. Does NOT decide legal rights, certify employer compliance, or submit official applications.',
    isOfficialDecision: false,
    certifiesCompliance: false,
    submitsApplications: false,
    filterSummary,
    layersIncluded: allowCommunity
      ? [DATA_LAYERS.OFFICIAL, DATA_LAYERS.DERIVED, DATA_LAYERS.COMMUNITY_SUBMITTED]
      : [DATA_LAYERS.OFFICIAL, DATA_LAYERS.DERIVED],
    officialAndDerivedTimelines: redactObjectStrings(stripForbiddenKeysDeep(timelines)),
    derivedConflicts: redactObjectStrings(stripForbiddenKeysDeep(conflicts)),
    derivedHealthSummary: redactObjectStrings(stripForbiddenKeysDeep(healthSummary)),
    editorialAuditLog: canPerform(effectiveRole, 'view_audit_log')
      ? redactObjectStrings(stripForbiddenKeysDeep(auditLog))
      : [],
    communityObservations: allowCommunity
      ? redactObjectStrings(
          stripForbiddenKeysDeep(
            communityObservations.map((obs) => ({
              ...obs,
              dataLayer: DATA_LAYERS.COMMUNITY_SUBMITTED,
              isOfficialRecord: false,
              verified: false,
            })),
          ),
        )
      : [],
  };

  return JSON.stringify(payload, null, 2);
}
