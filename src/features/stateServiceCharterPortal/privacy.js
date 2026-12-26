/**
 * @file privacy.js
 * @description Privacy safeguards, official .gov.in/.nic.in URL enforcement, credential/upload
 * blocking, CSV formula-injection neutralization, and role-based access boundary enforcement
 * for the Public State Government Service Charter Revision & Department Compliance Disclosure
 * Portal (#5646).
 */

import { escapeHtml } from '../../utils/printHtml.js';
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
  [ROLES.CONTRIBUTOR]: 'Contributor',
  [ROLES.REVIEWER]: 'Editorial Reviewer',
  [ROLES.EDITOR]: 'Registry Editor',
  [ROLES.MAINTAINER]: 'Portal Maintainer',
});

export const PERMISSIONS = Object.freeze({
  READ_PUBLIC: 'read_public',
  EXPORT_PUBLIC: 'export_public',
  SUBMIT_CORRECTION: 'submit_correction',
  VIEW_QUEUE: 'view_queue',
  TRIAGE_CORRECTION: 'triage_correction',
  VERIFY_CORRECTION: 'verify_correction',
  FLAG_RECORD_HEALTH: 'flag_record_health',
  PUBLISH_OVERLAY: 'publish_overlay',
  INGEST_BATCH: 'ingest_batch',
  SUPERSEDE_VERSION: 'supersede_version',
  ARCHIVE_RECORD: 'archive_record',
  VIEW_AUDIT_LOG: 'view_audit_log',
});

const ROLE_PERMISSION_MAP = Object.freeze({
  [ROLES.PUBLIC_VIEWER]: Object.freeze([
    PERMISSIONS.READ_PUBLIC,
    PERMISSIONS.EXPORT_PUBLIC,
    PERMISSIONS.SUBMIT_CORRECTION,
  ]),
  [ROLES.CONTRIBUTOR]: Object.freeze([
    PERMISSIONS.READ_PUBLIC,
    PERMISSIONS.EXPORT_PUBLIC,
    PERMISSIONS.SUBMIT_CORRECTION,
    PERMISSIONS.VIEW_QUEUE,
  ]),
  [ROLES.REVIEWER]: Object.freeze([
    PERMISSIONS.READ_PUBLIC,
    PERMISSIONS.EXPORT_PUBLIC,
    PERMISSIONS.SUBMIT_CORRECTION,
    PERMISSIONS.VIEW_QUEUE,
    PERMISSIONS.TRIAGE_CORRECTION,
    PERMISSIONS.VERIFY_CORRECTION,
    PERMISSIONS.FLAG_RECORD_HEALTH,
    PERMISSIONS.VIEW_AUDIT_LOG,
  ]),
  [ROLES.EDITOR]: Object.freeze([
    PERMISSIONS.READ_PUBLIC,
    PERMISSIONS.EXPORT_PUBLIC,
    PERMISSIONS.SUBMIT_CORRECTION,
    PERMISSIONS.VIEW_QUEUE,
    PERMISSIONS.TRIAGE_CORRECTION,
    PERMISSIONS.VERIFY_CORRECTION,
    PERMISSIONS.FLAG_RECORD_HEALTH,
    PERMISSIONS.PUBLISH_OVERLAY,
    PERMISSIONS.INGEST_BATCH,
    PERMISSIONS.SUPERSEDE_VERSION,
    PERMISSIONS.VIEW_AUDIT_LOG,
  ]),
  [ROLES.MAINTAINER]: Object.freeze(Object.values(PERMISSIONS)),
});

export const FORBIDDEN_UPLOAD_AND_SECRET_KEYS = Object.freeze([
  'filedata',
  'filebase64',
  'uploadedfile',
  'attachmentblob',
  'documentblob',
  'password',
  'otp',
  'pin',
  'passcode',
  'authtoken',
  'accesstoken',
  'secretkey',
  'privatekey',
  'credentials',
  'aadhaar',
  'aadhaarnumber',
  'pannumber',
]);

