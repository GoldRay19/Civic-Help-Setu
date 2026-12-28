/**
 * @file governmentSchoolBuildingSafetySchema.js
 * @description Versioned schema definitions, validators, migration/rollback helpers,
 * and source-provenance models for the Government School Building Safety and
 * Essential Facilities Audit (#4290, preserving #5439 compatibility).
 *
 * Covers seven inspection dimensions:
 * classrooms, sanitation, drinkingWater, electricalSafety, fireExits, ramps,
 * and repairFollowUp.
 */

import { sanitizePlainText, safeHttpUrl } from '../../../utils/safeContent.js';

export const GOV_SCHOOL_AUDIT_SCHEMA_VERSION = '1.0.0';
export const GOV_SCHOOL_AUDIT_CATALOG_SCHEMA_VERSION = '1.1.0';
export const SUPPORTED_SCHEMA_VERSIONS = Object.freeze(['1.0.0', '1.1.0']);
export const DEFAULT_STALE_AFTER_DAYS = 365;

/**
 * Configurable freshness review intervals (in days) keyed by information volatility.
 */
export const FRESHNESS_INTERVALS_DAYS = Object.freeze({
  repair_contact_route: 30,
  inspection_circular: 90,
  safety_guideline: 180,
  statutory_norm: 365,
});

export const AUTHORITY_TIERS = Object.freeze([
  'central',
  'state',
  'district',
  'municipal',
  'institutional',
]);

export const AVAILABILITY_STATES = Object.freeze([
  'available',
  'partial',
  'unavailable',
]);

export const CONTENT_LAYER_TYPES = Object.freeze({
  OFFICIAL_REQUIREMENT: 'official_requirement',
  EXPLANATORY_TIP: 'explanatory_tip',
  COMMUNITY_OBSERVATION: 'community_observation',
  MAINTAINER_NOTE: 'maintainer_note',
});

export const INSPECTION_DIMENSIONS = Object.freeze([
  'classrooms',
  'sanitation',
  'drinkingWater',
  'electricalSafety',
  'fireExits',
  'ramps',
  'repairFollowUp',
]);

export const DIMENSION_META = Object.freeze({
  classrooms: {
    id: 'classrooms',
    label: 'Classrooms',
    plainLabel: 'Classroom Condition & Usability',
    unit: 'readiness / 100',
    category: 'infrastructure',
  },
  sanitation: {
    id: 'sanitation',
    label: 'Sanitation & Toilets',
    plainLabel: 'Clean & Working Toilets',
    unit: 'readiness / 100',
    category: 'infrastructure',
  },
  drinkingWater: {
    id: 'drinkingWater',
    label: 'Safe Drinking Water',
    plainLabel: 'Clean Drinking Water',
    unit: 'readiness / 100',
    category: 'infrastructure',
  },
  electricalSafety: {
    id: 'electricalSafety',
    label: 'Electrical Safety',
    plainLabel: 'Wiring & Electrical Fixtures',
    unit: 'readiness / 100',
    category: 'safety',
  },
  fireExits: {
    id: 'fireExits',
    label: 'Fire Exits & Egress',
    plainLabel: 'Fire Exits & Evacuation Routes',
    unit: 'readiness / 100',
    category: 'safety',
  },
  ramps: {
    id: 'ramps',
    label: 'Universal Accessibility (Ramps)',
    plainLabel: 'Ramps & Easy Access for All',
    unit: 'readiness / 100',
    category: 'accessibility',
  },
  repairFollowUp: {
    id: 'repairFollowUp',
    label: 'Repair Follow-Up',
    plainLabel: 'Repair Status & Resolution',
    unit: 'readiness / 100',
    category: 'administrative',
  },
});

export const SOURCE_TYPES = Object.freeze({
  VERIFIED_OFFICIAL: 'verified_official',
  UNVERIFIED_COMMUNITY: 'unverified_community',
});

export const VERIFICATION_STATUSES = Object.freeze({
  VERIFIED: 'verified',
  UNVERIFIED: 'unverified',
  STALE: 'stale',
  CONFLICTING: 'conflicting',
  NEEDS_CORRECTION: 'needs_correction',
  UNAVAILABLE: 'unavailable',
  RETIRED: 'retired',
});

