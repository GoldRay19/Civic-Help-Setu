/**
 * Street Food Vendor Hygiene Training & Municipal Support Directory Service
 *
 * Provides:
 * - Strict record validation & schema normalization
 * - Privacy-first PII detection & redaction (passwords, OTPs, Aadhaar, PAN,
 *   bank/IFSC, phone numbers, email addresses, JWT tokens)
 * - Source freshness / expiry detection and review flag computation
 * - Duplicate detection (normalized title + authority + jurisdiction + URL)
 * - Jurisdiction boundary filtering (national/state/district/municipal/agency)
 * - Source version amendment history & auditable hash-chained change log
 * - Role-gated review/audit governance engine (`accessControl.js`)
 * - Printable plain-language summary & redacted export builder
 */

import {
  DEFAULT_STALE_DAYS,
  INITIAL_DIRECTORY_RECORDS,
  JURISDICTION_LEVELS,
  DIRECTORY_CATEGORIES,
  VERIFICATION_STATUSES,
  CONTENT_TYPES,
  GUIDED_JOURNEY_STEPS,
  EVIDENCE_CHECKLIST_ITEMS,
  SCHEMA_VERSION,
} from '../data/streetFoodHygieneData.js';
import { requirePermission } from './accessControl.js';

export const DISCLAIMER_TEXT =
  'Civic Help Setu is an independent civic-information platform. This directory summarizes publicly published processes and does not represent a government authority, verify live facility status, determine eligibility, or guarantee approvals or training seats.';

export const USER_NOTE_LABEL = 'USER-ENTERED NOTE — NOT OFFICIAL STATUS';

const ALLOWED_JURISDICTION_IDS = new Set(JURISDICTION_LEVELS.map((j) => j.id));
const ALLOWED_CATEGORY_IDS = new Set(DIRECTORY_CATEGORIES.map((c) => c.id));
const ALLOWED_STATUS_IDS = new Set(VERIFICATION_STATUSES);
const ALLOWED_CONTENT_TYPES = new Set(Object.values(CONTENT_TYPES));

