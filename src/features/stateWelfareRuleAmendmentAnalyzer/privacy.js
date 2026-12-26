/**
 * @file privacy.js
 * @description Privacy-by-default safeguards, PII/sensitive-field rejection and redaction,
 * official .gov.in/.nic.in URL enforcement, formula-safe CSV output, and editorial role boundaries
 * for the State Welfare Scheme Rule Amendment Impact & Transition Analyzer (#5600).
 */

import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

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
  [ROLES.EDITOR]: 'Rule Registry Editor',
  [ROLES.MAINTAINER]: 'Feature Maintainer',
});

export const PERMISSIONS = Object.freeze({
  READ_PUBLIC: 'read_public',
  EXPORT_PUBLIC: 'export_public',
  SUBMIT_COMMUNITY_NOTE: 'submit_community_note',
  VIEW_REVIEW_QUEUE: 'view_review_queue',
  TRIAGE_REVIEW: 'triage_review',
  VERIFY_AMENDMENT: 'verify_amendment',
  INGEST_RECORDS: 'ingest_records',
  VIEW_AUDIT_TRAIL: 'view_audit_trail',
});

const ROLE_PERMISSION_MAP = Object.freeze({
  [ROLES.PUBLIC_VIEWER]: Object.freeze([
    PERMISSIONS.READ_PUBLIC,
    PERMISSIONS.EXPORT_PUBLIC,
    PERMISSIONS.SUBMIT_COMMUNITY_NOTE,
  ]),
  [ROLES.CONTRIBUTOR]: Object.freeze([
    PERMISSIONS.READ_PUBLIC,
    PERMISSIONS.EXPORT_PUBLIC,
    PERMISSIONS.SUBMIT_COMMUNITY_NOTE,
    PERMISSIONS.VIEW_REVIEW_QUEUE,
  ]),
  [ROLES.REVIEWER]: Object.freeze([
    PERMISSIONS.READ_PUBLIC,
    PERMISSIONS.EXPORT_PUBLIC,
    PERMISSIONS.SUBMIT_COMMUNITY_NOTE,
    PERMISSIONS.VIEW_REVIEW_QUEUE,
    PERMISSIONS.TRIAGE_REVIEW,
    PERMISSIONS.VERIFY_AMENDMENT,
    PERMISSIONS.VIEW_AUDIT_TRAIL,
  ]),
  [ROLES.EDITOR]: Object.freeze([
    PERMISSIONS.READ_PUBLIC,
    PERMISSIONS.EXPORT_PUBLIC,
    PERMISSIONS.SUBMIT_COMMUNITY_NOTE,
    PERMISSIONS.VIEW_REVIEW_QUEUE,
    PERMISSIONS.TRIAGE_REVIEW,
    PERMISSIONS.VERIFY_AMENDMENT,
    PERMISSIONS.INGEST_RECORDS,
    PERMISSIONS.VIEW_AUDIT_TRAIL,
  ]),
  [ROLES.MAINTAINER]: Object.freeze(Object.values(PERMISSIONS)),
});

export const FORBIDDEN_SENSITIVE_KEYS = Object.freeze([
  'aadhaar',
  'aadhaarnumber',
  'pan',
  'pannumber',
  'bankaccount',
  'accountnumber',
  'ifsc',
  'upiid',
  'rationcardnumber',
  'bplcardnumber',
  'pensionid',
  'beneficiaryid',
  'applicantname',
  'mobilenumber',
  'phone',
  'email',
  'otp',
  'password',
  'passcode',
  'authtoken',
  'secretkey',
  'filedata',
  'filebase64',
  'uploadedfile',
  'documentblob',
]);

const SECRET_RE = /\b(?:otp|passcode|password|pin|auth_?token|access_?token|api_?key|secret)\b\s*[:=]\s*\S+/gi;
const EMAIL_RE = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const PHONE_RE = /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g;
const AADHAAR_SPACED_RE = /\b\d{4}[\s-]\d{4}[\s-]\d{4}\b/g;
const AADHAAR_COMPACT_RE = /\b\d{12}\b/g;
const PAN_RE = /\b[A-Z]{5}\d{4}[A-Z]\b/gi;
const IFSC_RE = /\b[A-Z]{4}0[A-Z0-9]{6}\b/g;
const BENEFIT_ID_RE = /\b(?:RC|BPL|PEN|BEN|UAN|PMK|AADH)[-/]?\d{4,14}\b/gi;
const LONG_DIGITS_RE = /\b\d{9,18}\b/g;
const HONORIFIC_NAME_RE =
  /\b(Shri|Smt\.?|Mr\.?|Mrs\.?|Ms\.?|Dr\.?|Late)\s+([A-Z][a-zA-Z.'-]*(?:\s+[A-Z][a-zA-Z.'-]*){0,2})/g;