export const AUDIT_STATUSES = Object.freeze({
  REPORTED: 'reported',
  ACKNOWLEDGED: 'acknowledged',
  INSPECTION_SCHEDULED: 'inspection_scheduled',
  INSPECTED: 'inspected',
  INTERIM_MEASURE_IMPLEMENTED: 'interim_measure_implemented',
  RESOLVED: 'resolved',
  TRANSFERRED: 'transferred',
});

export const AUDIT_STATUS_LABELS = Object.freeze({
  [AUDIT_STATUSES.REPORTED]: 'Audit Recorded (User Draft)',
  [AUDIT_STATUSES.ACKNOWLEDGED]: 'Acknowledged by Authority',
  [AUDIT_STATUSES.INSPECTION_SCHEDULED]: 'Field Inspection Scheduled',
  [AUDIT_STATUSES.INSPECTED]: 'Site Inspection Completed',
  [AUDIT_STATUSES.INTERIM_MEASURE_IMPLEMENTED]: 'Interim Safety Measure Implemented',
  [AUDIT_STATUSES.RESOLVED]: 'Permanently Resolved',
  [AUDIT_STATUSES.TRANSFERRED]: 'Jurisdiction Transferred',
});

export const ALLOWED_STATUS_TRANSITIONS = Object.freeze({
  [AUDIT_STATUSES.REPORTED]: [
    AUDIT_STATUSES.ACKNOWLEDGED,
    AUDIT_STATUSES.TRANSFERRED,
  ],
  [AUDIT_STATUSES.ACKNOWLEDGED]: [
    AUDIT_STATUSES.INSPECTION_SCHEDULED,
    AUDIT_STATUSES.INSPECTED,
    AUDIT_STATUSES.INTERIM_MEASURE_IMPLEMENTED,
    AUDIT_STATUSES.TRANSFERRED,
  ],
  [AUDIT_STATUSES.INSPECTION_SCHEDULED]: [
    AUDIT_STATUSES.INSPECTED,
    AUDIT_STATUSES.TRANSFERRED,
  ],
  [AUDIT_STATUSES.INSPECTED]: [
    AUDIT_STATUSES.INTERIM_MEASURE_IMPLEMENTED,
    AUDIT_STATUSES.RESOLVED,
    AUDIT_STATUSES.TRANSFERRED,
  ],
  [AUDIT_STATUSES.INTERIM_MEASURE_IMPLEMENTED]: [
    AUDIT_STATUSES.RESOLVED,
    AUDIT_STATUSES.INSPECTION_SCHEDULED,
  ],
  [AUDIT_STATUSES.RESOLVED]: [
    AUDIT_STATUSES.REPORTED,
  ],
  [AUDIT_STATUSES.TRANSFERRED]: [
    AUDIT_STATUSES.ACKNOWLEDGED,
  ],
});

/**
 * Validates state transition according to statutory follow-up rules.
 * Enforces that ACKNOWLEDGED -> RESOLVED is disallowed without a documented
 * field inspection or interim safety measure.
 */
export const canTransitionAuditStatus = (currentStatus, targetStatus) => {
  if (!currentStatus || !targetStatus) {
    return {
      allowed: false,
      reason: 'Both currentStatus and targetStatus are required.',
    };
  }

  if (currentStatus === targetStatus) {
    return {
      allowed: false,
      reason: `Audit is already in status "${AUDIT_STATUS_LABELS[currentStatus] || currentStatus}".`,
    };
  }

  if (
    currentStatus === AUDIT_STATUSES.ACKNOWLEDGED &&
    targetStatus === AUDIT_STATUSES.RESOLVED
  ) {
    return {
      allowed: false,
      reason:
        'A report cannot be marked resolved solely because it was acknowledged. A verified site inspection or interim safety measure must be documented first.',
    };
  }

  const allowedNext = ALLOWED_STATUS_TRANSITIONS[currentStatus] || [];
  if (!allowedNext.includes(targetStatus)) {
    return {
      allowed: false,
      reason: `Illegal state transition from "${AUDIT_STATUS_LABELS[currentStatus] || currentStatus}" to "${AUDIT_STATUS_LABELS[targetStatus] || targetStatus}".`,
    };
  }

  return { allowed: true };
};