const PII_PATTERNS = [
  { id: 'JWT_TOKEN', label: 'auth token', regex: /eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{8,}/g },
  { id: 'PASSWORD_FIELD', label: 'password/secret', regex: /\b(?:password|passwd|pwd|pin|mpin)\s*[:=]\s*\S+/gi },
  { id: 'OTP_CODE', label: 'OTP code', regex: /\botp\s*[:=\-#]?\s*\d{4,8}\b/gi },
  { id: 'AADHAAR_NUMBER', label: '12-digit ID/Aadhaar-like number', regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g },
  { id: 'PAN_NUMBER', label: 'PAN-like identifier', regex: /\b[A-Z]{5}\d{4}[A-Z]\b/g },
  { id: 'IFSC_CODE', label: 'IFSC code', regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/g },
  { id: 'BANK_ACCOUNT', label: 'bank account number', regex: /\b(?:a\/c|account(?:\s*no\.?|\s*number)?|bank)\s*[:=#]?\s*\d{9,18}\b/gi },
  { id: 'EMAIL_ADDRESS', label: 'email address', regex: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g },
  { id: 'PHONE_NUMBER', label: 'phone number', regex: /(?:\+?91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g },
];

export function detectSensitiveData(input) {
  const text = typeof input === 'string' ? input : JSON.stringify(input ?? '');
  const matched = [];
  for (const rule of PII_PATTERNS) {
    rule.regex.lastIndex = 0;
    if (rule.regex.test(text)) {
      matched.push({ id: rule.id, label: rule.label });
    }
    rule.regex.lastIndex = 0;
  }
  return {
    hasSensitiveData: matched.length > 0,
    matches: matched,
  };
}

export function redactSensitiveText(input, maxLength = 800) {
  if (input === null || input === undefined) return '';
  let text = String(input);
  for (const rule of PII_PATTERNS) {
    rule.regex.lastIndex = 0;
    text = text.replace(rule.regex, `[REDACTED_${rule.id}]`);
    rule.regex.lastIndex = 0;
  }
  return text.replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

export function isSafeHttpUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function daysSince(isoDate, referenceDate = new Date()) {
  if (!isoDate) return null;
  const then = new Date(isoDate);
  if (Number.isNaN(then.getTime())) return null;
  const ref = referenceDate instanceof Date ? referenceDate : new Date(referenceDate);
  if (Number.isNaN(ref.getTime())) return null;
  const diffMs = ref.getTime() - then.getTime();
  return Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
}

export function evaluateRecordFreshness(record, referenceDate = new Date()) {
  const threshold = Number.isFinite(record?.freshnessDaysThreshold) && record.freshnessDaysThreshold > 0
    ? record.freshnessDaysThreshold
    : DEFAULT_STALE_DAYS;
  const ageDays = daysSince(record?.lastVerifiedAt, referenceDate);

  if (record?.verificationStatus === 'superseded') {
    return {
      freshnessState: 'superseded',
      isStale: true,
      ageDays,
      thresholdDays: threshold,
      label: 'Superseded by newer guidance',
    };
  }
  if (record?.verificationStatus === 'unavailable') {
    return {
      freshnessState: 'unavailable',
      isStale: true,
      ageDays,
      thresholdDays: threshold,
      label: 'Live source unavailable',
    };
  }
  if (record?.verificationStatus === 'conflicting') {
    return {
      freshnessState: 'conflicting',
      isStale: true,
      ageDays,
      thresholdDays: threshold,
      label: 'Conflicting information — under review',
    };
  }
  if (record?.verificationStatus === 'stale') {
    return {
      freshnessState: 'stale',
      isStale: true,
      ageDays,
      thresholdDays: threshold,
      label:
        ageDays === null
          ? 'Stale — last verification timestamp missing'
          : `Stale (${ageDays}d since last check; limit ${threshold}d)`,
    };
  }
  if (ageDays === null) {
    return {
      freshnessState: 'unverified',
      isStale: true,
      ageDays: null,
      thresholdDays: threshold,
      label: 'Not yet verified locally',
    };
  }
  if (ageDays > threshold) {
    return {
      freshnessState: 'stale',
      isStale: true,
      ageDays,
      thresholdDays: threshold,
      label: `Stale (${ageDays}d since last check; limit ${threshold}d)`,
    };
  }
  if (record?.verificationStatus === 'incomplete') {
    return {
      freshnessState: 'incomplete',
      isStale: false,
      ageDays,
      thresholdDays: threshold,
      label: 'Incomplete metadata — confirm with authority',
    };
  }
  if (record?.verificationStatus === 'unverified') {
    return {
      freshnessState: 'unverified',
      isStale: false,
      ageDays,
      thresholdDays: threshold,
      label: `Guidance / unverified (${ageDays}d since check)`,
    };
  }
  return {
    freshnessState: 'fresh',
    isStale: false,
    ageDays,
    thresholdDays: threshold,
    label: `Verified ${ageDays}d ago`,
  };
}

export function deriveReviewFlags(record, referenceDate = new Date()) {
  const flags = new Set(Array.isArray(record?.reviewFlags) ? record.reviewFlags : []);
  const freshness = evaluateRecordFreshness(record, referenceDate);

  if (freshness.freshnessState === 'stale') flags.add('stale_verification');
  if (freshness.freshnessState === 'superseded') flags.add('superseded_source');
  if (freshness.freshnessState === 'conflicting') flags.add('conflicting_reports');
  if (freshness.freshnessState === 'unavailable') flags.add('unavailable_live_source');

  if (!record?.issuingAuthority || !record?.sourceUrl || !isSafeHttpUrl(record?.sourceUrl)) {
    flags.add('incomplete_metadata');
  }
  if (!record?.lastVerifiedAt) {
    flags.add('missing_last_verified');
  }
  if (record?.contentType === CONTENT_TYPES.GENERAL_GUIDANCE) {
    flags.add('general_guidance_only');
  }
  return [...flags];
}

export function validateDirectoryRecord(record) {
  const errors = [];
  const warnings = [];

  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Record must be an object.'], warnings: [] };
  }

  if (!record.title || String(record.title).trim().length < 5) {
    errors.push('Title must be at least 5 characters.');
  }
  if (!record.issuingAuthority || String(record.issuingAuthority).trim().length < 3) {
    errors.push('Issuing authority is required.');
  }
  if (!ALLOWED_JURISDICTION_IDS.has(record.jurisdictionLevel)) {
    errors.push('Jurisdiction level must be one of national, state, district, municipal, or agency.');
  }
  if (!record.jurisdictionName || String(record.jurisdictionName).trim().length < 2) {
    errors.push('Jurisdiction name is required.');
  }
  if (!ALLOWED_CATEGORY_IDS.has(record.category)) {
    errors.push('Category is required and must match a supported directory category.');
  }
  if (!isSafeHttpUrl(record.sourceUrl)) {
    errors.push('A valid http(s) source URL is required.');
  }
  if (!ALLOWED_STATUS_IDS.has(record.verificationStatus)) {
    errors.push('Verification status must be a supported status value.');
  }
  if (record.contentType && !ALLOWED_CONTENT_TYPES.has(record.contentType)) {
    errors.push('Content type must be official_source or general_guidance.');
  }
  if (!record.plainSummary || String(record.plainSummary).trim().length < 15) {
    errors.push('Plain-language summary must be at least 15 characters.');
  }

  const piiCheck = detectSensitiveData({
    title: record.title,
    plainSummary: record.plainSummary,
    officialScopeNote: record.officialScopeNote,
    reviewerNotes: record.reviewerNotes,
    nextAction: record.nextAction,
  });
  if (piiCheck.hasSensitiveData) {
    errors.push(
      `Record contains prohibited sensitive data (${piiCheck.matches.map((m) => m.label).join(', ')}). Remove before saving.`
    );
  }

  if (!record.publicationDate) {
    warnings.push('Publication date is not stated; UI will display "Not stated".');
  } else if (Number.isNaN(new Date(record.publicationDate).getTime())) {
    errors.push('Publication date must be a valid ISO date string.');
  }

  if (!record.effectiveDate) {
    warnings.push('Effective date is not stated; UI will display "Not stated".');
  } else if (Number.isNaN(new Date(record.effectiveDate).getTime())) {
    errors.push('Effective date must be a valid ISO date string.');
  }

  if (!record.lastVerifiedAt) {
    warnings.push('Last-verified timestamp missing; record will be marked unverified/stale.');
  } else if (Number.isNaN(new Date(record.lastVerifiedAt).getTime())) {
    errors.push('Last-verified timestamp must be a valid ISO date string.');
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

function normalizeForMatch(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeUrlForMatch(rawUrl) {
  if (!isSafeHttpUrl(rawUrl)) return '';
  try {
    const parsed = new URL(rawUrl.trim());
    const cleanPath = parsed.pathname.replace(/\/+$/, '');
    return `${parsed.hostname.toLowerCase()}${cleanPath.toLowerCase()}`;
  } catch {
    return '';
  }
}

function tokenOverlap(a, b) {
  const tokensA = new Set(normalizeForMatch(a).split(' ').filter((t) => t.length > 2));
  const tokensB = new Set(normalizeForMatch(b).split(' ').filter((t) => t.length > 2));
  if (tokensA.size === 0 || tokensB.size === 0) return 0;
  let shared = 0;
  for (const t of tokensA) {
    if (tokensB.has(t)) shared += 1;
  }
  return shared / Math.min(tokensA.size, tokensB.size);
}

export function detectDuplicates(candidate, existingRecords = INITIAL_DIRECTORY_RECORDS) {
  const candTitle = normalizeForMatch(candidate?.title);
  const candAuth = normalizeForMatch(candidate?.issuingAuthority);
  const candUrl = normalizeUrlForMatch(candidate?.sourceUrl);
  const matches = [];

  for (const rec of existingRecords) {
    if (candidate?.id && rec.id === candidate.id) continue;
    const recTitle = normalizeForMatch(rec.title);
    const recAuth = normalizeForMatch(rec.issuingAuthority);
    const recUrl = normalizeUrlForMatch(rec.sourceUrl);
    const sameJurisdiction =
      rec.jurisdictionLevel === candidate?.jurisdictionLevel &&
      normalizeForMatch(rec.jurisdictionName) === normalizeForMatch(candidate?.jurisdictionName);
    const titleScore = tokenOverlap(candTitle, recTitle);
    const exactTitle = candTitle && candTitle === recTitle;
    const sameUrlAndJurisdiction = Boolean(candUrl && candUrl === recUrl && sameJurisdiction);
    const sameAuthAndSimilarTitle = Boolean(candAuth && candAuth === recAuth && titleScore >= 0.7 && sameJurisdiction);

    if (exactTitle || sameUrlAndJurisdiction || sameAuthAndSimilarTitle || (titleScore >= 0.85 && sameJurisdiction)) {
      matches.push({
        existingId: rec.id,
        existingTitle: rec.title,
        jurisdictionLevel: rec.jurisdictionLevel,
        reason: exactTitle
          ? 'Exact normalized title match'
          : sameUrlAndJurisdiction
            ? 'Same source URL in the same jurisdiction'
            : sameAuthAndSimilarTitle
              ? 'Same issuing authority and very similar title'
              : 'High title similarity in the same jurisdiction',
        similarityScore: Number(Math.max(exactTitle ? 1 : 0, titleScore).toFixed(2)),
      });
    }
  }

  return {
    hasPotentialDuplicate: matches.length > 0,
    matches,
  };
}

export function filterDirectoryRecords(records, filters = {}, referenceDate = new Date()) {
  const query = normalizeForMatch(filters.search);
  const level = filters.jurisdictionLevel || 'all';
  const category = filters.category || 'all';
  const status = filters.verificationStatus || 'all';
  const contentType = filters.contentType || 'all';
  const freshnessFilter = filters.freshness || 'all';
  const onlyNeedsReview = Boolean(filters.onlyNeedsReview);

  return records
    .map((rec) => {
      const freshness = evaluateRecordFreshness(rec, referenceDate);
      const computedFlags = deriveReviewFlags(rec, referenceDate);
      return {
        ...rec,
        freshness,
        computedFlags,
        needsReview:
          computedFlags.some((f) =>
            ['stale_verification', 'conflicting_reports', 'unavailable_live_source', 'incomplete_metadata', 'superseded_source'].includes(f)
          ) || ['stale', 'conflicting', 'incomplete', 'unavailable', 'superseded'].includes(rec.verificationStatus),
      };
    })
    .filter((rec) => {
      if (level !== 'all' && rec.jurisdictionLevel !== level) return false;
      if (category !== 'all' && rec.category !== category) return false;
      if (status !== 'all' && rec.verificationStatus !== status) return false;
      if (contentType !== 'all' && rec.contentType !== contentType) return false;
      if (freshnessFilter === 'stale' && !rec.freshness.isStale) return false;
      if (freshnessFilter === 'fresh' && rec.freshness.freshnessState !== 'fresh') return false;
      if (onlyNeedsReview && !rec.needsReview) return false;
      if (query) {
        const haystack = normalizeForMatch(
          [
            rec.title,
            rec.issuingAuthority,
            rec.jurisdictionName,
            rec.state,
            rec.district,
            rec.municipality,
            rec.plainSummary,
            rec.officialScopeNote,
            rec.nextAction,
          ].join(' ')
        );
        if (!haystack.includes(query)) return false;
      }
      return true;
    });
}

export function groupByJurisdiction(records) {
  const grouped = {};
  for (const level of JURISDICTION_LEVELS) {
    grouped[level.id] = records.filter((r) => r.jurisdictionLevel === level.id);
  }
  return grouped;
}

export function computeChecklistProgress(checkedIds = []) {
  const validSet = new Set(EVIDENCE_CHECKLIST_ITEMS.map((item) => item.id));
  const uniqueChecked = new Set((checkedIds || []).filter((id) => validSet.has(id)));
  const requiredItems = EVIDENCE_CHECKLIST_ITEMS.filter((i) => i.requirement === 'required');
  const optionalItems = EVIDENCE_CHECKLIST_ITEMS.filter((i) => i.requirement === 'optional');

  const requiredDone = requiredItems.filter((i) => uniqueChecked.has(i.id)).length;
  const optionalDone = optionalItems.filter((i) => uniqueChecked.has(i.id)).length;
  const totalDone = uniqueChecked.size;
  const totalCount = EVIDENCE_CHECKLIST_ITEMS.length;

  return {
    totalDone,
    totalCount,
    totalPercent: totalCount ? Math.round((totalDone / totalCount) * 100) : 0,
    requiredDone,
    requiredCount: requiredItems.length,
    requiredPercent: requiredItems.length ? Math.round((requiredDone / requiredItems.length) * 100) : 0,
    optionalDone,
    optionalCount: optionalItems.length,
  };
}

/**
 * Deterministic lightweight integrity hash (FNV-1a 32-bit hex) for browser-safe,
 * synchronous audit-chain linking of public record changes.
 */
export function computeChainHash(input) {
  const str = typeof input === 'string' ? input : JSON.stringify(input);
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i += 1) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export function verifyAuditChain(entries = []) {
  let prevHash = 'GENESIS';
  for (let i = 0; i < entries.length; i += 1) {
    const entry = entries[i];
    if (entry.previousHash !== prevHash) {
      return { intact: false, brokenAtIndex: i, reason: 'Previous hash mismatch' };
    }
    const { entryHash, ...rest } = entry;
    const expected = computeChainHash({ ...rest, previousHash: prevHash });
    if (entryHash !== expected) {
      return { intact: false, brokenAtIndex: i, reason: 'Entry payload hash mismatch' };
    }
    prevHash = entryHash;
  }
  return { intact: true, brokenAtIndex: -1, count: entries.length };
}

function appendAuditEntry(auditLog, payload) {
  const previousHash = auditLog.length > 0 ? auditLog[auditLog.length - 1].entryHash : 'GENESIS';
  const baseEntry = {
    auditId: `sfh-audit-${Date.now()}-${auditLog.length + 1}`,
    timestamp: new Date().toISOString(),
    previousHash,
    ...payload,
  };
  const entryHash = computeChainHash(baseEntry);
  return [...auditLog, { ...baseEntry, entryHash }];
}

export function createStreetFoodHygieneGovernanceEngine({
  initialRecords = INITIAL_DIRECTORY_RECORDS,
  initialAuditLog = [],
  enforceClientPermission = true,
} = {}) {
  let records = initialRecords.map((r) => ({
    ...r,
    amendmentHistory: Array.isArray(r.amendmentHistory) ? [...r.amendmentHistory] : [],
    reviewFlags: Array.isArray(r.reviewFlags) ? [...r.reviewFlags] : [],
  }));
  let auditLog = [...initialAuditLog];

  function assertReviewPermission() {
    if (enforceClientPermission) {
      requirePermission('streetFoodHygiene.review');
    }
  }

  function assertAuditPermission() {
    if (enforceClientPermission) {
      requirePermission('streetFoodHygiene.audit');
    }
  }

  function listRecords() {
    return records.map((r) => ({ ...r }));
  }

  function proposeOrAddRecord(candidate) {
    assertReviewPermission();
    const validation = validateDirectoryRecord(candidate);
    if (!validation.valid) {
      return { ok: false, errors: validation.errors, warnings: validation.warnings, duplicates: [] };
    }
    const dupCheck = detectDuplicates(candidate, records);
    if (dupCheck.hasPotentialDuplicate) {
      return {
        ok: false,
        errors: ['Potential duplicate record detected. Review existing entry before adding a new one.'],
        warnings: validation.warnings,
        duplicates: dupCheck.matches,
      };
    }

    const newRecord = {
      id: candidate.id || `sfh-custom-${Date.now()}`,
      title: redactSensitiveText(candidate.title, 180),
      category: candidate.category,
      contentType: candidate.contentType || CONTENT_TYPES.OFFICIAL_SOURCE,
      issuingAuthority: redactSensitiveText(candidate.issuingAuthority, 180),
      jurisdictionLevel: candidate.jurisdictionLevel,
      jurisdictionName: redactSensitiveText(candidate.jurisdictionName, 140),
      state: redactSensitiveText(candidate.state || 'Unverified', 80),
      district: redactSensitiveText(candidate.district || 'All', 80),
      municipality: redactSensitiveText(candidate.municipality || 'All', 100),
      sourceUrl: candidate.sourceUrl.trim(),
      publicationDate: candidate.publicationDate || null,
      effectiveDate: candidate.effectiveDate || null,
      lastVerifiedAt: candidate.lastVerifiedAt || null,
      freshnessDaysThreshold: Number.isFinite(candidate.freshnessDaysThreshold)
        ? candidate.freshnessDaysThreshold
        : DEFAULT_STALE_DAYS,
      verificationStatus: candidate.verificationStatus,
      sourceVersion: candidate.sourceVersion || 'v1.0',
      plainSummary: redactSensitiveText(candidate.plainSummary, 500),
      officialScopeNote: redactSensitiveText(candidate.officialScopeNote || '', 400),
      nextAction: redactSensitiveText(candidate.nextAction || '', 300),
      feesNote: redactSensitiveText(candidate.feesNote || 'Not stated here.', 200),
      relatedTerms: Array.isArray(candidate.relatedTerms) ? candidate.relatedTerms : [],
      reviewFlags: deriveReviewFlags(candidate),
      reviewerNotes: redactSensitiveText(candidate.reviewerNotes || '', 400),
      amendmentHistory: [
        {
          version: candidate.sourceVersion || 'v1.0',
          recordedAt: new Date().toISOString(),
          summary: 'Added via reviewed directory workflow.',
          previousStatus: 'none',
          nextStatus: candidate.verificationStatus,
          sourceUrl: candidate.sourceUrl.trim(),
        },
      ],
      isSeedRecord: false,
    };

    records = [newRecord, ...records];
    auditLog = appendAuditEntry(auditLog, {
      action: 'record_added',
      recordId: newRecord.id,
      previousStatus: 'none',
      nextStatus: newRecord.verificationStatus,
      reason: newRecord.reviewerNotes || 'New validated public record added.',
    });

    return { ok: true, record: { ...newRecord }, warnings: validation.warnings, duplicates: [] };
  }

  function reviewRecord({ recordId, nextStatus, reason, reviewerNote, supersededById, sourceVersion, sourceUrl }) {
    assertReviewPermission();
    const index = records.findIndex((r) => r.id === recordId);
    if (index === -1) {
      throw new Error(`Directory record not found: ${recordId}`);
    }
    if (!ALLOWED_STATUS_IDS.has(nextStatus)) {
      throw new Error(`Unsupported verification status: ${nextStatus}`);
    }
    const cleanReason = redactSensitiveText(reason || '', 300);
    if (cleanReason.length < 5) {
      throw new Error('Reviewer reason must be at least 5 characters.');
    }
    if (sourceUrl && !isSafeHttpUrl(sourceUrl)) {
      throw new Error('Updated source URL must use http or https.');
    }

    const current = records[index];
    const nextVersion = sourceVersion || `${current.sourceVersion}-rev${(current.amendmentHistory?.length || 0) + 1}`;
    const updatedUrl = sourceUrl ? sourceUrl.trim() : current.sourceUrl;
    const nowIso = new Date().toISOString();

    const amendment = {
      version: nextVersion,
      recordedAt: nowIso,
      summary: cleanReason,
      previousStatus: current.verificationStatus,
      nextStatus,
      sourceUrl: updatedUrl,
    };

    const updated = {
      ...current,
      verificationStatus: nextStatus,
      sourceVersion: nextVersion,
      sourceUrl: updatedUrl,
      lastVerifiedAt: nextStatus === 'verified' ? nowIso : current.lastVerifiedAt,
      supersededById: nextStatus === 'superseded' ? supersededById || current.supersededById || null : current.supersededById,
      reviewerNotes: reviewerNote ? redactSensitiveText(reviewerNote, 400) : current.reviewerNotes,
      amendmentHistory: [amendment, ...(current.amendmentHistory || [])],
    };
    updated.reviewFlags = deriveReviewFlags(updated);

    records = records.map((r, i) => (i === index ? updated : r));
    auditLog = appendAuditEntry(auditLog, {
      action: 'record_reviewed',
      recordId,
      previousStatus: current.verificationStatus,
      nextStatus,
      sourceVersion: nextVersion,
      reason: cleanReason,
    });

    return { ...updated };
  }

  function getAuditLog() {
    assertAuditPermission();
    return auditLog.map((e) => ({ ...e }));
  }

  return {
    listRecords,
    proposeOrAddRecord,
    reviewRecord,
    getAuditLog,
  };
}

export function buildPrintableSummary({
  selectedJurisdiction = 'all',
  checkedIds = [],
  userNotes = [],
  filteredRecords = [],
  generatedAt = new Date().toISOString(),
}) {
  const progress = computeChecklistProgress(checkedIds);
  const safeRecords = filteredRecords.slice(0, 20).map((rec) => ({
    id: rec.id,
    title: rec.title,
    issuingAuthority: rec.issuingAuthority,
    jurisdictionLevel: rec.jurisdictionLevel,
    jurisdictionName: rec.jurisdictionName,
    sourceUrl: rec.sourceUrl,
    verificationStatus: rec.verificationStatus,
    contentType: rec.contentType,
    lastVerifiedAt: rec.lastVerifiedAt || 'Not yet verified locally',
    nextAction: rec.nextAction,
  }));

  const safeNotes = (userNotes || []).map((n) => ({
    id: n.id,
    createdAt: n.createdAt,
    label: USER_NOTE_LABEL,
    text: redactSensitiveText(n.text, 500),
    category: n.category || 'general',
  }));

  return {
    schemaVersion: SCHEMA_VERSION,
    generatedAt,
    disclaimer: DISCLAIMER_TEXT,
    jurisdictionFilter: selectedJurisdiction,
    journeyStepCount: GUIDED_JOURNEY_STEPS.length,
    checklistProgress: progress,
    checkedEvidence: EVIDENCE_CHECKLIST_ITEMS.filter((item) => checkedIds.includes(item.id)).map((item) => ({
      id: item.id,
      label: item.label,
      requirement: item.requirement,
      authorityScope: item.authorityScope,
    })),
    uncheckedRequiredEvidence: EVIDENCE_CHECKLIST_ITEMS.filter(
      (item) => item.requirement === 'required' && !checkedIds.includes(item.id)
    ).map((item) => ({
      id: item.id,
      label: item.label,
      authorityScope: item.authorityScope,
    })),
    includedOfficialAndGuidanceRecords: safeRecords,
    userEnteredNotes: safeNotes,
  };
}
