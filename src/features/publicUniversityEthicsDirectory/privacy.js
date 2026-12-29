/**
 * @file privacy.js
 * @description Zero participant/confidential-protocol data guards, automated
 * sensitive-text redaction, official institutional URL/contact validation,
 * RBAC permission matrix, editorial moderation transitions, retention policy,
 * and disclaimer-preserving CSV/JSON exports (#5612).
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
  [ROLES.PUBLIC_VIEWER]: 'Public Viewer (Researcher / Participant)',
  [ROLES.CONTRIBUTOR]: 'Institutional Observer / Contributor',
  [ROLES.REVIEWER]: 'Editorial Moderator / Reviewer',
  [ROLES.EDITOR]: 'Directory Registry Editor',
  [ROLES.MAINTAINER]: 'Directory Maintainer',
});

export const PERMISSIONS = Object.freeze({
  READ_PUBLIC_DIRECTORY: 'read_public_directory',
  INSPECT_PROVENANCE: 'inspect_provenance',
  SUBMIT_PUBLIC_NOTE: 'submit_public_note',
  EXPORT_PUBLIC_DIRECTORY: 'export_public_directory',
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
    PERMISSIONS.READ_PUBLIC_DIRECTORY,
    PERMISSIONS.INSPECT_PROVENANCE,
    PERMISSIONS.SUBMIT_PUBLIC_NOTE,
    PERMISSIONS.EXPORT_PUBLIC_DIRECTORY,
  ]),
  [ROLES.CONTRIBUTOR]: Object.freeze([
    PERMISSIONS.READ_PUBLIC_DIRECTORY,
    PERMISSIONS.INSPECT_PROVENANCE,
    PERMISSIONS.SUBMIT_PUBLIC_NOTE,
    PERMISSIONS.EXPORT_PUBLIC_DIRECTORY,
    PERMISSIONS.VIEW_MODERATION_QUEUE,
  ]),
  [ROLES.REVIEWER]: Object.freeze([
    PERMISSIONS.READ_PUBLIC_DIRECTORY,
    PERMISSIONS.INSPECT_PROVENANCE,
    PERMISSIONS.SUBMIT_PUBLIC_NOTE,
    PERMISSIONS.EXPORT_PUBLIC_DIRECTORY,
    PERMISSIONS.VIEW_MODERATION_QUEUE,
    PERMISSIONS.TRIAGE_MODERATION_ITEM,
    PERMISSIONS.VERIFY_MODERATION_ITEM,
    PERMISSIONS.VIEW_AUDIT_TRAIL,
  ]),
  [ROLES.EDITOR]: Object.freeze([
    PERMISSIONS.READ_PUBLIC_DIRECTORY,
    PERMISSIONS.INSPECT_PROVENANCE,
    PERMISSIONS.SUBMIT_PUBLIC_NOTE,
    PERMISSIONS.EXPORT_PUBLIC_DIRECTORY,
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

const OFFICIAL_DOMAIN_SUFFIX_RE = /\.(?:ac\.in|edu\.in|res\.in|gov\.in|nic\.in)$/i;

/**
 * Accepts only HTTPS official university or government ethics portal URLs.
 */
export function isOfficialInstitutionalUrl(value) {
  const safe = safeHttpUrl(value);
  if (!safe) return false;
  try {
    const parsed = new URL(safe);
    return parsed.protocol === 'https:' && OFFICIAL_DOMAIN_SUFFIX_RE.test(parsed.hostname);
  } catch {
    return false;
  }
}

/**
 * Validates that a committee process email belongs to an institutional domain (never personal Gmail/etc.).
 */
export function isOfficialInstitutionalEmail(value) {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim().toLowerCase();
  const match = trimmed.match(/^[a-z0-9._%+-]{2,64}@([a-z0-9.-]{2,253})$/);
  if (!match) return false;
  return OFFICIAL_DOMAIN_SUFFIX_RE.test(match[1]);
}

/**
 * Keys strictly blocked across ingestion, records, moderation, and exports so
 * zero participant data, clinical notes, personal contacts, or confidential protocol
 * payloads are ever collected or published.
 */
export const FORBIDDEN_SENSITIVE_AND_PROTOCOL_KEYS = Object.freeze([
  'participantname',
  'participantid',
  'subjectid',
  'subjectname',
  'patientname',
  'patientid',
  'abhaid',
  'abhanumber',
  'mrn',
  'uhid',
  'enrolledsubjectcount',
  'protocolfulltext',
  'confidentialprotocol',
  'unpublishedprotocol',
  'unpublishedhypothesis',
  'studyprotocolpdf',
  'clinicaltrialdossier',
  'signedconsentform',
  'signedconsentscan',
  'adverseeventreport',
  'seriousadverseevent',
  'casereportform',
  'crfpayload',
  'biospecimenid',
  'drugformulation',
  'principalinvestigatorphone',
  'investigatorpersonalemail',
  'reviewerpersonalphone',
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
  'bankaccount',
  'ifsc',
  'upiid',
  'otp',
  'password',
  'passcode',
  'authtoken',
  'secretkey',
  'filebase64',
  'uploadedprotocolfile',
]);

