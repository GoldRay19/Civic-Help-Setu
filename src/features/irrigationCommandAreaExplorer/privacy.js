/**
 * @file privacy.js
 * @description Role-based permission matrix, editorial review workflow state machine,
 * beneficiary/farmer PII blocking & redaction, strict HTTPS government URL validation,
 * documented retention/correction/update workflows, and formula-safe exports (#5610).
 */

import { minimizeForExternal } from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';
import {
  DATA_LAYERS,
  FORBIDDEN_OUT_OF_SCOPE_KEYS,
  OUT_OF_SCOPE_NOTICE,
  PARCEL_REFERRAL_NOTICE,
  REVIEW_STATUSES,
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
  [ROLES.CONTRIBUTOR]: 'WUA / Civic Contributor',
  [ROLES.REVIEWER]: 'Editorial Reviewer',
  [ROLES.EDITOR]: 'Data Registry Editor',
  [ROLES.MAINTAINER]: 'Explorer Maintainer',
});

export const PERMISSIONS = Object.freeze({
  READ_PUBLIC_RECORDS: 'read_public_records',
  INSPECT_PROVENANCE: 'inspect_provenance',
  COMPARE_VERSIONS: 'compare_versions',
  SUBMIT_PUBLIC_NOTICE: 'submit_public_notice',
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
    PERMISSIONS.SUBMIT_PUBLIC_NOTICE,
    PERMISSIONS.EXPORT_OFFICIAL_RECORDS,
  ]),
  [ROLES.CONTRIBUTOR]: Object.freeze([
    PERMISSIONS.READ_PUBLIC_RECORDS,
    PERMISSIONS.INSPECT_PROVENANCE,
    PERMISSIONS.COMPARE_VERSIONS,
    PERMISSIONS.SUBMIT_PUBLIC_NOTICE,
    PERMISSIONS.EXPORT_OFFICIAL_RECORDS,
    PERMISSIONS.VIEW_REVIEW_QUEUE,
  ]),
  [ROLES.REVIEWER]: Object.freeze([
    PERMISSIONS.READ_PUBLIC_RECORDS,
    PERMISSIONS.INSPECT_PROVENANCE,
    PERMISSIONS.COMPARE_VERSIONS,
    PERMISSIONS.SUBMIT_PUBLIC_NOTICE,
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
    PERMISSIONS.SUBMIT_PUBLIC_NOTICE,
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
 * Unknown or missing roles always fail closed to `public_viewer`.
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
  conflict_unresolved: Object.freeze(['under_review', 'verified_for_update', 'rejected']),
  held_sensitive: Object.freeze(['under_review', 'rejected']),
  verified_for_update: Object.freeze(['resolved_applied', 'under_review']),
  resolved_applied: Object.freeze([]),
  rejected: Object.freeze([]),
});

const TARGET_STATUS_PERMISSION = Object.freeze({
  under_review: PERMISSIONS.TRIAGE_REVIEW_ITEM,
  needs_official_source: PERMISSIONS.TRIAGE_REVIEW_ITEM,
  conflict_unresolved: PERMISSIONS.TRIAGE_REVIEW_ITEM,
  held_sensitive: PERMISSIONS.TRIAGE_REVIEW_ITEM,
  rejected: PERMISSIONS.TRIAGE_REVIEW_ITEM,
  verified_for_update: PERMISSIONS.VERIFY_REVIEW_ITEM,
  resolved_applied: PERMISSIONS.RESOLVE_REVIEW_ITEM,
});

export function canTransitionReview(role, currentStatus, nextStatus) {
  if (!REVIEW_STATUSES.includes(nextStatus)) return false;
  const allowed = ALLOWED_REVIEW_TRANSITIONS[currentStatus] || [];
  if (!allowed.includes(nextStatus)) return false;
  const needed = TARGET_STATUS_PERMISSION[nextStatus];
  return needed ? hasPermission(role, needed) : false;
}

/**
 * Keys forbidden anywhere in official records, public submissions, or exports
 * so individual farmer, beneficiary, or plot-owner personal data is never exposed.
 */
export const FORBIDDEN_PII_KEYS = Object.freeze([
  'farmername',
  'beneficiaryname',
  'fathername',
  'spousename',
  'applicantname',
  'landownername',
  'khatedarname',
  'pattaholder',
  'khasraowner',
  'aadhaar',
  'aadhaarnumber',
  'aadhar',
  'pan',
  'pannumber',
  'bankaccount',
  'accountnumber',
  'ifsc',
  'upiid',
  'phone',
  'phonenumber',
  'mobile',
  'mobilenumber',
  'email',
  'rationcard',
  'pmkisanid',
  'voterid',
  'homeaddress',
  'gpscoordinates',
  'otp',
  'password',
]);