const PII_RULES = Object.freeze([
  { key: 'secret', label: 'credential / OTP / token', regex: SECRET_RE, replacement: '[REDACTED-CREDENTIAL]' },
  { key: 'email', label: 'email address', regex: EMAIL_RE, replacement: '[REDACTED-EMAIL]' },
  { key: 'phone', label: 'phone number', regex: PHONE_RE, replacement: '[REDACTED-PHONE]' },
  { key: 'aadhaar_spaced', label: '12-digit ID', regex: AADHAAR_SPACED_RE, replacement: '[REDACTED-ID]' },
  { key: 'aadhaar_compact', label: '12-digit ID', regex: AADHAAR_COMPACT_RE, replacement: '[REDACTED-ID]' },
  { key: 'pan', label: 'PAN', regex: PAN_RE, replacement: '[REDACTED-PAN]' },
  { key: 'ifsc', label: 'IFSC code', regex: IFSC_RE, replacement: '[REDACTED-IFSC]' },
  { key: 'benefit_id', label: 'beneficiary / ration / pension ID', regex: BENEFIT_ID_RE, replacement: '[REDACTED-BENEFIT-ID]' },
  { key: 'long_digits', label: 'long numeric account/ID', regex: LONG_DIGITS_RE, replacement: '[REDACTED-NUMBER]' },
  { key: 'person_name', label: 'named individual', regex: HONORIFIC_NAME_RE, replacement: '$1 [REDACTED-NAME]' },
]);

export const RETENTION_POLICY = Object.freeze({
  officialRuleVersions: 'Retained permanently in immutable version history with supersession links and verification dates.',
  amendmentsAndTransitions: 'Effective-date and transitional clauses retained indefinitely for retrospective audit.',
  communitySubmissions: 'Sanitized on intake; personal identifiers stripped immediately and never stored.',
  localWorkspaceState: 'Stored client-side only under civicbridge_welfare_amendment_analyzer_v1; user-clearable anytime.',
});

/**
 * Validates that a URL is an HTTPS link pointing strictly to an Indian government
 * (.gov.in or .nic.in) hostname with no embedded credentials or control chars.
 */
export function isOfficialGovUrl(rawUrl) {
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

/**
 * Recursively inspects objects/arrays for prohibited PII, credential, or document-upload keys.
 */
export function findForbiddenSensitiveKeys(value, path = '', depth = 0, out = []) {
  if (value === null || typeof value !== 'object' || depth > 8) return out;
  if (Array.isArray(value)) {
    value.forEach((item, idx) => findForbiddenSensitiveKeys(item, `${path}[${idx}]`, depth + 1, out));
    return out;
  }
  const forbiddenSet = new Set(FORBIDDEN_SENSITIVE_KEYS);
  for (const [key, entry] of Object.entries(value)) {
    const fullPath = path ? `${path}.${key}` : key;
    if (forbiddenSet.has(key.toLowerCase().replace(/[^a-z0-9]/g, ''))) {
      out.push(fullPath);
    }
    findForbiddenSensitiveKeys(entry, fullPath, depth + 1, out);
  }
  return out;
}

/**
 * Strips HTML/control chars and redacts personal/sensitive identifiers from free text.
 */
export function redactSensitiveText(input, { max = 2000 } = {}) {
  let clean = sanitizePlainText(input, { max, multiline: true });
  const findings = [];
  for (const rule of PII_RULES) {
    const regex = new RegExp(rule.regex.source, rule.regex.flags);
    if (regex.test(clean)) {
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

export function canPerformAction(role, permission) {
  const effectiveRole = ROLE_PERMISSION_MAP[role] ? role : ROLES.PUBLIC_VIEWER;
  return ROLE_PERMISSION_MAP[effectiveRole].includes(permission);
}

export function assertPermission(role, permission) {
  if (!canPerformAction(role, permission)) {
    const label = ROLE_LABELS[role] || ROLES.PUBLIC_VIEWER;
    throw new Error(`Permission denied: role "${label}" cannot perform "${permission}".`);
  }
}

/**
 * Neutralizes spreadsheet formula injection prefixes (=, +, -, @, \t, \r) and escapes CSV cells.
 */
export function csvSafeCell(value) {
  const text = sanitizePlainText(String(value ?? ''), { max: 2000, multiline: false });
  const formulaSafe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  if (/[",\n]/.test(formulaSafe)) {
    return `"${formulaSafe.replace(/"/g, '""')}"`;
  }
  return formulaSafe;
}