export const NON_LEGAL_FAULT_DISCLAIMER =
  'Civic Help Setu is an independent civic-information platform, not a government authority. User observations entered here are reported observations—never independent safety certifications, legal fault determinations, or official submissions.';

export const EXTERNAL_SUBMISSION_NOTICE =
  'Civic Help Setu does not submit government applications or complaints directly. Opening an official portal link takes you outside Civic Help Setu to the responsible authority website.';

function isNonEmptyString(val) {
  return typeof val === 'string' && val.trim().length > 0;
}

export function isValidIsoDate(val) {
  if (!isNonEmptyString(val) || !/^\d{4}-\d{2}-\d{2}$/.test(val.trim())) return false;
  const trimmed = val.trim();
  const parsed = new Date(`${trimmed}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(trimmed);
}

export function resolveTextVariant(block, isPlainLanguage = false, t = null) {
  if (typeof block === 'string') return block;
  if (!block || typeof block !== 'object') return '';

  const fallbackText = isPlainLanguage
    ? block.plain || block.standard || ''
    : block.standard || block.plain || '';

  if (typeof t === 'function' && typeof fallbackText === 'string') {
    const key = isPlainLanguage ? `${fallbackText}_plain` : fallbackText;
    const translated = t(key, fallbackText);
    if (typeof translated === 'string' && translated !== key && translated !== '') {
      return translated;
    }
  }

  return fallbackText;
}

/**
 * Evaluates a source record's verification status and review freshness
 * relative to referenceDate (backwards-compatible with #5439 schoolRepairMonitor).
 */
export function evaluateSourceProvenance(
  source,
  referenceDate = new Date(),
  staleAfterDays = DEFAULT_STALE_AFTER_DAYS
) {
  if (!source || typeof source !== 'object') {
    return {
      sourceId: '',
      isVerifiedOfficial: false,
      isUnverified: true,
      isStale: true,
      daysSinceReview: null,
      flags: ['INVALID_SOURCE'],
      displayStatus: 'Invalid Source',
    };
  }

  const refTime =
    referenceDate instanceof Date
      ? referenceDate.getTime()
      : new Date(referenceDate).getTime();

  const reviewedValue = source.reviewedAt || source.lastVerifiedDate;
  const reviewedTime = isValidIsoDate(reviewedValue)
    ? new Date(`${reviewedValue}T00:00:00Z`).getTime()
    : Number.NaN;

  const isFutureReview = !Number.isNaN(reviewedTime) && !Number.isNaN(refTime) && reviewedTime > refTime;

  const daysSinceReview = Number.isNaN(reviewedTime) || Number.isNaN(refTime) || isFutureReview
    ? null
    : Math.max(0, Math.floor((refTime - reviewedTime) / (1000 * 60 * 60 * 24)));

  const effectiveLimit =
    Number.isFinite(source.freshnessIntervalDays) && source.freshnessIntervalDays > 0
      ? source.freshnessIntervalDays
      : FRESHNESS_INTERVALS_DAYS[source.volatilityTier] || staleAfterDays;

  const isVerifiedOfficial =
    source.official === true &&
    source.sourceType === SOURCE_TYPES.VERIFIED_OFFICIAL &&
    source.verificationStatus === VERIFICATION_STATUSES.VERIFIED &&
    source.availabilityState !== 'unavailable';

  const isUnverified = !isVerifiedOfficial;
  const isStale =
    daysSinceReview === null ||
    isFutureReview ||
    daysSinceReview > effectiveLimit ||
    source.verificationStatus === VERIFICATION_STATUSES.STALE;

  const flags = [];
  if (source.availabilityState === 'unavailable' || source.verificationStatus === VERIFICATION_STATUSES.UNAVAILABLE) {
    flags.push('UNAVAILABLE_SOURCE');
  }
  if (source.verificationStatus === VERIFICATION_STATUSES.CONFLICTING) {
    flags.push('CONFLICTING_SOURCE');
  }
  if (source.verificationStatus === VERIFICATION_STATUSES.RETIRED) {
    flags.push('RETIRED_SOURCE');
  }
  if (isUnverified) flags.push('UNVERIFIED_SOURCE');
  if (isFutureReview) flags.push('FUTURE_REVIEW_DATE');
  if (isStale) flags.push('STALE_SOURCE');

  let displayStatus = 'Verified Official';
  if (source.verificationStatus === VERIFICATION_STATUSES.RETIRED) {
    displayStatus = 'Retired Record';
  } else if (source.availabilityState === 'unavailable' || source.verificationStatus === VERIFICATION_STATUSES.UNAVAILABLE) {
    displayStatus = 'Source Unavailable';
  } else if (source.verificationStatus === VERIFICATION_STATUSES.CONFLICTING) {
    displayStatus = 'Conflicting Info';
  } else if (isFutureReview) {
    displayStatus = 'Invalid Review Date';
  } else if (isUnverified && isStale) {
    displayStatus = 'Unverified & Stale';
  } else if (isUnverified) {
    displayStatus = 'Unverified Input';
  } else if (isStale) {
    displayStatus = 'Stale Review';
  }

  return {
    sourceId: source.id || '',
    isVerifiedOfficial,
    isUnverified,
    isStale,
    isFutureReview,
    daysSinceReview,
    freshnessLimitDays: effectiveLimit,
    canPresentAsCurrentVerified:
      isVerifiedOfficial &&
      !isStale &&
      !isFutureReview &&
      source.availabilityState !== 'unavailable' &&
      source.verificationStatus === VERIFICATION_STATUSES.VERIFIED,
    flags,
    displayStatus,
  };
}

/**
 * Validates a source record at ingestion time (required fields, HTTPS URLs,
 * valid ISO calendar dates, enumerations, and jurisdiction references).
 */
export function validateSourceRecord(source, referenceDate = new Date()) {
  const errors = [];
  if (!source || typeof source !== 'object' || Array.isArray(source)) {
    return { valid: false, errors: ['Source must be an object.'] };
  }

  if (!isNonEmptyString(source.id)) errors.push('source.id is required.');
  if (!isNonEmptyString(source.title)) errors.push('source.title is required.');
  const authority = source.issuingAuthority || source.authorityName;
  if (!isNonEmptyString(authority)) errors.push('source.authorityName is required.');
  if (!isNonEmptyString(source.jurisdiction)) errors.push('source.jurisdiction is required.');

  if (source.jurisdictionLevel !== undefined && !AUTHORITY_TIERS.includes(source.jurisdictionLevel)) {
    errors.push(`source(${source.id || '?'}).jurisdictionLevel must be one of: ${AUTHORITY_TIERS.join(', ')}.`);
  }

  if (source.availabilityState !== undefined && !AVAILABILITY_STATES.includes(source.availabilityState)) {
    errors.push(`source(${source.id || '?'}).availabilityState must be one of: ${AVAILABILITY_STATES.join(', ')}.`);
  }

  const pubDate = source.publicationDate ?? source.effectiveDate;
  const hasPubDate = pubDate !== undefined && pubDate !== null && pubDate !== '';
  if (source.effectiveDate !== undefined && !isValidIsoDate(source.effectiveDate)) {
    errors.push(`source(${source.id || '?'}).effectiveDate must be YYYY-MM-DD.`);
  }
  if (source.publicationDate !== undefined && source.publicationDate !== null && source.publicationDate !== '' && !isValidIsoDate(source.publicationDate)) {
    errors.push(`source(${source.id || '?'}).publicationDate must be YYYY-MM-DD or null.`);
  }

  const verifiedDate = source.reviewedAt || source.lastVerifiedDate;
  if (!isValidIsoDate(verifiedDate)) {
    errors.push(`source(${source.id || '?'}).reviewedAt must be YYYY-MM-DD.`);
  } else {
    const refMs = referenceDate instanceof Date ? referenceDate.getTime() : Date.parse(referenceDate);
    const verifiedMs = Date.parse(`${verifiedDate}T00:00:00Z`);
    if (Number.isFinite(refMs) && verifiedMs > refMs + 24 * 60 * 60 * 1000) {
      errors.push(`source(${source.id || '?'}).reviewedAt cannot be in the future.`);
    }
    if (hasPubDate && isValidIsoDate(pubDate) && pubDate > verifiedDate) {
      errors.push(`source(${source.id || '?'}).publicationDate cannot be later than reviewedAt.`);
    }
  }

  if (!Object.values(SOURCE_TYPES).includes(source.sourceType)) {
    errors.push(`source(${source.id || '?'}).sourceType is invalid.`);
  }
  if (!Object.values(VERIFICATION_STATUSES).includes(source.verificationStatus)) {
    errors.push(`source(${source.id || '?'}).verificationStatus is invalid.`);
  }

  if (source.volatilityTier !== undefined && !Object.hasOwn(FRESHNESS_INTERVALS_DAYS, source.volatilityTier)) {
    errors.push(`source(${source.id || '?'}).volatilityTier is invalid.`);
  }

  if (Array.isArray(source.categories)) {
    for (const cat of source.categories) {
      if (!INSPECTION_DIMENSIONS.includes(cat)) {
        errors.push(`source(${source.id || '?'}).categories contains unknown category "${cat}".`);
      }
    }
  }

  const isUnavailable =
    source.availabilityState === 'unavailable' ||
    source.verificationStatus === VERIFICATION_STATUSES.UNAVAILABLE;

  if (source.sourceType === SOURCE_TYPES.VERIFIED_OFFICIAL) {
    if (source.official !== true) {
      errors.push(`source(${source.id}).official must be true for verified_official.`);
    }
    if (!isUnavailable) {
      const safe = safeHttpUrl(source.url);
      if (!safe || !safe.startsWith('https://')) {
        errors.push(`source(${source.id}).url must be an https:// official portal URL.`);
      }
    } else if (isNonEmptyString(source.url)) {
      const safe = safeHttpUrl(source.url);
      if (!safe || !safe.startsWith('https://')) {
        errors.push(`source(${source.id}).url must be empty or https:// when unavailable.`);
      }
    }
  } else if (source.sourceType === SOURCE_TYPES.UNVERIFIED_COMMUNITY) {
    if (source.official !== false) {
      errors.push(`source(${source.id}).official must be false for unverified_community.`);
    }
    if (source.verificationStatus === VERIFICATION_STATUSES.VERIFIED) {
      errors.push(`source(${source.id}).verificationStatus cannot be verified for unverified_community.`);
    }
  }

  return { valid: errors.length === 0, errors };
}

