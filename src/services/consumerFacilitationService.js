/**
 * @file consumerFacilitationService.js
 * @description Isomorphic pure domain engine for District Consumer Facilitation Centre
 * Service Coverage and Appointment Directory (#6133).
 *
 * Reuses repository helpers:
 * - `safeHttpUrl`, `sanitizePlainText` (`../utils/safeContent.js`)
 * - `minimizeForExternal` (`../utils/dataMinimization.js`)
 * - `requirePermission` (`./accessControl.js`)
 *
 * Enforces:
 * - Source provenance validation & authoritative domain checks
 * - Freshness, expiry, stale, future-dated, superseded, conflicting, incomplete & unavailable flags
 * - Duplicate record detection (normalized URL/key + fuzzy token similarity)
 * - Strict separation of national, state, district, municipal, and agency rules
 * - Informational-only pecuniary jurisdiction reference (never legal/eligibility determinations)
 * - Data minimization, forbidden PII key/value blocking, and log/export redaction
 * - Guided citizen journey progress, required vs optional evidence readiness, user-entered chronology
 * - Auditable hash-chained governance engine with RBAC-gated reviewer moderation & version history
 * - Safe schema migration & rollback (v0 <-> v1)
 */

import {
  ACCESSIBILITY_FEATURES,
  APPOINTMENT_CHANNELS,
  AUTHORITY_LEVELS,
  AVAILABILITY_STATUSES,
  CHRONOLOGY_EVENT_TYPES,
  CITIZEN_JOURNEY_STEPS,
  COMPLAINT_CATEGORIES,
  CONTENT_SCOPES,
  DATA_MINIMIZATION_NOTICE,
  DEFAULT_REFERENCE_DATE,
  EVIDENCE_CHECKLIST_ITEMS,
  FACILITATION_CENTRES,
  FEATURE_SPEC,
  GLOSSARY_TERMS,
  INDEPENDENT_PLATFORM_DISCLAIMER,
  JURISDICTION_PECUNIARY_VERSIONS,
  JURISDICTION_RULES,
  NO_FABRICATION_NOTICE,
  OFFICIAL_HANDOFF_NOTICE,
  OFFICIAL_SOURCES,
  SCHEMA_VERSION,
  SOURCE_SCHEMA_VERSION,
  SUPPORTED_SCHEMA_VERSIONS,
  VERIFICATION_STATUSES,
} from '../data/consumerFacilitationData.js';
import { requirePermission } from './accessControl.js';
import { minimizeForExternal } from '../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../utils/safeContent.js';

export {
  ACCESSIBILITY_FEATURES,
  APPOINTMENT_CHANNELS,
  AUTHORITY_LEVELS,
  AVAILABILITY_STATUSES,
  CHRONOLOGY_EVENT_TYPES,
  CITIZEN_JOURNEY_STEPS,
  COMPLAINT_CATEGORIES,
  CONTENT_SCOPES,
  DATA_MINIMIZATION_NOTICE,
  DEFAULT_REFERENCE_DATE,
  EVIDENCE_CHECKLIST_ITEMS,
  FACILITATION_CENTRES,
  FEATURE_SPEC,
  GLOSSARY_TERMS,
  INDEPENDENT_PLATFORM_DISCLAIMER,
  JURISDICTION_PECUNIARY_VERSIONS,
  JURISDICTION_RULES,
  NO_FABRICATION_NOTICE,
  OFFICIAL_HANDOFF_NOTICE,
  OFFICIAL_SOURCES,
  SCHEMA_VERSION,
  SOURCE_SCHEMA_VERSION,
  SUPPORTED_SCHEMA_VERSIONS,
  VERIFICATION_STATUSES,
};

const ISO_DAY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const SHORTENER_HOST_RE = /^(?:bit\.ly|tinyurl\.com|t\.co|goo\.gl|rb\.gy|cutt\.ly|is\.gd|ow\.ly)$/i;
const IPV4_RE = /^\d{1,3}(?:\.\d{1,3}){3}$/;
const OFFICIAL_HOST_SUFFIXES = Object.freeze(['.gov.in', '.nic.in']);

const VALID_AUTHORITY_LEVELS = new Set(AUTHORITY_LEVELS.map((lvl) => lvl.id));
const VALID_VERIFICATION_STATUSES = new Set(Object.values(VERIFICATION_STATUSES));
const VALID_AVAILABILITY_STATUSES = new Set(Object.values(AVAILABILITY_STATUSES));
const VALID_CONTENT_SCOPES = new Set(Object.values(CONTENT_SCOPES));
const VALID_CHRONOLOGY_TYPES = new Set(CHRONOLOGY_EVENT_TYPES.map((t) => t.id));
const VALID_CATEGORIES = new Set(COMPLAINT_CATEGORIES.map((c) => c.id));
const VALID_CHANNELS = new Set(APPOINTMENT_CHANNELS.map((c) => c.id));
const VALID_ACCESSIBILITY = new Set(ACCESSIBILITY_FEATURES.map((a) => a.id));
const ALLOWED_MODERATION_DECISIONS = new Set([
  VERIFICATION_STATUSES.VERIFIED,
  VERIFICATION_STATUSES.NEEDS_CORRECTION,
  VERIFICATION_STATUSES.REJECTED,
  VERIFICATION_STATUSES.RETIRED,
]);

