/**
 * @file schemas.js
 * @description Reusable normalized schemas (v1.0.0) for jurisdiction, authority,
 * programme/facility, document, and status records, plus effective-period tracking,
 * provenance validation, strict capacity live-feed guardrails, jurisdiction matching,
 * and schema migration (0.9.0 -> 1.0.0) for the Public Government Hostel Maintenance,
 * Occupancy and Essential Service Disclosure Dashboard (#5618).
 *
 * Out-of-scope guarantees:
 * - Does not decide legal rights or hostel admission entitlements.
 * - Does not certify regulatory compliance or safety accreditation.
 * - Does not submit official applications or grievances automatically.
 * - Does not represent occupancy/capacity as live unless an authority publishes a
 *   verified, current live feed.
 */

export const SCHEMA_VERSION = '1.0.0';
export const SUPPORTED_SCHEMA_VERSIONS = Object.freeze(['0.9.0', '1.0.0']);
export const DEFAULT_REFERENCE_DATE = '2026-12-30';
export const REVIEW_DUE_SOON_DAYS = 60;
export const STALE_AFTER_DAYS = 90;

export const OUT_OF_SCOPE_DISCLAIMER =
  'Civic transparency dashboard only. This platform does NOT decide legal rights, certify compliance, submit official applications automatically, or represent hostel capacity as live unless an official authority publishes a verified live feed.';

export const ENTITY_TYPES = Object.freeze({
  JURISDICTION: 'jurisdiction',
  AUTHORITY: 'authority',
  FACILITY: 'facility',
  DOCUMENT: 'document',
  STATUS: 'status',
});

export const DATA_LAYERS = Object.freeze({
  OFFICIAL: 'official',
  DERIVED: 'derived',
  USER_OBSERVATION: 'user_observation',
});

export const DATA_LAYER_META = Object.freeze({
  [DATA_LAYERS.OFFICIAL]: Object.freeze({
    id: DATA_LAYERS.OFFICIAL,
    label: 'Authority-Published Record',
    shortLabel: 'Official',
    description:
      'Anchored to an HTTPS .gov.in / .nic.in authority portal with document version, effective period, retrieval timestamp, and review date.',
  }),
  [DATA_LAYERS.DERIVED]: Object.freeze({
    id: DATA_LAYERS.DERIVED,
    label: 'Derived Indicator',
    shortLabel: 'Derived',
    description:
      'Computed deterministically from official records (freshness age, completeness, conflict flags). Never treated as an official ruling or compliance certificate.',
  }),
  [DATA_LAYERS.USER_OBSERVATION]: Object.freeze({
    id: DATA_LAYERS.USER_OBSERVATION,
    label: 'User-Submitted Observation (Unverified)',
    shortLabel: 'User Observation',
    description:
      'De-identified civic observation stored separately in browser overlay storage pending human editorial review. Never overwrites authority-published records.',
  }),
});

export const JURISDICTION_LEVELS = Object.freeze({
  CENTRAL: 'central',
  STATE: 'state',
  DISTRICT: 'district',
  LOCAL_BODY: 'local_body',
});

export const RECORD_STATES = Object.freeze({
  PUBLISHED: 'published',
  REVIEW_DUE_SOON: 'review_due_soon',
  STALE: 'stale',
  CONFLICTING: 'conflicting',
  UNAVAILABLE: 'unavailable',
  MISSING_PROVENANCE: 'missing_provenance',
});

