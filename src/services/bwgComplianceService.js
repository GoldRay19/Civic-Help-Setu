/**
 * Municipal Bulk Waste Generator Compliance Guidance & Notice Tracker Service (#6111)
 *
 * Pure, testable service handling:
 * - Zero-PII detection and redaction (never logs raw sensitive values)
 * - Source freshness / expiry evaluation
 * - Record validation with official .gov.in / .nic.in check for verified claims
 * - Jurisdiction-tier separation (national, state, district, municipal, agency)
 * - Duplicate, superseded, incomplete, unavailable, stale, and conflicting detection
 * - Permission-gated public record drafting, amending, and reviewing (with immutable history)
 * - Citizen notice & evidence chronology tracking (strictly tagged user-entered, never official status)
 * - Draft recovery & consent-gated browser storage via safeStorageWrite
 * - Offline/error-aware catalog loading and printable plain-text summary formatting
 */

import {
  BWG_JOURNEY_STEPS,
  BWG_PLATFORM_DISCLAIMER,
  GUIDANCE_KINDS,
  INITIAL_BWG_RECORDS,
  JURISDICTION_LEVELS,
  JURISDICTION_TIERS,
  RECORD_TYPES,
  RECORD_TYPE_LABELS,
  VERIFICATION_STATUSES,
} from '../data/bwgComplianceData.js';
import { safeHttpUrl, sanitizePlainText } from '../utils/safeContent.js';
import { checkPermission, getCurrentActor, requirePermission } from './accessControl.js';
import { isOfficialSource } from './correctionBannerService.js';
import { safeStorageWrite } from './sensitiveStorageGuardService.js';

export const BWG_COMPLIANCE_STORAGE_KEY = 'chs_bwg_compliance_tracker_v1';
export const BWG_REVIEW_PERMISSION = 'bwgCompliance.review';
export const BWG_AUDIT_PERMISSION = 'bwgCompliance.audit';

export const STALE_AFTER_DAYS = 90;
export const AGING_AFTER_DAYS = 30;

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const NOTICE_REF_RE = /^[A-Za-z0-9][A-Za-z0-9/_-]{2,49}$/;
const VALID_JURISDICTIONS = new Set(Object.values(JURISDICTION_LEVELS));
const VALID_RECORD_TYPES = new Set(Object.values(RECORD_TYPES));
const VALID_VERIFICATION_STATUSES = new Set(Object.values(VERIFICATION_STATUSES));

