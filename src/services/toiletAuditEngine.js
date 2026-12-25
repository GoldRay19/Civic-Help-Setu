/**
 * Pure domain engine for the Public Toilet Availability, Accessibility
 * and Maintenance Audit Network (#4317).
 *
 * Zero DOM imports — shared identically by the React UI and Node ESM API handler.
 */

import {
  ALLOWED_REVIEW_TRANSITIONS,
  AUDIT_CHECKLIST_ITEMS,
  AUDIT_DIMENSIONS,
  AUDIT_DIMENSION_LABELS,
  AUTHORITY_LEVELS,
  CORRECTION_REASONS,
  DEFAULT_FRESHNESS_INTERVALS_DAYS,
  FIELD_DATA_STATUS,
  FRESHNESS_TIERS,
  RECORD_TYPES,
  REVIEW_ACTIONS,
  SEARCH_CATEGORIES,
  SENSITIVE_PATTERNS,
  SORT_OPTIONS,
  TOILET_AUDIT_SCHEMA_VERSION,
  VALID_JURISDICTION_CODES,
  VERIFICATION_STATUS,
  WORKFLOW_AUTHORITY_STEPS,
} from '../constants/toiletAuditSchema.js';
import { TOILET_AUDIT_CATALOG } from '../data/toiletAuditCatalog.js';
import { safeHttpUrl, sanitizePlainText } from '../utils/safeContent.js';

export const STABLE_ID_PATTERN = /^PTA-[A-Z0-9]+-[A-Z0-9]+-\d{3}$/;
const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

const PRIVATE_INTERNAL_KEYS = Object.freeze([
  'internalNotes',
  'privateStaffContacts',
  'contractorContractId',
  'auditAccessToken',
  'reporterName',
  'reporterEmail',
  'reporterPhone',
  'reporterId',
  'reporterUserId',
  'reporterIp',
  'reporterIdentity',
  'userLocationHistory',
  'reporterLocationHistory',
  'deviceInfo',
  'caseFile',
  'rawBytes',
]);

const norm = (value) => (
  typeof value === 'string'
    ? value.trim().toLowerCase().replace(/\s+/g, ' ')
    : ''
);

const normFacilitySignature = (value) => norm(value)
  .replace(/\([^)]*\)/g, ' ')
  .replace(/[^a-z0-9\s]/g, ' ')
  .replace(/\b(public|toilet|toilets|complex|restroom|restrooms|washroom|washrooms|convenience|facility|audit|record)\b/g, ' ')
  .replace(/\s+/g, ' ')
  .trim();

