/**
 * @file privacy.js
 * @description Role-based permission matrix (fail-closed), PII & owner-contact redaction,
 * official .gov.in / .nic.in HTTPS URL validation, formula-safe CSV / provenance-preserving
 * JSON export builders, and documented retention, correction, and update workflows (#5611).
 */

import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';
import {
  DATA_LAYERS,
  OUT_OF_SCOPE_NOTICE,
  PUBLICATION_PERMISSION_NOTICE,
  assertNoForbiddenOutOfScopeClaims,
} from './schemas.js';

export const ROLES = Object.freeze({
  PUBLIC_VIEWER: 'public_viewer',
  CONTRIBUTOR: 'contributor',
  REVIEWER: 'reviewer',
  EDITOR: 'editor',
  MAINTAINER: 'maintainer',
});

export const ROLE_LABELS = Object.freeze({
  [ROLES.PUBLIC_VIEWER]: 'Public Viewer',
  [ROLES.CONTRIBUTOR]: 'Civic Contributor',
  [ROLES.REVIEWER]: 'Editorial Reviewer',
  [ROLES.EDITOR]: 'Data Editor',
  [ROLES.MAINTAINER]: 'Portal Maintainer',
});

export const PERMISSIONS = Object.freeze({
  READ_PUBLIC_RECORDS: 'read_public_records',
  INSPECT_PROVENANCE: 'inspect_provenance',
  COMPARE_VERSIONS: 'compare_versions',
  SUBMIT_PUBLIC_NOTE: 'submit_public_note',
  EXPORT_OFFICIAL_RECORDS: 'export_official_records',
  VIEW_REVIEW_QUEUE: 'view_review_queue',
  TRIAGE_REVIEW_ITEM: 'triage_review_item',
  VERIFY_REVIEW_ITEM: 'verify_review_item',
  VIEW_AUDIT_TRAIL: 'view_audit_trail',
  RUN_INGESTION_BATCH: 'run_ingestion_batch',
  RESOLVE_REVIEW_ITEM: 'resolve_review_item',
  EXPORT_PUBLIC_SUBMISSIONS: 'export_public_submissions',
  ARCHIVE_RECORD: 'archive_record',
});

const ROLE_PERMISSION_MATRIX = Object.freeze({
  [ROLES.PUBLIC_VIEWER]: Object.freeze([
    PERMISSIONS.READ_PUBLIC_RECORDS,
    PERMISSIONS.INSPECT_PROVENANCE,
    PERMISSIONS.COMPARE_VERSIONS,
    PERMISSIONS.SUBMIT_PUBLIC_NOTE,
    PERMISSIONS.EXPORT_OFFICIAL_RECORDS,
  ]),
  [ROLES.CONTRIBUTOR]: Object.freeze([
    PERMISSIONS.READ_PUBLIC_RECORDS,
    PERMISSIONS.INSPECT_PROVENANCE,
    PERMISSIONS.COMPARE_VERSIONS,
    PERMISSIONS.SUBMIT_PUBLIC_NOTE,
    PERMISSIONS.EXPORT_OFFICIAL_RECORDS,
    PERMISSIONS.VIEW_REVIEW_QUEUE,
  ]),
  [ROLES.REVIEWER]: Object.freeze([
    PERMISSIONS.READ_PUBLIC_RECORDS,
    PERMISSIONS.INSPECT_PROVENANCE,
    PERMISSIONS.COMPARE_VERSIONS,
    PERMISSIONS.SUBMIT_PUBLIC_NOTE,
    PERMISSIONS.EXPORT_OFFICIAL_RECORDS,
    PERMISSIONS.VIEW_REVIEW_QUEUE,
    PERMISSIONS.TRIAGE_REVIEW_ITEM,
    PERMISSIONS.VERIFY_REVIEW_ITEM,
    PERMISSIONS.VIEW_AUDIT_TRAIL,
  ]),
  [ROLES.EDITOR]: Object.freeze([
    PERMISSIONS.READ_PUBLIC_RECORDS,
    PERMISSIONS.INSPECT_PROVENANCE,
    PERMISSIONS.COMPARE_VERSIONS,
    PERMISSIONS.SUBMIT_PUBLIC_NOTE,
    PERMISSIONS.EXPORT_OFFICIAL_RECORDS,
    PERMISSIONS.VIEW_REVIEW_QUEUE,
    PERMISSIONS.TRIAGE_REVIEW_ITEM,
    PERMISSIONS.VERIFY_REVIEW_ITEM,
    PERMISSIONS.VIEW_AUDIT_TRAIL,
    PERMISSIONS.RUN_INGESTION_BATCH,
    PERMISSIONS.RESOLVE_REVIEW_ITEM,
    PERMISSIONS.EXPORT_PUBLIC_SUBMISSIONS,
  ]),
  [ROLES.MAINTAINER]: Object.freeze(Object.values(PERMISSIONS)),
});