const PII_PATTERNS = [
  { name: 'aadhaar', regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, replacement: '[REDACTED-ID]' },
  { name: 'pan', regex: /\b[A-Z]{5}\d{4}[A-Z]\b/gi, replacement: '[REDACTED-PAN]' },
  { name: 'phone', regex: /(?:\+91[\s-]?)?\b[6-9]\d{9}\b/g, replacement: '[REDACTED-PHONE]' },
  { name: 'email', regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z]{2,}\b/gi, replacement: '[REDACTED-EMAIL]' },
  { name: 'bankAccount', regex: /\b\d{9,18}\b/g, replacement: '[REDACTED-ACCOUNT]' },
  { name: 'jwt', regex: /eyJ[A-Za-z0-9\-_=]+\.[A-Za-z0-9\-_=]+\.?[A-Za-z0-9\-_.+/=]*/gi, replacement: '[REDACTED-TOKEN]' },
  { name: 'secretKeyword', regex: /\b(?:otp|password|passcode|biometric|fingerprint|cvv|pin\s*code)\b/gi, replacement: '[REDACTED-SECRET]' },
];

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value.trim())) return false;
  const trimmed = value.trim();
  const parsed = new Date(`${trimmed}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === trimmed;
}

function toUtcMidnightMs(isoDate) {
  if (!isValidIsoDate(isoDate)) return null;
  return new Date(`${isoDate.trim()}T00:00:00Z`).getTime();
}

function resolveTodayIso(reference = new Date()) {
  if (typeof reference === 'string' && isValidIsoDate(reference)) return reference.trim();
  const d = reference instanceof Date ? reference : new Date();
  if (Number.isNaN(d.getTime())) return new Date().toISOString().slice(0, 10);
  return d.toISOString().slice(0, 10);
}

/**
 * Checks whether any string inside input contains prohibited PII or secret patterns.
 */
export function hasForbiddenBwgPII(input) {
  if (input === null || input === undefined) return false;
  const text = typeof input === 'string' ? input : JSON.stringify(input);
  if (!text.trim()) return false;
  return PII_PATTERNS.some(({ regex }) => {
    regex.lastIndex = 0;
    return regex.test(text);
  });
}

/**
 * Strips markup/control chars and redacts sensitive patterns without echoing raw values.
 */
export function redactBwgPII(input, { max = 1000, multiline = true } = {}) {
  if (typeof input !== 'string') return '';
  let out = sanitizePlainText(input, { max, multiline });
  for (const { regex, replacement } of PII_PATTERNS) {
    regex.lastIndex = 0;
    out = out.replace(regex, replacement);
  }
  return out.trim();
}

/**
 * Classifies verification freshness and effective-date state relative to referenceDate.
 */
export function evaluateSourceFreshness(recordOrDate, referenceDate = new Date()) {
  const todayIso = resolveTodayIso(referenceDate);
  const todayMs = toUtcMidnightMs(todayIso);
  const lastVerifiedAt =
    typeof recordOrDate === 'string' ? recordOrDate : recordOrDate?.lastVerifiedAt || '';
  const effectiveDate =
    typeof recordOrDate === 'object' && recordOrDate !== null ? recordOrDate.effectiveDate || '' : '';

  const effectiveMs = toUtcMidnightMs(effectiveDate);
  const notYetEffective = effectiveMs !== null && todayMs !== null && effectiveMs > todayMs;

  if (!lastVerifiedAt || !isValidIsoDate(lastVerifiedAt)) {
    return {
      state: 'unknown',
      ageDays: null,
      needsReview: true,
      notYetEffective,
      label: 'Verification date unavailable',
    };
  }

  const verifiedMs = toUtcMidnightMs(lastVerifiedAt);
  const ageDays = Math.floor((todayMs - verifiedMs) / (1000 * 60 * 60 * 24));

  if (ageDays < 0) {
    return {
      state: 'future-dated',
      ageDays,
      needsReview: true,
      notYetEffective,
      label: 'Future-dated verification (check source)',
    };
  }
  if (ageDays > STALE_AFTER_DAYS) {
    return {
      state: 'stale',
      ageDays,
      needsReview: true,
      notYetEffective,
      label: `Stale (${ageDays} days since last verification)`,
    };
  }
  if (ageDays > AGING_AFTER_DAYS) {
    return {
      state: 'aging',
      ageDays,
      needsReview: false,
      notYetEffective,
      label: `Aging (${ageDays} days since last verification)`,
    };
  }
  return {
    state: 'fresh',
    ageDays,
    needsReview: false,
    notYetEffective,
    label: `Recently verified (${ageDays}d ago)`,
  };
}

/**
 * Validates a public compliance/notice/arrangement record for completeness, provenance, and safety.
 */
export function validateComplianceRecord(record, referenceDate = new Date()) {
  const errors = [];
  const warnings = [];
  const todayIso = resolveTodayIso(referenceDate);

  if (!record || typeof record !== 'object') {
    return { ok: false, incomplete: true, errors: ['Record payload is missing or invalid.'], warnings };
  }

  const title = sanitizePlainText(record.title || '', { max: 200, multiline: false });
  const authority = sanitizePlainText(record.issuingAuthority || '', { max: 200, multiline: false });
  const jurisdictionLabel = sanitizePlainText(record.jurisdictionLabel || '', { max: 160, multiline: false });
  const plainSummary = sanitizePlainText(record.plainSummary || '', { max: 1200, multiline: true });

  if (!title) errors.push('Title is required.');
  if (!authority) errors.push('Issuing authority is required.');
  if (!jurisdictionLabel) errors.push('Jurisdiction label is required.');
  if (!VALID_JURISDICTIONS.has(record.jurisdictionLevel)) {
    errors.push('Jurisdiction level must be one of national, state, district, municipal, or agency.');
  }
  if (record.recordType && !VALID_RECORD_TYPES.has(record.recordType)) {
    errors.push('Record type is not recognised.');
  }
  if (!plainSummary) errors.push('Plain-language summary is required.');

  if (record.verificationStatus && !VALID_VERIFICATION_STATUSES.has(record.verificationStatus)) {
    errors.push('Verification status is not recognised.');
  }

  const pubDate = record.publicationDate ? String(record.publicationDate).trim() : '';
  const effDate = record.effectiveDate ? String(record.effectiveDate).trim() : '';
  const verifiedAt = record.lastVerifiedAt ? String(record.lastVerifiedAt).trim() : '';

  if (pubDate && !isValidIsoDate(pubDate)) errors.push('Publication date must use YYYY-MM-DD format.');
  if (effDate && !isValidIsoDate(effDate)) errors.push('Effective date must use YYYY-MM-DD format.');
  if (verifiedAt && !isValidIsoDate(verifiedAt)) errors.push('Last-verified timestamp must use YYYY-MM-DD format.');

  if (isValidIsoDate(pubDate) && isValidIsoDate(effDate) && effDate < pubDate) {
    errors.push('Effective date cannot be earlier than publication date.');
  }
  if (isValidIsoDate(verifiedAt) && verifiedAt > todayIso) {
    errors.push('Last-verified date cannot be in the future.');
  }

  const rawUrl = record.sourceUrl ? String(record.sourceUrl).trim() : '';
  const cleanUrl = rawUrl ? safeHttpUrl(rawUrl) : '';
  if (rawUrl && !cleanUrl) {
    errors.push('Source URL must be a valid http(s) URL without embedded credentials.');
  }

  if (record.verificationStatus === VERIFICATION_STATUSES.VERIFIED) {
    if (!cleanUrl || !isOfficialSource(cleanUrl)) {
      errors.push('Verified official records require an https:// link on a .gov.in or .nic.in domain.');
    }
    if (!isValidIsoDate(verifiedAt)) {
      errors.push('Verified official records require a valid last-verified date.');
    }
    if (!isValidIsoDate(pubDate)) {
      warnings.push('Publication date is missing from this verified record.');
    }
  }

  if (
    hasForbiddenBwgPII({
      title,
      authority,
      jurisdictionLabel,
      plainSummary,
      objectionRoute: record.objectionRoute || '',
      sourceName: record.sourceName || '',
    })
  ) {
    errors.push('Personal data or secret keywords (IDs, phone, email, OTP, password, account number) are not permitted in public records.');
  }

  const incomplete =
    !cleanUrl ||
    !isValidIsoDate(verifiedAt) ||
    !isValidIsoDate(effDate) ||
    record.verificationStatus === VERIFICATION_STATUSES.INCOMPLETE;

  if (incomplete && record.verificationStatus !== VERIFICATION_STATUSES.UNAVAILABLE) {
    warnings.push('Source metadata is incomplete (missing official URL, effective date, or verification date).');
  }

  return {
    ok: errors.length === 0,
    incomplete,
    errors,
    warnings,
    sanitizedUrl: cleanUrl,
  };
}

function normalizeKey(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Detects potential duplicate public records by:
 * 1) Same normalized sourceUrl + recordType + effectiveDate
 * 2) Same normalized issuingAuthority + jurisdictionLevel + title
 * Superseded historical pairs linked via `supersededBy` are excluded from duplicate alerts.
 */
export function detectDuplicateRecords(records = []) {
  const duplicates = [];
  const list = Array.isArray(records) ? records : [];

  for (let i = 0; i < list.length; i += 1) {
    for (let j = i + 1; j < list.length; j += 1) {
      const a = list[i];
      const b = list[j];
      if (!a || !b) continue;
      if (a.supersededBy === b.id || b.supersededBy === a.id) continue;

      const urlA = safeHttpUrl(a.sourceUrl || '');
      const urlB = safeHttpUrl(b.sourceUrl || '');
      const sameSourceSignature =
        urlA &&
        urlA === urlB &&
        a.recordType === b.recordType &&
        (a.effectiveDate || '') === (b.effectiveDate || '');

      const sameAuthorityTitle =
        normalizeKey(a.issuingAuthority) &&
        normalizeKey(a.issuingAuthority) === normalizeKey(b.issuingAuthority) &&
        a.jurisdictionLevel === b.jurisdictionLevel &&
        normalizeKey(a.title) === normalizeKey(b.title);

      if (sameSourceSignature || sameAuthorityTitle) {
        duplicates.push({
          ids: [a.id, b.id],
          reason: sameSourceSignature
            ? 'Same official source URL, record type, and effective date.'
            : 'Same issuing authority, jurisdiction level, and title.',
        });
      }
    }
  }
  return duplicates;
}

/**
 * Detects active records in the same jurisdiction tier + label + topicKey + recordType
 * whose plain guidance or objection route disagrees.
 */
export function detectConflictingRecords(records = []) {
  const conflicts = [];
  const active = (Array.isArray(records) ? records : []).filter(
    (r) => r && r.verificationStatus !== VERIFICATION_STATUSES.SUPERSEDED && !r.supersededBy
  );
  const groups = new Map();

  for (const rec of active) {
    if (!rec.topicKey) continue;
    const key = [
      rec.jurisdictionLevel || '',
      normalizeKey(rec.jurisdictionLabel || ''),
      normalizeKey(rec.topicKey),
      rec.recordType || '',
    ].join('|');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(rec);
  }

  for (const group of groups.values()) {
    if (group.length < 2) continue;
    const signatures = new Set(
      group.map((r) => normalizeKey(r.objectionRoute || r.plainSummary))
    );
    if (signatures.size > 1) {
      conflicts.push({
        ids: group.map((r) => r.id),
        topicKey: group[0].topicKey,
        jurisdictionLevel: group[0].jurisdictionLevel,
        jurisdictionLabel: group[0].jurisdictionLabel,
        reason: 'Multiple active records for the same topic and jurisdiction provide differing guidance.',
      });
    }
  }

  return conflicts;
}

/**
 * Enriches every record with freshness, duplicate, conflict, supersession, and review flags.
 */
export function annotateComplianceRecords(records = [], referenceDate = new Date()) {
  const list = Array.isArray(records) ? records : [];
  const conflicts = detectConflictingRecords(list);
  const duplicates = detectDuplicateRecords(list);
  const conflictingIds = new Set(conflicts.flatMap((c) => c.ids));
  const duplicateIds = new Set(duplicates.flatMap((d) => d.ids));

  const annotated = list.map((record) => {
    const validation = validateComplianceRecord(record, referenceDate);
    const freshness = evaluateSourceFreshness(record, referenceDate);
    const flags = [];

    if (record.verificationStatus === VERIFICATION_STATUSES.SUPERSEDED || record.supersededBy) {
      flags.push('superseded');
    }
    if (conflictingIds.has(record.id) || record.verificationStatus === VERIFICATION_STATUSES.CONFLICTING) {
      flags.push('conflicting');
    }
    if (duplicateIds.has(record.id)) {
      flags.push('duplicate');
    }
    if (record.verificationStatus === VERIFICATION_STATUSES.UNAVAILABLE) {
      flags.push('unavailable');
    }
    if (record.verificationStatus === VERIFICATION_STATUSES.INCOMPLETE || (validation.incomplete && record.verificationStatus !== VERIFICATION_STATUSES.UNAVAILABLE && record.verificationStatus !== VERIFICATION_STATUSES.SUPERSEDED)) {
      flags.push('incomplete');
    }
    if (freshness.state === 'stale') {
      flags.push('stale');
    }
    if (freshness.state === 'future-dated') {
      flags.push('future-dated');
    }
    if (freshness.notYetEffective) {
      flags.push('not-yet-effective');
    }
    if (record.verificationStatus === VERIFICATION_STATUSES.UNVERIFIED) {
      flags.push('unverified');
    }

    const needsReview = flags.some((f) =>
      ['conflicting', 'duplicate', 'incomplete', 'stale', 'future-dated'].includes(f)
    );

    return {
      ...record,
      safeSourceUrl: safeHttpUrl(record.sourceUrl || ''),
      hasOfficialDomain: Boolean(record.sourceUrl && isOfficialSource(record.sourceUrl)),
      freshness,
      validation,
      flags,
      needsReview,
    };
  });

  return { records: annotated, conflicts, duplicates };
}

/**
 * Separates annotated records strictly by jurisdiction tier.
 */
export function groupRecordsByJurisdiction(records = []) {
  const groups = Object.fromEntries(
    JURISDICTION_TIERS.map((tier) => [tier.id, []])
  );
  for (const record of Array.isArray(records) ? records : []) {
    const level = VALID_JURISDICTIONS.has(record.jurisdictionLevel)
      ? record.jurisdictionLevel
      : JURISDICTION_LEVELS.MUNICIPAL;
    groups[level].push(record);
  }
  return groups;
}

/**
 * Filters records by jurisdiction tier, search query, and optional flagged-only switch.
 */
export function filterComplianceRecords(
  records = [],
  { jurisdiction = 'all', query = '', flaggedOnly = false } = {}
) {
  const q = normalizeKey(query);
  return (Array.isArray(records) ? records : []).filter((record) => {
    if (jurisdiction !== 'all' && record.jurisdictionLevel !== jurisdiction) return false;
    if (flaggedOnly && !record.needsReview && !record.flags?.length) return false;
    if (!q) return true;
    const haystack = normalizeKey(
      [
        record.title,
        record.issuingAuthority,
        record.jurisdictionLabel,
        record.plainSummary,
        record.sourceName,
        ...(record.officialTerms || []),
      ].join(' ')
    );
    return haystack.includes(q);
  });
}

/**
 * Permission-gated: checks whether the current actor may draft, amend, or review public records.
 */
export function canReviewPublicRecords(actor = getCurrentActor()) {
  return checkPermission(BWG_REVIEW_PERMISSION, actor) === 'ok';
}

/**
 * Permission-gated: creates a new public compliance record draft, checking validation and duplicates.
 * Always enforces `requirePermission('bwgCompliance.review')`.
 */
export function createPublicRecordDraft(records, draft, { now = new Date().toISOString(), actor } = {}) {
  requirePermission(BWG_REVIEW_PERMISSION, actor);
  const currentActor = actor ?? getCurrentActor();
  const actorId = sanitizePlainText(currentActor?.id || 'reviewer', { max: 80, multiline: false });
  const todayIso = now.slice(0, 10);

  const sanitized = {
    id: sanitizePlainText(draft?.id || `bwg-rec-${Date.now().toString(36)}`, { max: 80, multiline: false }),
    topicKey: sanitizePlainText(draft?.topicKey || 'local-rule', { max: 80, multiline: false }),
    recordType: VALID_RECORD_TYPES.has(draft?.recordType) ? draft.recordType : RECORD_TYPES.OBLIGATION,
    jurisdictionLevel: draft?.jurisdictionLevel || '',
    jurisdictionLabel: sanitizePlainText(draft?.jurisdictionLabel || '', { max: 160, multiline: false }),
    issuingAuthority: sanitizePlainText(draft?.issuingAuthority || '', { max: 200, multiline: false }),
    title: sanitizePlainText(draft?.title || '', { max: 200, multiline: false }),
    plainSummary: sanitizePlainText(draft?.plainSummary || '', { max: 1200, multiline: true }),
    officialTerms: Array.isArray(draft?.officialTerms)
      ? draft.officialTerms.map((t) => sanitizePlainText(t, { max: 80, multiline: false })).filter(Boolean)
      : [],
    sourceUrl: String(draft?.sourceUrl || '').trim(),
    sourceName: sanitizePlainText(draft?.sourceName || '', { max: 160, multiline: false }),
    publicationDate: String(draft?.publicationDate || '').trim(),
    effectiveDate: String(draft?.effectiveDate || '').trim(),
    lastVerifiedAt: String(draft?.lastVerifiedAt || '').trim(),
    verificationStatus: VALID_VERIFICATION_STATUSES.has(draft?.verificationStatus)
      ? draft.verificationStatus
      : VERIFICATION_STATUSES.UNVERIFIED,
    guidanceKind:
      draft?.verificationStatus === VERIFICATION_STATUSES.VERIFIED
        ? GUIDANCE_KINDS.VERIFIED_SOURCE
        : GUIDANCE_KINDS.GENERAL_GUIDANCE,
    version: 1,
    supersededBy: null,
    amendmentHistory: [
      {
        version: 1,
        date: todayIso,
        summary: sanitizePlainText(draft?.amendmentSummary || 'Initial draft created.', { max: 300, multiline: false }),
        by: actorId,
      },
    ],
    collectionDetails: null,
    objectionRoute: draft?.objectionRoute
      ? sanitizePlainText(draft.objectionRoute, { max: 500, multiline: true })
      : null,
    reviewerNotes: draft?.reviewerNote
      ? [{ at: todayIso, by: actorId, note: sanitizePlainText(draft.reviewerNote, { max: 400, multiline: true }) }]
      : [],
    changeHistory: [
      { at: todayIso, by: actorId, action: 'created', summary: 'Created record draft.' },
    ],
  };

  const validation = validateComplianceRecord(sanitized, todayIso);
  if (!validation.ok) {
    return { ok: false, errors: validation.errors, records };
  }

  const next = [...(Array.isArray(records) ? records : []), sanitized];
  const duplicates = detectDuplicateRecords(next).filter((d) => d.ids.includes(sanitized.id));
  if (duplicates.length > 0) {
    return {
      ok: false,
      errors: [`Possible duplicate record detected: ${duplicates[0].reason}`],
      duplicates,
      records,
    };
  }

  return { ok: true, record: sanitized, records: next };
}

/**
 * Permission-gated: appends a new version of an existing record while preserving the previous version immutably.
 */
export function amendPublicRecord(
  records,
  existingId,
  patch,
  { now = new Date().toISOString(), actor } = {}
) {
  requirePermission(BWG_REVIEW_PERMISSION, actor);
  const currentActor = actor ?? getCurrentActor();
  const actorId = sanitizePlainText(currentActor?.id || 'reviewer', { max: 80, multiline: false });
  const todayIso = now.slice(0, 10);

  const list = Array.isArray(records) ? records : [];
  const existing = list.find((r) => r.id === existingId);
  if (!existing) {
    return { ok: false, errors: ['Target record was not found.'], records: list };
  }
  if (existing.supersededBy) {
    return { ok: false, errors: ['Cannot amend an already superseded version; amend the latest record instead.'], records: list };
  }

  const nextVersion = (Number(existing.version) || 1) + 1;
  const newId = `${existing.id}-v${nextVersion}`;
  const amendmentSummary = sanitizePlainText(
    patch?.amendmentSummary || `Amended to version ${nextVersion}.`,
    { max: 300, multiline: false }
  );

  const amended = {
    ...existing,
    ...patch,
    id: newId,
    title: sanitizePlainText(patch?.title ?? existing.title, { max: 200, multiline: false }),
    plainSummary: sanitizePlainText(patch?.plainSummary ?? existing.plainSummary, { max: 1200, multiline: true }),
    sourceUrl: String(patch?.sourceUrl ?? existing.sourceUrl ?? '').trim(),
    lastVerifiedAt: String(patch?.lastVerifiedAt ?? existing.lastVerifiedAt ?? '').trim(),
    verificationStatus: patch?.verificationStatus ?? existing.verificationStatus,
    version: nextVersion,
    supersededBy: null,
    amendmentHistory: [
      ...(existing.amendmentHistory || []),
      { version: nextVersion, date: todayIso, summary: amendmentSummary, by: actorId },
    ],
    reviewerNotes: patch?.reviewerNote
      ? [
          ...(existing.reviewerNotes || []),
          { at: todayIso, by: actorId, note: sanitizePlainText(patch.reviewerNote, { max: 400, multiline: true }) },
        ]
      : [...(existing.reviewerNotes || [])],
    changeHistory: [
      ...(existing.changeHistory || []),
      { at: todayIso, by: actorId, action: 'amended', summary: amendmentSummary },
    ],
  };
  amended.guidanceKind =
    amended.verificationStatus === VERIFICATION_STATUSES.VERIFIED
      ? GUIDANCE_KINDS.VERIFIED_SOURCE
      : GUIDANCE_KINDS.GENERAL_GUIDANCE;

  const validation = validateComplianceRecord(amended, todayIso);
  if (!validation.ok) {
    return { ok: false, errors: validation.errors, records: list };
  }

  const supersededOriginal = {
    ...existing,
    verificationStatus: VERIFICATION_STATUSES.SUPERSEDED,
    supersededBy: newId,
    changeHistory: [
      ...(existing.changeHistory || []),
      { at: todayIso, by: actorId, action: 'superseded', summary: `Superseded by ${newId} (v${nextVersion}).` },
    ],
  };

  const next = list.map((r) => (r.id === existingId ? supersededOriginal : r)).concat(amended);
  return { ok: true, record: amended, previous: supersededOriginal, records: next };
}

/**
 * Permission-gated: updates review note / verification status with an auditable changeHistory entry.
 */
export function reviewPublicRecord(
  records,
  recordId,
  { status, reviewerNote, lastVerifiedAt, now = new Date().toISOString(), actor } = {}
) {
  requirePermission(BWG_REVIEW_PERMISSION, actor);
  const currentActor = actor ?? getCurrentActor();
  const actorId = sanitizePlainText(currentActor?.id || 'reviewer', { max: 80, multiline: false });
  const todayIso = now.slice(0, 10);

  const list = Array.isArray(records) ? records : [];
  const existing = list.find((r) => r.id === recordId);
  if (!existing) {
    return { ok: false, errors: ['Target record was not found.'], records: list };
  }
  const cleanNote = sanitizePlainText(reviewerNote || '', { max: 400, multiline: true });
  if (!cleanNote) {
    return { ok: false, errors: ['A reviewer note is required to record a review decision.'], records: list };
  }
  if (hasForbiddenBwgPII(cleanNote)) {
    return { ok: false, errors: ['Reviewer note must not contain personal data or secret keywords.'], records: list };
  }

  const nextStatus = status && VALID_VERIFICATION_STATUSES.has(status) ? status : existing.verificationStatus;
  const candidate = {
    ...existing,
    verificationStatus: nextStatus,
    lastVerifiedAt: lastVerifiedAt !== undefined ? String(lastVerifiedAt).trim() : existing.lastVerifiedAt,
    guidanceKind:
      nextStatus === VERIFICATION_STATUSES.VERIFIED
        ? GUIDANCE_KINDS.VERIFIED_SOURCE
        : GUIDANCE_KINDS.GENERAL_GUIDANCE,
  };

  const validation = validateComplianceRecord(candidate, todayIso);
  if (!validation.ok) {
    return { ok: false, errors: validation.errors, records: list };
  }

  const updated = {
    ...candidate,
    reviewerNotes: [...(existing.reviewerNotes || []), { at: todayIso, by: actorId, note: cleanNote }],
    changeHistory: [
      ...(existing.changeHistory || []),
      { at: todayIso, by: actorId, action: `reviewed:${nextStatus}`, summary: cleanNote },
    ],
  };

  return {
    ok: true,
    record: updated,
    records: list.map((r) => (r.id === recordId ? updated : r)),
  };
}

/**
 * Validates and creates a citizen-entered notice tracker entry.
 * STRICTLY tagged `origin: 'user_entered'` and `isOfficialStatus: false`.
 */
export function createCitizenNoticeEntry(input, existingNotices = [], { todayIso = resolveTodayIso() } = {}) {
  const errors = [];
  const noticeRef = sanitizePlainText(input?.noticeRef || '', { max: 50, multiline: false });
  const issuingOffice = sanitizePlainText(input?.issuingOffice || '', { max: 140, multiline: false });
  const jurisdictionLevel = VALID_JURISDICTIONS.has(input?.jurisdictionLevel)
    ? input.jurisdictionLevel
    : JURISDICTION_LEVELS.MUNICIPAL;
  const issuedDate = String(input?.issuedDate || '').trim();
  const responseDueNote = sanitizePlainText(input?.responseDueNote || '', { max: 120, multiline: false });
  const summaryNote = sanitizePlainText(input?.summaryNote || '', { max: 600, multiline: true });

  if (!noticeRef || !NOTICE_REF_RE.test(noticeRef)) {
    errors.push('Enter a short non-personal notice reference (3–50 letters, digits, /, -, or _).');
  }
  if (!issuingOffice) {
    errors.push('Enter the issuing office or authority title stated on the notice.');
  }
  if (issuedDate && !isValidIsoDate(issuedDate)) {
    errors.push('Notice issue date must use YYYY-MM-DD format.');
  } else if (issuedDate && issuedDate > todayIso) {
    errors.push('Notice issue date cannot be in the future.');
  }
  if (!summaryNote) {
    errors.push('Add a brief plain-language note describing what the notice asks for (no personal data).');
  }

  if (hasForbiddenBwgPII({ noticeRef, issuingOffice, responseDueNote, summaryNote })) {
    errors.push(
      'Personal data or secret keywords detected (Aadhaar/PAN, phone, email, bank/account numbers, OTP, or password). Remove them before adding.'
    );
  }

  const normalizedRef = noticeRef.toLowerCase();
  const duplicate = (Array.isArray(existingNotices) ? existingNotices : []).find(
    (n) => String(n.noticeRef || '').trim().toLowerCase() === normalizedRef
  );
  if (duplicate) {
    errors.push(`Duplicate notice reference "${noticeRef}" is already in your local tracker.`);
  }

  if (errors.length > 0) return { ok: false, errors };

  const timestamp = new Date(`${todayIso}T00:00:00Z`).toISOString();
  const entry = {
    id: `user-notice-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    noticeRef,
    issuingOffice,
    jurisdictionLevel,
    issuedDate: issuedDate || null,
    responseDueNote: responseDueNote || 'Not recorded — confirm exact date on your printed notice.',
    summaryNote,
    origin: 'user_entered',
    isOfficialStatus: false,
    userLabel: 'User-entered note — not official case status',
    chronology: [
      {
        at: timestamp,
        origin: 'user_entered',
        isOfficialStatus: false,
        kind: 'note_logged',
        text: summaryNote,
      },
    ],
  };

  return { ok: true, entry };
}