export const RECORD_STATE_META = Object.freeze({
  [RECORD_STATES.PUBLISHED]: Object.freeze({
    id: RECORD_STATES.PUBLISHED,
    label: 'Published & Current',
    shortLabel: 'Current',
    symbol: '✓',
    tone: 'ok',
    description: 'Source-linked authority record verified within the last 60 days.',
  }),
  [RECORD_STATES.REVIEW_DUE_SOON]: Object.freeze({
    id: RECORD_STATES.REVIEW_DUE_SOON,
    label: 'Review Due Soon',
    shortLabel: 'Review Due',
    symbol: '◷',
    tone: 'warn',
    description: 'Last verified 61–90 days ago (or future date clock skew); scheduled for human re-check.',
  }),
  [RECORD_STATES.STALE]: Object.freeze({
    id: RECORD_STATES.STALE,
    label: 'Stale (>90 Days / Expired)',
    shortLabel: 'Stale',
    symbol: '!',
    tone: 'stale',
    description: 'Verification is older than 90 days or the effective period ended without renewal.',
  }),
  [RECORD_STATES.CONFLICTING]: Object.freeze({
    id: RECORD_STATES.CONFLICTING,
    label: 'Conflicting Disclosures',
    shortLabel: 'Conflict',
    symbol: '⇄',
    tone: 'conflict',
    description: 'Two or more active authority notices disagree. Both are shown side-by-side pending editorial review.',
  }),
  [RECORD_STATES.UNAVAILABLE]: Object.freeze({
    id: RECORD_STATES.UNAVAILABLE,
    label: 'Unavailable / Withdrawn',
    shortLabel: 'Unavailable',
    symbol: '×',
    tone: 'unavailable',
    description: 'Official disclosure could not be retrieved, was withdrawn, or has not been published by the authority.',
  }),
  [RECORD_STATES.MISSING_PROVENANCE]: Object.freeze({
    id: RECORD_STATES.MISSING_PROVENANCE,
    label: 'Missing Provenance',
    shortLabel: 'Missing Source',
    symbol: '?',
    tone: 'unavailable',
    description: 'Record lacks a valid official HTTPS URL, version, review date, or linked authority reference.',
  }),
});

export const RETRIEVAL_STATUSES = Object.freeze({
  VERIFIED: 'verified',
  ARCHIVED: 'archived',
  UNAVAILABLE: 'unavailable',
  WITHDRAWN: 'withdrawn',
  NOT_PUBLISHED: 'not_published',
  MISSING_PROVENANCE: 'missing_provenance',
});

export const CAPACITY_PUBLICATION_MODES = Object.freeze({
  POLICY_RULE_ONLY: 'policy_rule_only',
  PERIODIC_SNAPSHOT: 'periodic_snapshot',
  LIVE_AUTHORITY_FEED: 'live_authority_feed',
  NOT_PUBLISHED: 'not_published',
});

export const CAPACITY_MODE_LABELS = Object.freeze({
  [CAPACITY_PUBLICATION_MODES.POLICY_RULE_ONLY]: 'Published Capacity Rule (Not Live)',
  [CAPACITY_PUBLICATION_MODES.PERIODIC_SNAPSHOT]: 'Periodic Snapshot (Not Live)',
  [CAPACITY_PUBLICATION_MODES.LIVE_AUTHORITY_FEED]: 'Authority-Published Live Feed',
  [CAPACITY_PUBLICATION_MODES.NOT_PUBLISHED]: 'Capacity Disclosure Not Published',
});

export const DOCUMENT_TYPES = Object.freeze({
  OCCUPANCY_POLICY: 'occupancy_policy',
  MAINTENANCE_NOTICE: 'maintenance_notice',
  INSPECTION_DISCLOSURE: 'inspection_disclosure',
  ESSENTIAL_SERVICE_NOTICE: 'essential_service_notice',
  CORRIGENDUM: 'corrigendum',
  GRIEVANCE_DIRECTORY: 'grievance_directory',
});

export const DOCUMENT_TYPE_LABELS = Object.freeze({
  [DOCUMENT_TYPES.OCCUPANCY_POLICY]: 'Occupancy Policy',
  [DOCUMENT_TYPES.MAINTENANCE_NOTICE]: 'Maintenance Notice',
  [DOCUMENT_TYPES.INSPECTION_DISCLOSURE]: 'Inspection Disclosure',
  [DOCUMENT_TYPES.ESSENTIAL_SERVICE_NOTICE]: 'Essential Service Notice',
  [DOCUMENT_TYPES.CORRIGENDUM]: 'Corrigendum / Amendment',
  [DOCUMENT_TYPES.GRIEVANCE_DIRECTORY]: 'Grievance Contact Notice',
});