export function validateDimensionValue(value, dimensionId) {
  const errors = [];
  if (typeof value !== 'number' || Number.isNaN(value)) {
    errors.push(`dimension(${dimensionId}) value must be a number.`);
  } else if (value < 0 || value > 100) {
    errors.push(`dimension(${dimensionId}) value must be between 0 and 100.`);
  }
  return { valid: errors.length === 0, errors };
}

export function validateDimensionEntry(entry) {
  const errors = [];
  if (!entry || typeof entry !== 'object') {
    return { valid: false, errors: ['Dimension entry must be an object.'] };
  }
  if (!isNonEmptyString(entry.dimension)) {
    errors.push('entry.dimension is required.');
  } else if (!INSPECTION_DIMENSIONS.includes(entry.dimension)) {
    errors.push(`entry.dimension must be one of: ${INSPECTION_DIMENSIONS.join(', ')}.`);
  }
  if (!validateDimensionValue(entry.value, entry.dimension).valid) {
    errors.push(`entry.value is invalid for dimension ${entry.dimension}.`);
  }
  if (!isNonEmptyString(entry.observation)) {
    errors.push('entry.observation is required.');
  }
  return { valid: errors.length === 0, errors };
}

function readChannelText(val) {
  if (typeof val === 'string') return val.trim();
  if (val && typeof val === 'object') {
    return String(val.standard || val.plain || '').trim();
  }
  return '';
}

