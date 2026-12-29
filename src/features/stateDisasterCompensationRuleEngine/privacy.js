/**
 * @file privacy.js
 * @description Privacy-by-design safeguards, automated sensitive/PII redaction,
 * official government URL validation, RBAC matrix, editorial moderation transitions,
 * retention policies, and formula-injection-safe CSV/JSON export sanitization (#5625).
 */

import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';
import {
  DATA_LAYERS,
  OUT_OF_SCOPE_NOTICE,
  REVIEW_STATUSES,
  SCHEMA_VERSION,
  assertNoForbiddenOutOfScopeClaims,
} from './schemas.js';

export const ROLES = Object.freeze({
  PUBLIC_VIEWER: 'public_viewer',
  EDITORIAL_REVIEWER: 'editorial_reviewer',
  REGISTRY_EDITOR: 'registry_editor',
});

export const ROLE_LABELS = Object.freeze({
  [ROLES.PUBLIC_VIEWER]: 'Public Viewer (Citizen / Researcher)',
  [ROLES.EDITORIAL_REVIEWER]: 'Editorial Reviewer (Conflict & Ambiguity Triage)',
  [ROLES.REGISTRY_EDITOR]: 'Registry Editor (Ingestion & Verified Updates)',
});

export const PERMISSIONS = Object.freeze({
  READ_PUBLIC_RULES: 'read_public_rules',
  SUBMIT_OBSERVATION: 'submit_observation',
  EXPORT_BUNDLE: 'export_bundle',
  VIEW_REVIEW_QUEUE: 'view_review_queue',
  TRIAGE_REVIEW_ITEM: 'triage_review_item',
  ESCALATE_AMBIGUITY: 'escalate_ambiguity',
  VERIFY_FOR_UPDATE: 'verify_for_update',
  VIEW_AUDIT_TRAIL: 'view_audit_trail',
  RUN_INGESTION: 'run_ingestion',
  RESOLVE_REVIEW_ITEM: 'resolve_review_item',
});

const ROLE_PERMISSION_MATRIX = Object.freeze({
  [ROLES.PUBLIC_VIEWER]: Object.freeze([
    PERMISSIONS.READ_PUBLIC_RULES,
    PERMISSIONS.SUBMIT_OBSERVATION,
    PERMISSIONS.EXPORT_BUNDLE,
  ]),
  [ROLES.EDITORIAL_REVIEWER]: Object.freeze([
    PERMISSIONS.READ_PUBLIC_RULES,
    PERMISSIONS.SUBMIT_OBSERVATION,
    PERMISSIONS.EXPORT_BUNDLE,
    PERMISSIONS.VIEW_REVIEW_QUEUE,
    PERMISSIONS.TRIAGE_REVIEW_ITEM,
    PERMISSIONS.ESCALATE_AMBIGUITY,
    PERMISSIONS.VERIFY_FOR_UPDATE,
    PERMISSIONS.VIEW_AUDIT_TRAIL,
  ]),
  [ROLES.REGISTRY_EDITOR]: Object.freeze(Object.values(PERMISSIONS)),
});

export function normalizeRole(role) {
  return Object.values(ROLES).includes(role) ? role : ROLES.PUBLIC_VIEWER;
}

export function hasPermission(role, permission) {
  const list = ROLE_PERMISSION_MATRIX[normalizeRole(role)] || [];
  return list.includes(permission);
}

export function assertPermission(role, permission, actionLabel = permission) {
  if (!hasPermission(role, permission)) {
    throw new Error(
      `Permission denied: role "${normalizeRole(role)}" cannot perform "${actionLabel}".`,
    );
  }
}

