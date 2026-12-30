/**
 * @file schema.js
 * @description Domain schemas, state machine transitions, freshness thresholds,
 * official domain allowlist, and validation constants for Issue #8100:
 * Public emergency helpline wrong-number and failed-contact reporting system.
 */

export const SCHEMA_VERSION = 1;
export const CATALOG_VERSION = '2026-12-30.1';
export const STORAGE_KEY = 'chs_helpline_reports_v1';

export const AGING_AFTER_DAYS = 45;
export const STALE_AFTER_DAYS = 90;

export const MAX_REPORTS = 200;
export const MAX_AUDIT_ENTRIES = 500;

export const FIELD_LIMITS = Object.freeze({
  description: 500,
  evidenceNote: 300,
  jurisdiction: 80,
  suggestedNumber: 24,
  correctedTiming: 120,
  reviewerNote: 300,
  unlistedServiceName: 120,
  attemptedTimeWindow: 60,
  sourceLabel: 120,
  url: 2048,
});

export const ROLES = Object.freeze({
  RESIDENT: 'resident',
  REVIEWER: 'reviewer',
});

export const ISSUE_TYPES = Object.freeze([
  Object.freeze({
    id: 'disconnected',
    label: 'Disconnected or unreachable',
    description: 'Call fails, ring never connects, number says not in service, or line drops immediately.',
  }),
  Object.freeze({
    id: 'incorrect',
    label: 'Incorrect number or wrong service',
    description: 'Reaches a different department, private number, or unrelated service.',
  }),
  Object.freeze({
    id: 'duplicated',
    label: 'Duplicate listing',
    description: 'The same helpline appears more than once or conflicts with another entry in this directory.',
  }),
  Object.freeze({
    id: 'wrong_jurisdiction',
    label: 'Wrong jurisdiction or misrouted',
    description: 'Connects to a different state, district, or authority than the listing states.',
  }),
  Object.freeze({
    id: 'hours_mismatch',
    label: 'Availability or hours mismatch',
    description: 'Published operating hours differ from what the official source states.',
  }),
]);

export const ISSUE_TYPE_IDS = Object.freeze(ISSUE_TYPES.map((item) => item.id));

export const REPORT_STATUSES = Object.freeze({
  SUBMITTED: 'submitted',
  UNDER_REVIEW: 'under_review',
  NEEDS_MORE_EVIDENCE: 'needs_more_evidence',
  DUPLICATE_OF: 'duplicate_of',
  REJECTED: 'rejected',
  VERIFIED_CORRECTION_STAGED: 'verified_correction_staged',
});

export const REPORT_STATUS_LABELS = Object.freeze({
  submitted: 'Awaiting review',
  under_review: 'Under review',
  needs_more_evidence: 'Needs official evidence',
  duplicate_of: 'Linked duplicate',
  rejected: 'Rejected',
  verified_correction_staged: 'Verified correction staged',
});

export const OPEN_REPORT_STATUSES = Object.freeze([
  REPORT_STATUSES.SUBMITTED,
  REPORT_STATUSES.UNDER_REVIEW,
  REPORT_STATUSES.NEEDS_MORE_EVIDENCE,
]);

export const ALLOWED_TRANSITIONS = Object.freeze({
  [REPORT_STATUSES.SUBMITTED]: Object.freeze([
    REPORT_STATUSES.UNDER_REVIEW,
    REPORT_STATUSES.DUPLICATE_OF,
    REPORT_STATUSES.REJECTED,
  ]),
  [REPORT_STATUSES.UNDER_REVIEW]: Object.freeze([
    REPORT_STATUSES.NEEDS_MORE_EVIDENCE,
    REPORT_STATUSES.DUPLICATE_OF,
    REPORT_STATUSES.REJECTED,
    REPORT_STATUSES.VERIFIED_CORRECTION_STAGED,
  ]),
  [REPORT_STATUSES.NEEDS_MORE_EVIDENCE]: Object.freeze([
    REPORT_STATUSES.UNDER_REVIEW,
    REPORT_STATUSES.DUPLICATE_OF,
    REPORT_STATUSES.REJECTED,
  ]),
  [REPORT_STATUSES.DUPLICATE_OF]: Object.freeze([]),
  [REPORT_STATUSES.REJECTED]: Object.freeze([]),
  [REPORT_STATUSES.VERIFIED_CORRECTION_STAGED]: Object.freeze([]),
});