export function validateComplaintChannel(channel) {
  const errors = [];
  if (!channel || typeof channel !== 'object') {
    return { valid: false, errors: ['Complaint channel must be an object.'] };
  }
  if (!isNonEmptyString(channel.id)) errors.push('channel.id is required.');
  if (!readChannelText(channel.name)) errors.push('channel.name is required.');
  if (!isNonEmptyString(channel.tier)) errors.push('channel.tier is required.');
  if (!isNonEmptyString(channel.jurisdiction)) errors.push('channel.jurisdiction is required.');
  if (!readChannelText(channel.whenToUse)) errors.push('channel.whenToUse is required.');
  if (!readChannelText(channel.requiredEvidence)) {
    errors.push('channel.requiredEvidence is required.');
  }
  if (!isNonEmptyString(channel.expectedResponseWindow)) {
    errors.push('channel.expectedResponseWindow is required.');
  }

  const tier = channel.jurisdictionLevel || channel.jurisdiction;
  if (channel.jurisdictionLevel && !AUTHORITY_TIERS.includes(channel.jurisdictionLevel)) {
    errors.push(
      `channel(${channel.id}).jurisdictionLevel must be one of: ${AUTHORITY_TIERS.join(', ')}.`
    );
  } else if (!channel.jurisdictionLevel && tier) {
    const lower = tier.toLowerCase();
    const matchesTier = AUTHORITY_TIERS.some((t) => lower.includes(t));
    if (!matchesTier && !lower.includes('school') && !lower.includes('block') && !lower.includes('state') && !lower.includes('central')) {
      errors.push(`channel(${channel.id}).jurisdiction must map to a valid authority tier.`);
    }
  }

  if (channel.availabilityState !== 'unavailable') {
    const safe = safeHttpUrl(channel.portalUrl);
    if (!safe || !safe.startsWith('https://')) {
      errors.push(`channel(${channel.id}).portalUrl must be a valid https:// URL.`);
    }
  }

  return { valid: errors.length === 0, errors };
}