export const STATUS_CATEGORIES = Object.freeze({
  MAINTENANCE: 'maintenance',
  INSPECTION: 'inspection',
  OCCUPANCY: 'occupancy',
  ESSENTIAL_SERVICE: 'essential_service',
  GRIEVANCE: 'grievance',
});

export const ESSENTIAL_SERVICE_KEYS = Object.freeze([
  'drinking_water',
  'electricity_backup',
  'sanitation',
  'fire_safety',
  'security_cctv',
  'internet_study_hall',
]);

export const ESSENTIAL_SERVICE_LABELS = Object.freeze({
  drinking_water: 'Drinking Water',
  electricity_backup: 'Power & Backup',
  sanitation: 'Sanitation & Plumbing',
  fire_safety: 'Fire Safety',
  security_cctv: 'Security & Lighting',
  internet_study_hall: 'Study Hall / Internet',
});

export const SERVICE_OPERATIONAL_STATES = Object.freeze({
  OPERATIONAL: 'operational',
  DEGRADED: 'degraded',
  UNDER_MAINTENANCE: 'under_maintenance',
  UNAVAILABLE: 'unavailable',
  NOT_DISCLOSED: 'not_disclosed',
});

export const SERVICE_STATE_LABELS = Object.freeze({
  [SERVICE_OPERATIONAL_STATES.OPERATIONAL]: 'Disclosed Operational',
  [SERVICE_OPERATIONAL_STATES.DEGRADED]: 'Partially Available',
  [SERVICE_OPERATIONAL_STATES.UNDER_MAINTENANCE]: 'Under Maintenance',
  [SERVICE_OPERATIONAL_STATES.UNAVAILABLE]: 'Reported Unavailable',
  [SERVICE_OPERATIONAL_STATES.NOT_DISCLOSED]: 'Not Disclosed',
});

const SEMVER_RE = /^\d+\.\d+\.\d+$/;
const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const OFFICIAL_GOV_SUFFIXES = ['.gov.in', '.nic.in'];

export function isValidSemver(version) {
  return typeof version === 'string' && SEMVER_RE.test(version.trim());
}

export function compareSemver(a, b) {
  if (!isValidSemver(a) || !isValidSemver(b)) return null;
  const pa = a.trim().split('.').map(Number);
  const pb = b.trim().split('.').map(Number);
  for (let i = 0; i < 3; i += 1) {
    if (pa[i] !== pb[i]) return pa[i] > pb[i] ? 1 : -1;
  }
  return 0;
}

export function parseIsoDate(value) {
  if (typeof value !== 'string') return null;
  const match = value.trim().match(ISO_DATE_RE);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== month - 1 ||
    dt.getUTCDate() !== day
  ) {
    return null;
  }
  return dt;
}

export function parseIsoTimestamp(value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  const trimmed = value.trim();
  if (ISO_DATE_RE.test(trimmed)) return parseIsoDate(trimmed);
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/.test(trimmed)) {
    return null;
  }
  const datePart = trimmed.slice(0, 10);
  if (!parseIsoDate(datePart)) return null;
  const ms = Date.parse(trimmed);
  return Number.isNaN(ms) ? null : new Date(ms);
}

export function daysBetweenIsoDates(olderIso, newerIso) {
  const older = parseIsoDate(olderIso) || parseIsoTimestamp(olderIso);
  const newer = parseIsoDate(newerIso) || parseIsoTimestamp(newerIso);
  if (!older || !newer) return null;
  const olderDay = Date.UTC(older.getUTCFullYear(), older.getUTCMonth(), older.getUTCDate());
  const newerDay = Date.UTC(newer.getUTCFullYear(), newer.getUTCMonth(), newer.getUTCDate());
  return Math.round((newerDay - olderDay) / 86400000);
}

export function isOfficialGovUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return false;
  let parsed;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return false;
  }
  if (parsed.protocol !== 'https:') return false;
  if (parsed.username || parsed.password) return false;
  const host = parsed.hostname.toLowerCase().replace(/\.$/, '');
  if (!host || host.includes('..')) return false;
  return OFFICIAL_GOV_SUFFIXES.some((suffix) => host.endsWith(suffix) && host.length > suffix.length);
}