/**
 * Appends a citizen-entered chronology update (evidence added, clarification drafted, reply handed in).
 */
export function addCitizenChronologyUpdate(notice, updateInput, { todayIso = resolveTodayIso() } = {}) {
  if (!notice || typeof notice !== 'object') {
    return { ok: false, errors: ['Select a tracked notice first.'] };
  }
  const text = sanitizePlainText(updateInput?.text || '', { max: 500, multiline: true });
  const kind = sanitizePlainText(updateInput?.kind || 'note_logged', { max: 40, multiline: false });
  if (!text) return { ok: false, errors: ['Write a short factual update before adding it to the chronology.'] };
  if (hasForbiddenBwgPII(text)) {
    return {
      ok: false,
      errors: ['Personal data or secret keywords detected. Remove phone numbers, emails, IDs, or passwords first.'],
    };
  }
  const updated = {
    ...notice,
    origin: 'user_entered',
    isOfficialStatus: false,
    chronology: [
      ...(Array.isArray(notice.chronology) ? notice.chronology : []),
      {
        at: new Date(`${todayIso}T00:00:00Z`).toISOString(),
        origin: 'user_entered',
        isOfficialStatus: false,
        kind,
        text,
      },
    ],
  };
  return { ok: true, notice: updated };
}

/**
 * Computes guided citizen journey completion metrics (required vs optional evidence separated).
 */