export function validateObservationEntry(entry) {
  const errors = [];
  if (!entry || typeof entry !== 'object') {
    return { valid: false, errors: ['Observation entry must be an object.'] };
  }
  if (!isNonEmptyString(entry.id)) errors.push('observation.id is required.');
  if (!isNonEmptyString(entry.dimension)) errors.push('observation.dimension is required.');
  if (!INSPECTION_DIMENSIONS.includes(entry.dimension)) {
    errors.push(`observation.dimension must be one of: ${INSPECTION_DIMENSIONS.join(', ')}.`);
  }
  if (!isNonEmptyString(entry.severity)) {
    errors.push('observation.severity is required.');
  } else if (!['critical', 'moderate', 'advisory'].includes(entry.severity)) {
    errors.push('observation.severity must be one of: critical, moderate, advisory.');
  }
  if (!isNonEmptyString(entry.recommendedAuthority)) {
    errors.push('observation.recommendedAuthority is required.');
  }
  if (!Array.isArray(entry.evidenceSourceIds) || entry.evidenceSourceIds.length === 0) {
    errors.push('observation.evidenceSourceIds must be non-empty.');
  }
  return { valid: errors.length === 0, errors };
}

export function evaluateDimensionFreshness(
  source,
  referenceDate = new Date(),
  staleAfterDays = DEFAULT_STALE_AFTER_DAYS,
  overrides = {}
) {
  const base = evaluateSourceProvenance(source, referenceDate, staleAfterDays);
  if (!source || typeof source !== 'object') {
    return { ...base, dimensionFreshness: {} };
  }

  const dimensionFreshnessWindows = {
    classrooms: overrides.classrooms || FRESHNESS_INTERVALS_DAYS.safety_guideline,
    sanitation: overrides.sanitation || FRESHNESS_INTERVALS_DAYS.inspection_circular,
    drinkingWater: overrides.drinkingWater || FRESHNESS_INTERVALS_DAYS.inspection_circular,
    electricalSafety: overrides.electricalSafety || FRESHNESS_INTERVALS_DAYS.inspection_circular,
    fireExits: overrides.fireExits || FRESHNESS_INTERVALS_DAYS.safety_guideline,
    ramps: overrides.ramps || FRESHNESS_INTERVALS_DAYS.statutory_norm,
    repairFollowUp: overrides.repairFollowUp || FRESHNESS_INTERVALS_DAYS.repair_contact_route,
  };

  const dimensionFreshness = {};
  for (const dim of INSPECTION_DIMENSIONS) {
    const windowDays = dimensionFreshnessWindows[dim];
    const daysOld = base.daysSinceReview !== null ? base.daysSinceReview : windowDays + 1;
    const isDimStale = base.isFutureReview || daysOld > windowDays;
    dimensionFreshness[dim] = {
      daysSinceReview: base.daysSinceReview,
      freshnessWindowDays: windowDays,
      isStale: isDimStale,
      daysOverdue: isDimStale && base.daysSinceReview !== null ? Math.max(0, daysOld - windowDays) : 0,
    };
  }

  const allFlags = [...base.flags];
  if (Object.values(dimensionFreshness).some((d) => d.isStale) && !allFlags.includes('STALE_SOURCE')) {
    allFlags.push('PARTIALLY_STALE');
  }

  let displayStatus = base.displayStatus;
  if (displayStatus === 'Verified Official' && allFlags.includes('PARTIALLY_STALE')) {
    displayStatus = 'Partially Stale';
  }

  return {
    sourceId: base.sourceId,
    isVerifiedOfficial: base.isVerifiedOfficial,
    isStale: base.isStale,
    daysSinceReview: base.daysSinceReview,
    flags: allFlags,
    displayStatus,
    dimensionFreshness,
  };
}