const FORBIDDEN_PII_PATTERNS = [
  [/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/, 'AADHAAR_PATTERN'],
  [/\b[A-Z]{5}\d{4}[A-Z]\b/i, 'PAN_PATTERN'],
  [/(?<![\d])(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?![\d])/, 'PHONE_PATTERN'],
  [/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i, 'EMAIL_PATTERN'],
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/i, 'IFSC_PATTERN'],
  [/\b\d{11,18}\b/, 'BANK_OR_CARD_NUMBER'],
  [/\b(?:otp|password|passcode|mpin|cvv|biometric|aadhaar|pan)\b\s*[:=#-]?\s*\S+/i, 'CREDENTIAL_OR_ID_KEYWORD'],
  [/\beyJ[A-Za-z0-9_-]{6,}(?:\.[A-Za-z0-9_-]+){0,2}/, 'JWT_TOKEN'],
];

const FORBIDDEN_KEY_RE =
  /^(?:aadhaar\w*|aadhar\w*|pan\w*|phone|mobile|email|e_?mail|ifsc\w*|bank_?account\w*|card_?number|full_?address|resident_?name|complainant_?name|otp|password|passcode|pin|mpin|cvv|biometric\w*)$/i;

const FABRICATED_CLAIM_RE =
  /\b(?:guaranteed\s+(?:outcome|refund|approval|win)|official\s+approval\s+confirmed|live\s+case\s+status\s*:\s*approved|definitive\s+legal\s+verdict|confirmed\s+eligible\s+by\s+civic\s+help\s+setu)\b/i;

function computeDeterministicHash(inputText) {
  const str = String(inputText);
  let h1 = 0xdeadbeef ^ str.length;
  let h2 = 0x41c6ce57 ^ str.length;
  for (let i = 0; i < str.length; i += 1) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${(h2 >>> 0).toString(16).padStart(8, '0')}${(h1 >>> 0).toString(16).padStart(8, '0')}`;
}

export function isValidIsoDay(value) {
  if (typeof value !== 'string') return false;
  const match = ISO_DAY_RE.exec(value.trim());
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function diffDaysIso(fromIso, toIso) {
  if (!isValidIsoDay(fromIso) || !isValidIsoDay(toIso)) return null;
  const from = Date.parse(`${fromIso}T00:00:00Z`);
  const to = Date.parse(`${toIso}T00:00:00Z`);
  return Math.round((to - from) / 86400000);
}

export function isAuthoritativeUrl(rawUrl) {
  const safe = safeHttpUrl(rawUrl);
  if (!safe) return { ok: false, reason: 'Invalid or unsafe URL protocol', normalized: '' };
  try {
    const parsed = new URL(safe);
    const host = parsed.hostname.toLowerCase();
    if (parsed.protocol !== 'https:') {
      return { ok: false, reason: 'Official source URL must use HTTPS', normalized: safe };
    }
    if (IPV4_RE.test(host) || host === 'localhost') {
      return { ok: false, reason: 'IP addresses and localhost are not permitted as official sources', normalized: safe };
    }
    if (SHORTENER_HOST_RE.test(host)) {
      return { ok: false, reason: 'URL shorteners are not permitted as official sources', normalized: safe };
    }
    const isOfficial = OFFICIAL_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix));
    if (!isOfficial) {
      return { ok: false, reason: 'Official source URL must belong to a .gov.in or .nic.in domain', normalized: safe };
    }
    return { ok: true, reason: '', normalized: safe };
  } catch {
    return { ok: false, reason: 'Malformed URL', normalized: '' };
  }
}

export function detectConsumerPII(value, depth = 0, findings = []) {
  if (depth > 8 || value === null || value === undefined) return findings;
  if (typeof value === 'string') {
    for (const [pattern, code] of FORBIDDEN_PII_PATTERNS) {
      if (pattern.test(value)) findings.push(code);
    }
    return findings;
  }
  if (Array.isArray(value)) {
    for (const item of value) detectConsumerPII(item, depth + 1, findings);
    return findings;
  }
  if (typeof value === 'object') {
    for (const [key, item] of Object.entries(value)) {
      if (FORBIDDEN_KEY_RE.test(key)) findings.push(`FORBIDDEN_KEY:${key}`);
      detectConsumerPII(item, depth + 1, findings);
    }
  }
  return findings;
}

export function hasForbiddenConsumerPII(value) {
  return detectConsumerPII(value).length > 0;
}

export function redactSensitiveText(text = '') {
  let out = sanitizePlainText(text, { max: 8000, multiline: true });
  out = minimizeForExternal(out);
  out = out.replace(/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_IFSC]');
  out = out.replace(/\b\d{11,18}\b/g, '[REDACTED_NUMBER]');
  out = out.replace(
    /\b(otp|passcode|mpin|cvv)\b(\s*[:=#-]?\s*)\S+/gi,
    '$1$2[REDACTED_SECRET]'
  );
  return out;
}

export function sanitizeForLog(entry) {
  if (typeof entry === 'string') return redactSensitiveText(entry);
  if (!entry || typeof entry !== 'object') return entry;
  if (Array.isArray(entry)) return entry.map((item) => sanitizeForLog(item));
  const out = {};
  for (const [key, val] of Object.entries(entry)) {
    if (FORBIDDEN_KEY_RE.test(key)) {
      out[key] = '[REDACTED_FIELD]';
    } else {
      out[key] = sanitizeForLog(val);
    }
  }
  return out;
}

function normalizeTokenText(value) {
  return sanitizePlainText(String(value || ''), { max: 500, multiline: false })
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeUrlKey(rawUrl) {
  const safe = safeHttpUrl(rawUrl);
  if (!safe) return '';
  try {
    const parsed = new URL(safe);
    const pathname = parsed.pathname.replace(/\/+$/, '');
    return `${parsed.hostname.toLowerCase()}${pathname}`;
  } catch {
    return '';
  }
}

function tokenJaccard(a, b) {
  const tokensA = new Set(normalizeTokenText(a).split(' ').filter((w) => w.length > 2));
  const tokensB = new Set(normalizeTokenText(b).split(' ').filter((w) => w.length > 2));
  if (!tokensA.size || !tokensB.size) return 0;
  let intersection = 0;
  for (const tok of tokensA) {
    if (tokensB.has(tok)) intersection += 1;
  }
  const union = tokensA.size + tokensB.size - intersection;
  return union > 0 ? intersection / union : 0;
}

/**
 * Evaluates freshness/expiry status for a source record relative to referenceDate.
 */
export function evaluateSourceFreshness(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!source || !source.lastVerifiedAt || !isValidIsoDay(source.lastVerifiedAt)) {
    return { status: 'unknown', ageDays: null, isStale: true, label: 'Verification date unknown' };
  }
  const ageDays = diffDaysIso(source.lastVerifiedAt, referenceDate);
  if (ageDays === null) {
    return { status: 'unknown', ageDays: null, isStale: true, label: 'Verification date invalid' };
  }
  if (ageDays < 0) {
    return { status: 'future_dated', ageDays, isStale: true, label: 'Verification date is in the future (review required)' };
  }
  const interval = Number(source.reviewIntervalDays) > 0 ? Number(source.reviewIntervalDays) : 90;
  if (ageDays > interval) {
    return {
      status: 'stale',
      ageDays,
      isStale: true,
      label: `Stale — last verified ${ageDays} days ago (review cycle: ${interval} days)`,
    };
  }
  return {
    status: 'fresh',
    ageDays,
    isStale: false,
    label: `Fresh — verified ${ageDays} days ago (next review within ${interval - ageDays} days)`,
  };
}

/**
 * Returns explicit review/display flags for a source or directory record.
 */
export function classifyRecordFlags(record, source = null, referenceDate = DEFAULT_REFERENCE_DATE) {
  const effectiveSource = source || record;
  const flags = [];
  const freshness = evaluateSourceFreshness(effectiveSource, referenceDate);

  if (effectiveSource?.verificationStatus === VERIFICATION_STATUSES.RETIRED || effectiveSource?.supersededBy) {
    flags.push('superseded');
  }
  if (effectiveSource?.hasConflict || record?.hasConflict) {
    flags.push('conflicting');
  }
  const missing = Array.from(
    new Set([...(Array.isArray(record?.missingFields) ? record.missingFields : []), ...(Array.isArray(effectiveSource?.missingFields) ? effectiveSource.missingFields : [])])
  );
  if (missing.length > 0 || !effectiveSource?.sourceUrl) {
    flags.push('incomplete');
  }
  if (
    record?.availabilityStatus === AVAILABILITY_STATUSES.UNAVAILABLE ||
    effectiveSource?.availabilityStatus === AVAILABILITY_STATUSES.UNAVAILABLE
  ) {
    flags.push('unavailable');
  }
  if (freshness.status === 'stale') {
    flags.push('stale');
  }
  if (freshness.status === 'future_dated') {
    flags.push('future_dated');
  }
  if (
    effectiveSource?.verificationStatus === VERIFICATION_STATUSES.UNVERIFIED ||
    effectiveSource?.verificationStatus === VERIFICATION_STATUSES.AWAITING_VERIFICATION ||
    effectiveSource?.verificationStatus === VERIFICATION_STATUSES.NEEDS_CORRECTION ||
    record?.verificationStatus === VERIFICATION_STATUSES.UNVERIFIED ||
    record?.verificationStatus === VERIFICATION_STATUSES.AWAITING_VERIFICATION
  ) {
    flags.push('unverified');
  }
  if (!flags.length && effectiveSource?.verificationStatus === VERIFICATION_STATUSES.VERIFIED) {
    flags.push('verified');
  }
  return { flags, freshness, missingFields: missing };
}

/**
 * Validates a source provenance record strictly for completeness, domain safety, dates,
 * PII absence, and no fabricated claims.
 */
export function validateSourceRecord(record, referenceDate = DEFAULT_REFERENCE_DATE) {
  const errors = [];
  const warnings = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Source record must be an object.'], warnings: [], missingFields: ['record'] };
  }

  const missingFields = [];
  if (!sanitizePlainText(record.id, { max: 120, multiline: false })) {
    errors.push('Source id is required.');
    missingFields.push('id');
  }
  if (!sanitizePlainText(record.title, { max: 240, multiline: false })) {
    errors.push('Source title is required.');
    missingFields.push('title');
  }
  if (!sanitizePlainText(record.issuingAuthority, { max: 200, multiline: false })) {
    errors.push('Issuing authority is required.');
    missingFields.push('issuingAuthority');
  }
  if (!VALID_AUTHORITY_LEVELS.has(record.authorityLevel)) {
    errors.push('Authority level must be one of: national, state, district, municipal, agency.');
  }
  if (!sanitizePlainText(record.jurisdiction, { max: 160, multiline: false })) {
    errors.push('Jurisdiction is required.');
    missingFields.push('jurisdiction');
  }
  if (!record.sourceUrl) {
    errors.push('Authoritative HTTPS source URL is required.');
    missingFields.push('sourceUrl');
  } else {
    const urlCheck = isAuthoritativeUrl(record.sourceUrl);
    if (!urlCheck.ok) {
      errors.push(urlCheck.reason);
    }
  }
  if (!record.publicationDate || !isValidIsoDay(record.publicationDate)) {
    warnings.push('Publication date is missing or invalid ISO date (YYYY-MM-DD).');
    missingFields.push('publicationDate');
  }
  if (!record.effectiveDate || !isValidIsoDay(record.effectiveDate)) {
    warnings.push('Effective date is missing or invalid ISO date (YYYY-MM-DD).');
    missingFields.push('effectiveDate');
  }
  if (!record.lastVerifiedAt || !isValidIsoDay(record.lastVerifiedAt)) {
    warnings.push('Last verified date is missing or invalid ISO date (YYYY-MM-DD).');
    missingFields.push('lastVerifiedAt');
  }
  if (
    isValidIsoDay(record.publicationDate) &&
    isValidIsoDay(record.effectiveDate) &&
    record.effectiveDate < record.publicationDate
  ) {
    errors.push('Effective date cannot be earlier than publication date.');
  }
  if (
    isValidIsoDay(record.effectiveDate) &&
    isValidIsoDay(record.lastVerifiedAt) &&
    record.lastVerifiedAt < record.effectiveDate
  ) {
    errors.push('Last verified date cannot be earlier than effective date.');
  }
  const interval = Number(record.reviewIntervalDays);
  if (!Number.isFinite(interval) || interval <= 0 || interval > 365) {
    errors.push('reviewIntervalDays must be a number between 1 and 365.');
  }
  if (record.verificationStatus && !VALID_VERIFICATION_STATUSES.has(record.verificationStatus)) {
    errors.push('Invalid verificationStatus value.');
  }
  if (record.availabilityStatus && !VALID_AVAILABILITY_STATUSES.has(record.availabilityStatus)) {
    errors.push('Invalid availabilityStatus value.');
  }
  if (record.contentScope && !VALID_CONTENT_SCOPES.has(record.contentScope)) {
    errors.push('contentScope must be verified_source or general_guidance.');
  }

  const piiFindings = detectConsumerPII(record);
  if (piiFindings.length > 0) {
    errors.push(`Forbidden personal data or credentials detected (${Array.from(new Set(piiFindings)).join(', ')}).`);
  }

  const combinedText = `${record.title || ''} ${record.reviewerNotes || ''} ${record.conflictNote || ''}`;
  if (FABRICATED_CLAIM_RE.test(combinedText)) {
    errors.push('Fabricated approval, guarantee, or live-status claim is not allowed.');
  }

  const freshness = evaluateSourceFreshness(record, referenceDate);
  if (freshness.status === 'stale') {
    warnings.push(freshness.label);
  } else if (freshness.status === 'future_dated') {
    errors.push(freshness.label);
  }

  if (record.hasConflict && !sanitizePlainText(record.conflictNote, { max: 500 })) {
    warnings.push('Conflict flag is set without an explanatory conflictNote.');
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    missingFields: Array.from(new Set(missingFields)),
    freshness,
  };
}

/**
 * Validates a facilitation centre directory record.
 */
export function validateCentreRecord(centre) {
  const errors = [];
  if (!centre || typeof centre !== 'object') {
    return { valid: false, errors: ['Centre record must be an object.'] };
  }
  if (!sanitizePlainText(centre.id, { max: 120, multiline: false })) errors.push('Centre id is required.');
  if (!sanitizePlainText(centre.name, { max: 240, multiline: false })) errors.push('Centre name is required.');
  if (!sanitizePlainText(centre.issuingAuthority, { max: 200, multiline: false })) {
    errors.push('Issuing authority is required.');
  }
  if (!VALID_AUTHORITY_LEVELS.has(centre.authorityLevel)) {
    errors.push('Invalid authorityLevel.');
  }
  if (!sanitizePlainText(centre.jurisdiction, { max: 160, multiline: false })) {
    errors.push('Jurisdiction is required.');
  }
  if (!Array.isArray(centre.appointmentChannels) || centre.appointmentChannels.some((c) => !VALID_CHANNELS.has(c))) {
    errors.push('appointmentChannels contains an invalid channel id.');
  }
  if (
    !Array.isArray(centre.accessibilityFeatures) ||
    centre.accessibilityFeatures.some((a) => !VALID_ACCESSIBILITY.has(a))
  ) {
    errors.push('accessibilityFeatures contains an invalid accessibility id.');
  }
  if (
    !Array.isArray(centre.complaintCategories) ||
    centre.complaintCategories.some((c) => !VALID_CATEGORIES.has(c))
  ) {
    errors.push('complaintCategories contains an invalid category id.');
  }
  if (hasForbiddenConsumerPII(centre)) {
    errors.push('Centre record contains forbidden personal data or credentials.');
  }
  const combinedText = `${centre.name || ''} ${centre.coverageSummary || ''} ${centre.hoursNote || ''} ${centre.appointmentNote || ''} ${centre.feeNote || ''}`;
  if (FABRICATED_CLAIM_RE.test(combinedText)) {
    errors.push('Centre record contains prohibited guarantee or fabricated approval language.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Detects exact and likely duplicate public records without deleting data.
 */
export function detectDuplicateRecords(records = [], { similarityThreshold = 0.78 } = {}) {
  const groups = [];
  const seenPairs = new Set();

  for (let i = 0; i < records.length; i += 1) {
    const a = records[i];
    if (!a || typeof a !== 'object') continue;
    const titleA = a.title || a.name || '';
    const normUrlA = normalizeUrlKey(a.sourceUrl);
    const normAuthA = normalizeTokenText(a.issuingAuthority);
    const normJurA = normalizeTokenText(a.jurisdiction);

    for (let j = i + 1; j < records.length; j += 1) {
      const b = records[j];
      if (!b || typeof b !== 'object') continue;
      const pairKey = `${a.id || i}::${b.id || j}`;
      if (seenPairs.has(pairKey)) continue;

      const titleB = b.title || b.name || '';
      const normUrlB = normalizeUrlKey(b.sourceUrl);
      const normAuthB = normalizeTokenText(b.issuingAuthority);
      const normJurB = normalizeTokenText(b.jurisdiction);

      const reasons = [];
      if (
        normUrlA &&
        normUrlB &&
        normUrlA === normUrlB &&
        normJurA === normJurB &&
        (a.authorityLevel || '') === (b.authorityLevel || '')
      ) {
        reasons.push('SAME_URL_AND_JURISDICTION');
      }
      if (
        normAuthA &&
        normAuthB &&
        normAuthA === normAuthB &&
        normJurA === normJurB &&
        normalizeTokenText(titleA) === normalizeTokenText(titleB)
      ) {
        reasons.push('EXACT_TITLE_AUTHORITY_JURISDICTION');
      } else if (
        normJurA === normJurB &&
        (a.authorityLevel || '') === (b.authorityLevel || '') &&
        tokenJaccard(titleA, titleB) >= similarityThreshold
      ) {
        reasons.push('SIMILAR_TITLE_SAME_JURISDICTION');
      }

      if (reasons.length > 0) {
        seenPairs.add(pairKey);
        groups.push({
          primaryId: a.id || String(i),
          duplicateId: b.id || String(j),
          primaryTitle: sanitizePlainText(titleA, { max: 200, multiline: false }),
          duplicateTitle: sanitizePlainText(titleB, { max: 200, multiline: false }),
          reasons,
          similarity: Number(tokenJaccard(titleA, titleB).toFixed(2)),
        });
      }
    }
  }
  return groups;
}

export function createDefaultDirectoryFilters() {
  return {
    query: '',
    authorityLevel: 'all',
    state: 'all',
    category: 'all',
    appointmentChannel: 'all',
    accessibilityFeature: 'all',
    flagFilter: 'all',
  };
}

/**
 * Filters facilitation centres while enriching each result with its authoritative source,
 * provenance flags, and freshness assessment.
 */
export function searchAndFilterCentres(
  filters = {},
  {
    centres = FACILITATION_CENTRES,
    sources = OFFICIAL_SOURCES,
    referenceDate = DEFAULT_REFERENCE_DATE,
  } = {}
) {
  const sourceMap = new Map(sources.map((s) => [s.id, s]));
  const query = normalizeTokenText(filters.query);

  const enriched = centres.map((centre) => {
    const source = sourceMap.get(centre.sourceId) || null;
    const { flags, freshness, missingFields } = classifyRecordFlags(centre, source, referenceDate);
    return {
      ...centre,
      source,
      flags,
      freshness,
      missingFields,
      isVerifiedSource:
        centre.contentScope === CONTENT_SCOPES.VERIFIED_SOURCE &&
        source?.verificationStatus === VERIFICATION_STATUSES.VERIFIED &&
        !flags.includes('unverified'),
    };
  });

  return enriched.filter((item) => {
    if (filters.authorityLevel && filters.authorityLevel !== 'all' && item.authorityLevel !== filters.authorityLevel) {
      return false;
    }
    if (filters.state && filters.state !== 'all') {
      if (item.state !== 'All India' && item.state !== filters.state) return false;
    }
    if (filters.category && filters.category !== 'all' && !item.complaintCategories.includes(filters.category)) {
      return false;
    }
    if (
      filters.appointmentChannel &&
      filters.appointmentChannel !== 'all' &&
      !item.appointmentChannels.includes(filters.appointmentChannel)
    ) {
      return false;
    }
    if (
      filters.accessibilityFeature &&
      filters.accessibilityFeature !== 'all' &&
      !item.accessibilityFeatures.includes(filters.accessibilityFeature)
    ) {
      return false;
    }
    if (filters.flagFilter && filters.flagFilter !== 'all' && !item.flags.includes(filters.flagFilter)) {
      return false;
    }
    if (query) {
      const haystack = normalizeTokenText(
        [
          item.name,
          item.issuingAuthority,
          item.jurisdiction,
          item.state,
          item.district,
          item.coverageSummary,
          item.authorityLevel,
          item.source?.title || '',
        ].join(' ')
      );
      if (!haystack.includes(query)) return false;
    }
    return true;
  });
}

/**
 * Returns rules strictly bucketed by tier: national, state, district, municipal, agency.
 */
export function getJurisdictionSeparatedRules({
  rules = JURISDICTION_RULES,
  sources = OFFICIAL_SOURCES,
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const sourceMap = new Map(sources.map((s) => [s.id, s]));
  const grouped = {
    national: [],
    state: [],
    district: [],
    municipal: [],
    agency: [],
  };
  for (const rule of rules) {
    if (!grouped[rule.authorityLevel]) continue;
    const source = sourceMap.get(rule.sourceId) || null;
    const { flags, freshness } = classifyRecordFlags(rule, source, referenceDate);
    grouped[rule.authorityLevel].push({
      ...rule,
      source,
      flags,
      freshness,
    });
  }
  return grouped;
}

/**
 * Informational-only pecuniary jurisdiction reference (never a legal or eligibility verdict).
 * Supports comparing historical enacted Act 2019 limits vs Rules 2021 G.S.R. 912(E).
 */
export function getJurisdictionTierReference(considerationPaidInr, asOfDate = DEFAULT_REFERENCE_DATE) {
  const amount = Number(considerationPaidInr);
  if (!Number.isFinite(amount) || amount < 0) {
    return {
      ok: false,
      error: 'Enter a valid non-negative consideration amount in INR.',
      disclaimer:
        'Informational reference only — Civic Help Setu cannot determine legal jurisdiction or eligibility.',
    };
  }
  const day = isValidIsoDay(asOfDate) ? asOfDate : DEFAULT_REFERENCE_DATE;
  const activeVersion =
    JURISDICTION_PECUNIARY_VERSIONS.find(
      (v) => v.effectiveFrom <= day && (!v.effectiveTo || v.effectiveTo >= day)
    ) || JURISDICTION_PECUNIARY_VERSIONS[JURISDICTION_PECUNIARY_VERSIONS.length - 1];

  let suggestedTier = 'national';
  let tierLabel = 'National Consumer Commission (NCDRC)';
  if (amount <= activeVersion.districtUpToInr) {
    suggestedTier = 'district';
    tierLabel = 'District Consumer Commission (DCDRC)';
  } else if (amount <= activeVersion.stateUpToInr) {
    suggestedTier = 'state';
    tierLabel = 'State Consumer Commission (SCDRC)';
  }

  const nearDistrictBoundary =
    Math.abs(amount - activeVersion.districtUpToInr) <= activeVersion.districtUpToInr * 0.1;
  const nearStateBoundary =
    Math.abs(amount - activeVersion.stateUpToInr) <= activeVersion.stateUpToInr * 0.1;

  return {
    ok: true,
    considerationPaidInr: amount,
    asOfDate: day,
    versionUsed: activeVersion,
    suggestedTier,
    tierLabel,
    nearBoundary: nearDistrictBoundary || nearStateBoundary,
    isDefinitiveDetermination: false,
    disclaimer:
      'Informational reference only (NOT a legal or eligibility determination). Pecuniary rules depend on the value actually paid as consideration, dispute type (e.g., unfair contracts), and any Gazette amendments. Confirm with the Commission registry or qualified legal aid.',
  };
}

export function evaluateJourneyProgress({
  completedStepIds = [],
  checkedEvidenceIds = [],
  chronology = [],
} = {}) {
  const stepSet = new Set(completedStepIds.filter((id) => CITIZEN_JOURNEY_STEPS.some((s) => s.id === id)));
  const evSet = new Set(checkedEvidenceIds.filter((id) => EVIDENCE_CHECKLIST_ITEMS.some((e) => e.id === id)));

  const requiredItems = EVIDENCE_CHECKLIST_ITEMS.filter((i) => i.required);
  const optionalItems = EVIDENCE_CHECKLIST_ITEMS.filter((i) => !i.required);
  const requiredChecked = requiredItems.filter((i) => evSet.has(i.id)).length;
  const optionalChecked = optionalItems.filter((i) => evSet.has(i.id)).length;

  const stepPercent = CITIZEN_JOURNEY_STEPS.length
    ? Math.round((stepSet.size / CITIZEN_JOURNEY_STEPS.length) * 100)
    : 0;
  const requiredPercent = requiredItems.length
    ? Math.round((requiredChecked / requiredItems.length) * 100)
    : 100;

  return {
    completedSteps: stepSet.size,
    totalSteps: CITIZEN_JOURNEY_STEPS.length,
    stepPercent,
    requiredChecked,
    requiredTotal: requiredItems.length,
    requiredPercent,
    optionalChecked,
    optionalTotal: optionalItems.length,
    missingRequiredLabels: requiredItems.filter((i) => !evSet.has(i.id)).map((i) => i.label),
    chronologyCount: Array.isArray(chronology) ? chronology.length : 0,
  };
}

export function createChronologyEntry(input = {}) {
  const eventType = VALID_CHRONOLOGY_TYPES.has(input.eventType) ? input.eventType : 'other';
  const date = isValidIsoDay(input.date) ? input.date : '';
  const rawSummary = sanitizePlainText(input.summary || '', { max: 500, multiline: true });
  const rawReferenceLabel = sanitizePlainText(input.referenceLabel || '', { max: 80, multiline: false });

  if (!date) {
    return { ok: false, error: 'Please select a valid date (YYYY-MM-DD) for this timeline entry.' };
  }
  if (rawSummary.length < 3) {
    return { ok: false, error: 'Enter a short factual summary (at least 3 characters).' };
  }
  const pii = detectConsumerPII({ rawSummary, rawReferenceLabel });
  if (pii.length > 0) {
    return {
      ok: false,
      error: `Remove personal data or credentials before adding this note (${Array.from(new Set(pii)).join(', ')}).`,
      piiCodes: Array.from(new Set(pii)),
    };
  }

  return {
    ok: true,
    entry: {
      id: sanitizePlainText(input.id || `ev-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, {
        max: 80,
        multiline: false,
      }),
      eventType,
      date,
      summary: rawSummary,
      referenceLabel: rawReferenceLabel,
      origin: 'user_entered',
      isOfficialConfirmation: false,
      disclaimer: 'User-entered private note — NOT official case status.',
      createdAt: new Date().toISOString(),
    },
  };
}