export function computeJourneyProgress(checkedEvidenceMap = {}, steps = BWG_JOURNEY_STEPS) {
  let requiredTotal = 0;
  let requiredDone = 0;
  let optionalTotal = 0;
  let optionalDone = 0;

  const stepBreakdown = steps.map((step) => {
    const reqItems = step.requiredEvidence || [];
    const optItems = step.optionalEvidence || [];
    const stepReqDone = reqItems.filter((item) => Boolean(checkedEvidenceMap[item.id])).length;
    const stepOptDone = optItems.filter((item) => Boolean(checkedEvidenceMap[item.id])).length;
    requiredTotal += reqItems.length;
    requiredDone += stepReqDone;
    optionalTotal += optItems.length;
    optionalDone += stepOptDone;
    return {
      id: step.id,
      order: step.order,
      title: step.title,
      requiredDone: stepReqDone,
      requiredTotal: reqItems.length,
      optionalDone: stepOptDone,
      optionalTotal: optItems.length,
      requiredComplete: reqItems.length > 0 && stepReqDone === reqItems.length,
    };
  });

  const requiredPercent = requiredTotal > 0 ? Math.round((requiredDone / requiredTotal) * 100) : 0;

  return {
    requiredDone,
    requiredTotal,
    optionalDone,
    optionalTotal,
    requiredPercent,
    stepsComplete: stepBreakdown.filter((s) => s.requiredComplete).length,
    stepsTotal: steps.length,
    stepBreakdown,
  };
}

function defaultStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function createEmptyBwgState() {
  return {
    version: 1,
    savedAt: null,
    checkedEvidence: {},
    trackedNotices: [],
    draftForm: {
      noticeRef: '',
      issuingOffice: '',
      jurisdictionLevel: JURISDICTION_LEVELS.MUNICIPAL,
      issuedDate: '',
      responseDueNote: '',
      summaryNote: '',
    },
  };
}

/**
 * Loads saved local draft/evidence/notice state safely. Never throws on corrupt or blocked storage.
 */
export function loadBwgState(storage = defaultStorage()) {
  if (!storage) {
    return { ok: false, state: createEmptyBwgState(), error: 'Browser storage is unavailable in this session.' };
  }
  try {
    const raw = storage.getItem(BWG_COMPLIANCE_STORAGE_KEY);
    if (!raw) return { ok: true, state: createEmptyBwgState() };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') throw new Error('Corrupt payload');
    const trackedNotices = Array.isArray(parsed.trackedNotices)
      ? parsed.trackedNotices.map((n) => ({
          ...n,
          origin: 'user_entered',
          isOfficialStatus: false,
          userLabel: 'User-entered note — not official case status',
        }))
      : [];
    return {
      ok: true,
      state: {
        version: 1,
        savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : null,
        checkedEvidence: parsed.checkedEvidence && typeof parsed.checkedEvidence === 'object' ? parsed.checkedEvidence : {},
        trackedNotices,
        draftForm: parsed.draftForm && typeof parsed.draftForm === 'object'
          ? { ...createEmptyBwgState().draftForm, ...parsed.draftForm }
          : createEmptyBwgState().draftForm,
      },
    };
  } catch {
    return {
      ok: false,
      state: createEmptyBwgState(),
      error: 'Saved draft data could not be read and was reset in memory.',
    };
  }
}

