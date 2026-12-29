/**
 * @file privacy.js
 * @description Zero resident-identity and sensitive case-record guards, automated
 * resident/personal PII redaction, official government portal URL/desk validation,
 * RBAC permission matrix, editorial moderation transitions, retention policy,
 * and disclaimer-preserving CSV/JSON exports (#5614).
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
  [ROLES.PUBLIC_VIEWER]: 'Public Viewer (Citizen / Researcher)',
  [ROLES.CONTRIBUTOR]: 'Civic Observer / Contributor',
  [ROLES.REVIEWER]: 'Editorial Moderator / Reviewer',
  [ROLES.EDITOR]: 'Tracker Registry Editor',
  [ROLES.MAINTAINER]: 'Tracker Maintainer',
});

export const PERMISSIONS = Object.freeze({
  READ_PUBLIC_TRACKER: 'read_public_tracker',
  INSPECT_PROVENANCE: 'inspect_provenance',
  SUBMIT_PUBLIC_NOTE: 'submit_public_note',
  EXPORT_PUBLIC_TRACKER: 'export_public_tracker',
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
    PERMISSIONS.READ_PUBLIC_TRACKER,
    PERMISSIONS.INSPECT_PROVENANCE,
    PERMISSIONS.SUBMIT_PUBLIC_NOTE,
    PERMISSIONS.EXPORT_PUBLIC_TRACKER,
  ]),
  [ROLES.CONTRIBUTOR]: Object.freeze([
    PERMISSIONS.READ_PUBLIC_TRACKER,
    PERMISSIONS.INSPECT_PROVENANCE,
    PERMISSIONS.SUBMIT_PUBLIC_NOTE,
    PERMISSIONS.EXPORT_PUBLIC_TRACKER,
    PERMISSIONS.VIEW_MODERATION_QUEUE,
  ]),
  [ROLES.REVIEWER]: Object.freeze([
    PERMISSIONS.READ_PUBLIC_TRACKER,
    PERMISSIONS.INSPECT_PROVENANCE,
    PERMISSIONS.SUBMIT_PUBLIC_NOTE,
    PERMISSIONS.EXPORT_PUBLIC_TRACKER,
    PERMISSIONS.VIEW_MODERATION_QUEUE,
    PERMISSIONS.TRIAGE_MODERATION_ITEM,
    PERMISSIONS.VERIFY_MODERATION_ITEM,
    PERMISSIONS.VIEW_AUDIT_TRAIL,
  ]),
  [ROLES.EDITOR]: Object.freeze([
    PERMISSIONS.READ_PUBLIC_TRACKER,
    PERMISSIONS.INSPECT_PROVENANCE,
    PERMISSIONS.SUBMIT_PUBLIC_NOTE,
    PERMISSIONS.EXPORT_PUBLIC_TRACKER,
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

const OFFICIAL_GOV_DOMAIN_SUFFIX_RE = /\.(?:gov\.in|nic\.in)$/i;

/**
 * Accepts only HTTPS official district, state, or central government portal URLs.
 */
export function isOfficialGovernmentUrl(value) {
  const safe = safeHttpUrl(value);
  if (!safe) return false;
  try {
    const parsed = new URL(safe);
    return parsed.protocol === 'https:' && OFFICIAL_GOV_DOMAIN_SUFFIX_RE.test(parsed.hostname);
  } catch {
    return false;
  }
}

/**
 * Validates that a public shelter monitoring desk email uses an official .gov.in/.nic.in domain.
 */
export function isOfficialGovernmentEmail(value) {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim().toLowerCase();
  const match = trimmed.match(/^[a-z0-9._%+-]{2,64}@([a-z0-9.-]{2,253})$/);
  if (!match) return false;
  return OFFICIAL_GOV_DOMAIN_SUFFIX_RE.test(match[1]);
}

/**
 * Keys strictly blocked across ingestion, records, moderation, and exports so
 * zero shelter resident identities, personal case files, medical records, or
 * personal contacts are ever collected or displayed.
 */
export const FORBIDDEN_RESIDENT_AND_SENSITIVE_KEYS = Object.freeze([
  'residentname',
  'residentid',
  'residentlist',
  'residentroster',
  'inmatename',
  'inmateid',
  'occupantname',
  'occupantid',
  'beneficiaryname',
  'beneficiaryid',
  'childname',
  'childid',
  'womanname',
  'seniorname',
  'wardresidentname',
  'casefilenumber',
  'casehistory',
  'counselingnotes',
  'medicaldiagnosis',
  'medicalrecord',
  'firnumber',
  'policestationdiary',
  'guardianname',
  'guardianphone',
  'familycontact',
  'emergencycontactperson',
  'aadhaar',
  'aadhar',
  'aadhaarnumber',
  'pan',
  'pannumber',
  'phone',
  'phonenumber',
  'mobilenumber',
  'personalemail',
  'homeaddress',
  'dob',
  'dateofbirth',
  'photobase64',
  'biometricid',
  'bankaccount',
  'ifsc',
  'upiid',
  'otp',
  'password',
  'passcode',
  'authtoken',
  'secretkey',
  'filebase64',
]);