const FORBIDDEN_KEY_SET = new Set([
  ...FORBIDDEN_PII_KEYS.map((k) => k.toLowerCase()),
  ...FORBIDDEN_OUT_OF_SCOPE_KEYS.map((k) => k.toLowerCase()),
]);

export function findForbiddenSensitiveKeys(value, path = '', hits = []) {
  if (!value || typeof value !== 'object') return hits;
  if (Array.isArray(value)) {
    value.forEach((item, index) => findForbiddenSensitiveKeys(item, `${path}[${index}]`, hits));
    return hits;
  }
  Object.entries(value).forEach(([key, val]) => {
    const nextPath = path ? `${path}.${key}` : key;
    if (FORBIDDEN_KEY_SET.has(key.toLowerCase())) {
      hits.push(nextPath);
    }
    findForbiddenSensitiveKeys(val, nextPath, hits);
  });
  return hits;
}

const DOMAIN_PII_PATTERNS = Object.freeze([
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_IFSC]'],
  [/\b[a-z0-9._-]{2,}@(?:okaxis|okicici|oksbi|okhdfcbank|ybl|paytm|upi)\b/gi, '[REDACTED_UPI]'],
  [
    /\b(?:Farmer|Beneficiary|Landowner|Khatedar|Patta\s*Holder|Resident|Applicant|Owner)\s*:\s*[^,;\n]{2,60}/gi,
    '[REDACTED_PERSON]',
  ],
  [/\b(?:Mr\.|Mrs\.|Ms\.|Shri|Smt\.?)\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2}/g, '[REDACTED_NAME]'],
  [/\b(?:Aadhaar|Account|Bank\s*A\/c|PM-KISAN|Ration\s*Card)\s*(?:No\.?|ID)?\s*[:#-]?\s*[A-Z0-9-]{6,20}\b/gi, '[REDACTED_ID]'],
  [/\b\d{10,18}\b/g, '[REDACTED_NUMBER]'],
]);

export function redactSensitiveText(input = '') {
  const plain = sanitizePlainText(String(input ?? ''), { max: 2000, multiline: true });
  let masked = minimizeForExternal(plain);
  for (const [pattern, replacement] of DOMAIN_PII_PATTERNS) {
    masked = masked.replace(pattern, replacement);
  }
  const hadSensitiveContent = masked !== plain || plain !== String(input ?? '').trim();
  return {
    sanitizedText: masked,
    hadSensitiveContent,
  };
}

export function scanObjectForPiiText(payload, path = '', hits = []) {
  if (payload === null || payload === undefined) return hits;
  if (typeof payload === 'string') {
    const { hadSensitiveContent } = redactSensitiveText(payload);
    if (hadSensitiveContent) hits.push(path || 'text');
    return hits;
  }
  if (Array.isArray(payload)) {
    payload.forEach((item, idx) => scanObjectForPiiText(item, `${path}[${idx}]`, hits));
    return hits;
  }
  if (typeof payload === 'object') {
    Object.entries(payload).forEach(([key, val]) => {
      if (key === 'sourceUrl' || key === 'checksum' || key === 'previousChecksum') return;
      scanObjectForPiiText(val, path ? `${path}.${key}` : key, hits);
    });
  }
  return hits;
}

const OFFICIAL_HOST_SUFFIXES = Object.freeze([
  '.gov.in',
  '.nic.in',
  '.org.in',
  '.edu.in',
  '.ac.in',
]);

/**
 * Validates that an official record URL uses HTTPS and belongs to an Indian government
 * or public institution domain (.gov.in, .nic.in, .org.in, .edu.in, .ac.in).
 */
export function isOfficialGovernmentUrl(rawUrl) {
  const safe = safeHttpUrl(rawUrl);
  if (!safe) return false;
  try {
    const parsed = new URL(safe);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return OFFICIAL_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix));
  } catch {
    return false;
  }
}

