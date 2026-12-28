/**
 * @file privacy.js
 * @description Privacy-by-default safeguards, child/staff/personal PII blocking & redaction,
 * HTTPS .gov.in/.nic.in/.edu.in/.ac.in URL validation, editorial review queue state machine,
 * RBAC permission checks, and formula-safe CSV/JSON exports (#5601).
 */

import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';
import {
  DATA_LAYERS,
  FORBIDDEN_DECISION_KEYS,
  REVIEW_STATUSES,
  assertNoForbiddenDecisionClaims,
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
  [ROLES.CONTRIBUTOR]: 'Parent / SMC Contributor',
  [ROLES.REVIEWER]: 'Editorial Reviewer',
  [ROLES.EDITOR]: 'Data Registry Editor',
  [ROLES.MAINTAINER]: 'Portal Maintainer',
});

export const PERMISSIONS = Object.freeze({
  READ_PUBLIC_RECORDS: 'read_public_records',
  INSPECT_PROVENANCE: 'inspect_provenance',
  SUBMIT_COMMUNITY_NOTE: 'submit_community_note',
  EXPORT_OFFICIAL_RECORDS: 'export_official_records',
  VIEW_REVIEW_QUEUE: 'view_review_queue',
  TRIAGE_REVIEW_ITEM: 'triage_review_item',
  VERIFY_REVIEW_ITEM: 'verify_review_item',
  VIEW_AUDIT_TRAIL: 'view_audit_trail',
  RUN_INGESTION_BATCH: 'run_ingestion_batch',
  RESOLVE_REVIEW_ITEM: 'resolve_review_item',
  EXPORT_COMMUNITY_SUBMISSIONS: 'export_community_submissions',
  ARCHIVE_RECORD: 'archive_record',
});