export const ALLOWED_REVIEW_TRANSITIONS = Object.freeze({
  [REVIEW_STATUSES.PENDING_REVIEW]: Object.freeze([
    REVIEW_STATUSES.UNDER_REVIEW,
    REVIEW_STATUSES.HELD_SENSITIVE,
    REVIEW_STATUSES.CONFLICT_UNRESOLVED,
    REVIEW_STATUSES.ESCALATED_LEGAL_AMBIGUITY,
    REVIEW_STATUSES.REJECTED_INSUFFICIENT_BASIS,
  ]),
  [REVIEW_STATUSES.HELD_SENSITIVE]: Object.freeze([
    REVIEW_STATUSES.UNDER_REVIEW,
    REVIEW_STATUSES.REJECTED_INSUFFICIENT_BASIS,
  ]),
  [REVIEW_STATUSES.UNDER_REVIEW]: Object.freeze([
    REVIEW_STATUSES.CONFLICT_UNRESOLVED,
    REVIEW_STATUSES.ESCALATED_LEGAL_AMBIGUITY,
    REVIEW_STATUSES.VERIFIED_FOR_UPDATE,
    REVIEW_STATUSES.HELD_SENSITIVE,
    REVIEW_STATUSES.REJECTED_INSUFFICIENT_BASIS,
  ]),
  [REVIEW_STATUSES.CONFLICT_UNRESOLVED]: Object.freeze([
    REVIEW_STATUSES.VERIFIED_FOR_UPDATE,
    REVIEW_STATUSES.ESCALATED_LEGAL_AMBIGUITY,
    REVIEW_STATUSES.REJECTED_INSUFFICIENT_BASIS,
  ]),
  [REVIEW_STATUSES.ESCALATED_LEGAL_AMBIGUITY]: Object.freeze([
    REVIEW_STATUSES.VERIFIED_FOR_UPDATE,
    REVIEW_STATUSES.CONFLICT_UNRESOLVED,
    REVIEW_STATUSES.REJECTED_INSUFFICIENT_BASIS,
  ]),
  [REVIEW_STATUSES.VERIFIED_FOR_UPDATE]: Object.freeze([
    REVIEW_STATUSES.RESOLVED_APPLIED,
    REVIEW_STATUSES.CONFLICT_UNRESOLVED,
  ]),
  [REVIEW_STATUSES.RESOLVED_APPLIED]: Object.freeze([]),
  [REVIEW_STATUSES.REJECTED_INSUFFICIENT_BASIS]: Object.freeze([]),
});

export function canTransitionReview(fromStatus, toStatus, role) {
  const allowedTargets = ALLOWED_REVIEW_TRANSITIONS[fromStatus] || [];
  if (!allowedTargets.includes(toStatus)) {
    return {
      allowed: false,
      reason: `Invalid editorial transition from "${fromStatus}" to "${toStatus}".`,
    };
  }
  const normalized = normalizeRole(role);
  if (toStatus === REVIEW_STATUSES.RESOLVED_APPLIED) {
    if (!hasPermission(normalized, PERMISSIONS.RESOLVE_REVIEW_ITEM)) {
      return {
        allowed: false,
        reason: 'Only Registry Editors can apply a verified update to close a review item.',
      };
    }
  } else if (!hasPermission(normalized, PERMISSIONS.TRIAGE_REVIEW_ITEM)) {
    return {
      allowed: false,
      reason: 'Editorial Reviewer or Registry Editor role is required for moderation transitions.',
    };
  }
  return { allowed: true, reason: '' };
}

export const RETENTION_POLICY = Object.freeze({
  officialRecords:
    'Retained indefinitely with immutable archivedHistory[] snapshots and SHA-256 hashes for amendment traceability.',
  derivedComparisons:
    'Computed ephemerally at read time (isOfficialFact: false); never persisted as official rulings.',
  userObservations:
    'De-identified local browser overlay notes retained up to 180 days pending human editorial review; excluded from default exports.',
  personalRecords:
    'Zero collection & zero retention: identity, banking, contact, claim ID, and medical fields are rejected at ingestion, auto-redacted on observation intake, and stripped from exports.',
});