/**
 * Unknown or missing roles fail closed to `public_viewer`.
 */
export function normalizeRole(role) {
  if (typeof role !== 'string') return ROLES.PUBLIC_VIEWER;
  const key = role.trim().toLowerCase();
  return Object.prototype.hasOwnProperty.call(ROLE_PERMISSION_MATRIX, key)
    ? key
    : ROLES.PUBLIC_VIEWER;
}

export function hasPermission(role, permission) {
  return ROLE_PERMISSION_MATRIX[normalizeRole(role)].includes(permission);
}

export function assertPermission(role, permission) {
  if (!hasPermission(role, permission)) {
    throw new Error(
      `Permission denied: role "${ROLE_LABELS[normalizeRole(role)]}" lacks "${permission}".`,
    );
  }
}

export const ALLOWED_REVIEW_TRANSITIONS = Object.freeze({
  queued: Object.freeze([
    'under_review',
    'needs_official_source',
    'conflict_unresolved',
    'held_sensitive',
    'rejected',
  ]),
  under_review: Object.freeze([
    'needs_official_source',
    'conflict_unresolved',
    'held_sensitive',
    'verified_for_update',
    'rejected',
  ]),
  needs_official_source: Object.freeze(['under_review', 'verified_for_update', 'rejected']),
  conflict_unresolved: Object.freeze([
    'under_review',
    'verified_for_update',
    'resolved_applied',
    'rejected',
  ]),
  held_sensitive: Object.freeze(['under_review', 'verified_for_update', 'rejected']),
  verified_for_update: Object.freeze(['resolved_applied', 'rejected']),
  resolved_applied: Object.freeze([]),
  rejected: Object.freeze(['queued']),
});

export function canTransitionReview(role, fromStatus, toStatus) {
  const normalized = normalizeRole(role);
  const allowed = ALLOWED_REVIEW_TRANSITIONS[fromStatus] || [];
  if (!allowed.includes(toStatus)) return false;
  if (toStatus === 'resolved_applied' || toStatus === 'queued') {
    return hasPermission(normalized, PERMISSIONS.RESOLVE_REVIEW_ITEM);
  }
  if (toStatus === 'verified_for_update') {
    return hasPermission(normalized, PERMISSIONS.VERIFY_REVIEW_ITEM);
  }
  return hasPermission(normalized, PERMISSIONS.TRIAGE_REVIEW_ITEM);
}

export const FORBIDDEN_SENSITIVE_KEYS = Object.freeze([
  'ownerName',
  'owner_name',
  'applicantName',
  'applicant_name',
  'residentName',
  'resident_name',
  'architectPersonalPhone',
  'ownerPhone',
  'owner_phone',
  'mobileNumber',
  'phoneNumber',
  'personalEmail',
  'aadhaar',
  'aadhaarNumber',
  'panNumber',
  'pan',
  'ifsc',
  'bankAccount',
  'upiId',
  'flatOccupantName',
  'residentialHouseNumber',
  'bearerToken',
  'jwtToken',
]);