export function generateAuditSummary(auditRecord) {
  if (!auditRecord || typeof auditRecord !== 'object') {
    return { valid: false, summary: '', error: 'Audit record must be an object.' };
  }

  const dimensions = auditRecord.inspectionDimensions || {};
  const sources = auditRecord.sourceProvenance || {};
  const status = auditRecord.status || 'reported';
  const auditDate = auditRecord.auditDate || new Date().toISOString().split('T')[0];

  const categoryParts = [];
  for (const dim of INSPECTION_DIMENSIONS) {
    const value = dimensions[dim];
    if (value !== undefined && value !== null) {
      const meta = DIMENSION_META[dim];
      categoryParts.push(`${meta?.plainLabel || dim}: ${value}/100`);
    }
  }

  const refParts = [];
  if (sources.officialTitle || sources.title) refParts.push(`Official: ${sources.officialTitle || sources.title}`);
  if (sources.issuingAuthority || sources.authorityName) {
    refParts.push(`Authority: ${sources.issuingAuthority || sources.authorityName}`);
  }
  if (sources.jurisdiction) refParts.push(`Jurisdiction: ${sources.jurisdiction}`);
  if (sources.url) refParts.push(`Source: ${sources.url}`);
  if (sources.reviewedAt || sources.lastVerifiedDate) {
    refParts.push(`Last Verified: ${sources.reviewedAt || sources.lastVerifiedDate}`);
  }

  const summary = {
    issueCategory: sanitizePlainText(auditRecord.issueCategory || 'Government School Building Safety', { max: 140 }),
    auditDate,
    inspectionReadiness: categoryParts.join(' | ') || 'No dimension data',
    officialReferences: refParts.join(' | ') || 'No official references',
    status,
    generatedAt: new Date().toISOString(),
    requiresUserReview: true,
    PIIWarning:
      'Review this summary before copying or sharing. Do not include student names, Aadhaar numbers, phone numbers, emails, passwords, or unverified accusations.',
  };

  return { valid: true, summary, requiresUserReview: true };
}