const SENSITIVE_PATTERNS = Object.freeze([
  { id: 'aadhaar', label: 'Aadhaar-like 12-digit number', regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g },
  { id: 'pan', label: 'PAN identifier', regex: /\b[A-Z]{5}\d{4}[A-Z]\b/g },
  { id: 'ifsc', label: 'IFSC bank code', regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/g },
  {
    id: 'bank_account',
    label: 'Bank account reference',
    regex: /\b(?:a\/c|acct|account)\s*(?:no\.?|number|#|:)?\s*[\dX*-]{6,20}\b/gi,
  },
  { id: 'upi', label: 'UPI handle', regex: /\b[a-zA-Z0-9._-]{2,64}@(?:okhdfcbank|okaxis|okicici|oksbi|ybl|ibl|paytm|upi|axl)\b/gi },
  { id: 'email', label: 'Email address', regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g },
  { id: 'phone', label: 'Phone number', regex: /(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b/g },
  {
    id: 'passport',
    label: 'Passport number',
    regex: /\b(?:passport)\s*(?:no\.?|number|#|:)?\s*[A-Z]\d{7}\b/gi,
  },
  {
    id: 'claim_or_identity_id',
    label: 'Claim / Ration / Medical ID',
    regex: /\b(?:claim|appl(?:ication)?|beneficiary|ration|uhid|mrn|abha|case)\s*(?:id|no\.?|number|#|:)\s*(?=[A-Z0-9/-]*\d)[A-Z0-9/-]{4,24}\b/gi,
  },
  {
    id: 'medical_id',
    label: 'Medical record identifier',
    regex: /\b(?:UHID|MRN|ABHA)[-:\s]?(?=[A-Z0-9-]*\d)[A-Z0-9-]{4,20}\b/gi,
  },
  {
    id: 'named_person',
    label: 'Personal name label',
    regex: /\b(?:applicant|claimant|patient|deceased|victim|name)\s*[:=-]\s*[A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2}/g,
  },
]);

export function redactSensitiveText(input, { max = 2000 } = {}) {
  const cleaned = sanitizePlainText(input, { max });
  let text = cleaned;
  const detected = [];
  for (const rule of SENSITIVE_PATTERNS) {
    const matches = text.match(rule.regex);
    if (matches && matches.length > 0) {
      detected.push({ id: rule.id, label: rule.label, count: matches.length });
      text = text.replace(rule.regex, `[REDACTED:${rule.id}]`);
    }
  }
  return {
    redactedText: text,
    hadSensitiveContent: detected.length > 0,
    detected,
  };
}

export function scanObjectForSensitiveText(obj, path = '') {
  const findings = [];
  if (typeof obj === 'string') {
    const res = redactSensitiveText(obj, { max: 5000 });
    if (res.hadSensitiveContent) {
      findings.push({ path: path || 'value', detected: res.detected });
    }
    return findings;
  }
  if (!obj || typeof obj !== 'object') return findings;
  if (Array.isArray(obj)) {
    obj.forEach((item, idx) => {
      findings.push(...scanObjectForSensitiveText(item, `${path}[${idx}]`));
    });
    return findings;
  }
  for (const [key, value] of Object.entries(obj)) {
    // Allow official HTTPS portal URLs without treating query-less paths as claims.
    if (key === 'sourceUrl' || key === 'officialPortalUrl' || key === 'portalUrl') continue;
    const nextPath = path ? `${path}.${key}` : key;
    findings.push(...scanObjectForSensitiveText(value, nextPath));
  }
  return findings;
}

export function isOfficialGovUrl(rawUrl) {
  const normalized = safeHttpUrl(rawUrl);
  if (!normalized) return false;
  try {
    const url = new URL(normalized);
    if (url.protocol !== 'https:') return false;
    const host = url.hostname.toLowerCase();
    return host.endsWith('.gov.in') || host.endsWith('.nic.in');
  } catch {
    return false;
  }
}

export function sanitizeExportObject(value, depth = 0) {
  if (typeof value === 'string') {
    return redactSensitiveText(value, { max: 4000 }).redactedText;
  }
  if (value === null || typeof value !== 'object') return value;
  if (depth >= 8) return Array.isArray(value) ? [] : {};
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeExportObject(item, depth + 1));
  }
  const forbidden = new Set(assertNoForbiddenOutOfScopeClaims(value).map((m) => {
    const match = m.match(/"([^"]+)"/);
    return match ? match[1] : '';
  }));
  const out = {};
  for (const [key, item] of Object.entries(value)) {
    if (forbidden.has(key)) continue;
    if (key === 'sourceUrl' || key === 'officialPortalUrl' || key === 'portalUrl') {
      out[key] = safeHttpUrl(item);
      continue;
    }
    out[key] = sanitizeExportObject(item, depth + 1);
  }
  return out;
}

const CSV_FORMULA_PREFIX_RE = /^[=+\-@\t\r]/;

export function escapeCsvCell(value) {
  const raw = value === null || value === undefined ? '' : String(value);
  const neutralized = CSV_FORMULA_PREFIX_RE.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

export function buildExportMetadata({ generatedAt, scopeLabel, includeObservations = false } = {}) {
  return {
    schemaVersion: SCHEMA_VERSION,
    generatedAt: generatedAt || new Date().toISOString(),
    scopeLabel: scopeLabel || 'All jurisdictions and disaster event types',
    includedLayers: includeObservations
      ? [DATA_LAYERS.OFFICIAL, DATA_LAYERS.DERIVED, DATA_LAYERS.USER_OBSERVATION]
      : [DATA_LAYERS.OFFICIAL, DATA_LAYERS.DERIVED],
    userObservationsIncluded: Boolean(includeObservations),
    retentionPolicy: RETENTION_POLICY,
    disclaimer: OUT_OF_SCOPE_NOTICE,
  };
}