export function normalizeGeoToken(value) {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Matches a record jurisdiction against a filter jurisdiction with strict boundary isolation.
 * - Central scope matches only when filter has no state restriction, or when coveredStateCodes
 *   explicitly includes the filtered stateCode.
 * - State scope matches stateCode, plus district if coveredDistricts restricts it.
 * - District / Local body scope matches both stateCode AND district (and localBody when specified).
 */
export function matchJurisdiction(recordJurisdiction, filter = {}) {
  if (!recordJurisdiction || typeof recordJurisdiction !== 'object') return false;
  const filterState = filter.stateCode && filter.stateCode !== 'all'
    ? normalizeGeoToken(filter.stateCode)
    : '';
  const filterDistrict = filter.district && filter.district !== 'all'
    ? normalizeGeoToken(filter.district)
    : '';
  const filterLevel = filter.level && filter.level !== 'all'
    ? normalizeGeoToken(filter.level)
    : '';
  const filterLocalBody = filter.localBody && filter.localBody !== 'all'
    ? normalizeGeoToken(filter.localBody)
    : '';

  const level = normalizeGeoToken(recordJurisdiction.level || JURISDICTION_LEVELS.DISTRICT);
  if (filterLevel && level !== filterLevel) return false;

  const recState = normalizeGeoToken(recordJurisdiction.stateCode);
  const recDistrict = normalizeGeoToken(recordJurisdiction.district);
  const recLocalBody = normalizeGeoToken(recordJurisdiction.localBodyOrBlock);
  const coveredStates = Array.isArray(recordJurisdiction.coveredStateCodes)
    ? recordJurisdiction.coveredStateCodes.map(normalizeGeoToken).filter(Boolean)
    : [];
  const coveredDistricts = Array.isArray(recordJurisdiction.coveredDistricts)
    ? recordJurisdiction.coveredDistricts.map(normalizeGeoToken).filter(Boolean)
    : [];

  if (filterState) {
    if (level === JURISDICTION_LEVELS.CENTRAL) {
      if (coveredStates.length > 0 && !coveredStates.includes(filterState)) return false;
      if (coveredStates.length === 0 && recState !== 'in' && recState !== 'all') return false;
    } else if (recState !== filterState) {
      return false;
    }
  }

  if (filterDistrict) {
    if (level === JURISDICTION_LEVELS.CENTRAL) {
      return false;
    }
    if (level === JURISDICTION_LEVELS.STATE) {
      if (coveredDistricts.length > 0 && !coveredDistricts.includes(filterDistrict)) return false;
      if (coveredDistricts.length === 0 && recDistrict && recDistrict !== filterDistrict) {
        return false;
      }
    } else if (recDistrict !== filterDistrict) {
      return false;
    }
  }

  if (filterLocalBody && recLocalBody !== filterLocalBody) return false;
  return true;
}

export function validateEffectivePeriod(period) {
  const errors = [];
  if (!period || typeof period !== 'object') {
    return ['effectivePeriod object is required'];
  }
  const from = parseIsoDate(period.effectiveFrom);
  if (!from) errors.push('effectivePeriod.effectiveFrom must be a valid YYYY-MM-DD calendar date');
  if (period.effectiveTo !== null && period.effectiveTo !== undefined && period.effectiveTo !== '') {
    const to = parseIsoDate(period.effectiveTo);
    if (!to) {
      errors.push('effectivePeriod.effectiveTo must be a valid YYYY-MM-DD calendar date or null');
    } else if (from && to.getTime() < from.getTime()) {
      errors.push('effectivePeriod.effectiveTo cannot precede effectivePeriod.effectiveFrom');
    }
  }
  return errors;
}

export function validateProvenance(provenance, options = {}) {
  const { requireOfficialUrl = true, requireChecksum = false } = options;
  const errors = [];
  if (!provenance || typeof provenance !== 'object') {
    return ['provenance metadata object is required'];
  }
  if (!provenance.sourceName || !String(provenance.sourceName).trim()) {
    errors.push('provenance.sourceName is required');
  }
  if (requireOfficialUrl && !isOfficialGovUrl(provenance.sourceUrl)) {
    errors.push('provenance.sourceUrl must be a valid HTTPS .gov.in or .nic.in URL');
  }
  if (!provenance.referenceNumber || !String(provenance.referenceNumber).trim()) {
    errors.push('provenance.referenceNumber is required');
  }
  if (!isValidSemver(provenance.documentVersion)) {
    errors.push('provenance.documentVersion must follow semver (X.Y.Z)');
  }
  const published = parseIsoTimestamp(provenance.publishedAt);
  const retrieved = parseIsoTimestamp(provenance.retrievedAt);
  const verified = parseIsoDate(provenance.lastVerifiedDate);
  if (!published) errors.push('provenance.publishedAt must be a valid ISO date or timestamp');
  if (!retrieved) errors.push('provenance.retrievedAt must be a valid ISO date or timestamp');
  if (!verified) errors.push('provenance.lastVerifiedDate must be a valid YYYY-MM-DD date');
  if (published && retrieved && retrieved.getTime() < published.getTime()) {
    errors.push('provenance.retrievedAt cannot precede provenance.publishedAt');
  }
  if (published && verified) {
    const pubDay = Date.UTC(published.getUTCFullYear(), published.getUTCMonth(), published.getUTCDate());
    if (verified.getTime() < pubDay) {
      errors.push('provenance.lastVerifiedDate cannot precede provenance.publishedAt');
    }
  }
  if (
    provenance.retrievalStatus &&
    !Object.values(RETRIEVAL_STATUSES).includes(provenance.retrievalStatus)
  ) {
    errors.push(`Invalid provenance.retrievalStatus: ${provenance.retrievalStatus}`);
  }
  if (requireChecksum && (!provenance.contentHash || !/^sha256:[a-f0-9]{64}$/.test(provenance.contentHash))) {
    errors.push('provenance.contentHash must be a sha256:<64-hex> digest');
  }
  return errors;
}

/**
 * Reusable validators for the 5 core entities requested in #5618.
 */
export function validateJurisdictionRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object') return ['jurisdiction record must be an object'];
  if (!record.id || !String(record.id).trim()) errors.push('jurisdiction.id is required');
  if (!record.label || !String(record.label).trim()) errors.push('jurisdiction.label is required');
  if (!Object.values(JURISDICTION_LEVELS).includes(record.level)) {
    errors.push(`Invalid jurisdiction.level: ${record.level}`);
  }
  if (!record.stateCode || !String(record.stateCode).trim()) {
    errors.push('jurisdiction.stateCode is required');
  }
  if (
    (record.level === JURISDICTION_LEVELS.DISTRICT || record.level === JURISDICTION_LEVELS.LOCAL_BODY) &&
    (!record.district || !String(record.district).trim())
  ) {
    errors.push('jurisdiction.district is required for district and local_body levels');
  }
  return errors;
}