const FORBIDDEN_KEY_SET = new Set([
  ...FORBIDDEN_RESIDENT_AND_SENSITIVE_KEYS,
  ...FORBIDDEN_OUT_OF_SCOPE_KEYS.map((k) => k.toLowerCase().replace(/[^a-z0-9]/g, '')),
]);

const SENSITIVE_TEXT_RULES = Object.freeze([
  {
    name: 'credential',
    label: 'credential / token / OTP',
    regex:
      /\b(?:otp|passcode|password|pin|auth_?token|access_?token|api_?key|secret|bearer)\b\s*[:=]?\s*[A-Za-z0-9._-]{6,}/gi,
    replacement: '[REDACTED_CREDENTIAL]',
  },
  {
    name: 'resident_id',
    label: 'resident / inmate / case identifier',
    regex:
      /\b(?:RESIDENT|INMATE|OCCUPANT|CASE[-_]?FILE|FIR|UHID|MRN|ABHA|CWC)[-_:\s#]*[A-Z0-9]{2,}(?:[-\s/]\d{2,})*\b/gi,
    replacement: '[REDACTED_RESIDENT_ID]',
  },
  {
    name: 'aadhaar_spaced',
    label: 'Aadhaar-like 12-digit ID',
    regex: /\b\d{4}[\s-]\d{4}[\s-]\d{4}\b/g,
    replacement: '[REDACTED_ID]',
  },
  {
    name: 'aadhaar_compact',
    label: '12-digit identifier',
    regex: /\b\d{12}\b/g,
    replacement: '[REDACTED_ID]',
  },
  {
    name: 'pan',
    label: 'PAN identifier',
    regex: /\b[A-Z]{5}\d{4}[A-Z]\b/g,
    replacement: '[REDACTED_PAN]',
  },
  {
    name: 'phone',
    label: 'personal phone number',
    regex: /(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b/g,
    replacement: '[REDACTED_PHONE]',
  },
  {
    name: 'email',
    label: 'email address',
    regex: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
    replacement: '[REDACTED_EMAIL]',
  },
  {
    name: 'labeled_resident',
    label: 'named resident / inmate / guardian / person',
    regex:
      /\b(?:Resident|Inmate|Occupant|Beneficiary|Child|Woman|Senior|Guardian|Complainant|Applicant|Victim)\s*[:=-]\s*[A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2}/gi,
    replacement: '[REDACTED_RESIDENT_NAME]',
  },
  {
    name: 'honorific_name',
    label: 'honorific personal name',
    regex:
      /\b(?:Mr\.|Mrs\.|Ms\.|Shri|Smt\.|Kumari|Master|Dr\.)\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2}\b/g,
    replacement: '[REDACTED_PERSON]',
  },
]);

export function redactResidentAndSensitiveText(input) {
  const plain = sanitizePlainText(input, { max: 4000, multiline: true });
  if (!plain) {
    return { sanitizedText: '', hadSensitiveContent: false, redactions: [] };
  }
  let text = plain;
  const redactions = [];
  for (const rule of SENSITIVE_TEXT_RULES) {
    const matches = text.match(rule.regex);
    if (matches && matches.length > 0) {
      redactions.push({ type: rule.name, label: rule.label, count: matches.length });
      text = text.replace(rule.regex, rule.replacement);
    }
  }
  return {
    sanitizedText: text,
    hadSensitiveContent: redactions.length > 0,
    redactions,
  };
}

export function findForbiddenSensitiveKeys(value, prefix = '') {
  if (!value || typeof value !== 'object') return [];
  if (Array.isArray(value)) {
    return value.flatMap((item, idx) => findForbiddenSensitiveKeys(item, `${prefix}[${idx}]`));
  }
  const hits = [];
  for (const [key, child] of Object.entries(value)) {
    const normalizedKey = key.toLowerCase().replace(/[^a-z0-9]/g, '');
    const path = prefix ? `${prefix}.${key}` : key;
    if (FORBIDDEN_KEY_SET.has(normalizedKey)) {
      hits.push(path);
    }
    if (child && typeof child === 'object') {
      hits.push(...findForbiddenSensitiveKeys(child, path));
    }
  }
  return hits;
}

export function scanObjectForSensitiveText(value, prefix = '') {
  if (typeof value === 'string') {
    const check = redactResidentAndSensitiveText(value);
    if (check.hadSensitiveContent) {
      return [{ path: prefix || 'value', redactions: check.redactions }];
    }
    return [];
  }
  if (!value || typeof value !== 'object') return [];
  if (Array.isArray(value)) {
    return value.flatMap((item, idx) => scanObjectForSensitiveText(item, `${prefix}[${idx}]`));
  }
  const hits = [];
  for (const [key, child] of Object.entries(value)) {
    // Allow structured government monitoring desk email on official publicEnquiryDesk.deskEmail.
    if (
      key === 'deskEmail' &&
      prefix.endsWith('publicEnquiryDesk') &&
      isOfficialGovernmentEmail(child)
    ) {
      continue;
    }
    hits.push(...scanObjectForSensitiveText(child, prefix ? `${prefix}.${key}` : key));
  }
  return hits;
}

export function stripForbiddenKeys(value) {
  if (Array.isArray(value)) return value.map(stripForbiddenKeys);
  if (!value || typeof value !== 'object') return value;
  const out = {};
  for (const [key, child] of Object.entries(value)) {
    const normalizedKey = key.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (FORBIDDEN_KEY_SET.has(normalizedKey)) continue;
    out[key] = stripForbiddenKeys(child);
  }
  return out;
}

/**
 * Validates that a district shelter monitoring desk exposes only institutional office info,
 * never personal mobile numbers or personal emails.
 */
export function validatePublicEnquiryDesk(desk) {
  const errors = [];
  if (!desk || typeof desk !== 'object' || Array.isArray(desk)) {
    return { valid: false, errors: ['publicEnquiryDesk must be an object.'] };
  }
  if (!desk.deskTitle || typeof desk.deskTitle !== 'string' || !desk.deskTitle.trim()) {
    errors.push('publicEnquiryDesk.deskTitle is required.');
  }
  if (desk.deskEmail && !isOfficialGovernmentEmail(desk.deskEmail)) {
    errors.push(
      `publicEnquiryDesk.deskEmail "${desk.deskEmail}" must use an official .gov.in or .nic.in domain.`,
    );
  }
  if (desk.portalUrl && !isOfficialGovernmentUrl(desk.portalUrl)) {
    errors.push('publicEnquiryDesk.portalUrl must be an official HTTPS .gov.in or .nic.in URL.');
  }
  const phonePattern = /(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b/;
  if (desk.officePhone && phonePattern.test(String(desk.officePhone))) {
    errors.push('publicEnquiryDesk.officePhone must not expose a personal mobile number.');
  }
  return { valid: errors.length === 0, errors };
}

export function csvSafeCell(value) {
  const text = value === null || value === undefined ? '' : String(value);
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export const RETENTION_POLICY = Object.freeze({
  officialRecords:
    'Official inspection summaries, recommendation notices, responsible authority action responses, follow-up inspection reports, closure verification memos, effective periods, SHA-256 checksums, and archivedHistory snapshots are retained permanently for public auditability.',
  derivedIndicators:
    'Derived indicators (response lag, verification age, documentation completeness flags, and non-certifying routing notes) are computed ephemerally at read time (isOfficialFact: false) and are never stored as official closure decisions.',
  publicSubmissions:
    'Public broken-link reports and civic observations are automatically scrubbed of resident and personal identifiers on intake, excluded from default CSV/JSON exports, and retained locally up to 180 days pending editorial verification against official government portals.',
  residentAndSensitiveData:
    'Zero retention: shelter resident names, resident/inmate IDs, case files, medical notes, family contacts, Aadhaar/PAN, and personal mobile numbers are rejected at ingestion, redacted on submission intake, and stripped from all exports.',
});

export function buildSafeExportBundle({
  officialRecords = [],
  derivedIndicators = [],
  publicSubmissions = [],
  includePublicSubmissions = false,
  role = ROLES.PUBLIC_VIEWER,
  exportedAt = new Date().toISOString(),
}) {
  assertPermission(role, PERMISSIONS.EXPORT_PUBLIC_TRACKER);
  if (includePublicSubmissions) {
    assertPermission(role, PERMISSIONS.EXPORT_PUBLIC_SUBMISSIONS);
  }

  const sanitizedOfficial = stripForbiddenKeys(officialRecords).map((record) => ({
    ...record,
    dataLayer: DATA_LAYERS.OFFICIAL,
  }));
  const sanitizedDerived = stripForbiddenKeys(derivedIndicators).map((indicator) => ({
    ...indicator,
    dataLayer: DATA_LAYERS.DERIVED,
    isOfficialFact: false,
    doesNotCertifySafety: true,
  }));

  const bundle = {
    schemaVersion: SCHEMA_VERSION,
    exportedAt,
    disclaimer: OUT_OF_SCOPE_NOTICE,
    retentionPolicy: RETENTION_POLICY,
    dataLayersIncluded: [DATA_LAYERS.OFFICIAL, DATA_LAYERS.DERIVED],
    officialRecords: sanitizedOfficial,
    derivedIndicators: sanitizedDerived,
  };

  if (includePublicSubmissions) {
    bundle.dataLayersIncluded.push(DATA_LAYERS.PUBLIC_SUBMISSION);
    bundle.publicSubmissions = stripForbiddenKeys(publicSubmissions).map((item) => ({
      ...item,
      dataLayer: DATA_LAYERS.PUBLIC_SUBMISSION,
      verifiedOfficial: false,
    }));
  }

  assertNoForbiddenOutOfScopeClaims(bundle, 'PublicExportBundle');
  return bundle;
}