const ROLE_PERMISSION_MATRIX = Object.freeze({
  [ROLES.PUBLIC_VIEWER]: Object.freeze([
    PERMISSIONS.READ_PUBLIC_RECORDS,
    PERMISSIONS.INSPECT_PROVENANCE,
    PERMISSIONS.SUBMIT_COMMUNITY_NOTE,
    PERMISSIONS.EXPORT_OFFICIAL_RECORDS,
  ]),
  [ROLES.CONTRIBUTOR]: Object.freeze([
    PERMISSIONS.READ_PUBLIC_RECORDS,
    PERMISSIONS.INSPECT_PROVENANCE,
    PERMISSIONS.SUBMIT_COMMUNITY_NOTE,
    PERMISSIONS.EXPORT_OFFICIAL_RECORDS,
    PERMISSIONS.VIEW_REVIEW_QUEUE,
  ]),
  [ROLES.REVIEWER]: Object.freeze([
    PERMISSIONS.READ_PUBLIC_RECORDS,
    PERMISSIONS.INSPECT_PROVENANCE,
    PERMISSIONS.SUBMIT_COMMUNITY_NOTE,
    PERMISSIONS.EXPORT_OFFICIAL_RECORDS,
    PERMISSIONS.VIEW_REVIEW_QUEUE,
    PERMISSIONS.TRIAGE_REVIEW_ITEM,
    PERMISSIONS.VERIFY_REVIEW_ITEM,
    PERMISSIONS.VIEW_AUDIT_TRAIL,
  ]),
  [ROLES.EDITOR]: Object.freeze([
    PERMISSIONS.READ_PUBLIC_RECORDS,
    PERMISSIONS.INSPECT_PROVENANCE,
    PERMISSIONS.SUBMIT_COMMUNITY_NOTE,
    PERMISSIONS.EXPORT_OFFICIAL_RECORDS,
    PERMISSIONS.VIEW_REVIEW_QUEUE,
    PERMISSIONS.TRIAGE_REVIEW_ITEM,
    PERMISSIONS.VERIFY_REVIEW_ITEM,
    PERMISSIONS.VIEW_AUDIT_TRAIL,
    PERMISSIONS.RUN_INGESTION_BATCH,
    PERMISSIONS.RESOLVE_REVIEW_ITEM,
    PERMISSIONS.EXPORT_COMMUNITY_SUBMISSIONS,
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
 * Keys strictly blocked at ingestion, community intake, and export to guarantee
 * zero exposure of child, student, parent, teacher, headmaster, or staff personal data.
 */
export const FORBIDDEN_SENSITIVE_KEYS = Object.freeze([
  'studentname',
  'childname',
  'pupilname',
  'apaarid',
  'penid',
  'studentid',
  'admissionnumber',
  'rollnumber',
  'parentname',
  'guardianname',
  'fathername',
  'mothername',
  'teachername',
  'principalname',
  'headmastername',
  'staffname',
  'engineername',
  'employeecode',
  'aadhaar',
  'aadhaarnumber',
  'pan',
  'pannumber',
  'bankaccount',
  'accountnumber',
  'ifsc',
  'upiid',
  'phone',
  'phonenumber',
  'mobilenumber',
  'email',
  'homeaddress',
  'gpscoordinates',
  'otp',
  'password',
  'passcode',
  'authtoken',
  'secretkey',
  'filebase64',
  'uploadedfile',
]);

const FORBIDDEN_KEY_SET = new Set([
  ...FORBIDDEN_SENSITIVE_KEYS,
  ...FORBIDDEN_DECISION_KEYS.map((k) => k.toLowerCase().replace(/[^a-z0-9]/g, '')),
]);

const PII_REDACTION_RULES = Object.freeze([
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
    name: 'aadhaar_spaced',
    label: '12-digit Aadhaar/APAAR ID',
    regex: /\b\d{4}[\s-]\d{4}[\s-]\d{4}\b/g,
    replacement: '[REDACTED_ID]',
  },
  {
    name: 'aadhaar_compact',
    label: '12-digit Aadhaar/APAAR ID',
    regex: /\b\d{12}\b/g,
    replacement: '[REDACTED_ID]',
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
    name: 'student_staff_id',
    label: 'student / staff ID',
    regex: /\b(?:APAAR|PEN|STD|EMP|TCH|ROLL)[-/]?\d{4,14}\b/gi,
    replacement: '[REDACTED_PERSON_ID]',
  },
  {
    name: 'labeled_person',
    label: 'labeled child or staff name',
    regex:
      /\b(Student|Child|Pupil|Parent|Guardian|Teacher|Principal|Headmaster|HM|Staff|Engineer|JE|AE)\s*:\s*([A-Z][a-zA-Z.'-]*(?:\s+[A-Z][a-zA-Z.'-]*){0,2})/g,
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
    name: 'long_digits',
    label: 'long numeric ID / bank account',
    regex: /\b\d{9,18}\b/g,
    replacement: '[REDACTED_NUMBER]',
  },
]);

export const RETENTION_POLICY = Object.freeze({
  officialRecords:
    'Archived versions, effective dates, and verification hashes are retained permanently for public auditability.',
  derivedValues:
    'Computed traceability scores, budget deltas, and estimates are ephemeral/deterministic views derived at read time.',
  communitySubmissions:
    'Automatically sanitized & PII-redacted before entering the local queue; excluded from official exports by default.',
  personalStudentOrStaffPii:
    'Zero retention: rejected at ingestion/schema validation, redacted on community intake, and stripped from all exports.',
  localOverlayStorage:
    'Client-side only under civicbridge_school_repair_traceability_v1; clearable anytime via Reset Local Sandbox.',
});

export function isOfficialGovernmentUrl(rawUrl) {
  const safe = safeHttpUrl(rawUrl);
  if (!safe) return false;
  try {
    const parsed = new URL(safe);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return (
      host.endsWith('.gov.in') ||
      host.endsWith('.nic.in') ||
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
    if (FORBIDDEN_KEY_SET.has(cleanKey)) {
      findings.push(nextPath);
    }
    findForbiddenSensitiveKeys(entry, nextPath, depth + 1, findings);
  }
  return findings;
}

export function redactSensitiveText(input, { max = 2000, multiline = true } = {}) {
  let clean = sanitizePlainText(input, { max, multiline });
  const findings = [];
  for (const rule of PII_REDACTION_RULES) {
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

export function scanObjectForPiiText(value, path = '', depth = 0, findings = []) {
  if (value === null || value === undefined || depth > 8) return findings;
  if (typeof value === 'string') {
    // Allow 11-digit UDISE+ school institutional codes ONLY when field is explicitly `udiseCode`
    if (path.endsWith('.udiseCode') || path === 'udiseCode') return findings;
    const redaction = redactSensitiveText(value);
    if (redaction.hadSensitiveContent) {
      findings.push({ path, findings: redaction.findings });
    }
    return findings;
  }
  if (Array.isArray(value)) {
    value.forEach((item, idx) => scanObjectForPiiText(item, `${path}[${idx}]`, depth + 1, findings));
    return findings;
  }
  if (typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      scanObjectForPiiText(v, path ? `${path}.${k}` : k, depth + 1, findings);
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
  derivedSummary = [],
  communitySubmissions = [],
  includeCommunity = false,
  role = ROLES.PUBLIC_VIEWER,
} = {}) {
  if (includeCommunity) {
    assertPermission(role, PERMISSIONS.EXPORT_COMMUNITY_SUBMISSIONS);
  }
  const bundle = {
    schemaVersion: '1.0.0',
    exportedAt: new Date().toISOString(),
    dataLayersIncluded: includeCommunity
      ? [DATA_LAYERS.OFFICIAL, DATA_LAYERS.DERIVED, DATA_LAYERS.COMMUNITY]
      : [DATA_LAYERS.OFFICIAL, DATA_LAYERS.DERIVED],
    officialRecords: stripForbiddenKeysDeep(officialRecords),
    derivedSummary: stripForbiddenKeysDeep(derivedSummary),
  };
  if (includeCommunity) {
    bundle.communitySubmissions = stripForbiddenKeysDeep(
      communitySubmissions.map((item) => ({ ...item, verifiedOfficial: false })),
    );
  }
  assertNoForbiddenDecisionClaims(bundle, 'ExportBundle');
  return bundle;
}