export function stripForbiddenKeysDeep(value) {
  if (Array.isArray(value)) return value.map(stripForbiddenKeysDeep);
  if (!value || typeof value !== 'object') return value;
  const out = {};
  Object.entries(value).forEach(([key, val]) => {
    if (FORBIDDEN_KEY_SET.has(key.toLowerCase())) return;
    out[key] = stripForbiddenKeysDeep(val);
  });
  return out;
}

const CSV_FORMULA_PREFIX = /^[=+\-@\t\r]/;

export function csvSafeCell(value) {
  const raw = value === null || value === undefined ? '' : String(value);
  const neutralized = CSV_FORMULA_PREFIX.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

export function buildSafeExportBundle({
  officialRecords = [],
  derivedIndicators = [],
  publicSubmissions = [],
  sourceReferences = [],
  includePublicSubmissions = false,
  role = ROLES.PUBLIC_VIEWER,
  exportedAt = new Date().toISOString(),
} = {}) {
  assertPermission(role, PERMISSIONS.EXPORT_OFFICIAL_RECORDS);
  if (includePublicSubmissions) {
    assertPermission(role, PERMISSIONS.EXPORT_PUBLIC_SUBMISSIONS);
  }

  const cleanOfficial = stripForbiddenKeysDeep(officialRecords);
  const cleanDerived = stripForbiddenKeysDeep(derivedIndicators);
  const cleanRefs = stripForbiddenKeysDeep(sourceReferences);

  assertNoForbiddenOutOfScopeClaims(cleanOfficial);
  assertNoForbiddenOutOfScopeClaims(cleanDerived);

  const bundle = {
    schema: 'civic-help-setu.irrigation-command-area-explorer.export.v1',
    exportedAt,
    disclaimers: {
      outOfScopeNotice: OUT_OF_SCOPE_NOTICE,
      parcelReferralNotice: PARCEL_REFERRAL_NOTICE,
      layerSeparationNotice:
        'Official disclosures, derived reconciliation indicators (isOfficialFact: false), and unverified public submissions remain strictly segregated.',
    },
    sourceReferences: cleanRefs,
    layers: {
      officialRecords: cleanOfficial,
      derivedIndicators: cleanDerived,
    },
  };

  if (includePublicSubmissions) {
    bundle.layers.publicSubmissions = stripForbiddenKeysDeep(
      publicSubmissions.map((sub) => ({
        ...sub,
        dataLayer: DATA_LAYERS.PUBLIC_SUBMISSION,
        verifiedOfficial: false,
      })),
    );
  }

  return bundle;
}

export const WORKFLOW_POLICIES = Object.freeze({
  retention: Object.freeze({
    title: 'Retention & Immutable Version Archival Policy',
    officialRecords:
      'Official boundary orders, map layers, command-area registers, rotation schedules, and beneficiary notices are never deleted on revision. Superseded records move to archivedHistory[] with retrievalStatus="archived", supersededBy, previousChecksum, and closed effectiveTo.',
    publicSubmissions:
      'Public discrepancy submissions are sanitized at intake with zero raw farmer/beneficiary PII retained. Browser preview changes stay strictly local under chs_irrigation_command_area_explorer_v1 and can be purged anytime.',
    checksumPreservation:
      'Every verified record preserves a SHA-256 checksum; unreachable/unavailable sources store checksum=null without fabrication.',
  }),
  correction: Object.freeze({
    title: 'Correction & Conflict Moderation Workflow',
    steps: Object.freeze([
      'Public users or WUAs submit discrepancy notes or broken-link flags via Public Submissions (queued unverified; never mutates official records).',
      'Sensitive detections (names, phone numbers, Aadhaar, bank/IFSC, plot-owner identifiers) are masked immediately and routed to held_sensitive.',
      'Reviewers triage queued items (under_review -> needs_official_source / conflict_unresolved / verified_for_update / rejected).',
      'Conflicting official disclosures remain visible side-by-side in conflict_unresolved until an official corrigendum or superseding notice is ingested by an Editor.',
    ]),
  }),
  update: Object.freeze({
    title: 'Scheduled Update & Source-Health Cadence',
    cadences: Object.freeze([
      'Pre-Kharif (May–June) and Pre-Rabi (Oct–Nov): Re-verify seasonal rotation notices and beneficiary circulars against state WRD/CADA portals.',
      'Bi-weekly: Reconcile command-area register changes, corrigenda, and grievance channel URLs.',
      'Weekly (>90d stale / 61–90d due soon): Run source-health audit, surface expired effective periods, and flag unavailable PDFs without inferring missing schedule terms.',
    ]),
  }),
});