/**
 * Persists consent-gated local state through safeStorageWrite (allowlisted key + PII guard).
 */
export function saveBwgState(state, storage = defaultStorage(), now = new Date().toISOString()) {
  if (!storage) {
    return { ok: false, error: 'Browser storage is unavailable. Copy or print your summary to keep a copy.' };
  }
  if (hasForbiddenBwgPII(state)) {
    return { ok: false, error: 'Save blocked: personal data or secret keywords were detected.' };
  }
  const payload = {
    version: 1,
    savedAt: now,
    checkedEvidence: state?.checkedEvidence || {},
    trackedNotices: (state?.trackedNotices || []).map((n) => ({
      ...n,
      origin: 'user_entered',
      isOfficialStatus: false,
    })),
    draftForm: state?.draftForm || createEmptyBwgState().draftForm,
  };
  const written = safeStorageWrite(BWG_COMPLIANCE_STORAGE_KEY, payload, storage);
  if (!written) {
    return { ok: false, error: 'Storage guard rejected saving this payload or storage quota was reached.' };
  }
  return { ok: true, savedAt: now };
}

export function clearBwgState(storage = defaultStorage()) {
  if (!storage) return { ok: false, error: 'Browser storage is unavailable.' };
  try {
    storage.removeItem(BWG_COMPLIANCE_STORAGE_KEY);
    return { ok: true };
  } catch {
    return { ok: false, error: 'Could not clear saved data from browser storage.' };
  }
}