export function checkSourceCompatibility(source, existingRecord) {
  const warnings = [];
  if (!source || !existingRecord) {
    return { compatible: true, warnings: [] };
  }

  if (source.jurisdiction && existingRecord.jurisdiction && source.jurisdiction !== existingRecord.jurisdiction) {
    warnings.push({
      type: 'jurisdiction_mismatch',
      message: `Source jurisdiction "${source.jurisdiction}" differs from existing record "${existingRecord.jurisdiction}".`,
    });
  }

  const srcDate = source.effectiveDate || source.publicationDate;
  const oldDate = existingRecord.effectiveDate || existingRecord.publicationDate;
  if (srcDate && oldDate && srcDate !== oldDate) {
    warnings.push({
      type: 'effective_date_conflict',
      message: `Source date "${srcDate}" differs from existing "${oldDate}".`,
    });
  }

  if (source.sourceType && existingRecord.sourceType && source.sourceType !== existingRecord.sourceType) {
    warnings.push({
      type: 'source_type_conflict',
      message: `Source type "${source.sourceType}" differs from existing "${existingRecord.sourceType}".`,
    });
  }

  if (source.url && !safeHttpUrl(source.url).startsWith('https://')) {
    warnings.push({
      type: 'unsupported_url',
      message: 'Source URL does not use a valid https:// address. Content cannot be treated as verified.',
    });
  }

  const provenance = evaluateSourceProvenance(source);
  if (provenance.isStale) {
    warnings.push({
      type: 'stale_source',
      message: `Source review status is "${provenance.displayStatus}". Re-verify against official portal before relying on it.`,
    });
  }

  return { compatible: warnings.length === 0, warnings };
}

/**
 * Migrates a legacy v1.0.0 audit record forward to v1.1.0 cleanly.
 */
export function migrateAuditRecordToV110(record = {}) {
  if (!record || typeof record !== 'object') {
    throw new Error('Audit record must be an object to migrate.');
  }
  if (record.schemaVersion === '1.1.0') {
    return { ...record };
  }
  return {
    ...record,
    schemaVersion: GOV_SCHOOL_AUDIT_CATALOG_SCHEMA_VERSION,
    migratedFromVersion: record.schemaVersion || GOV_SCHOOL_AUDIT_SCHEMA_VERSION,
    stateCode: record.stateCode || 'UNSPECIFIED',
    jurisdictionLevel: record.jurisdictionLevel || 'institutional',
    evidenceInventory: Array.isArray(record.evidenceInventory) ? record.evidenceInventory : [],
    classificationAppeals: Array.isArray(record.classificationAppeals) ? record.classificationAppeals : [],
    userReviewConfirmed: Boolean(record.userReviewConfirmed),
    observationOrigin: record.observationOrigin || 'USER_ENTERED_OBSERVATION',
  };
}

/**
 * Rolls back a v1.1.0 audit record to v1.0.0 without discarding core checklist dimensions or status history.
 */
export function rollbackAuditRecordToV100(record = {}) {
  if (!record || typeof record !== 'object') {
    throw new Error('Audit record must be an object to roll back.');
  }
  const rest = { ...record };
  delete rest.migratedFromVersion;
  delete rest.evidenceInventory;
  delete rest.classificationAppeals;
  delete rest.userReviewConfirmed;
  delete rest.observationOrigin;
  delete rest.stateCode;
  delete rest.jurisdictionLevel;
  return {
    ...rest,
    schemaVersion: GOV_SCHOOL_AUDIT_SCHEMA_VERSION,
  };
}

export default {
  GOV_SCHOOL_AUDIT_SCHEMA_VERSION,
  GOV_SCHOOL_AUDIT_CATALOG_SCHEMA_VERSION,
  SUPPORTED_SCHEMA_VERSIONS,
  FRESHNESS_INTERVALS_DAYS,
  AUTHORITY_TIERS,
  AVAILABILITY_STATES,
  CONTENT_LAYER_TYPES,
  INSPECTION_DIMENSIONS,
  DIMENSION_META,
  SOURCE_TYPES,
  VERIFICATION_STATUSES,
  AUDIT_STATUSES,
  AUDIT_STATUS_LABELS,
  ALLOWED_STATUS_TRANSITIONS,
  canTransitionAuditStatus,
  NON_LEGAL_FAULT_DISCLAIMER,
  EXTERNAL_SUBMISSION_NOTICE,
  evaluateSourceProvenance,
  validateSourceRecord,
  validateDimensionValue,
  validateDimensionEntry,
  validateComplaintChannel,
  validateObservationEntry,
  evaluateDimensionFreshness,
  generateAuditSummary,
  checkSourceCompatibility,
  migrateAuditRecordToV110,
  rollbackAuditRecordToV100,
};
