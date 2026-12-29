/**
 * @file privacy.js
 * @description Privacy-by-design guards, zero personal-record enforcement,
 * sensitive-text redaction, official portal URL checks, RBAC editorial
 * boundary matrix, guarded review transitions, retention policy, and safe
 * disclaimer-preserving CSV/JSON evidence bundle exports (#5626).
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
  [ROLES.CONTRIBUTOR]: 'Civic Observer / Contributor',
  [ROLES.REVIEWER]: 'Human Editorial Reviewer',
  [ROLES.EDITOR]: 'Timeline Registry Editor',
  [ROLES.MAINTAINER]: 'Repository Maintainer',
});

export const PERMISSIONS = Object.freeze({
  READ_PUBLIC_TIMELINE: 'read_public_timeline',
  INSPECT_PROVENANCE: 'inspect_provenance',
  SUBMIT_USER_OBSERVATION: 'submit_user_observation',
  EXPORT_EVIDENCE_BUNDLE: 'export_evidence_bundle',
  VIEW_REVIEW_QUEUE: 'view_review_queue',
  TRIAGE_REVIEW_ITEM: 'triage_review_item',
  VERIFY_REVIEW_ITEM: 'verify_review_item',
  VIEW_AUDIT_TRAIL: 'view_audit_trail',
  RUN_INGESTION_BATCH: 'run_ingestion_batch',
  RESOLVE_REVIEW_ITEM: 'resolve_review_item',
  EXPORT_USER_OBSERVATIONS: 'export_user_observations',
  ARCHIVE_RECORD: 'archive_record',
});

const ROLE_PERMISSION_MATRIX = Object.freeze({
  [ROLES.PUBLIC_VIEWER]: Object.freeze([
    PERMISSIONS.READ_PUBLIC_TIMELINE,
    PERMISSIONS.INSPECT_PROVENANCE,
    PERMISSIONS.SUBMIT_USER_OBSERVATION,
    PERMISSIONS.EXPORT_EVIDENCE_BUNDLE,
  ]),
  [ROLES.CONTRIBUTOR]: Object.freeze([
    PERMISSIONS.READ_PUBLIC_TIMELINE,
    PERMISSIONS.INSPECT_PROVENANCE,
    PERMISSIONS.SUBMIT_USER_OBSERVATION,
    PERMISSIONS.EXPORT_EVIDENCE_BUNDLE,
    PERMISSIONS.VIEW_REVIEW_QUEUE,
  ]),
  [ROLES.REVIEWER]: Object.freeze([
    PERMISSIONS.READ_PUBLIC_TIMELINE,
    PERMISSIONS.INSPECT_PROVENANCE,
    PERMISSIONS.SUBMIT_USER_OBSERVATION,
    PERMISSIONS.EXPORT_EVIDENCE_BUNDLE,
    PERMISSIONS.VIEW_REVIEW_QUEUE,
    PERMISSIONS.TRIAGE_REVIEW_ITEM,
    PERMISSIONS.VERIFY_REVIEW_ITEM,
    PERMISSIONS.VIEW_AUDIT_TRAIL,
  ]),
  [ROLES.EDITOR]: Object.freeze([
    PERMISSIONS.READ_PUBLIC_TIMELINE,
    PERMISSIONS.INSPECT_PROVENANCE,
    PERMISSIONS.SUBMIT_USER_OBSERVATION,
    PERMISSIONS.EXPORT_EVIDENCE_BUNDLE,
    PERMISSIONS.VIEW_REVIEW_QUEUE,
    PERMISSIONS.TRIAGE_REVIEW_ITEM,
    PERMISSIONS.VERIFY_REVIEW_ITEM,
    PERMISSIONS.VIEW_AUDIT_TRAIL,
    PERMISSIONS.RUN_INGESTION_BATCH,
    PERMISSIONS.RESOLVE_REVIEW_ITEM,
    PERMISSIONS.EXPORT_USER_OBSERVATIONS,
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
  [REVIEW_STATUSES.QUEUED]: Object.freeze([
    REVIEW_STATUSES.UNDER_REVIEW,
    REVIEW_STATUSES.NEEDS_OFFICIAL_SOURCE,
    REVIEW_STATUSES.CONFLICT_UNRESOLVED,
    REVIEW_STATUSES.HELD_SENSITIVE,
    REVIEW_STATUSES.LEGAL_REVIEW_REQUIRED,
    REVIEW_STATUSES.REJECTED,
  ]),
  [REVIEW_STATUSES.UNDER_REVIEW]: Object.freeze([
    REVIEW_STATUSES.NEEDS_OFFICIAL_SOURCE,
    REVIEW_STATUSES.CONFLICT_UNRESOLVED,
    REVIEW_STATUSES.HELD_SENSITIVE,
    REVIEW_STATUSES.LEGAL_REVIEW_REQUIRED,
    REVIEW_STATUSES.VERIFIED_FOR_UPDATE,
    REVIEW_STATUSES.REJECTED,
  ]),
  [REVIEW_STATUSES.NEEDS_OFFICIAL_SOURCE]: Object.freeze([
    REVIEW_STATUSES.UNDER_REVIEW,
    REVIEW_STATUSES.VERIFIED_FOR_UPDATE,
    REVIEW_STATUSES.REJECTED,
  ]),
  [REVIEW_STATUSES.CONFLICT_UNRESOLVED]: Object.freeze([
    REVIEW_STATUSES.UNDER_REVIEW,
    REVIEW_STATUSES.LEGAL_REVIEW_REQUIRED,
    REVIEW_STATUSES.RESOLVED_BY_CORRIGENDUM,
  ]),
  [REVIEW_STATUSES.LEGAL_REVIEW_REQUIRED]: Object.freeze([
    REVIEW_STATUSES.UNDER_REVIEW,
    REVIEW_STATUSES.CONFLICT_UNRESOLVED,
    REVIEW_STATUSES.NEEDS_OFFICIAL_SOURCE,
    REVIEW_STATUSES.RESOLVED_BY_CORRIGENDUM,
    REVIEW_STATUSES.REJECTED,
  ]),
  [REVIEW_STATUSES.HELD_SENSITIVE]: Object.freeze([
    REVIEW_STATUSES.UNDER_REVIEW,
    REVIEW_STATUSES.REJECTED,
  ]),
  [REVIEW_STATUSES.VERIFIED_FOR_UPDATE]: Object.freeze([
    REVIEW_STATUSES.RESOLVED_BY_CORRIGENDUM,
    REVIEW_STATUSES.REJECTED,
  ]),
  [REVIEW_STATUSES.RESOLVED_BY_CORRIGENDUM]: Object.freeze([]),
  [REVIEW_STATUSES.REJECTED]: Object.freeze([]),
});

export function canTransitionReview(fromStatus, toStatus) {
  const allowed = ALLOWED_REVIEW_TRANSITIONS[fromStatus];
  return Array.isArray(allowed) && allowed.includes(toStatus);
}

export const RETENTION_POLICY = Object.freeze([
  Object.freeze({
    dataClass: 'Authority-published records & archived versions',
    layer: DATA_LAYERS.OFFICIAL,
    retention: 'Permanent public archive (superseded versions preserved in archivedHistory[])',
    exportDefault: 'Included with provenance, effective period, review date, and SHA-256 checksum',
  }),
  Object.freeze({
    dataClass: 'Derived timeline rollups & freshness indicators',
    layer: DATA_LAYERS.DERIVED,
    retention: 'Ephemeral read-time calculations (never stored as official findings)',
    exportDefault: 'Included clearly flagged isOfficialFact: false and withheld on conflict/outage',
  }),
  Object.freeze({
    dataClass: 'User-submitted civic observations',
    layer: DATA_LAYERS.USER_OBSERVATION,
    retention: 'Browser-local overlay only; scrubbed on intake, max 180 days pending verification',
    exportDefault: 'Excluded by default; separate opt-in export for editor/maintainer roles only',
  }),
  Object.freeze({
    dataClass: 'Human editorial review audit trail',
    layer: DATA_LAYERS.DERIVED,
    retention: '3 years (record IDs, category, role, status transition, timestamp only — zero PII)',
    exportDefault: 'Summary counts only',
  }),
  Object.freeze({
    dataClass: 'Personal records (names, phones, Aadhaar, PAN, GPS, private addresses)',
    layer: 'forbidden',
    retention: 'Zero retention — blocked at ingestion, auto-redacted on observation intake, stripped on export',
    exportDefault: 'Never exported',
  }),
]);

export const FORBIDDEN_PII_KEYS = Object.freeze([
  'aadhaar',
  'aadhaarNumber',
  'pan',
  'panNumber',
  'phone',
  'mobile',
  'phoneNumber',
  'personalPhone',
  'personalEmail',
  'email',
  'homeAddress',
  'residentialAddress',
  'gps',
  'exactCoordinates',
  'latitude',
  'longitude',
  'voterId',
  'passportNumber',
  'bankAccount',
  'ifsc',
  'password',
  'authToken',
  'accessToken',
  'reporterName',
  'complainantName',
  'citizenName',
  'residentName',
  'contractorPersonalName',
  'contractorPhone',
  'biometric',
]);

const FORBIDDEN_KEY_SET = new Set([
  ...FORBIDDEN_PII_KEYS.map((k) => k.toLowerCase()),
  ...FORBIDDEN_OUT_OF_SCOPE_KEYS.map((k) => k.toLowerCase()),
]);

const OFFICIAL_HOST_SUFFIXES = Object.freeze([
  '.gov.in',
  '.nic.in',
  '.org.in',
  '.ac.in',
  '.edu.in',
  '.res.in',
]);

/**
 * Checks whether a URL is an HTTPS link hosted on an approved official Indian public domain.
 */