/**
 * Catalog loader supporting loading/offline/error/retry UX without fabricating live data.
 */
export async function loadBwgCatalog({
  seedRecords = INITIAL_BWG_RECORDS,
  isOnline = true,
  fetcher = null,
} = {}) {
  if (!isOnline) {
    return {
      ok: true,
      offline: true,
      records: seedRecords,
      error: null,
      note: 'Offline snapshot loaded — live municipal updates cannot be fetched.',
    };
  }
  if (typeof fetcher === 'function') {
    try {
      const fetched = await fetcher();
      if (!Array.isArray(fetched)) {
        return {
          ok: false,
          offline: false,
          records: [],
          error: 'Source catalog returned an unexpected format.',
        };
      }
      return { ok: true, offline: false, records: fetched, error: null, note: null };
    } catch {
      return {
        ok: false,
        offline: false,
        records: [],
        error: 'Unable to load compliance records right now. Please retry.',
      };
    }
  }
  return { ok: true, offline: false, records: seedRecords, error: null, note: null };
}

/**
 * Produces a plain-text printable summary clearly separating:
 * - Independent platform disclaimer
 * - Verified official sources vs general/flagged guidance
 * - Guided checklist progress (required vs optional)
 * - User-entered notice notes (explicitly labelled NOT official case status)
 */