const SENSITIVE_TEXT_RULES = Object.freeze([
  { label: 'email', re: /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, token: '[REDACTED_EMAIL]' },
  { label: 'aadhaar', re: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, token: '[REDACTED_AADHAAR]' },
  { label: 'pan', re: /\b[A-Z]{5}\d{4}[A-Z]\b/g, token: '[REDACTED_PAN]' },
  { label: 'ifsc', re: /\b[A-Z]{4}0[A-Z0-9]{6}\b/g, token: '[REDACTED_IFSC]' },
  { label: 'upi', re: /\b[a-z0-9._-]{2,}@[a-z]{2,}\b/gi, token: '[REDACTED_UPI]' },
  { label: 'phone', re: /(?:\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b/g, token: '[REDACTED_PHONE]' },
  { label: 'bearer_token', re: /\bBearer\s+[A-Za-z0-9\-._~+/]+=*/gi, token: '[REDACTED_TOKEN]' },
  {
    label: 'labeled_person',
    re: /\b(?:Owner|Applicant|Builder|Resident|Architect|Engineer|JE|Complainant)\s*:\s*[A-Za-z][A-Za-z.\s]{1,40}(?=[,;.\n]|$)/gi,
    token: '[REDACTED_PERSON]',
  },
  {
    label: 'honorific_name',
    re: /\b(?:Shri|Smt|Mr|Mrs|Ms|Dr)\.?\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2}\b/g,
    token: '[REDACTED_NAME]',
  },
]);

export function findForbiddenSensitiveKeys(value, prefix = '') {
  const hits = [];
  if (!value || typeof value !== 'object') return hits;
  if (Array.isArray(value)) {
    value.forEach((item, index) => {
      hits.push(...findForbiddenSensitiveKeys(item, `${prefix}[${index}]`));
    });
    return hits;
  }
  for (const [key, item] of Object.entries(value)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (FORBIDDEN_SENSITIVE_KEYS.includes(key)) {
      hits.push(path);
    }
    if (item && typeof item === 'object') {
      hits.push(...findForbiddenSensitiveKeys(item, path));
    }
  }
  return hits;
}

export function redactSensitiveText(input) {
  const raw = typeof input === 'string' ? input : '';
  const strippedHtml = sanitizePlainText(raw, { max: 4000, multiline: true });
  let sanitizedText = strippedHtml;
  const matchedCategories = [];

  if (strippedHtml !== raw.trim()) {
    matchedCategories.push('html_or_control_chars');
  }

  for (const rule of SENSITIVE_TEXT_RULES) {
    rule.re.lastIndex = 0;
    if (rule.re.test(sanitizedText)) {
      matchedCategories.push(rule.label);
      rule.re.lastIndex = 0;
      sanitizedText = sanitizedText.replace(rule.re, rule.token);
    }
  }

  return {
    sanitizedText,
    hadSensitiveContent: matchedCategories.length > 0,
    matchedCategories,
  };
}

export function scanObjectForPiiText(value, prefix = '') {
  const findings = [];
  function walk(node, path) {
    if (typeof node === 'string') {
      for (const rule of SENSITIVE_TEXT_RULES) {
        rule.re.lastIndex = 0;
        if (rule.re.test(node)) {
          findings.push({ path: path || 'root', category: rule.label });
        }
      }
      return;
    }
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      node.forEach((item, idx) => walk(item, `${path}[${idx}]`));
      return;
    }
    for (const [k, v] of Object.entries(node)) {
      walk(v, path ? `${path}.${k}` : k);
    }
  }
  walk(value, prefix);
  return findings;
}

export function isOfficialGovernmentUrl(rawUrl) {
  const safe = safeHttpUrl(rawUrl);
  if (!safe) return false;
  try {
    const parsed = new URL(safe);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return host.endsWith('.gov.in') || host.endsWith('.nic.in');
  } catch {
    return false;
  }
}

export function stripForbiddenFieldsRecursive(value) {
  if (Array.isArray(value)) return value.map(stripForbiddenFieldsRecursive);
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if (FORBIDDEN_SENSITIVE_KEYS.includes(k)) continue;
      out[k] = stripForbiddenFieldsRecursive(v);
    }
    return out;
  }
  return value;
}