export function validateAuthorityRecord(record, index = {}) {
  const errors = [];
  if (!record || typeof record !== 'object') return ['authority record must be an object'];
  if (!record.id) errors.push('authority.id is required');
  if (!record.name) errors.push('authority.name is required');
  if (!record.jurisdictionId) {
    errors.push('authority.jurisdictionId is required');
  } else if (index.jurisdictions && !index.jurisdictions.has(record.jurisdictionId)) {
    errors.push(`authority.jurisdictionId not found: ${record.jurisdictionId}`);
  }
  if (!isOfficialGovUrl(record.officialPortalUrl)) {
    errors.push('authority.officialPortalUrl must be an HTTPS .gov.in or .nic.in URL');
  }
  errors.push(...validateProvenance(record.provenance));
  return errors;
}

export function validateFacilityRecord(record, index = {}) {
  const errors = [];
  if (!record || typeof record !== 'object') return ['facility record must be an object'];
  if (!record.id) errors.push('facility.id is required');
  if (!record.facilityCode) errors.push('facility.facilityCode is required');
  if (!record.name) errors.push('facility.name is required');
  if (!record.programmeName) errors.push('facility.programmeName is required');
  if (!record.authorityId) {
    errors.push('facility.authorityId is required');
  } else if (index.authorities && !index.authorities.has(record.authorityId)) {
    errors.push(`facility.authorityId not found: ${record.authorityId}`);
  }
  if (!record.jurisdictionId) {
    errors.push('facility.jurisdictionId is required');
  } else if (index.jurisdictions && !index.jurisdictions.has(record.jurisdictionId)) {
    errors.push(`facility.jurisdictionId not found: ${record.jurisdictionId}`);
  }
  errors.push(...validateProvenance(record.provenance));
  return errors;
}