export function formatPrintableBwgSummary({
  annotatedRecords = [],
  checkedEvidence = {},
  trackedNotices = [],
  generatedOn = resolveTodayIso(),
} = {}) {
  const lines = [];
  lines.push('CIVIC HELP SETU — BWG COMPLIANCE GUIDANCE & NOTICE SUMMARY');
  lines.push(`Prepared on: ${generatedOn}`);
  lines.push(`NOTICE: ${BWG_PLATFORM_DISCLAIMER.body}`);
  lines.push('');

  const progress = computeJourneyProgress(checkedEvidence);
  lines.push(`CHECKLIST PROGRESS: Required ${progress.requiredDone}/${progress.requiredTotal} (${progress.requiredPercent}%) | Optional ${progress.optionalDone}/${progress.optionalTotal}`);
  lines.push('');

  lines.push('=== 1. VERIFIED OFFICIAL SOURCES (CHECK JURISDICTION & FRESHNESS) ===');
  const verified = annotatedRecords.filter(
    (r) => r.verificationStatus === VERIFICATION_STATUSES.VERIFIED && r.hasOfficialDomain
  );
  if (verified.length === 0) {
    lines.push('No verified official sources loaded in this snapshot.');
  } else {
    for (const rec of verified) {
      lines.push(`- [${rec.jurisdictionLevel.toUpperCase()}] ${rec.title}`);
      lines.push(`  Authority: ${rec.issuingAuthority} | Verified: ${rec.lastVerifiedAt || 'Unknown'} (${rec.freshness?.label || 'Check source'})`);
      lines.push(`  Source: ${rec.safeSourceUrl || 'Missing'}`);
      if (rec.flags?.length) lines.push(`  Flags: ${rec.flags.join(', ')}`);
    }
  }
  lines.push('');

  lines.push('=== 2. GENERAL GUIDANCE / UNVERIFIED / FLAGGED ITEMS (DO NOT TREAT AS OFFICIAL RULING) ===');
  const other = annotatedRecords.filter(
    (r) => !(r.verificationStatus === VERIFICATION_STATUSES.VERIFIED && r.hasOfficialDomain)
  );
  if (other.length === 0) {
    lines.push('None.');
  } else {
    for (const rec of other) {
      lines.push(`- [${rec.jurisdictionLevel.toUpperCase()} | ${(RECORD_TYPE_LABELS[rec.recordType] || rec.recordType).toUpperCase()}] ${rec.title}`);
      lines.push(`  Status: ${rec.verificationStatus} | Flags: ${rec.flags?.length ? rec.flags.join(', ') : 'none'}`);
    }
  }
  lines.push('');

  lines.push('=== 3. USER-ENTERED NOTICE NOTES (NOT OFFICIAL CASE STATUS) ===');
  if (!trackedNotices.length) {
    lines.push('No notices logged locally.');
  } else {
    for (const notice of trackedNotices) {
      lines.push(`- Ref: ${notice.noticeRef} | Office: ${notice.issuingOffice} | Issued: ${notice.issuedDate || 'Not recorded'}`);
      lines.push(`  Origin: USER-ENTERED NOTE — NOT OFFICIAL CASE STATUS`);
      lines.push(`  Stated reply window note: ${notice.responseDueNote}`);
      lines.push(`  Chronology entries: ${(notice.chronology || []).length}`);
      for (const ch of notice.chronology || []) {
        lines.push(`    * ${String(ch.at || '').slice(0, 10)} [${ch.kind}]: ${ch.text}`);
      }
    }
  }

  return lines.join('\n');
}