export function sortChronologyEntries(entries = []) {
  return [...entries].sort((a, b) => {
    const cmp = String(a?.date || '').localeCompare(String(b?.date || ''));
    if (cmp !== 0) return cmp;
    return String(a?.createdAt || '').localeCompare(String(b?.createdAt || ''));
  });
}

export function buildPrintableSummaryText({
  selectedCategoryId = '',
  selectedState = 'all',
  selectedDistrictLabel = '',
  completedStepIds = [],
  checkedEvidenceIds = [],
  chronology = [],
  sources = OFFICIAL_SOURCES,
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const category = COMPLAINT_CATEGORIES.find((c) => c.id === selectedCategoryId) || null;
  const progress = evaluateJourneyProgress({ completedStepIds, checkedEvidenceIds, chronology });
  const sortedChronology = sortChronologyEntries(chronology);
  const redactionCount = { count: 0 };

  const clean = (value) => {
    const orig = String(value ?? '');
    const redacted = redactSensitiveText(orig);
    if (redacted !== orig.trim()) redactionCount.count += 1;
    return redacted;
  };

  const lines = [
    'CIVIC HELP SETU — CONSUMER FACILITATION PREPARATION SUMMARY',
    `Generated on reference date: ${referenceDate}`,
    '',
    INDEPENDENT_PLATFORM_DISCLAIMER,
    OFFICIAL_HANDOFF_NOTICE,
    '',
    '1. PREPARATION CONTEXT (USER-SELECTED)',
    `- Complaint category: ${category ? `${category.label} (${category.statutoryReference})` : 'Not selected'}`,
    `- State / UT filter: ${selectedState && selectedState !== 'all' ? clean(selectedState) : 'All India'}`,
    `- District label (non-sensitive): ${selectedDistrictLabel ? clean(selectedDistrictLabel) : 'Not specified'}`,
    `- Guided steps completed: ${progress.completedSteps} / ${progress.totalSteps} (${progress.stepPercent}%)`,
    `- Required evidence checked: ${progress.requiredChecked} / ${progress.requiredTotal} (${progress.requiredPercent}%)`,
    `- Optional evidence checked: ${progress.optionalChecked} / ${progress.optionalTotal}`,
    '',
    '2. EVIDENCE CHECKLIST',
  ];

  const evSet = new Set(checkedEvidenceIds);
  for (const item of EVIDENCE_CHECKLIST_ITEMS) {
    const mark = evSet.has(item.id) ? '[x]' : '[ ]';
    const tag = item.required ? 'REQUIRED' : 'OPTIONAL';
    lines.push(`${mark} (${tag}) ${item.label}`);
  }

  lines.push('');
  lines.push('3. PRIVATE TIMELINE NOTES (USER-ENTERED — NOT OFFICIAL CASE STATUS)');
  if (!sortedChronology.length) {
    lines.push('- No personal timeline entries added.');
  } else {
    for (const entry of sortedChronology) {
      const typeLabel = CHRONOLOGY_EVENT_TYPES.find((t) => t.id === entry.eventType)?.label || entry.eventType;
      const refText = entry.referenceLabel ? ` [Label: ${clean(entry.referenceLabel)}]` : '';
      lines.push(`- ${entry.date} | ${typeLabel}${refText}: ${clean(entry.summary)} (USER-ENTERED ONLY)`);
    }
  }

  lines.push('');
  lines.push('4. AUTHORITATIVE SOURCES & FRESHNESS (VERIFY BEFORE FILING)');
  for (const src of sources) {
    const { flags, freshness } = classifyRecordFlags(src, src, referenceDate);
    lines.push(
      `- [${src.authorityLevel.toUpperCase()}] ${src.title} | Issuing authority: ${src.issuingAuthority} | Jurisdiction: ${src.jurisdiction} | URL: ${src.sourceUrl || 'Unavailable'} | Last verified: ${src.lastVerifiedAt || 'Not stated'} | Status: ${src.verificationStatus} | Flags: ${flags.join(', ')} (${freshness.label})`
    );
  }

  lines.push('');
  lines.push(DATA_MINIMIZATION_NOTICE);

  return {
    text: lines.join('\n'),
    redactionsApplied: redactionCount.count,
    progress,
  };
}

/**
 * Schema migration (v0 -> v1) and safe rollback (v1 -> v0) without losing user notes.
 */
export function createDefaultWorkspaceState({ actorId = null } = {}) {
  return {
    schemaVersion: SCHEMA_VERSION,
    actorId: actorId || null,
    consentGranted: false,
    selectedCategoryId: '',
    selectedState: 'all',
    selectedDistrictLabel: '',
    completedStepIds: [],
    checkedEvidenceIds: [],
    chronology: [],
    updatedAt: null,
  };
}

export function migrateConsumerFacilitationState(rawState = {}) {
  const base = createDefaultWorkspaceState({ actorId: rawState?.actorId || null });
  if (!rawState || typeof rawState !== 'object') return base;
  const completedStepIds = Array.isArray(rawState.completedStepIds)
    ? rawState.completedStepIds.filter((id) => CITIZEN_JOURNEY_STEPS.some((s) => s.id === id))
    : [];
  const checkedEvidenceIds = Array.isArray(rawState.checkedEvidenceIds)
    ? rawState.checkedEvidenceIds.filter((id) => EVIDENCE_CHECKLIST_ITEMS.some((e) => e.id === id))
    : [];
  const chronology = Array.isArray(rawState.chronology)
    ? rawState.chronology
        .filter((e) => e && typeof e === 'object' && e.date && e.summary)
        .map((e) => ({
          id: sanitizePlainText(e.id || '', { max: 80, multiline: false }),
          eventType: VALID_CHRONOLOGY_TYPES.has(e.eventType) ? e.eventType : 'other',
          date: isValidIsoDay(e.date) ? e.date : '',
          summary: sanitizePlainText(e.summary, { max: 500, multiline: true }),
          referenceLabel: sanitizePlainText(e.referenceLabel || '', { max: 80, multiline: false }),
          origin: 'user_entered',
          isOfficialConfirmation: false,
          disclaimer: 'User-entered private note — NOT official case status.',
          createdAt: typeof e.createdAt === 'string' ? e.createdAt : '',
        }))
        .filter((e) => e.date && e.summary)
    : [];

  return {
    schemaVersion: SCHEMA_VERSION,
    actorId: rawState.actorId || null,
    consentGranted: Boolean(rawState.consentGranted),
    selectedCategoryId: VALID_CATEGORIES.has(rawState.selectedCategoryId) ? rawState.selectedCategoryId : '',
    selectedState: sanitizePlainText(rawState.selectedState || 'all', { max: 80, multiline: false }) || 'all',
    selectedDistrictLabel: sanitizePlainText(rawState.selectedDistrictLabel || '', { max: 80, multiline: false }),
    completedStepIds: Array.from(new Set(completedStepIds)),
    checkedEvidenceIds: Array.from(new Set(checkedEvidenceIds)),
    chronology,
    updatedAt: typeof rawState.updatedAt === 'string' ? rawState.updatedAt : null,
  };
}

export function rollbackConsumerFacilitationState(state) {
  const normalized = migrateConsumerFacilitationState(state);
  return {
    schemaVersion: 'chs-consumer-facilitation/v0',
    actorId: normalized.actorId,
    consentGranted: normalized.consentGranted,
    selectedCategoryId: normalized.selectedCategoryId,
    selectedState: normalized.selectedState,
    selectedDistrictLabel: normalized.selectedDistrictLabel,
    completedStepIds: normalized.completedStepIds,
    checkedEvidenceIds: normalized.checkedEvidenceIds,
    chronology: normalized.chronology,
    updatedAt: normalized.updatedAt,
  };
}

/**
 * Governance engine for public directory records & source provenance:
 * - Public users can submit correction/staleness/conflict flags (validated, PII-blocked, duplicate-checked).
 * - Only verified reviewers/admins (`consumerFacilitation.review` / `consumerFacilitation.audit`)
 *   can approve, mark needs_correction, reject, retire, record amendments, or read audit logs.
 * - Cannot approve incomplete or unresolved conflicting records.
 * - Maintains hash-chained auditable change history (`prevHash` -> `entryHash`) with version preservation.
 */
export function createConsumerFacilitationGovernanceEngine({
  initialSources = OFFICIAL_SOURCES,
  initialCentres = FACILITATION_CENTRES,
  enforceClientPermission = false,
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const sources = initialSources.map((s) => ({
    ...s,
    amendmentHistory: Array.isArray(s.amendmentHistory) ? [...s.amendmentHistory] : [],
    missingFields: Array.isArray(s.missingFields) ? [...s.missingFields] : [],
    versionHistory: Array.isArray(s.versionHistory) ? [...s.versionHistory] : [],
  }));
  const centres = initialCentres.map((c) => ({ ...c }));
  const submissions = [];
  const auditLog = [];

  function appendAudit(actor, action, targetKind, targetId, summary, details = {}) {
    const prevHash = auditLog.length ? auditLog[auditLog.length - 1].entryHash : 'GENESIS';
    const safeDetails = sanitizeForLog(details);
    const entryBase = {
      id: `aud-${auditLog.length + 1}`,
      timestamp: new Date().toISOString(),
      actorId: actor?.id ? String(actor.id).slice(0, 64) : 'public',
      actorRole: actor?.role || 'anonymous',
      action,
      targetKind,
      targetId,
      summary: redactSensitiveText(summary),
      details: safeDetails,
      prevHash,
    };
    const entryHash = computeDeterministicHash(JSON.stringify(entryBase));
    const entry = { ...entryBase, entryHash };
    auditLog.push(entry);
    return entry;
  }

  function ensureReviewer(actor, permission) {
    if (enforceClientPermission) {
      requirePermission(permission);
    }
    if (!actor || (actor.role !== 'admin' && actor.role !== 'reviewer')) {
      const err = new Error('Reviewer or admin permission is required for this action.');
      err.code = 'UNAUTHORIZED_ACCESS';
      throw err;
    }
  }

  function findTarget(targetKind, targetId) {
    if (targetKind === 'source') return sources.find((s) => s.id === targetId) || null;
    if (targetKind === 'centre') return centres.find((c) => c.id === targetId) || null;
    if (targetKind === 'submission') return submissions.find((s) => s.id === targetId) || null;
    return null;
  }

  function submitCorrectionFlag(input = {}, actor = null) {
    const payload = {
      title: sanitizePlainText(input.title || '', { max: 200, multiline: false }),
      targetId: sanitizePlainText(input.targetId || '', { max: 120, multiline: false }),
      issuingAuthority: sanitizePlainText(input.issuingAuthority || '', { max: 200, multiline: false }),
      authorityLevel: VALID_AUTHORITY_LEVELS.has(input.authorityLevel) ? input.authorityLevel : 'district',
      jurisdiction: sanitizePlainText(input.jurisdiction || '', { max: 160, multiline: false }),
      sourceUrl: sanitizePlainText(input.sourceUrl || '', { max: 500, multiline: false }),
      reason: sanitizePlainText(input.reason || '', { max: 800, multiline: true }),
      flagType: ['stale', 'conflicting', 'broken_link', 'incomplete', 'amendment', 'other'].includes(input.flagType)
        ? input.flagType
        : 'other',
    };

    if (!payload.title || payload.title.length < 4) {
      return { ok: false, error: 'Provide a descriptive title (at least 4 characters).' };
    }
    if (!payload.reason || payload.reason.length < 10) {
      return { ok: false, error: 'Provide a clear reason for review (at least 10 characters).' };
    }
    if (hasForbiddenConsumerPII(payload)) {
      return {
        ok: false,
        error: 'Submission blocked: remove personal data, phone numbers, emails, Aadhaar/PAN, OTPs, or credentials.',
      };
    }
    if (payload.sourceUrl) {
      const urlCheck = isAuthoritativeUrl(payload.sourceUrl);
      if (!urlCheck.ok) {
        return { ok: false, error: `Invalid reference URL: ${urlCheck.reason}` };
      }
      payload.sourceUrl = urlCheck.normalized;
    }

    const pendingId = '__pending_submission__';
    const duplicateHits = detectDuplicateRecords([
      ...sources,
      ...submissions,
      { ...payload, id: pendingId },
    ]);
    const relevantDuplicates = duplicateHits.filter(
      (g) => g.duplicateId === pendingId || g.primaryId === pendingId
    );
    const isDuplicate = relevantDuplicates.length > 0;

    const submission = {
      id: `sub-${submissions.length + 1}`,
      ...payload,
      status: VERIFICATION_STATUSES.AWAITING_VERIFICATION,
      submittedByRole: actor?.role || 'citizen',
      submittedAt: new Date().toISOString(),
      reviewerNotes: '',
      possibleDuplicate: isDuplicate,
    };
    submissions.push(submission);
    appendAudit(
      actor,
      'CORRECTION_FLAG_SUBMITTED',
      'submission',
      submission.id,
      `Submitted ${payload.flagType} review flag: ${payload.title}`,
      { targetId: payload.targetId, possibleDuplicate: isDuplicate }
    );
    return { ok: true, submission, possibleDuplicate: isDuplicate, duplicateHits };
  }

  function moderateItem(actor, { targetKind = 'source', targetId, decision, reason = '', nextVersion = '' } = {}) {
    ensureReviewer(actor, 'consumerFacilitation.review');
    if (!ALLOWED_MODERATION_DECISIONS.has(decision)) {
      return { ok: false, error: 'Invalid moderation decision.' };
    }
    const cleanReason = sanitizePlainText(reason, { max: 600, multiline: true });
    if (cleanReason.length < 5) {
      return { ok: false, error: 'Reviewer notes / reason (at least 5 characters) are required.' };
    }
    if (hasForbiddenConsumerPII(cleanReason)) {
      return { ok: false, error: 'Reviewer notes must not include personal data or credentials.' };
    }
    const target = findTarget(targetKind, targetId);
    if (!target) {
      return { ok: false, error: `Target ${targetKind} "${targetId}" not found.` };
    }

    if (decision === VERIFICATION_STATUSES.VERIFIED) {
      const checkSource = targetKind === 'source' ? target : null;
      if (checkSource) {
        const validation = validateSourceRecord(checkSource, referenceDate);
        if (!validation.valid) {
          return {
            ok: false,
            code: 'INVALID_SOURCE',
            error: `Cannot verify invalid source: ${validation.errors.join(' ')}`,
          };
        }
        if (checkSource.missingFields?.length > 0) {
          return {
            ok: false,
            code: 'INCOMPLETE_RECORD',
            error: `Cannot verify incomplete source. Missing fields: ${checkSource.missingFields.join(', ')}.`,
          };
        }
        if (checkSource.hasConflict) {
          return {
            ok: false,
            code: 'UNRESOLVED_CONFLICT',
            error: 'Cannot verify source while an unresolved conflict flag is active.',
          };
        }
      }
      if (targetKind === 'centre' && target.hasConflict) {
        return {
          ok: false,
          code: 'UNRESOLVED_CONFLICT',
          error: 'Cannot verify directory record while an unresolved conflict flag is active.',
        };
      }
    }

    const previousSnapshot = {
      version: target.version || 'v1.0',
      verificationStatus: target.verificationStatus || target.status,
      reviewerNotes: target.reviewerNotes || '',
      savedAt: new Date().toISOString(),
    };

    if (Array.isArray(target.versionHistory)) {
      target.versionHistory.push(previousSnapshot);
    }
    if (targetKind === 'submission') {
      target.status = decision;
    } else {
      target.verificationStatus = decision;
    }
    if (nextVersion && targetKind === 'source') {
      target.version = sanitizePlainText(nextVersion, { max: 32, multiline: false });
      target.amendmentHistory.push({
        version: target.version,
        date: referenceDate,
        summary: cleanReason,
        sourceUrl: target.sourceUrl || '',
      });
    }
    if (decision === VERIFICATION_STATUSES.VERIFIED && targetKind === 'source') {
      target.lastVerifiedAt = referenceDate;
    }
    target.reviewerNotes = cleanReason;

    const entry = appendAudit(actor, `MODERATE_${decision.toUpperCase()}`, targetKind, targetId, cleanReason, {
      previousStatus: previousSnapshot.verificationStatus,
      newStatus: decision,
      version: target.version || previousSnapshot.version,
    });

    return { ok: true, target, auditEntry: entry };
  }

  function getReviewQueue(actor) {
    ensureReviewer(actor, 'consumerFacilitation.review');
    const flaggedSources = sources
      .map((src) => ({ ...src, ...classifyRecordFlags(src, src, referenceDate) }))
      .filter((s) => !s.flags.every((f) => f === 'verified'));
    return {
      flaggedSources,
      submissions: [...submissions],
      duplicateGroups: detectDuplicateRecords(sources),
    };
  }

  function getAuditLog(actor) {
    ensureReviewer(actor, 'consumerFacilitation.audit');
    return [...auditLog];
  }

  function verifyAuditChain() {
    let expectedPrev = 'GENESIS';
    for (const entry of auditLog) {
      if (entry.prevHash !== expectedPrev) return { ok: false, brokenAtId: entry.id };
      const { entryHash, ...rest } = entry;
      const computed = computeDeterministicHash(JSON.stringify(rest));
      if (computed !== entryHash) return { ok: false, brokenAtId: entry.id };
      expectedPrev = entryHash;
    }
    return { ok: true, length: auditLog.length };
  }

  return {
    getSources: () => sources.map((s) => ({ ...s })),
    getCentres: () => centres.map((c) => ({ ...c })),
    getSubmissions: () => submissions.map((s) => ({ ...s })),
    submitCorrectionFlag,
    moderateItem,
    getReviewQueue,
    getAuditLog,
    verifyAuditChain,
  };
}