export function isOfficialPortalUrl(value) {
  const safe = safeHttpUrl(value);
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

export function findForbiddenSensitiveKeys(value, path = 'root') {
  const matches = [];
  function walk(node, currentPath, depth) {
    if (!node || typeof node !== 'object' || depth > 8) return;
    if (Array.isArray(node)) {
      node.forEach((item, idx) => walk(item, `${currentPath}[${idx}]`, depth + 1));
      return;
    }
    for (const [key, entry] of Object.entries(node)) {
      if (FORBIDDEN_KEY_SET.has(key.toLowerCase())) {
        matches.push(`${currentPath}.${key}`);
      }
      walk(entry, `${currentPath}.${key}`, depth + 1);
    }
  }
  walk(value, path, 0);
  return matches;
}

const REDACTION_PATTERNS = Object.freeze([
  {
    type: 'bearer_token',
    regex: /\bBearer\s+[A-Za-z0-9._~+/=-]{8,}/gi,
    replacement: '[REDACTED_TOKEN]',
  },
  {
    type: 'jwt_token',
    regex: /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{6,}\b/g,
    replacement: '[REDACTED_TOKEN]',
  },
  {
    type: 'email',
    regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
    replacement: '[REDACTED_EMAIL]',
  },
  {
    type: 'aadhaar',
    regex: /\b[2-9]\d{3}[\s-]?\d{4}[\s-]?\d{4}\b/g,
    replacement: '[REDACTED_AADHAAR]',
  },
  {
    type: 'pan',
    regex: /\b[A-Z]{5}\d{4}[A-Z]\b/g,
    replacement: '[REDACTED_PAN]',
  },
  {
    type: 'ifsc',
    regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/g,
    replacement: '[REDACTED_IFSC]',
  },
  {
    type: 'phone',
    regex: /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g,
    replacement: '[REDACTED_PHONE]',
  },
  {
    type: 'vehicle_plate',
    regex: /\b[A-Z]{2}[\s-]?\d{2}[\s-]?[A-Z]{1,2}[\s-]?\d{4}\b/g,
    replacement: '[REDACTED_VEHICLE]',
  },
  {
    type: 'labeled_person',
    regex:
      /\b(?:reporter|complainant|resident|citizen|contractor|owner|officer|witness|alleged)\s*(?:name)?\s*[:=-]\s*[A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2}/gi,
    replacement: '[REDACTED_PERSON]',
  },
  {
    type: 'labeled_address',
    regex: /\b(?:home|residential|flat|house)\s*(?:address|no\.?)\s*[:=-]\s*[^.;\n]{4,80}/gi,
    replacement: '[REDACTED_ADDRESS]',
  },
]);

/**
 * Strips HTML/control chars and redacts personal identifiers from free text.
 */
export function redactSensitiveText(value, { max = 1200 } = {}) {
  let text = sanitizePlainText(value, { max });
  const redactions = [];
  for (const rule of REDACTION_PATTERNS) {
    if (rule.regex.test(text)) {
      redactions.push(rule.type);
    }
    rule.regex.lastIndex = 0;
    text = text.replace(rule.regex, rule.replacement);
    rule.regex.lastIndex = 0;
  }
  return {
    text,
    redacted: redactions.length > 0,
    redactions,
  };
}

export function scanObjectForSensitiveText(value, path = 'root') {
  const hits = [];
  function walk(node, currentPath, depth) {
    if (depth > 8 || node === null || node === undefined) return;
    if (typeof node === 'string') {
      const result = redactSensitiveText(node, { max: 4000 });
      if (result.redacted) {
        hits.push({ path: currentPath, types: result.redactions });
      }
      return;
    }
    if (Array.isArray(node)) {
      node.forEach((item, idx) => walk(item, `${currentPath}[${idx}]`, depth + 1));
      return;
    }
    if (typeof node === 'object') {
      for (const [key, entry] of Object.entries(node)) {
        if (key === 'sourceUrl' || key === 'officialPortalUrl' || key === 'checksum' || key === 'contentHash') {
          continue;
        }
        walk(entry, `${currentPath}.${key}`, depth + 1);
      }
    }
  }
  walk(value, path, 0);
  return hits;
}

/**
 * Neutralizes CSV spreadsheet formula injection (=, +, -, @, tab, CR).
 */
export function csvSafeCell(value) {
  let text = value === null || value === undefined ? '' : String(value);
  text = text.replace(/\r?\n/g, ' ');
  if (/^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }
  return `"${text.replace(/"/g, '""')}"`;
}

export function stripForbiddenKeysDeep(value, depth = 0) {
  if (depth > 10 || value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) {
    return value.map((item) => stripForbiddenKeysDeep(item, depth + 1));
  }
  const out = {};
  for (const [key, entry] of Object.entries(value)) {
    if (FORBIDDEN_KEY_SET.has(key.toLowerCase())) continue;
    out[key] = stripForbiddenKeysDeep(entry, depth + 1);
  }
  return out;
}

/**
 * Builds a privacy-safe, disclaimer-preserving JSON evidence bundle.
 * User-submitted observations are excluded by default and only added in a
 * segregated `separateUserObservations` field for authorized editor/maintainer roles.
 */
export function buildSafeEvidenceBundle({
  officialRecords = [],
  derivedSummary = {},
  provenanceIndex = [],
  healthSummary = {},
  userObservations = [],
  role = ROLES.PUBLIC_VIEWER,
  includeObservations = false,
  filtersApplied = {},
  referenceDate = '',
}) {
  const normalizedRole = normalizeRole(role);
  const canExportObservations =
    includeObservations && hasPermission(normalizedRole, PERMISSIONS.EXPORT_USER_OBSERVATIONS);

  const sanitizedOfficial = stripForbiddenKeysDeep(officialRecords);
  const sanitizedDerived = stripForbiddenKeysDeep({
    ...derivedSummary,
    isOfficialFact: false,
    doesNotCertifyEcologicalRecovery: true,
  });
  const violations = assertNoForbiddenOutOfScopeClaims(sanitizedOfficial);
  if (violations.length > 0) {
    throw new Error(`Export blocked: forbidden claim(s) detected: ${violations.join(', ')}.`);
  }

  const bundle = {
    bundleMeta: {
      schemaVersion: SCHEMA_VERSION,
      generatedAt: new Date().toISOString(),
      referenceDate,
      exportedByRole: normalizedRole,
      filtersApplied: stripForbiddenKeysDeep(filtersApplied),
      includesUserObservations: canExportObservations,
      retentionSummary: RETENTION_POLICY,
    },
    disclaimer: OUT_OF_SCOPE_NOTICE,
    doesNotCertifyEcologicalRecovery: true,
    healthSummary: stripForbiddenKeysDeep(healthSummary),
    officialRecords: sanitizedOfficial,
    derivedSummary: sanitizedDerived,
    provenanceIndex: stripForbiddenKeysDeep(provenanceIndex),
  };

  if (canExportObservations) {
    bundle.separateUserObservations = stripForbiddenKeysDeep(
      userObservations.map((obs) => ({
        ...obs,
        dataLayer: DATA_LAYERS.USER_OBSERVATION,
        verifiedOfficial: false,
      })),
    );
  }

  return bundle;
}