export function validateDocumentRecord(record, index = {}) {
  const errors = [];
  if (!record || typeof record !== 'object') return ['document record must be an object'];
  if (!record.id) errors.push('document.id is required');
  if (!record.logicalSeriesId) errors.push('document.logicalSeriesId is required');
  if (!record.title) errors.push('document.title is required');
  if (!Object.values(DOCUMENT_TYPES).includes(record.documentType)) {
    errors.push(`Invalid document.documentType: ${record.documentType}`);
  }
  if (!record.authorityId) {
    errors.push('document.authorityId is required');
  } else if (index.authorities && !index.authorities.has(record.authorityId)) {
    errors.push(`document.authorityId not found: ${record.authorityId}`);
  }
  if (!record.jurisdictionId) {
    errors.push('document.jurisdictionId is required');
  } else if (index.jurisdictions && !index.jurisdictions.has(record.jurisdictionId)) {
    errors.push(`document.jurisdictionId not found: ${record.jurisdictionId}`);
  }
  if (record.facilityId && index.facilities && !index.facilities.has(record.facilityId)) {
    errors.push(`document.facilityId not found: ${record.facilityId}`);
  }
  errors.push(...validateEffectivePeriod(record.effectivePeriod));
  errors.push(...validateProvenance(record.provenance));
  return errors;
}

export function validateStatusRecord(record, index = {}) {
  const errors = [];
  if (!record || typeof record !== 'object') return ['status record must be an object'];
  if (!record.id) errors.push('status.id is required');
  if (!record.logicalSeriesId) errors.push('status.logicalSeriesId is required');
  if (!Object.values(STATUS_CATEGORIES).includes(record.category)) {
    errors.push(`Invalid status.category: ${record.category}`);
  }
  if (!record.facilityId) {
    errors.push('status.facilityId is required');
  } else if (index.facilities && !index.facilities.has(record.facilityId)) {
    errors.push(`status.facilityId not found: ${record.facilityId}`);
  }
  if (!record.authorityId) {
    errors.push('status.authorityId is required');
  } else if (index.authorities && !index.authorities.has(record.authorityId)) {
    errors.push(`status.authorityId not found: ${record.authorityId}`);
  }
  if (!record.jurisdictionId) {
    errors.push('status.jurisdictionId is required');
  } else if (index.jurisdictions && !index.jurisdictions.has(record.jurisdictionId)) {
    errors.push(`status.jurisdictionId not found: ${record.jurisdictionId}`);
  }
  if (!Array.isArray(record.supportingDocumentIds) || record.supportingDocumentIds.length === 0) {
    errors.push('status.supportingDocumentIds must reference at least one official document');
  } else if (index.documents) {
    record.supportingDocumentIds.forEach((docId) => {
      if (!index.documents.has(docId)) {
        errors.push(`status.supportingDocumentIds references missing document: ${docId}`);
      }
    });
  }
  if (record.category === STATUS_CATEGORIES.OCCUPANCY) {
    if (!Object.values(CAPACITY_PUBLICATION_MODES).includes(record.publicationMode)) {
      errors.push(`Invalid occupancy publicationMode: ${record.publicationMode}`);
    }
    if (
      record.publicationMode === CAPACITY_PUBLICATION_MODES.LIVE_AUTHORITY_FEED &&
      !isOfficialGovUrl(record.liveFeedUrl)
    ) {
      errors.push('live_authority_feed requires an official HTTPS .gov.in/.nic.in liveFeedUrl');
    }
  }
  errors.push(...validateEffectivePeriod(record.effectivePeriod));
  errors.push(...validateProvenance(record.provenance));
  return errors;
}