export const REJECTION_REASONS = Object.freeze([
  Object.freeze({ id: 'malicious_or_spam', label: 'Malicious, abusive, or spam submission' }),
  Object.freeze({ id: 'unverifiable', label: 'Cannot verify against an authoritative source' }),
  Object.freeze({ id: 'contradicted_by_official_source', label: 'Contradicted by current official source' }),
  Object.freeze({ id: 'personal_data', label: 'Contains personal or staff details' }),
  Object.freeze({ id: 'other', label: 'Other documented reason' }),
]);

export const REJECTION_REASON_IDS = Object.freeze(REJECTION_REASONS.map((r) => r.id));

export const SOURCE_STATUSES = Object.freeze({
  VERIFIED: 'verified',
  PARTIAL: 'partial',
  CONFLICTING: 'conflicting',
  STALE: 'stale',
  UNAVAILABLE: 'unavailable',
});

export const SOURCE_STATUS_LABELS = Object.freeze({
  verified: 'Source verified online',
  partial: 'State/UT variation',
  conflicting: 'Conflicting / needs check',
  stale: 'Stale — re-check needed',
  unavailable: 'Source unavailable',
});

export const OFFICIAL_HOST_SUFFIXES = Object.freeze(['.gov.in', '.nic.in']);

export const OFFICIAL_EXACT_HOSTS = Object.freeze([
  '112.gov.in',
  'cybercrime.gov.in',
  'www.cybercrime.gov.in',
  'ncw.gov.in',
  'www.ncw.gov.in',
  'wcd.gov.in',
  'www.wcd.gov.in',
  'wcd.nic.in',
  'pib.gov.in',
  'sachet.ndma.gov.in',
  'ndma.gov.in',
  'www.ndma.gov.in',
  'india.gov.in',
  'www.india.gov.in',
  'pgportal.gov.in',
  'mohfw.gov.in',
  'www.mohfw.gov.in',
  'nhm.gov.in',
  'nisd.gov.in',
  'www.nisd.gov.in',
]);

export const FORBIDDEN_PROTOTYPE_KEYS = Object.freeze([
  '__proto__',
  'constructor',
  'prototype',
]);

export const FORBIDDEN_MASS_ASSIGNMENT_KEYS = Object.freeze([
  'role',
  'isAdmin',
  'isReviewer',
  'actorRole',
  'status',
  'verified',
  'approved',
  'auditLog',
  'publicListings',
  'verifiedCorrections',
]);

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const PHONE_CANDIDATE_RE = /^\+?[\d\s()-]{3,24}$/;

export function getTodayIsoDate(now = new Date()) {
  const date = now instanceof Date && !Number.isNaN(now.getTime()) ? now : new Date();
  return date.toISOString().slice(0, 10);
}

export function parseIsoDate(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!ISO_DATE_RE.test(trimmed)) return null;
  const parsed = new Date(`${trimmed}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString().slice(0, 10) === trimmed ? parsed : null;
}

export function daysBetweenIsoDates(fromIso, toIso) {
  const from = parseIsoDate(fromIso);
  const to = parseIsoDate(toIso);
  if (!from || !to) return null;
  return Math.floor((to.getTime() - from.getTime()) / 86400000);
}

export function isFutureIsoDate(isoDate, referenceDate = getTodayIsoDate()) {
  const age = daysBetweenIsoDates(isoDate, referenceDate);
  if (age === null) return false;
  return age < 0;
}

export function normalizePhoneDigits(value) {
  return String(value ?? '').replace(/\D/g, '');
}

export function isValidPhoneCandidate(value) {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (!PHONE_CANDIDATE_RE.test(trimmed)) return false;
  const digits = normalizePhoneDigits(trimmed);
  return digits.length >= 3 && digits.length <= 15;
}

export function isPlainObject(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

export function findForbiddenKeys(obj, forbiddenList) {
  if (!obj || typeof obj !== 'object') return [];
  const forbidden = new Set(forbiddenList);
  return Object.getOwnPropertyNames(obj).filter((key) => forbidden.has(key));
}

export function isOfficialHostname(hostname) {
  if (typeof hostname !== 'string') return false;
  const host = hostname.trim().toLowerCase().replace(/\.$/, '');
  if (!host || host.includes('..') || host.includes('@')) return false;
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(host)) return false;
  if (OFFICIAL_EXACT_HOSTS.includes(host)) return true;
  return OFFICIAL_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix) && host.length > suffix.length + 1);
}
