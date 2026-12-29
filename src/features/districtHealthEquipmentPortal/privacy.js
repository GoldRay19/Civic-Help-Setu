/**
 * @file privacy.js
 * @description Zero patient-data / PHI guards, automated sensitive text redaction,
 * HTTPS official health portal validation, RBAC permission boundaries, moderation
 * transitions, retention policy, and disclaimer-preserving CSV/JSON exports (#5609).
 */

import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';
import {
  DATA_LAYERS,
  FORBIDDEN_OUT_OF_SCOPE_KEYS,
  OUT_OF_SCOPE_NOTICE,
  REVIEW_STATUSES,
  SCHEMA_VERSION,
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
  [ROLES.CONTRIBUTOR]: 'Facility Observer / Contributor',
  [ROLES.REVIEWER]: 'Editorial Moderator / Reviewer',
  [ROLES.EDITOR]: 'Data Registry Editor',
  [ROLES.MAINTAINER]: 'Portal Maintainer',
});

export const PERMISSIONS = Object.freeze({
  READ_PUBLIC_INVENTORY: 'read_public_inventory',
  INSPECT_PROVENANCE: 'inspect_provenance',
  SUBMIT_PUBLIC_REPORT: 'submit_public_report',
  EXPORT_PUBLIC_INVENTORY: 'export_public_inventory',
  VIEW_MODERATION_QUEUE: 'view_moderation_queue',
  TRIAGE_MODERATION_ITEM: 'triage_moderation_item',
  VERIFY_MODERATION_ITEM: 'verify_moderation_item',
  VIEW_AUDIT_TRAIL: 'view_audit_trail',
  RUN_INGESTION_BATCH: 'run_ingestion_batch',
  RESOLVE_MODERATION_ITEM: 'resolve_moderation_item',
  EXPORT_PUBLIC_SUBMISSIONS: 'export_public_submissions',
  ARCHIVE_RECORD: 'archive_record',
});

const ROLE_PERMISSION_MATRIX = Object.freeze({
  [ROLES.PUBLIC_VIEWER]: Object.freeze([
    PERMISSIONS.READ_PUBLIC_INVENTORY,
    PERMISSIONS.INSPECT_PROVENANCE,
    PERMISSIONS.SUBMIT_PUBLIC_REPORT,
    PERMISSIONS.EXPORT_PUBLIC_INVENTORY,
  ]),
  [ROLES.CONTRIBUTOR]: Object.freeze([
    PERMISSIONS.READ_PUBLIC_INVENTORY,
    PERMISSIONS.INSPECT_PROVENANCE,
    PERMISSIONS.SUBMIT_PUBLIC_REPORT,
    PERMISSIONS.EXPORT_PUBLIC_INVENTORY,
    PERMISSIONS.VIEW_MODERATION_QUEUE,
  ]),
  [ROLES.REVIEWER]: Object.freeze([
    PERMISSIONS.READ_PUBLIC_INVENTORY,
    PERMISSIONS.INSPECT_PROVENANCE,
    PERMISSIONS.SUBMIT_PUBLIC_REPORT,
    PERMISSIONS.EXPORT_PUBLIC_INVENTORY,
    PERMISSIONS.VIEW_MODERATION_QUEUE,
    PERMISSIONS.TRIAGE_MODERATION_ITEM,
    PERMISSIONS.VERIFY_MODERATION_ITEM,
    PERMISSIONS.VIEW_AUDIT_TRAIL,
  ]),
  [ROLES.EDITOR]: Object.freeze([
    PERMISSIONS.READ_PUBLIC_INVENTORY,
    PERMISSIONS.INSPECT_PROVENANCE,
    PERMISSIONS.SUBMIT_PUBLIC_REPORT,
    PERMISSIONS.EXPORT_PUBLIC_INVENTORY,
    PERMISSIONS.VIEW_MODERATION_QUEUE,
    PERMISSIONS.TRIAGE_MODERATION_ITEM,
    PERMISSIONS.VERIFY_MODERATION_ITEM,
    PERMISSIONS.VIEW_AUDIT_TRAIL,
    PERMISSIONS.RUN_INGESTION_BATCH,
    PERMISSIONS.RESOLVE_MODERATION_ITEM,
    PERMISSIONS.EXPORT_PUBLIC_SUBMISSIONS,
  ]),
  [ROLES.MAINTAINER]: Object.freeze(Object.values(PERMISSIONS)),
});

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
  under_review: PERMISSIONS.TRIAGE_MODERATION_ITEM,
  needs_official_source: PERMISSIONS.TRIAGE_MODERATION_ITEM,
  conflict_unresolved: PERMISSIONS.TRIAGE_MODERATION_ITEM,
  held_sensitive: PERMISSIONS.TRIAGE_MODERATION_ITEM,
  rejected: PERMISSIONS.TRIAGE_MODERATION_ITEM,
  verified_for_update: PERMISSIONS.VERIFY_MODERATION_ITEM,
  resolved_applied: PERMISSIONS.RESOLVE_MODERATION_ITEM,
});