/**
 * Enforces Acceptance Criterion #1:
 * Capacity is NEVER represented as live unless an authority explicitly publishes a live feed,
 * provides an official HTTPS .gov.in/.nic.in liveFeedUrl, and the record is current & unconflicted.
 */
export function formatCapacityDisplay(occupancyStatus, recordState) {
  if (!occupancyStatus) {
    return {
      isLive: false,
      liveBadgeText: 'Not Live',
      modeLabel: CAPACITY_MODE_LABELS[CAPACITY_PUBLICATION_MODES.NOT_PUBLISHED],
      headline: 'No published capacity rule on record',
      detail: 'Verify sanctioned capacity directly with the nodal hostel authority.',
      sanctionedCapacity: null,
      reportedOccupancy: null,
      reasonWithheld: 'missing_disclosure',
    };
  }

  const mode = occupancyStatus.publicationMode || CAPACITY_PUBLICATION_MODES.NOT_PUBLISHED;
  const hasValidLiveUrl = isOfficialGovUrl(occupancyStatus.liveFeedUrl);
  const canShowLive =
    mode === CAPACITY_PUBLICATION_MODES.LIVE_AUTHORITY_FEED &&
    occupancyStatus.authorityPublishesLiveCapacity === true &&
    hasValidLiveUrl &&
    recordState === RECORD_STATES.PUBLISHED;

  if (canShowLive) {
    return {
      isLive: true,
      liveBadgeText: 'Authority Live Feed',
      modeLabel: CAPACITY_MODE_LABELS[CAPACITY_PUBLICATION_MODES.LIVE_AUTHORITY_FEED],
      headline: `${occupancyStatus.reportedOccupiedBeds ?? '—'} occupied / ${occupancyStatus.sanctionedCapacity ?? '—'} sanctioned`,
      detail: `Authority-published live feed checked ${occupancyStatus.provenance?.retrievedAt || 'recently'}.`,
      sanctionedCapacity: occupancyStatus.sanctionedCapacity ?? null,
      reportedOccupancy: occupancyStatus.reportedOccupiedBeds ?? null,
      reasonWithheld: null,
    };
  }

  if (recordState === RECORD_STATES.UNAVAILABLE || mode === CAPACITY_PUBLICATION_MODES.NOT_PUBLISHED) {
    return {
      isLive: false,
      liveBadgeText: 'Not Live',
      modeLabel: CAPACITY_MODE_LABELS[CAPACITY_PUBLICATION_MODES.NOT_PUBLISHED],
      headline: 'Capacity disclosure unavailable',
      detail: 'No verified live or policy occupancy figure is currently available from the authority portal.',
      sanctionedCapacity: null,
      reportedOccupancy: null,
      reasonWithheld: 'unavailable',
    };
  }

  if (recordState === RECORD_STATES.CONFLICTING) {
    return {
      isLive: false,
      liveBadgeText: 'Not Live · Conflict',
      modeLabel: 'Conflicting Capacity Notices (Not Live)',
      headline: `${occupancyStatus.sanctionedCapacity ?? '—'} sanctioned (disputed by active notice)`,
      detail: 'Conflicting official notices are present; live occupancy is never inferred.',
      sanctionedCapacity: occupancyStatus.sanctionedCapacity ?? null,
      reportedOccupancy: null,
      reasonWithheld: 'conflicting',
    };
  }

  if (mode === CAPACITY_PUBLICATION_MODES.LIVE_AUTHORITY_FEED) {
    return {
      isLive: false,
      liveBadgeText: 'Not Live · Feed Unverified',
      modeLabel: 'Live Feed Claim Withheld (Not Live)',
      headline: `${occupancyStatus.sanctionedCapacity ?? '—'} sanctioned (policy figure only)`,
      detail:
        'Live label withheld because the authority feed lacks a valid HTTPS .gov.in/.nic.in feed URL, explicit live flag, or current verification.',
      sanctionedCapacity: occupancyStatus.sanctionedCapacity ?? null,
      reportedOccupancy: null,
      reasonWithheld: 'live_gate_failed',
    };
  }

  if (mode === CAPACITY_PUBLICATION_MODES.PERIODIC_SNAPSHOT) {
    return {
      isLive: false,
      liveBadgeText: 'Not Live · Snapshot',
      modeLabel: CAPACITY_MODE_LABELS[CAPACITY_PUBLICATION_MODES.PERIODIC_SNAPSHOT],
      headline: `${occupancyStatus.sanctionedCapacity ?? '—'} sanctioned · ${occupancyStatus.reportedOccupiedBeds ?? '—'} as of ${occupancyStatus.snapshotAsOfDate || occupancyStatus.provenance?.publishedAt?.slice(0, 10) || 'published date'}`,
      detail: 'Periodic authority disclosure only — NOT real-time vacancy or live bed availability.',
      sanctionedCapacity: occupancyStatus.sanctionedCapacity ?? null,
      reportedOccupancy: occupancyStatus.reportedOccupiedBeds ?? null,
      reasonWithheld: null,
    };
  }

  return {
    isLive: false,
    liveBadgeText: 'Not Live · Policy Rule',
    modeLabel: CAPACITY_MODE_LABELS[CAPACITY_PUBLICATION_MODES.POLICY_RULE_ONLY],
    headline: `${occupancyStatus.sanctionedCapacity ?? '—'} sanctioned seats (policy norm)`,
    detail: 'Authority publishes capacity policy only. Real-time occupancy is NOT published.',
    sanctionedCapacity: occupancyStatus.sanctionedCapacity ?? null,
    reportedOccupancy: null,
    reasonWithheld: null,
  };
}