const EMAIL_RE = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const PHONE_RE = /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g;
const AADHAAR_SPACED_RE = /\b\d{4}[\s-]\d{4}[\s-]\d{4}\b/g;
const PAN_RE = /\b[A-Z]{5}\d{4}[A-Z]\b/gi;
const SECRET_ASSIGN_RE = /\b(?:otp|passcode|password|pin|auth_?token|access_?token|api_?key|secret)\b\s*[:=]\s*\S+/gi;
const LONG_DIGIT_ID_RE = /\b\d{10,18}\b/g;
const HONORIFIC_NAME_RE =
  /\b(Shri|Smt\.?|Mr\.?|Mrs\.?|Ms\.?|Dr\.?|Late)\s+([A-Z][a-zA-Z.'-]*(?:\s+[A-Z][a-zA-Z.'-]*){0,2})/g;

const PII_RULES = Object.freeze([
  { key: 'secret', label: 'credential / token / OTP', regex: SECRET_ASSIGN_RE, replacement: '[REDACTED-CREDENTIAL]' },
  { key: 'email', label: 'email address', regex: EMAIL_RE, replacement: '[REDACTED-EMAIL]' },
  { key: 'phone', label: 'phone number', regex: PHONE_RE, replacement: '[REDACTED-PHONE]' },
  { key: 'aadhaar', label: '12-digit ID', regex: AADHAAR_SPACED_RE, replacement: '[REDACTED-ID]' },
  { key: 'pan', label: 'PAN', regex: PAN_RE, replacement: '[REDACTED-PAN]' },
  { key: 'long_digits', label: 'long numeric ID', regex: LONG_DIGIT_ID_RE, replacement: '[REDACTED-NUMBER]' },
  { key: 'person_name', label: 'named individual', regex: HONORIFIC_NAME_RE, replacement: '$1 [REDACTED-NAME]' },
]);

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
 * Scans an object graph for forbidden file-upload or credential/secret keys.
 */
export function findForbiddenUploadOrSecretKeys(value, path = '', depth = 0, out = []) {
  if (value === null || typeof value !== 'object' || depth > 8) return out;
  if (Array.isArray(value)) {
    value.forEach((item, idx) => findForbiddenUploadOrSecretKeys(item, `${path}[${idx}]`, depth + 1, out));
    return out;
  }
  const forbiddenSet = new Set(FORBIDDEN_UPLOAD_AND_SECRET_KEYS);
  for (const [key, entry] of Object.entries(value)) {
    const fullPath = path ? `${path}.${key}` : key;
    if (forbiddenSet.has(key.toLowerCase().replace(/[^a-z0-9]/g, ''))) {
      out.push(fullPath);
    }
    findForbiddenUploadOrSecretKeys(entry, fullPath, depth + 1, out);
  }
  return out;
}

/**
 * Redacts personal identifiers and credentials from free-text submissions or notes.
 */
export function redactSensitiveText(input, { max = 2000 } = {}) {
  const cleaned = sanitizePlainText(String(input ?? ''), { max, multiline: true });
  let redacted = cleaned;
  const findings = [];
  for (const rule of PII_RULES) {
    rule.regex.lastIndex = 0;
    const matches = redacted.match(rule.regex);
    if (matches && matches.length > 0) {
      findings.push({ key: rule.key, label: rule.label, count: matches.length });
      redacted = redacted.replace(rule.regex, rule.replacement);
    }
  }
  return {
    text: redacted,
    hasSensitiveContent: findings.length > 0,
    findings,
  };
}

/**
 * Neutralizes spreadsheet formula-injection characters before CSV serialization.
 */
export function csvSafeCell(value) {
  const raw = String(value ?? '').replace(/\r?\n/g, ' ');
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

/**
 * Safe plain-text HTML escape helper re-exported from repo utility.
 */
export { escapeHtml };

/**
 * Returns the explicit list of permissions granted to a role.
 * Unknown or missing roles default strictly to public_viewer (least privilege).
 */
export function getRoleCapabilities(role) {
  return ROLE_PERMISSION_MAP[role] || ROLE_PERMISSION_MAP[ROLES.PUBLIC_VIEWER];
}

export function canPerformAction(role, permission) {
  const caps = getRoleCapabilities(role);
  return caps.includes(permission);
}

export function assertPermission(role, permission) {
  if (!canPerformAction(role, permission)) {
    const label = ROLE_LABELS[role] || String(role || 'unknown');
    throw new Error(`Access denied: role "${label}" lacks permission "${permission}"`);
  }
  return true;
}
