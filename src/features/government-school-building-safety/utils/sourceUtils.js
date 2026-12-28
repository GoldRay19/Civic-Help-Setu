/**
 * @file sourceUtils.js
 * @description Source ingestion validation, duplicate prevention, 5-tier jurisdiction
 * mapping, configurable freshness policy enforcement, and deterministic search/ranking
 * for the Government School Building Safety and Essential Facilities Audit (#4290).
 */

import {
  INSPECTION_DIMENSIONS,
  AUTHORITY_TIERS,
  SOURCE_TYPES,
  VERIFICATION_STATUSES,
  DEFAULT_STALE_AFTER_DAYS,
  FRESHNESS_INTERVALS_DAYS,
  evaluateSourceProvenance,
  evaluateDimensionFreshness,
  validateSourceRecord,
} from '../schemas/governmentSchoolBuildingSafetySchema.js';
import { sanitizePlainText } from '../../../utils/safeContent.js';

/**
 * Generates a deterministic stable identifier from normalized key fields when none is provided.
 */
export function generateRecordId(source = {}) {
  const { id, jurisdiction, effectiveDate, publicationDate, title } = source;
  if (typeof id === 'string' && id.trim()) return id.trim();

  const datePart = effectiveDate || publicationDate || 'undated';
  const hashSource = `${String(title || '').trim().toLowerCase()}|${String(jurisdiction || '').trim().toLowerCase()}|${datePart}`;
  let hash = 0x811c9dc5;
  for (let i = 0; i < hashSource.length; i += 1) {
    hash ^= hashSource.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  const hex = (hash >>> 0).toString(16).padStart(8, '0');
  const year = /^\d{4}/.test(datePart) ? datePart.slice(0, 4) : '0000';
  return `gsbs-${hex}-${year}`;
}

export function buildSourceFingerprint(source = {}) {
  const norm = (val) => String(val || '').trim().toLowerCase().replace(/\s+/g, ' ');
  return [
    norm(source.title),
    norm(source.issuingAuthority || source.authorityName),
    norm(source.jurisdiction),
    norm(source.url),
    norm(source.publicationDate ?? source.effectiveDate ?? ''),
  ].join('|');
}

/**
 * Detects duplicates during import/refresh by matching either stable ID or normalized content fingerprint.
 */
export function isDuplicateSource(newSource, existingSources = []) {
  if (!newSource || typeof newSource !== 'object') return false;
  const candidateId = String(newSource.id || '').trim().toLowerCase();
  const candidateFingerprint = buildSourceFingerprint(newSource);

  return existingSources.some((existing) => {
    if (!existing || typeof existing !== 'object') return false;
    if (candidateId && existing.id && existing.id.trim().toLowerCase() === candidateId) {
      return true;
    }
    return Boolean(newSource.title && existing.title && buildSourceFingerprint(existing) === candidateFingerprint);
  });
}

/**
 * Validates and deduplicates an array of source records at ingestion time.
 */
export function ingestSourceRecords(candidates = [], existingRecords = [], referenceDate = new Date()) {
  const accepted = [];
  const rejected = [];
  const duplicates = [];
  const seen = [...existingRecords];

  for (const raw of Array.isArray(candidates) ? candidates : []) {
    const normalized = {
      ...raw,
      id: generateRecordId(raw),
      issuingAuthority: raw?.issuingAuthority || raw?.authorityName || '',
      authorityName: raw?.authorityName || raw?.issuingAuthority || '',
      lastVerifiedDate: raw?.lastVerifiedDate || raw?.reviewedAt || '',
      reviewedAt: raw?.reviewedAt || raw?.lastVerifiedDate || '',
    };

    const validation = validateSourceRecord(normalized, referenceDate);
    if (!validation.valid) {
      rejected.push({ id: normalized.id, errors: validation.errors });
      continue;
    }

    if (isDuplicateSource(normalized, seen)) {
      duplicates.push({ id: normalized.id, title: normalized.title });
      continue;
    }

    seen.push(normalized);
    accepted.push(normalized);
  }

  return { accepted, rejected, duplicates };
}

/**
 * Maps a jurisdiction string or explicit tier to one of the 5 distinct authority tiers:
 * central, state, district, municipal, institutional.
 */
export function mapJurisdictionToAuthority(jurisdiction) {
  if (!jurisdiction || typeof jurisdiction !== 'string') return 'institutional';
  const lower = jurisdiction.toLowerCase().trim();
  if (AUTHORITY_TIERS.includes(lower)) return lower;

  if (/\b(central|all india|india|ministry|ndma|ncpcr|cpgrams|udise|samagra)\b/.test(lower)) {
    return 'central';
  }
  if (/\b(municipal|ulb|corporation|nagar\s*palika|panchayat|vwsc|ward)\b/.test(lower)) {
    return 'municipal';
  }
  if (/\b(district|block|deo|beo|bsa|ddma|ddpi|zilla)\b/.test(lower)) {
    return 'district';
  }
  if (/\b(state|delhi|uttar pradesh|maharashtra|tamil nadu|karnataka|himachal|pwd)\b/.test(lower)) {
    return 'state';
  }
  if (/\b(school|smc|principal|head\s*teacher|institutional)\b/.test(lower)) {
    return 'institutional';
  }
  return 'institutional';
}

export function getResponsibleAuthorityForDimension(dimensionId) {
  const authorityMap = {
    classrooms: 'state',
    sanitation: 'municipal',
    drinkingWater: 'district',
    electricalSafety: 'district',
    fireExits: 'district',
    ramps: 'state',
    repairFollowUp: 'institutional',
  };
  return authorityMap[dimensionId] || 'institutional';
}

export function createDefaultSourceRecord({
  id,
  title,
  authorityName,
  issuingAuthority,
  jurisdiction,
  jurisdictionLevel,
  effectiveDate,
  publicationDate,
  reviewedAt,
  lastVerifiedDate,
  sourceType = SOURCE_TYPES.VERIFIED_OFFICIAL,
  verificationStatus = VERIFICATION_STATUSES.VERIFIED,
  availabilityState = 'available',
  volatilityTier = 'safety_guideline',
  official = true,
  url,
  categories = [],
} = {}) {
  const resolvedAuthority = issuingAuthority || authorityName || '';
  const resolvedVerified = reviewedAt || lastVerifiedDate || new Date().toISOString().split('T')[0];
  const resolvedEffective = effectiveDate || publicationDate || resolvedVerified;

  const source = {
    id: id || generateRecordId({ title, jurisdiction, effectiveDate: resolvedEffective }),
    title,
    authorityName: resolvedAuthority,
    issuingAuthority: resolvedAuthority,
    jurisdiction,
    jurisdictionLevel: jurisdictionLevel || mapJurisdictionToAuthority(jurisdiction),
    effectiveDate: resolvedEffective,
    publicationDate: publicationDate ?? null,
    reviewedAt: resolvedVerified,
    lastVerifiedDate: resolvedVerified,
    sourceType,
    verificationStatus,
    availabilityState,
    volatilityTier,
    freshnessIntervalDays: FRESHNESS_INTERVALS_DAYS[volatilityTier] || DEFAULT_STALE_AFTER_DAYS,
    official,
    url,
    categories,
  };

  const validation = validateSourceRecord(source);
  if (!validation.valid) {
    throw new Error(`Invalid source record: ${validation.errors.join(', ')}`);
  }
  return source;
}

/**
 * Evaluates configurable freshness intervals and returns explicit flags.
 * Prevents stale, unavailable, unverified, conflicting, or retired records from
 * being presented as current verified facts (`canPresentAsCurrentVerified = false`).
 */
export function evaluateSourceFreshnessPolicy(
  source,
  referenceDate = new Date(),
  intervalOverrides = {}
) {
  const volatility = source?.volatilityTier || 'safety_guideline';
  const configuredInterval =
    intervalOverrides[volatility] ||
    source?.freshnessIntervalDays ||
    FRESHNESS_INTERVALS_DAYS[volatility] ||
    DEFAULT_STALE_AFTER_DAYS;

  const provenance = evaluateSourceProvenance(
    source && typeof source === 'object'
      ? { ...source, freshnessIntervalDays: configuredInterval }
      : source,
    referenceDate,
    configuredInterval
  );
  return {
    ...provenance,
    volatilityTier: volatility,
    configuredIntervalDays: configuredInterval,
    canPresentAsCurrentVerified: provenance.canPresentAsCurrentVerified,
  };
}

export function evaluateAllDimensionFreshness(source, referenceDate = new Date()) {
  const provenance = evaluateSourceFreshnessPolicy(source, referenceDate);
  const dimensionEvaluation = evaluateDimensionFreshness(source, referenceDate, provenance.configuredIntervalDays);
  const dimEntries = dimensionEvaluation.dimensionFreshness || {};

  return {
    ...provenance,
    dimensionFreshness: dimEntries,
    isFullyFresh: !provenance.isStale && !Object.values(dimEntries).some((d) => d.isStale),
    flags: [...new Set([...provenance.flags, ...dimensionEvaluation.flags])],
  };
}

export function formatSourceForDisplay(source, referenceDate = new Date()) {
  if (!source) return { display: 'No source data', flags: ['NO_SOURCE'], canPresentAsCurrentVerified: false };

  const freshness = evaluateSourceFreshnessPolicy(source, referenceDate);
  const displayParts = [
    source.title || 'Untitled source',
    `(${source.issuingAuthority || source.authorityName || 'Unknown authority'})`,
    `Jurisdiction: ${source.jurisdiction || 'Unknown'}`,
  ];

  const display = {
    text: displayParts.join(' | '),
    flags: freshness.flags,
    isVerifiedOfficial: freshness.isVerifiedOfficial,
    isUnverified: freshness.isUnverified,
    isStale: freshness.isStale,
    canPresentAsCurrentVerified: freshness.canPresentAsCurrentVerified,
    displayStatus: freshness.displayStatus,
  };

  if (source.sourceType === SOURCE_TYPES.UNVERIFIED_COMMUNITY && !source.official) {
    display.unverifiedNote = 'Community-contributed note — not an official government finding.';
  }
  if (freshness.isStale) {
    display.staleNote =
      freshness.daysSinceReview === null
        ? 'Source verification date is missing or invalid. Confirm directly with the authority.'
        : `Source verified ${freshness.daysSinceReview} days ago (policy limit: ${freshness.configuredIntervalDays} days). Re-verify before relying on details.`;
  }
  if (freshness.canPresentAsCurrentVerified) {
    display.freshNote = 'Source verified within configured review interval.';
  }

  return display;
}

/**
 * Deterministic search, multi-facet filtering, and explainable ranking across the catalog.
 */
export function searchAndFilterSources(
  records = [],
  {
    query = '',
    stateCode = 'ALL',
    jurisdictionLevel = 'all',
    category = 'all',
    localAuthority = '',
    freshnessFilter = 'all',
    referenceDate = new Date(),
    intervalOverrides = {},
  } = {}
) {
  const cleanQuery = sanitizePlainText(query, { max: 120, multiline: false }).toLowerCase();
  const cleanAuthority = sanitizePlainText(localAuthority, { max: 80, multiline: false }).toLowerCase();
  const tokens = cleanQuery ? cleanQuery.split(/\s+/).filter(Boolean) : [];

  const enriched = [];

  for (const record of Array.isArray(records) ? records : []) {
    if (!record || record.verificationStatus === VERIFICATION_STATUSES.RETIRED) continue;

    const freshness = evaluateSourceFreshnessPolicy(record, referenceDate, intervalOverrides);
    const tier = record.jurisdictionLevel || mapJurisdictionToAuthority(record.jurisdiction);

    if (jurisdictionLevel !== 'all' && tier !== jurisdictionLevel) continue;
    if (
      stateCode &&
      stateCode !== 'ALL' &&
      record.stateCode !== 'ALL' &&
      record.stateCode !== stateCode
    ) {
      continue;
    }
    if (category !== 'all' && !(record.categories || []).includes(category)) continue;

    const authorityBlob = [record.localAuthority, record.issuingAuthority, record.authorityName]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    if (cleanAuthority && !authorityBlob.includes(cleanAuthority)) continue;

    if (freshnessFilter === 'current' && !freshness.canPresentAsCurrentVerified) continue;
    if (freshnessFilter === 'needs_review' && (!freshness.isStale && freshness.isVerifiedOfficial)) continue;
    if (freshnessFilter === 'unavailable' && record.availabilityState !== 'unavailable' && freshness.isVerifiedOfficial) {
      continue;
    }

    const haystack = [
      record.id,
      record.title,
      record.jurisdiction,
      record.localAuthority,
      record.issuingAuthority,
      record.authorityName,
      record.officialRequirements,
      record.explanatoryTips,
      ...(record.categories || []),
      ...(record.plainKeywords || []),
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    if (tokens.length > 0 && !tokens.every((tok) => haystack.includes(tok))) {
      continue;
    }

    // Deterministic weighted scoring with explainable reasons
    let score = 0;
    const matchReasons = [];

    if (cleanQuery && record.id.toLowerCase() === cleanQuery) {
      score += 1000;
      matchReasons.push('Exact record ID (+1000)');
    } else if (cleanQuery && record.title.toLowerCase().includes(cleanQuery)) {
      score += 400;
      matchReasons.push('Title phrase match (+400)');
    } else if (tokens.length > 0) {
      const keywordHits = tokens.filter((t) =>
        (record.plainKeywords || []).some((kw) => kw.toLowerCase().includes(t))
      ).length;
      score += 180 + keywordHits * 40;
      matchReasons.push(`Plain-language/field match (+${180 + keywordHits * 40})`);
    }

    if (freshness.canPresentAsCurrentVerified) {
      score += 120;
      matchReasons.push('Current verified source (+120)');
    } else {
      matchReasons.push('Stale/unverified/unavailable (+0)');
    }

    if (stateCode !== 'ALL' && record.stateCode === stateCode) {
      score += 90;
      matchReasons.push(`Exact state match ${stateCode} (+90)`);
    } else if (record.stateCode === 'ALL') {
      score += 30;
      matchReasons.push('National baseline (+30)');
    }

    if (category !== 'all' && (record.categories || []).includes(category)) {
      score += 60;
      matchReasons.push(`Category ${category} (+60)`);
    }

    enriched.push({
      ...record,
      jurisdictionLevel: tier,
      freshness,
      _score: score,
      rankExplanation: {
        score,
        reasons: matchReasons,
        tieBreaker: `ID ascending (${record.id})`,
      },
    });
  }

  enriched.sort((a, b) => {
    if (b._score !== a._score) return b._score - a._score;
    return String(a.id).localeCompare(String(b.id));
  });

  return {
    items: enriched,
    rankingExplanation:
      'Results are ordered deterministically by: (1) exact record ID (+1000) or title/phrase match (+400/+180+), (2) verified & fresh status (+120; stale/unavailable receive +0), (3) selected state match (+90) vs national baseline (+30), (4) matching facility category (+60), and (5) ascending stable record ID tie-breaker.',
  };
}

export function extractDimensionValues(auditRecord) {
  if (!auditRecord || !auditRecord.inspectionDimensions) {
    return INSPECTION_DIMENSIONS.reduce((acc, dim) => {
      acc[dim] = null;
      return acc;
    }, {});
  }

  return INSPECTION_DIMENSIONS.reduce((acc, dim) => {
    acc[dim] = auditRecord.inspectionDimensions[dim] ?? null;
    return acc;
  }, {});
}

export function calculateOverallReadiness(inspectionDimensions) {
  if (!inspectionDimensions) return 0;

  const weights = {
    classrooms: 15,
    sanitation: 20,
    drinkingWater: 20,
    electricalSafety: 15,
    fireExits: 15,
    ramps: 10,
    repairFollowUp: 5,
  };

  let totalScore = 0;
  let totalWeight = 0;

  for (const [dim, value] of Object.entries(inspectionDimensions)) {
    if (value !== null && value !== undefined && Number.isFinite(Number(value))) {
      totalScore += Number(value) * (weights[dim] || 1);
      totalWeight += weights[dim] || 1;
    }
  }

  if (totalWeight === 0) return 0;
  return Math.round(totalScore / totalWeight);
}

export default {
  generateRecordId,
  buildSourceFingerprint,
  isDuplicateSource,
  ingestSourceRecords,
  mapJurisdictionToAuthority,
  getResponsibleAuthorityForDimension,
  createDefaultSourceRecord,
  evaluateSourceFreshnessPolicy,
  evaluateAllDimensionFreshness,
  formatSourceForDisplay,
  searchAndFilterSources,
  extractDimensionValues,
  calculateOverallReadiness,
};