export function canTransitionReview(role, currentStatus, nextStatus) {
  if (!REVIEW_STATUSES.includes(nextStatus)) return false;
  const allowed = ALLOWED_REVIEW_TRANSITIONS[currentStatus] || [];
  if (!allowed.includes(nextStatus)) return false;
  const needed = TARGET_STATUS_PERMISSION[nextStatus];
  return needed ? hasPermission(role, needed) : false;
}

/**
 * Keys blocked across ingestion, moderation, and exports so zero patient data,
 * clinical records, staff personal identities, or credentials ever leak.
 */
export const FORBIDDEN_PATIENT_PII_KEYS = Object.freeze([
  'patientname',
  'patientid',
  'abhaid',
  'abhanumber',
  'healthid',
  'mrn',
  'uhid',
  'opdnumber',
  'ipdnumber',
  'bednumber',
  'wardbed',
  'casesheet',
  'dischargesummary',
  'diagnosis',
  'provisionaldiagnosis',
  'symptoms',
  'symptomlist',
  'prescription',
  'medication',
  'labresult',
  'testresult',
  'radiologyreport',
  'bloodgroup',
  'dob',
  'dateofbirth',
  'patientage',
  'aadhaar',
  'aadhar',
  'aadhaarnumber',
  'pan',
  'pannumber',
  'phone',
  'phonenumber',
  'mobilenumber',
  'email',
  'personalemail',
  'homeaddress',
  'doctorname',
  'nursename',
  'technicianname',
  'staffname',
  'employeecode',
  'bankaccount',
  'ifsc',
  'upiid',
  'otp',
  'password',
  'passcode',
  'authtoken',
  'secretkey',
  'filebase64',
  'uploadedfile',
]);

const FORBIDDEN_KEY_SET = new Set([
  ...FORBIDDEN_PATIENT_PII_KEYS,
  ...FORBIDDEN_OUT_OF_SCOPE_KEYS.map((k) => k.toLowerCase().replace(/[^a-z0-9]/g, '')),
]);