const FORBIDDEN_KEY_SET = new Set([
  ...FORBIDDEN_SENSITIVE_AND_PROTOCOL_KEYS,
  ...FORBIDDEN_OUT_OF_SCOPE_KEYS.map((k) => k.toLowerCase().replace(/[^a-z0-9]/g, '')),
]);

const SENSITIVE_TEXT_RULES = Object.freeze([
  {
    name: 'credential',
    label: 'credential / token / OTP',
    regex: /\b(?:otp|passcode|password|pin|auth_?token|access_?token|api_?key|secret|bearer)\b\s*[:=]?\s*[A-Za-z0-9._-]{6,}/gi,
    replacement: '[REDACTED_CREDENTIAL]',
  },
  {
    name: 'participant_id',
    label: 'participant / patient / subject identifier',
    regex: /\b(?:PARTICIPANT|SUBJECT|PATIENT|UHID|MRN|ABHA|CRF|SAE)[-_:\s#]*[A-Z0-9]{2,}(?:[-\s]\d{2,})*\b/gi,
    replacement: '[REDACTED_PARTICIPANT_ID]',
  },
  {
    name: 'confidential_protocol',
    label: 'confidential protocol or clinical case detail',
    regex: /\b(?:confidential\s+protocol|protocol\s+text|unpublished\s+hypothesis|adverse\s+event\s+case|signed\s+consent\s+of|drug\s+formulation)\b\s*[:=-]?[^\n.;]*/gi,
    replacement: '[REDACTED_PROTOCOL_CONTENT]',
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
    name: 'labeled_person',
    label: 'named participant / investigator / person',
    regex: /\b(?:Participant|Patient|Subject|PI|Investigator|Student|Researcher|Complainant|Applicant|Volunteer)\s*[:=-]\s*[A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2}/gi,
    replacement: '[REDACTED_PERSON]',
  },
  {
    name: 'honorific_name',
    label: 'honorific personal name',
    regex: /\b(?:Mr\.|Mrs\.|Ms\.|Shri|Smt\.|Dr\.|Prof\.)\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2}\b/g,
    replacement: '[REDACTED_PERSON]',
  },
]);

export function redactSensitiveAndProtocolText(input) {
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
    const check = redactSensitiveAndProtocolText(value);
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
    // Allow structured institutional desk email on official processContact.deskEmail when verified institutional domain.
    if (
      key === 'deskEmail' &&
      prefix.endsWith('publicProcessContact') &&
      isOfficialInstitutionalEmail(child)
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
 * Validates that an official committee's public process contact exposes only an
 * institutional desk title, institutional domain email, office hours, and portal URL
 * — never a personal mobile phone or personal email address.
 */
export function validatePublicProcessContact(contact) {
  const errors = [];
  if (!contact || typeof contact !== 'object' || Array.isArray(contact)) {
    return { valid: false, errors: ['publicProcessContact must be an object.'] };
  }
  if (!contact.deskTitle || typeof contact.deskTitle !== 'string' || !contact.deskTitle.trim()) {
    errors.push('publicProcessContact.deskTitle is required.');
  }
  if (contact.deskEmail && !isOfficialInstitutionalEmail(contact.deskEmail)) {
    errors.push(
      `publicProcessContact.deskEmail "${contact.deskEmail}" must use an institutional domain (.ac.in, .edu.in, .res.in, .gov.in, .nic.in).`,
    );
  }
  if (contact.inquiryPortalUrl && !isOfficialInstitutionalUrl(contact.inquiryPortalUrl)) {
    errors.push('publicProcessContact.inquiryPortalUrl must be an official HTTPS institutional URL.');
  }
  const phonePattern = /(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b/;
  if (contact.officePhone && phonePattern.test(String(contact.officePhone))) {
    errors.push('publicProcessContact.officePhone must not expose a personal mobile number.');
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
    'Official institutional committee profiles, published guidance SOPs, meeting notices, registration disclosures, effective periods, SHA-256 checksums, and archivedHistory snapshots are retained permanently for public procedural auditability.',
  derivedIndicators:
    'Derived freshness ages, completeness summaries, and routing notes are computed ephemerally at read time (isOfficialFact: false) and are never persisted as official committee rulings.',
  publicSubmissions:
    'Public procedural notes and broken-link reports are automatically scrubbed of participant/protocol identifiers on intake, excluded from default exports, and retained locally up to 180 days pending institutional verification.',
  participantAndProtocolData:
    'Zero retention: participant identities, clinical/medical IDs, unpublished protocol texts, signed consent scans, and personal contacts are rejected at ingestion, redacted on submission intake, and stripped from exports.',
});

export function buildSafeExportBundle({
  officialRecords = [],
  derivedIndicators = [],
  publicSubmissions = [],
  includePublicSubmissions = false,
  role = ROLES.PUBLIC_VIEWER,
  exportedAt = new Date().toISOString(),
}) {
  assertPermission(role, PERMISSIONS.EXPORT_PUBLIC_DIRECTORY);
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