export function parseStrictIsoDate(value) {
  if (typeof value !== 'string') return null;
  const match = ISO_DATE_PATTERN.exec(value.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (
    dt.getUTCFullYear() !== year
    || dt.getUTCMonth() !== month - 1
    || dt.getUTCDate() !== day
  ) {
    return null;
  }
  return dt;
}

export function detectSensitiveContent(text) {
  if (typeof text !== 'string' || !text.trim()) return [];
  const hits = [];
  for (const rule of SENSITIVE_PATTERNS) {
    if (rule.regex.test(text)) {
      hits.push({ id: rule.id, label: rule.label });
    }
  }
  return hits;
}

/**
 * Evaluates volatility-based freshness. Stale, missing-date, future-dated,
 * conflicting, unverified, and retired records can NEVER be presented as
 * current verified facts.
 */
export function evaluateFreshness(
  record,
  { now = new Date(), intervalsDays = DEFAULT_FRESHNESS_INTERVALS_DAYS } = {},
) {
  const tier = record?.freshnessTier || FRESHNESS_TIERS.MUNICIPAL_DIRECTORY;
  const merged = {
    ...DEFAULT_FRESHNESS_INTERVALS_DAYS,
    ...(intervalsDays && typeof intervalsDays === 'object' ? intervalsDays : {}),
  };
  const candidateMax = Number(merged[tier]);
  const maxAgeDays = Number.isFinite(candidateMax) && candidateMax > 0
    ? candidateMax
    : DEFAULT_FRESHNESS_INTERVALS_DAYS[FRESHNESS_TIERS.MUNICIPAL_DIRECTORY];

  const refNow = now instanceof Date && !Number.isNaN(now.getTime()) ? now : new Date();
  const todayUtc = Date.UTC(refNow.getUTCFullYear(), refNow.getUTCMonth(), refNow.getUTCDate());
  const rawDate = record?.source?.lastVerifiedDate;
  const parsed = parseStrictIsoDate(rawDate);
  const status = record?.verificationStatus;

  if (!parsed) {
    return {
      freshnessTier: tier,
      maxAgeDays,
      ageDays: null,
      isStale: true,
      isFutureDated: false,
      reason: 'Missing or invalid last-verified date.',
      canPresentAsCurrentVerified: false,
    };
  }

  const ageDays = Math.floor((todayUtc - parsed.getTime()) / MS_PER_DAY);
  if (ageDays < 0) {
    return {
      freshnessTier: tier,
      maxAgeDays,
      ageDays,
      isStale: true,
      isFutureDated: true,
      reason: `Last-verified date (${rawDate}) is in the future and rejected.`,
      canPresentAsCurrentVerified: false,
    };
  }

  const isStale = ageDays > maxAgeDays;
  const statusAllows = status === VERIFICATION_STATUS.VERIFIED;
  let reason = `Verified ${ageDays} day(s) ago (within ${maxAgeDays}-day threshold).`;
  if (status === VERIFICATION_STATUS.CONFLICTING) {
    reason = 'Flagged as conflicting across official sources.';
  } else if (status === VERIFICATION_STATUS.RETIRED) {
    reason = 'Record is retired and must not be used as current guidance.';
  } else if (status === VERIFICATION_STATUS.NEEDS_VERIFICATION) {
    reason = isStale
      ? `Stale (${ageDays} days old > ${maxAgeDays}-day limit) and awaiting re-verification.`
      : 'Awaiting maintainer verification.';
  } else if (status === VERIFICATION_STATUS.UNVERIFIED) {
    reason = 'Unverified record.';
  } else if (isStale) {
    reason = `Stale: last verified ${ageDays} day(s) ago (threshold ${maxAgeDays} days).`;
  }

  return {
    freshnessTier: tier,
    maxAgeDays,
    ageDays,
    isStale,
    isFutureDated: false,
    reason,
    canPresentAsCurrentVerified: !isStale && statusAllows,
  };
}

export function validateRecord(record, { now = new Date() } = {}) {
  const errors = [];
  if (!record || typeof record !== 'object' || Array.isArray(record)) {
    return { valid: false, errors: ['Record must be a plain object.'] };
  }

  if (typeof record.id !== 'string' || !STABLE_ID_PATTERN.test(record.id)) {
    errors.push('id must match stable pattern PTA-<SCOPE>-<AUTH>-<NNN>.');
  }
  if (typeof record.schemaVersion !== 'string' || !/^\d+\.\d+\.\d+$/.test(record.schemaVersion)) {
    errors.push('schemaVersion must follow semver (e.g. 2.0.0).');
  }
  if (!Object.values(RECORD_TYPES).includes(record.recordType)) {
    errors.push(`Invalid recordType: ${record.recordType}`);
  }
  if (typeof record.title !== 'string' || record.title.trim().length < 5) {
    errors.push('title must be at least 5 characters.');
  }
  if (!Object.values(AUTHORITY_LEVELS).includes(record.authorityLevel)) {
    errors.push(`Invalid authorityLevel: ${record.authorityLevel}`);
  }
  if (!VALID_JURISDICTION_CODES.includes(record.jurisdictionCode)) {
    errors.push(`Unknown jurisdictionCode: ${record.jurisdictionCode}`);
  }
  if (!record.jurisdiction || typeof record.jurisdiction !== 'object' || !record.jurisdiction.state) {
    errors.push('jurisdiction.state is required.');
  }
  if (!Array.isArray(record.categories) || record.categories.length === 0) {
    errors.push('At least one valid search category is required.');
  } else {
    const validCategories = Object.values(SEARCH_CATEGORIES);
    for (const cat of record.categories) {
      if (!validCategories.includes(cat)) {
        errors.push(`Invalid category enum: ${cat}`);
      }
    }
  }
  if (!Object.values(VERIFICATION_STATUS).includes(record.verificationStatus)) {
    errors.push(`Invalid verificationStatus: ${record.verificationStatus}`);
  }
  if (!Object.values(FRESHNESS_TIERS).includes(record.freshnessTier)) {
    errors.push(`Invalid freshnessTier: ${record.freshnessTier}`);
  }

  const src = record.source;
  if (!src || typeof src !== 'object') {
    errors.push('source provenance object is required.');
  } else {
    if (typeof src.title !== 'string' || src.title.trim().length < 3) {
      errors.push('source.title is required.');
    }
    if (typeof src.issuingAuthority !== 'string' || src.issuingAuthority.trim().length < 2) {
      errors.push('source.issuingAuthority is required.');
    }
    if (typeof src.jurisdiction !== 'string' || src.jurisdiction.trim().length < 2) {
      errors.push('source.jurisdiction is required.');
    }
    if (!safeHttpUrl(src.url)) {
      errors.push('source.url must be a valid http(s) URL without embedded credentials or control characters.');
    }

    const parsedVerified = parseStrictIsoDate(src.lastVerifiedDate);
    if (!parsedVerified) {
      errors.push('source.lastVerifiedDate must be a valid YYYY-MM-DD calendar date.');
    } else {
      const refNow = now instanceof Date && !Number.isNaN(now.getTime()) ? now : new Date();
      const todayUtc = Date.UTC(refNow.getUTCFullYear(), refNow.getUTCMonth(), refNow.getUTCDate());
      if (parsedVerified.getTime() > todayUtc) {
        errors.push(`source.lastVerifiedDate (${src.lastVerifiedDate}) cannot be in the future.`);
      }
    }

    if (src.publicationDate !== null && src.publicationDate !== undefined) {
      const parsedPub = parseStrictIsoDate(src.publicationDate);
      if (!parsedPub) {
        errors.push('source.publicationDate must be null or a valid YYYY-MM-DD calendar date.');
      } else if (parsedVerified && parsedPub.getTime() > parsedVerified.getTime()) {
        errors.push('source.publicationDate cannot be later than source.lastVerifiedDate.');
      }
    }
  }

  if (record.contactDestination?.url && !safeHttpUrl(record.contactDestination.url)) {
    errors.push('contactDestination.url must be a valid http(s) URL.');
  }

  const narrative = [
    record.title,
    record.plainLanguageTitle,
    record.procedure,
    record.eligibility,
    record.conflictNote,
    ...(Array.isArray(record.officialRequirements) ? record.officialRequirements : []),
    ...(Array.isArray(record.explanatoryTips) ? record.explanatoryTips : []),
    ...(Array.isArray(record.maintainerNotes) ? record.maintainerNotes : []),
  ].filter(Boolean).join(' ');

  const piiHits = detectSensitiveContent(narrative);
  if (piiHits.length > 0) {
    errors.push(`Record contains prohibited sensitive data: ${piiHits.map((h) => h.label).join(', ')}.`);
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

export function projectPublicRecord(record, options = {}) {
  if (!record || typeof record !== 'object') return null;
  const clone = JSON.parse(JSON.stringify(record));
  for (const key of PRIVATE_INTERNAL_KEYS) {
    delete clone[key];
  }
  const freshness = evaluateFreshness(clone, options);
  return {
    ...clone,
    freshness,
  };
}

export function applyReviewOverlay({
  records = TOILET_AUDIT_CATALOG,
  reviewOverlay = {},
  now = new Date(),
  intervalsDays = DEFAULT_FRESHNESS_INTERVALS_DAYS,
} = {}) {
  return records.map((base) => {
    const overlay = reviewOverlay && reviewOverlay[base.id];
    const merged = overlay && typeof overlay === 'object'
      ? {
          ...base,
          verificationStatus: Object.values(VERIFICATION_STATUS).includes(overlay.status)
            ? overlay.status
            : base.verificationStatus,
          revision: Number.isInteger(overlay.revision) ? overlay.revision : (base.recordVersion || 1),
          lastReviewedAt: overlay.updatedAt || null,
          lastReviewReason: overlay.reason || null,
          lastReviewedByRef: overlay.reviewerRef || null,
          source: overlay.lastVerifiedDate && parseStrictIsoDate(overlay.lastVerifiedDate)
            ? { ...base.source, lastVerifiedDate: overlay.lastVerifiedDate }
            : base.source,
        }
      : {
          ...base,
          revision: Number.isInteger(base.revision) ? base.revision : (base.recordVersion || 1),
          lastReviewedAt: null,
          lastReviewReason: null,
          lastReviewedByRef: null,
        };
    return projectPublicRecord(merged, { now, intervalsDays });
  });
}

function makeFacilityFingerprint(record) {
  const name = normFacilitySignature(record?.title || '');
  const state = norm(record?.jurisdiction?.state || '');
  const ward = norm(record?.jurisdiction?.ward || '');
  if (!name || !state) return '';
  return `${state}|${ward}|${name}`;
}

/**
 * Validates and imports a candidate batch while blocking duplicate IDs and
 * near-duplicate facility entries. Imported items default to needs_verification
 * until maintainer sign-off.
 */
export function deduplicateAndImportBatch(existingRecords = [], incomingRecords = [], { now = new Date() } = {}) {
  const existing = Array.isArray(existingRecords) ? existingRecords : [];
  const incoming = Array.isArray(incomingRecords) ? incomingRecords : [];

  const seenIds = new Set(existing.map((r) => r.id));
  const seenLinkedIds = new Set(existing.map((r) => r.linkedFacilityId).filter(Boolean));
  const seenFingerprints = new Set(existing.map(makeFacilityFingerprint).filter(Boolean));
  const accepted = [];
  const rejected = [];

  for (const raw of incoming) {
    const validation = validateRecord(raw, { now });
    if (!validation.valid) {
      rejected.push({ id: raw?.id || 'unknown', reason: 'validation_failed', errors: validation.errors });
      continue;
    }
    if (seenIds.has(raw.id)) {
      rejected.push({ id: raw.id, reason: 'duplicate_id', errors: [`Duplicate stable record ID: ${raw.id}`] });
      continue;
    }
    if (raw.linkedFacilityId && seenLinkedIds.has(raw.linkedFacilityId)) {
      rejected.push({
        id: raw.id,
        reason: 'duplicate_linked_facility',
        errors: [`Duplicate linkedFacilityId reference: ${raw.linkedFacilityId}`],
      });
      continue;
    }
    const fp = makeFacilityFingerprint(raw);
    if (raw.recordType === RECORD_TYPES.FACILITY_AUDIT && fp && seenFingerprints.has(fp)) {
      rejected.push({
        id: raw.id,
        reason: 'near_duplicate_facility',
        errors: [`Possible duplicate facility matching state/ward/name signature (${fp}).`],
      });
      continue;
    }
    seenIds.add(raw.id);
    if (raw.linkedFacilityId) seenLinkedIds.add(raw.linkedFacilityId);
    if (fp) seenFingerprints.add(fp);
    accepted.push({
      ...raw,
      verificationStatus: VERIFICATION_STATUS.NEEDS_VERIFICATION,
      importedAt: (now instanceof Date && !Number.isNaN(now.getTime()) ? now : new Date()).toISOString(),
    });
  }

  return { accepted, rejected };
}

/**
 * Safe additive migration helper converting a v1 publicToiletContract facility
 * into a v2 audit candidate (always needs_verification until maintainer review).
 */
export function migrateV1ToV2Candidate(v1Facility, { fallbackUrl = 'https://sbmurban.org/' } = {}) {
  if (!v1Facility || typeof v1Facility !== 'object') return null;
  const stateCodeMap = {
    Karnataka: 'KA',
    Delhi: 'DL',
    Maharashtra: 'MH',
    Telangana: 'TS',
  };
  const st = stateCodeMap[v1Facility.jurisdiction?.state] || 'IN';
  const authToken = String(v1Facility.managingAuthority || 'ULB')
    .match(/\(([A-Z]+)\)/)?.[1] || 'ULB';
  const seq = String(v1Facility.id || '001').match(/(\d{3})$/)?.[1] || '900';

  const mappedCode = `IN-${st}-${authToken}`;
  const jurisdictionCode = VALID_JURISDICTION_CODES.includes(mappedCode)
    ? mappedCode
    : 'IN-STATE-GENERIC';

  return {
    id: `PTA-${st}-${authToken}-${seq}`,
    linkedFacilityId: v1Facility.id,
    schemaVersion: TOILET_AUDIT_SCHEMA_VERSION,
    recordVersion: 1,
    recordType: RECORD_TYPES.FACILITY_AUDIT,
    title: sanitizePlainText(v1Facility.name || 'Migrated Public Toilet Facility', { max: 140, multiline: false }),
    plainLanguageTitle: sanitizePlainText(v1Facility.name || 'Public toilet facility', { max: 120, multiline: false }),
    authorityLevel: authToken === 'BMRCL' ? AUTHORITY_LEVELS.INSTITUTIONAL : AUTHORITY_LEVELS.MUNICIPAL,
    jurisdictionCode,
    jurisdiction: {
      scope: 'municipal',
      state: v1Facility.jurisdiction?.state || 'Not recorded',
      district: v1Facility.jurisdiction?.district || null,
      municipality: v1Facility.managingAuthority || null,
      ward: v1Facility.jurisdiction?.ward || null,
    },
    categories: [
      SEARCH_CATEGORIES.OPENING_STATUS,
      SEARCH_CATEGORIES.ACCESSIBILITY,
      SEARCH_CATEGORIES.WATER,
      SEARCH_CATEGORIES.CLEANLINESS,
    ],
    keywords: [
      norm(v1Facility.jurisdiction?.state || ''),
      norm(v1Facility.jurisdiction?.district || ''),
      norm(v1Facility.jurisdiction?.ward || ''),
    ].filter(Boolean),
    source: {
      title: `Migrated from v1 publicToiletContract (${v1Facility.id})`,
      issuingAuthority: sanitizePlainText(v1Facility.verificationSource?.auditingBody || v1Facility.managingAuthority || 'Municipal local body', { max: 140, multiline: false }),
      jurisdiction: v1Facility.jurisdiction?.district || v1Facility.jurisdiction?.state || 'Not recorded',
      url: safeHttpUrl(fallbackUrl) || 'https://sbmurban.org/',
      publicationDate: null,
      publicationDateNote: 'v1 record did not store a gazette publication date; verify before approval.',
      lastVerifiedDate: v1Facility.verificationSource?.lastVerifiedAt || v1Facility.verificationSource?.lastAuditDate || '2026-01-01',
    },
    verificationStatus: VERIFICATION_STATUS.NEEDS_VERIFICATION,
    freshnessTier: FRESHNESS_TIERS.MUNICIPAL_DIRECTORY,
    officialRequirements: [],
    explanatoryTips: ['Imported from v1 directory — confirm hours, fees, and portal URL before approving.'],
    userObservations: [],
    maintainerNotes: ['Pending v2 provenance verification.'],
    fieldStatuses: {
      publicationDate: FIELD_DATA_STATUS.MISSING,
      fees: FIELD_DATA_STATUS.UNVERIFIED,
      deadlines: FIELD_DATA_STATUS.MISSING,
    },
  };
}

/**
 * Combined search and filter with deterministic sorting and transparent match
 * explanations. Never implies eligibility or live availability from a match.
 */
export function searchAndFilterRecords(
  records = [],
  {
    query = '',
    authorityLevel = 'all',
    state = 'all',
    category = 'all',
    recordType = 'all',
    verificationStatus = 'all',
    freshnessFilter = 'all',
    sortBy = SORT_OPTIONS.RELEVANCE,
  } = {},
) {
  const q = norm(query);
  const tokens = q ? q.split(/\s+/).filter(Boolean) : [];
  const matches = [];

  for (const record of records) {
    if (!record) continue;
    if (authorityLevel !== 'all' && record.authorityLevel !== authorityLevel) continue;
    if (state !== 'all' && norm(record.jurisdiction?.state) !== norm(state)) continue;
    if (category !== 'all' && !(record.categories || []).includes(category)) continue;
    if (recordType !== 'all' && record.recordType !== recordType) continue;
    if (verificationStatus !== 'all' && record.verificationStatus !== verificationStatus) continue;

    if (freshnessFilter === 'current_verified' && !record.freshness?.canPresentAsCurrentVerified) {
      continue;
    }
    if (freshnessFilter === 'flagged_stale' && !record.freshness?.isStale) {
      continue;
    }

    const matchedFields = new Set();
    let score = 0;

    if (q) {
      const idText = norm(record.id);
      const titleText = `${norm(record.title)} ${norm(record.plainLanguageTitle)}`;
      const authorityText = `${norm(record.source?.issuingAuthority)} ${norm(record.authorityLevel)} ${norm(record.jurisdiction?.municipality)}`;
      const locationText = `${norm(record.jurisdiction?.state)} ${norm(record.jurisdiction?.district)} ${norm(record.jurisdiction?.ward)}`;
      const categoryText = (record.categories || []).map(norm).join(' ');
      const keywordText = (record.keywords || []).map(norm).join(' ');
      const procedureText = `${norm(record.procedure)} ${norm(record.eligibility)}`;

      if (idText === q) { score += 120; matchedFields.add('exact record ID'); }
      else if (idText.includes(q)) { score += 70; matchedFields.add('record ID'); }

      if (titleText.includes(q)) { score += 50; matchedFields.add('title / plain-language title'); }
      if (keywordText.includes(q)) { score += 40; matchedFields.add('topic keywords'); }
      if (authorityText.includes(q)) { score += 35; matchedFields.add('issuing authority'); }
      if (locationText.includes(q)) { score += 35; matchedFields.add('location / ward'); }
      if (categoryText.includes(q)) { score += 25; matchedFields.add('category'); }
      if (procedureText.includes(q)) { score += 15; matchedFields.add('procedure'); }

      if (tokens.length > 1) {
        let tokenHits = 0;
        for (const tok of tokens) {
          let hit = false;
          if (idText.includes(tok)) { score += 16; matchedFields.add('record ID'); hit = true; }
          if (titleText.includes(tok)) { score += 12; matchedFields.add('title / plain-language title'); hit = true; }
          if (keywordText.includes(tok)) { score += 10; matchedFields.add('topic keywords'); hit = true; }
          if (authorityText.includes(tok)) { score += 8; matchedFields.add('issuing authority'); hit = true; }
          if (locationText.includes(tok)) { score += 8; matchedFields.add('location / ward'); hit = true; }
          if (categoryText.includes(tok)) { score += 6; matchedFields.add('category'); hit = true; }
          if (procedureText.includes(tok)) { score += 4; matchedFields.add('procedure'); hit = true; }
          if (hit) tokenHits += 1;
        }
        const phraseMatched = idText.includes(q)
          || titleText.includes(q)
          || keywordText.includes(q)
          || locationText.includes(q)
          || authorityText.includes(q);
        if (!phraseMatched && tokenHits < tokens.length) {
          continue;
        }
      } else if (score === 0) {
        continue;
      }
    } else {
      matchedFields.add('browse all active filters');
    }

    const freshnessBonus = q && record.freshness?.canPresentAsCurrentVerified ? 5 : 0;

    matches.push({
      record,
      matchScore: score + freshnessBonus,
      matchedFields: Array.from(matchedFields),
      matchDisclaimer: 'Match reflects informational relevance only — it does not confirm live availability, statutory compliance, or eligibility.',
    });
  }

  matches.sort((a, b) => {
    if (sortBy === SORT_OPTIONS.VERIFIED_NEWEST) {
      const da = a.record.source?.lastVerifiedDate || '';
      const db = b.record.source?.lastVerifiedDate || '';
      if (db !== da) return db.localeCompare(da);
      return a.record.id.localeCompare(b.record.id);
    }
    if (sortBy === SORT_OPTIONS.TITLE_ASC) {
      const cmp = a.record.title.localeCompare(b.record.title);
      return cmp !== 0 ? cmp : a.record.id.localeCompare(b.record.id);
    }
    if (sortBy === SORT_OPTIONS.ID_ASC) {
      return a.record.id.localeCompare(b.record.id);
    }
    if (b.matchScore !== a.matchScore) return b.matchScore - a.matchScore;
    return a.record.id.localeCompare(b.record.id);
  });

  return matches;
}

export function resolveAuthorityMapping(selectedDimension = null) {
  return WORKFLOW_AUTHORITY_STEPS.map((step) => ({
    ...step,
    highlighted: Boolean(selectedDimension && step.dimension === selectedDimension),
  }));
}

export function validateCorrectionRequest(payload, catalogRecords = TOILET_AUDIT_CATALOG) {
  const errors = [];
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { valid: false, errors: ['Correction payload must be a JSON object.'] };
  }
  if (payload.website_trap || payload.bot_honey) {
    errors.push('Automated submission detected.');
  }

  const forbiddenKeys = [
    'reporterName', 'reporterEmail', 'reporterPhone', 'reporterId',
    'reporterUserId', 'reporterIp', 'userLocationHistory', 'password', 'otp',
  ];
  if (forbiddenKeys.some((k) => payload[k] !== undefined)) {
    errors.push('Correction requests must not include personal identity, location history, or credentials.');
  }

  const recordId = sanitizePlainText(payload.recordId || '', { max: 40, multiline: false });
  if (!recordId || !catalogRecords.some((r) => r.id === recordId)) {
    errors.push('Select a valid catalog record ID.');
  }

  const reasonCode = sanitizePlainText(payload.reasonCode || '', { max: 60, multiline: false });
  if (!CORRECTION_REASONS.includes(reasonCode)) {
    errors.push('Select a valid correction reason.');
  }

  const summary = sanitizePlainText(payload.summary || '', { max: 500, multiline: true });
  if (summary.length < 10) {
    errors.push('Provide a factual description (at least 10 characters).');
  } else {
    const hits = detectSensitiveContent(summary);
    if (hits.length > 0) {
      errors.push(`Remove sensitive information before submitting: ${hits.map((h) => h.label).join(', ')}.`);
    }
  }

  let referenceUrl = '';
  if (payload.referenceUrl && String(payload.referenceUrl).trim()) {
    referenceUrl = safeHttpUrl(String(payload.referenceUrl).trim());
    if (!referenceUrl) {
      errors.push('Optional supporting source URL must be a valid http(s) link.');
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    sanitized: { recordId, reasonCode, summary, referenceUrl },
  };
}

export function validateReviewAction({
  currentStatus,
  action,
  reason,
  lastVerifiedDate = null,
  now = new Date(),
} = {}) {
  const errors = [];
  const allowed = ALLOWED_REVIEW_TRANSITIONS[currentStatus] || [];
  if (!Object.values(REVIEW_ACTIONS).includes(action)) {
    errors.push(`Unsupported review action: ${action}`);
  } else if (!allowed.includes(action)) {
    errors.push(`Transition "${action}" is not allowed from status "${currentStatus}".`);
  }

  const cleanReason = sanitizePlainText(reason || '', { max: 400, multiline: true });
  if (cleanReason.length < 5) {
    errors.push('A maintainer review reason (at least 5 characters) is required.');
  } else {
    const hits = detectSensitiveContent(cleanReason);
    if (hits.length > 0) {
      errors.push(`Review reason contains prohibited sensitive data: ${hits.map((h) => h.label).join(', ')}.`);
    }
  }

  let cleanDate = null;
  if (lastVerifiedDate !== null && lastVerifiedDate !== undefined && String(lastVerifiedDate).trim() !== '') {
    const candidate = String(lastVerifiedDate).trim();
    const parsed = parseStrictIsoDate(candidate);
    if (!parsed) {
      errors.push('lastVerifiedDate must be a valid YYYY-MM-DD calendar date.');
    } else {
      const refNow = now instanceof Date && !Number.isNaN(now.getTime()) ? now : new Date();
      const todayUtc = Date.UTC(refNow.getUTCFullYear(), refNow.getUTCMonth(), refNow.getUTCDate());
      if (parsed.getTime() > todayUtc) {
        errors.push('lastVerifiedDate cannot be in the future.');
      } else {
        cleanDate = candidate;
      }
    }
  }

  const nextStatusMap = {
    [REVIEW_ACTIONS.APPROVE]: VERIFICATION_STATUS.VERIFIED,
    [REVIEW_ACTIONS.MARK_NEEDS_VERIFICATION]: VERIFICATION_STATUS.NEEDS_VERIFICATION,
    [REVIEW_ACTIONS.MARK_CONFLICTING]: VERIFICATION_STATUS.CONFLICTING,
    [REVIEW_ACTIONS.RETIRE]: VERIFICATION_STATUS.RETIRED,
    [REVIEW_ACTIONS.REOPEN]: VERIFICATION_STATUS.NEEDS_VERIFICATION,
  };

  return {
    valid: errors.length === 0,
    errors,
    nextStatus: nextStatusMap[action] || currentStatus,
    sanitizedReason: cleanReason,
    sanitizedLastVerifiedDate: cleanDate,
  };
}

export function buildEditableSummary({
  record = null,
  issueCategory = AUDIT_DIMENSIONS.CLEANLINESS,
  observationDate = '',
  checkedItems = [],
  observationNotes = '',
  evidenceInventory = [],
  now = new Date(),
} = {}) {
  const generatedOn = now instanceof Date && !Number.isNaN(now.getTime())
    ? now.toISOString().slice(0, 10)
    : 'not-recorded';
  const categoryLabel = AUDIT_DIMENSION_LABELS[issueCategory] || issueCategory || 'Not selected';
  const checklistLines = AUDIT_CHECKLIST_ITEMS
    .filter((item) => checkedItems.includes(item.id))
    .map((item) => `- [x] (${AUDIT_DIMENSION_LABELS[item.dimension]}) ${item.label}`);

  const evidenceLines = Array.isArray(evidenceInventory) && evidenceInventory.length > 0
    ? evidenceInventory.map((item, idx) => (
        `- ${idx + 1}. ${item.sanitizedName} (${item.mimeType}, ${Math.max(1, Math.round((item.byteLength || 0) / 1024))} KB) — ${item.metadataNotice || 'local only'}`
      ))
    : ['- No evidence files attached (files remain optional and local-only).'];

  const sourceLines = record
    ? [
        `Record ID: ${record.id} (schema ${record.schemaVersion}, rev ${record.revision || record.recordVersion || 1})`,
        `Title: ${record.title}`,
        `Issuing Authority: ${record.source?.issuingAuthority || 'Not recorded'}`,
        `Jurisdiction: ${record.source?.jurisdiction || 'Not recorded'}`,
        `Official Source URL: ${record.source?.url || 'Not recorded'}`,
        `Publication Date: ${record.source?.publicationDate || 'Not verified (see source note)'}`,
        `Last Verified Date: ${record.source?.lastVerifiedDate || 'Not recorded'}`,
        `Freshness Status: ${record.freshness?.canPresentAsCurrentVerified ? 'Current verified source' : `Flagged — ${record.freshness?.reason || 'unverified or stale'}`}`,
      ]
    : [
        'Record ID: None selected (general facility observation)',
        'Official Source URL: Verify directly at https://sbmurban.org/ or your municipal portal',
      ];

  const cleanNotes = sanitizePlainText(observationNotes || '', { max: 1200, multiline: true });

  return [
    'PUBLIC TOILET AUDIT — EDITABLE PREPARATION SUMMARY (UNVERIFIED OBSERVATION)',
    'Notice: Prepared in Civic Help Setu for personal reference only. This has NOT been submitted to any government authority.',
    '',
    `Generated on: ${generatedOn}`,
    `Observation date: ${observationDate || 'Not entered'}`,
    `Primary issue category: ${categoryLabel}`,
    '',
    'OFFICIAL SOURCE CONTEXT',
    ...sourceLines,
    '',
    'CHECKED AUDIT ITEMS',
    ...(checklistLines.length > 0 ? checklistLines : ['- No checklist items marked yet.']),
    '',
    'REPORTED OBSERVATION (NEUTRAL / UNVERIFIED — NOT AN OFFICIAL FINDING)',
    cleanNotes || 'No observation text entered. Describe only observable facility conditions without names, faces, phone numbers, or allegations.',
    '',
    'PRIVATE EVIDENCE INVENTORY (LOCAL BROWSER SESSION ONLY)',
    ...evidenceLines,
    '',
    'NEXT STEP',
    'Review this summary and remove any personal details before copying, printing, or submitting directly on your official municipal portal, Swachhata-MoHUA (1969), or CPGRAMS (https://pgportal.gov.in/).',
  ].join('\n');
}