const SENSITIVE_TEXT_RULES = Object.freeze([
  {
    name: 'credential',
    label: 'credential / token / OTP',
    regex: /\b(?:otp|passcode|password|pin|auth_?token|access_?token|api_?key|secret)\b\s*[:=]\s*\S+/gi,
    replacement: '[REDACTED_CREDENTIAL]',
  },
  {
    name: 'email',
    label: 'email address',
    regex: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
    replacement: '[REDACTED_EMAIL]',
  },
  {
    name: 'abha_aadhaar_spaced',
    label: '12/14-digit ABHA or Aadhaar ID',
    regex: /\b(?:\d{2}-)?\d{4}[\s-]\d{4}[\s-]\d{4}\b/g,
    replacement: '[REDACTED_HEALTH_OR_ID]',
  },
  {
    name: 'aadhaar_compact',
    label: '12/14-digit numeric ID',
    regex: /\b\d{12,14}\b/g,
    replacement: '[REDACTED_ID]',
  },
  {
    name: 'patient_record_id',
    label: 'patient UHID / MRN / OPD / IPD ID',
    regex: /\b(?:UHID|MRN|OPD|IPD|ABHA|PAT|CASE)[-/:#]?\d{3,14}\b/gi,
    replacement: '[REDACTED_PATIENT_ID]',
  },
  {
    name: 'pan',
    label: 'PAN',
    regex: /\b[A-Z]{5}\d{4}[A-Z]\b/gi,
    replacement: '[REDACTED_PAN]',
  },
  {
    name: 'ifsc',
    label: 'IFSC code',
    regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/g,
    replacement: '[REDACTED_IFSC]',
  },
  {
    name: 'upi',
    label: 'UPI ID',
    regex: /\b[a-z0-9._-]{2,}@[a-z]{2,}\b/gi,
    replacement: '[REDACTED_UPI]',
  },
  {
    name: 'phone',
    label: 'phone number',
    regex: /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g,
    replacement: '[REDACTED_PHONE]',
  },
  {
    name: 'labeled_person',
    label: 'labeled patient or clinician name',
    regex:
      /\b(Patient|Attendant|Relative|Doctor|Dr|Nurse|Staff|Technician|Operator|Clerk)\s*:\s*([A-Z][a-zA-Z.'-]*(?:\s+[A-Z][a-zA-Z.'-]*){0,2})/g,
    replacement: '$1: [REDACTED_NAME]',
  },
  {
    name: 'honorific_name',
    label: 'personal name',
    regex:
      /\b(Shri|Smt\.?|Mr\.?|Mrs\.?|Ms\.?|Dr\.?|Kumari|Master)\s+([A-Z][a-zA-Z.'-]*(?:\s+[A-Z][a-zA-Z.'-]*){0,2})/g,
    replacement: '$1 [REDACTED_NAME]',
  },
  {
    name: 'clinical_term',
    label: 'clinical diagnosis / prescription mention',
    regex: /\b(?:Diagnosis|Symptoms|Prescription|Lab Result)\s*:\s*[^.;\n]+/gi,
    replacement: '[REDACTED_CLINICAL_DETAIL]',
  },
]);

export const RETENTION_POLICY = Object.freeze({
  officialRecords:
    'Official facility disclosures, maintenance notices, procurement records, effective periods, SHA-256 checksums, and superseded snapshots are retained immutably for audit traceability.',
  derivedIndicators:
    'Computed readiness metrics, freshness flags, and downtime calculations are deterministic read-time indicators (`isOfficialFact: false`), never persisted as official rulings.',
  publicSubmissions:
    'De-identified public equipment reports are stored separately with `verifiedOfficial: false`, auto-redacted on intake, excluded from default exports, and retained up to 180 days pending official corroboration.',
  patientAndPersonalPii:
    'Zero retention: patient identifiers, clinical details, and staff personal contacts are blocked at ingestion, redacted before local queuing, and stripped from all exports.',
  correctionWorkflow:
    'Corrections append a new semver snapshot referencing `supersedesRecordId` and closing the prior `effectiveTo` without mutating historical records.',
  updateWorkflow:
    'Routine facility and AMC status updates are re-verified within 90 days; contradictory sources stay side-by-side under editorial hold until an official corrigendum resolves them.',
});

export function isOfficialHealthPortalUrl(rawUrl) {
  const safe = safeHttpUrl(rawUrl);
  if (!safe) return false;
  try {
    const parsed = new URL(safe);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return (
      host.endsWith('.gov.in') ||
      host === 'gov.in' ||
      host.endsWith('.nic.in') ||
      host === 'nic.in' ||
      host.endsWith('.edu.in') ||
      host.endsWith('.ac.in')
    );
  } catch {
    return false;
  }
}

export function findForbiddenSensitiveKeys(value, path = '', depth = 0, findings = []) {
  if (value === null || typeof value !== 'object' || depth > 8) return findings;
  if (Array.isArray(value)) {
    value.forEach((item, idx) =>
      findForbiddenSensitiveKeys(item, `${path}[${idx}]`, depth + 1, findings),
    );
    return findings;
  }
  for (const [key, entry] of Object.entries(value)) {
    const cleanKey = key.toLowerCase().replace(/[^a-z0-9]/g, '');
    const nextPath = path ? `${path}.${key}` : key;
    if (FORBIDDEN_KEY_SET.has(cleanKey) && entry !== undefined && entry !== null) {
      findings.push(nextPath);
    }
    findForbiddenSensitiveKeys(entry, nextPath, depth + 1, findings);
  }
  return findings;
}