export function csvSafeCell(value) {
  const str = value === null || value === undefined ? '' : String(value);
  const needsFormulaGuard = /^[=+\-@\t\r]/.test(str);
  const guarded = needsFormulaGuard ? `'${str}` : str;
  if (/[",\n\r]/.test(guarded) || needsFormulaGuard) {
    return `"${guarded.replace(/"/g, '""')}"`;
  }
  return guarded;
}

export function buildSafeExportBundle({
  officialRecords = [],
  derivedIndicators = [],
  publicSubmissions = [],
  sourceReferences = [],
  includePublicSubmissions = false,
  role = ROLES.PUBLIC_VIEWER,
  referenceDate = '',
}) {
  assertNoForbiddenOutOfScopeClaims(officialRecords);
  assertNoForbiddenOutOfScopeClaims(derivedIndicators);

  const normalizedRole = normalizeRole(role);
  if (includePublicSubmissions) {
    assertPermission(normalizedRole, PERMISSIONS.EXPORT_PUBLIC_SUBMISSIONS);
  } else {
    assertPermission(normalizedRole, PERMISSIONS.EXPORT_OFFICIAL_RECORDS);
  }

  const layers = {
    officialRecords: stripForbiddenFieldsRecursive(officialRecords).map((rec) => ({
      ...rec,
      dataLayer: DATA_LAYERS.OFFICIAL,
    })),
    derivedIndicators: stripForbiddenFieldsRecursive(derivedIndicators).map((ind) => ({
      ...ind,
      dataLayer: DATA_LAYERS.DERIVED,
      isOfficialFact: false,
    })),
  };

  if (includePublicSubmissions) {
    layers.publicSubmissions = stripForbiddenFieldsRecursive(publicSubmissions).map((sub) => ({
      ...sub,
      dataLayer: DATA_LAYERS.PUBLIC_SUBMISSION,
      verifiedOfficial: false,
    }));
  }

  return {
    exportSchemaVersion: '1.0.0',
    exportedAt: new Date().toISOString(),
    referenceDate,
    exportedByRole: normalizedRole,
    disclaimers: {
      outOfScopeNotice: OUT_OF_SCOPE_NOTICE,
      publicationPermissionNotice: PUBLICATION_PERMISSION_NOTICE,
    },
    sourceReferences: stripForbiddenFieldsRecursive(sourceReferences),
    layers,
  };
}

export const WORKFLOW_POLICIES = Object.freeze({
  retention: Object.freeze({
    title: 'Record Retention & Immutable Superseded History Policy',
    summary:
      'Municipal building plan approvals, revised sanctions, renewals, inspection summaries, and revocation notices are never overwritten or deleted when a newer notice is published.',
    steps: Object.freeze([
      'Prior versions remain visible in the timeline and move into archivedHistory[] with closed effectiveTo dates and previousChecksum pointers.',
      'Superseded documents retain explicit supersedesDocumentId and supersededByDocumentId links so residents can verify what changed between R0, R1, and renewal notices.',
      'Local browser state (low-bandwidth preference, sanitized public notes, and sandbox moderation actions) is stored strictly in localStorage (chs_municipal_building_plan_explorer_v1) and can be cleared anytime.',
    ]),
  }),
  correction: Object.freeze({
    title: 'Correction, Conflict & Sensitive Redaction Workflow',
    summary:
      'Discrepancies reported by residents stay isolated from official records and pass through RBAC-enforced editorial review before any update is linked.',
    steps: Object.freeze([
      'Intake automatically scans resident submissions for phone numbers, emails, Aadhaar, PAN, IFSC, UPI IDs, and personal names; matches enter held_sensitive with text masked.',
      'Held records cannot advance to verified_for_update until a reviewer confirms redaction (redactionConfirmed: true).',
      'Conflicting official municipal disclosures remain displayed side-by-side under conflict_unresolved until an Editor+ links an official corrigendum or superseding approval.',
    ]),
  }),
  updateCadence: Object.freeze({
    title: 'Verification Cadence & Source-Health Monitoring',
    summary:
      'Every material claim displays its issuing authority, source URL, document version, SHA-256 checksum (or unavailability reason), and last-verified date.',
    steps: Object.freeze([
      'Active approvals, renewals, and commencement notices are scheduled for re-verification every 60–90 days (61–90d = Review Due Soon; >90d = Stale).',
      'Inspection summaries, authority-issued conditions, and stay/revocation orders are ingested upon municipal publication with deterministic SHA-256 deduplication.',
      'Unavailable or HTTP-errored municipal portals transition cleanly to unavailable without extrapolating validity or missing dates.',
    ]),
  }),
});