/**
 * Forward migration from legacy v0.9.0 dataset shape to v1.0.0.
 */
export function migrateDatasetSchema(rawDataset) {
  if (!rawDataset || typeof rawDataset !== 'object') {
    throw new Error('Dataset must be an object');
  }
  const version = rawDataset.schemaVersion || '0.9.0';
  if (!SUPPORTED_SCHEMA_VERSIONS.includes(version)) {
    throw new Error(`Unsupported schemaVersion: ${version}`);
  }
  if (version === SCHEMA_VERSION) {
    return { ...rawDataset, migratedFrom: null };
  }

  const normalizedJurisdictions = (rawDataset.jurisdictions || []).map((item) => ({
    coveredStateCodes: [],
    coveredDistricts: [],
    ...item,
  }));

  const normalizedDocuments = (rawDataset.documents || []).map((doc) => ({
    archivedHistory: [],
    ...doc,
    effectivePeriod: doc.effectivePeriod || {
      label: 'Migrated period',
      effectiveFrom: doc.effectiveFrom || doc.provenance?.publishedAt?.slice(0, 10) || DEFAULT_REFERENCE_DATE,
      effectiveTo: doc.effectiveTo ?? null,
    },
  }));

  const normalizedStatuses = (rawDataset.statuses || []).map((status) => ({
    archivedHistory: [],
    supportingDocumentIds: status.supportingDocumentIds || [],
    ...status,
    effectivePeriod: status.effectivePeriod || {
      label: 'Migrated period',
      effectiveFrom: status.effectiveFrom || status.provenance?.publishedAt?.slice(0, 10) || DEFAULT_REFERENCE_DATE,
      effectiveTo: status.effectiveTo ?? null,
    },
    publicationMode:
      status.category === STATUS_CATEGORIES.OCCUPANCY
        ? status.publicationMode || CAPACITY_PUBLICATION_MODES.POLICY_RULE_ONLY
        : status.publicationMode,
  }));

  return {
    ...rawDataset,
    schemaVersion: SCHEMA_VERSION,
    migratedFrom: version,
    jurisdictions: normalizedJurisdictions,
    documents: normalizedDocuments,
    statuses: normalizedStatuses,
  };
}