export function redactPatientAndPiiText(input, { max = 2000, multiline = true } = {}) {
  let clean = sanitizePlainText(input, { max, multiline });
  const findings = [];
  for (const rule of SENSITIVE_TEXT_RULES) {
    const checkRegex = new RegExp(rule.regex.source, rule.regex.flags);
    if (checkRegex.test(clean)) {
      findings.push(rule.label);
      clean = clean.replace(new RegExp(rule.regex.source, rule.regex.flags), rule.replacement);
    }
  }
  return {
    sanitizedText: clean,
    hadSensitiveContent: findings.length > 0,
    findings: Array.from(new Set(findings)),
  };
}

export function scanObjectForSensitiveText(value, path = '', depth = 0, findings = []) {
  if (value === null || value === undefined || depth > 8) return findings;
  if (typeof value === 'string') {
    if (path.endsWith('.facilityCode') || path === 'facilityCode') return findings;
    const redaction = redactPatientAndPiiText(value);
    if (redaction.hadSensitiveContent) {
      findings.push({ path, findings: redaction.findings });
    }
    return findings;
  }
  if (Array.isArray(value)) {
    value.forEach((item, idx) =>
      scanObjectForSensitiveText(item, `${path}[${idx}]`, depth + 1, findings),
    );
    return findings;
  }
  if (typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      scanObjectForSensitiveText(v, path ? `${path}.${k}` : k, depth + 1, findings);
    }
  }
  return findings;
}

export function stripForbiddenKeysDeep(value, depth = 0) {
  if (value === null || typeof value !== 'object' || depth > 8) return value;
  if (Array.isArray(value)) return value.map((item) => stripForbiddenKeysDeep(item, depth + 1));
  const out = {};
  for (const [k, v] of Object.entries(value)) {
    const normalizedKey = k.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (FORBIDDEN_KEY_SET.has(normalizedKey)) continue;
    out[k] = stripForbiddenKeysDeep(v, depth + 1);
  }
  return out;
}

export function csvSafeCell(value) {
  const text = sanitizePlainText(String(value ?? ''), { max: 2000, multiline: false });
  const formulaSafe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  if (/[",\n]/.test(formulaSafe)) {
    return `"${formulaSafe.replace(/"/g, '""')}"`;
  }
  return formulaSafe;
}

export function buildSafeExportBundle({
  officialRecords = [],
  derivedIndicators = [],
  publicSubmissions = [],
  includePublicSubmissions = false,
  role = ROLES.PUBLIC_VIEWER,
} = {}) {
  if (includePublicSubmissions) {
    assertPermission(role, PERMISSIONS.EXPORT_PUBLIC_SUBMISSIONS);
  }
  const bundle = {
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    disclaimer: OUT_OF_SCOPE_NOTICE,
    patientDataPolicy: RETENTION_POLICY.patientAndPersonalPii,
    dataLayersIncluded: includePublicSubmissions
      ? [DATA_LAYERS.OFFICIAL, DATA_LAYERS.DERIVED, DATA_LAYERS.PUBLIC_SUBMISSION]
      : [DATA_LAYERS.OFFICIAL, DATA_LAYERS.DERIVED],
    officialRecords: stripForbiddenKeysDeep(officialRecords),
    derivedIndicators: stripForbiddenKeysDeep(
      derivedIndicators.map((item) => ({
        ...item,
        dataLayer: DATA_LAYERS.DERIVED,
        isOfficialFact: false,
      })),
    ),
  };
  if (includePublicSubmissions) {
    bundle.publicSubmissions = stripForbiddenKeysDeep(
      publicSubmissions.map((item) => ({
        ...item,
        dataLayer: DATA_LAYERS.PUBLIC_SUBMISSION,
        verifiedOfficial: false,
      })),
    );
  }
  assertNoForbiddenOutOfScopeClaims(bundle, 'PublicExportBundle');
  return bundle;
}
