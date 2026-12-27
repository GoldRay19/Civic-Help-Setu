/**
 * @file schemas.js
 * @description Validated data model, constants, jurisdiction rules, source
 * provenance validation, amendment history, and legacy migration for the
 * Railway Station Passenger Facility Complaint and Divisional Escalation Tracker (#6105).
 */

export const SCHEMA_VERSION = '1.0.0';
export const LEGACY_SCHEMA_VERSION = '0.9.0';
export const SUPPORTED_SCHEMA_VERSIONS = Object.freeze([
  LEGACY_SCHEMA_VERSION,
  SCHEMA_VERSION,
]);

export const DEFAULT_STALE_DAYS = 90;

export const FACILITY_CATEGORIES = Object.freeze([
  'lifts',
  'drinking_water',
  'signage',
  'toilets',
  'passenger_assistance',
]);

export const FACILITY_LABELS = Object.freeze({
  lifts: 'Lifts & Escalators',
  drinking_water: 'Drinking Water',
  signage: 'Signage & Announcements',
  toilets: 'Toilets & Sanitation',
  passenger_assistance: 'Passenger Assistance',
});

export const JURISDICTION_LEVELS = Object.freeze([
  'national',
  'state',
  'district',
  'municipal',
  'agency',
]);

export const JURISDICTION_LABELS = Object.freeze({
  national: 'National',
  state: 'State / UT',
  district: 'District',
  municipal: 'Municipal / Local Body',
  agency: 'Agency-Specific (Zone / Division / Operator)',
});

export const DATA_LAYERS = Object.freeze([
  'official_record',
  'general_guidance',
  'user_note',
]);

export const DATA_LAYER_LABELS = Object.freeze({
  official_record: 'Verified / Published Official Source',
  general_guidance: 'General Citizen Guidance (Non-binding)',
  user_note: 'User-Entered Note (Not Official Status)',
});

export const VERIFICATION_STATUSES = Object.freeze([
  'verified',
  'unverified',
  'stale',
  'superseded',
  'conflicting',
  'incomplete',
  'unavailable',
]);

export const VERIFICATION_STATUS_LABELS = Object.freeze({
  verified: 'Verified Source',
  unverified: 'Unverified — Re-check',
  stale: 'Stale — Needs Re-verification',
  superseded: 'Superseded Version',
  conflicting: 'Conflicting Sources',
  incomplete: 'Incomplete Metadata',
  unavailable: 'Source Unavailable',
});

export const ESCALATION_TIERS = Object.freeze([
  'station',
  'division',
  'zone',
  'national_portal',
  'external_agency',
]);

export const ESCALATION_TIER_LABELS = Object.freeze({
  station: 'Tier 1 — Station Level',
  division: 'Tier 2 — Railway Division',
  zone: 'Tier 3 — Zonal Railway',
  national_portal: 'Tier 4 — National Grievance / Oversight',
  external_agency: 'Outside Railway Limits (External Authority)',
});

export const USER_ROLES = Object.freeze(['citizen', 'reviewer']);

export const TRUSTED_OFFICIAL_HOST_SUFFIXES = Object.freeze([
  '.gov.in',
  '.nic.in',
  'indianrailways.gov.in',
  'irctc.co.in',
  'railmadad.indianrailways.gov.in',
  'pgportal.gov.in',
]);

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z)?$/;

/**
 * Checks whether a URL is a valid HTTPS URL (and optionally on a trusted official host).
 */
export function validateSourceUrl(url, { requireOfficialHost = false } = {}) {
  if (typeof url !== 'string' || !url.trim()) {
    return { valid: false, isOfficialHost: false, reason: 'Source URL is required.' };
  }
  let parsed;
  try {
    parsed = new URL(url.trim());
  } catch {
    return { valid: false, isOfficialHost: false, reason: 'Source URL is not a valid URL.' };
  }
  if (parsed.protocol !== 'https:') {
    return { valid: false, isOfficialHost: false, reason: 'Source URL must use HTTPS.' };
  }
  const hostname = parsed.hostname.toLowerCase();
  const isOfficialHost = TRUSTED_OFFICIAL_HOST_SUFFIXES.some((suffix) =>
    suffix.startsWith('.') ? hostname.endsWith(suffix) : hostname === suffix || hostname.endsWith(`.${suffix}`),
  );
  if (requireOfficialHost && !isOfficialHost) {
    return {
      valid: false,
      isOfficialHost: false,
      reason: 'Official records must link to a verified government/railway HTTPS domain (.gov.in / .nic.in / indianrailways.gov.in).',
    };
  }
  return { valid: true, isOfficialHost, hostname, reason: null };
}

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value.trim())) return false;
  const parsed = Date.parse(value.trim());
  return Number.isFinite(parsed);
}

/**
 * Validates a single railway facility complaint reference record.
 * Never throws; returns structured errors, warnings, and missing fields.
 */
export function validateFacilityRecord(record) {
  const errors = [];
  const warnings = [];
  const missingFields = [];

  if (!record || typeof record !== 'object') {
    return {
      valid: false,
      errors: ['Record must be a non-null object.'],
      warnings: [],
      missingFields: ['record'],
    };
  }

  if (typeof record.id !== 'string' || !record.id.trim()) {
    errors.push('Record id is required.');
    missingFields.push('id');
  }

  if (record.schemaVersion && !SUPPORTED_SCHEMA_VERSIONS.includes(record.schemaVersion)) {
    errors.push(`Unsupported schemaVersion: ${record.schemaVersion}`);
  }

  if (typeof record.title !== 'string' || record.title.trim().length < 5) {
    errors.push('Title must be at least 5 characters.');
    missingFields.push('title');
  }

  if (!FACILITY_CATEGORIES.includes(record.facilityCategory)) {
    errors.push(`Invalid facilityCategory: ${record.facilityCategory}`);
  }

  if (!JURISDICTION_LEVELS.includes(record.jurisdictionLevel)) {
    errors.push(`Invalid jurisdictionLevel: ${record.jurisdictionLevel}`);
  }

  if (!DATA_LAYERS.includes(record.dataLayer)) {
    errors.push(`Invalid dataLayer: ${record.dataLayer}`);
  }

  if (record.dataLayer === 'user_note' && record.verificationStatus === 'verified') {
    errors.push('User-entered notes cannot be marked as verified official sources.');
  }

  if (!ESCALATION_TIERS.includes(record.escalationTier)) {
    errors.push(`Invalid escalationTier: ${record.escalationTier}`);
  }

  if (!VERIFICATION_STATUSES.includes(record.verificationStatus)) {
    errors.push(`Invalid verificationStatus: ${record.verificationStatus}`);
  }

  if (typeof record.issuingAuthority !== 'string' || !record.issuingAuthority.trim()) {
    errors.push('Issuing authority is required.');
    missingFields.push('issuingAuthority');
  }

  if (typeof record.jurisdictionScope !== 'string' || !record.jurisdictionScope.trim()) {
    errors.push('Jurisdiction scope label is required.');
    missingFields.push('jurisdictionScope');
  }

  // Enforce jurisdiction boundary clarity: division-level records must not claim national scope.
  if (
    record.jurisdictionLevel === 'agency' &&
    record.escalationTier === 'division' &&
    /\b(all[- ]india|national rule)\b/i.test(String(record.jurisdictionScope || ''))
  ) {
    warnings.push('Agency/division-tier record should specify a single zone or division rather than a national rule.');
  }

  if (
    record.jurisdictionLevel === 'municipal' &&
    /\b(platform|coach|train interior)\b/i.test(String(record.boundaryNote || ''))
  ) {
    warnings.push('Municipal records apply outside station railway premises; verify handoff boundary.');
  }

  const provenance = record.provenance || {};
  const urlCheck = validateSourceUrl(provenance.sourceUrl, {
    requireOfficialHost: record.dataLayer === 'official_record',
  });
  if (!urlCheck.valid) {
    if (record.dataLayer === 'official_record') {
      errors.push(urlCheck.reason);
      missingFields.push('provenance.sourceUrl');
    } else {
      warnings.push(urlCheck.reason);
    }
  }

  if (!isValidIsoDate(provenance.publishedAt)) {
    missingFields.push('provenance.publishedAt');
    warnings.push('Publication/effective date is missing or not ISO-formatted.');
  }

  if (!isValidIsoDate(provenance.lastVerifiedAt)) {
    missingFields.push('provenance.lastVerifiedAt');
    warnings.push('Last-verified timestamp is missing or not ISO-formatted.');
  }

  if (typeof provenance.documentVersion !== 'string' || !provenance.documentVersion.trim()) {
    missingFields.push('provenance.documentVersion');
    warnings.push('Document version is missing.');
  }

  if (provenance.retrievalStatus && !['available', 'unavailable', 'archived'].includes(provenance.retrievalStatus)) {
    errors.push(`Invalid retrievalStatus: ${provenance.retrievalStatus}`);
  }

  if (Array.isArray(record.amendmentHistory)) {
    for (const [index, entry] of record.amendmentHistory.entries()) {
      if (!entry || !entry.version || !isValidIsoDate(entry.effectiveDate) || !entry.summary) {
        errors.push(`Amendment history entry #${index + 1} is missing version, valid effectiveDate, or summary.`);
      }
    }
  } else if (record.dataLayer === 'official_record') {
    warnings.push('Official record should include an amendmentHistory array.');
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    missingFields,
  };
}

/**
 * Migrates a legacy v0.9.0 record shape to v1.0.0 without mutating the input.
 */
export function migrateLegacyRecord(record) {
  if (!record || typeof record !== 'object') return record;
  if (record.schemaVersion === SCHEMA_VERSION) return { ...record };

  return {
    id: record.id || 'migrated-record',
    schemaVersion: SCHEMA_VERSION,
    dataLayer: record.dataLayer || (record.isGuidance ? 'general_guidance' : 'official_record'),
    facilityCategory: record.facilityCategory || record.category || 'passenger_assistance',
    jurisdictionLevel: record.jurisdictionLevel || 'national',
    jurisdictionScope: record.jurisdictionScope || record.jurisdiction || 'Not specified — verify jurisdiction',
    zoneCode: record.zoneCode || null,
    divisionCode: record.divisionCode || null,
    escalationTier: record.escalationTier || 'national_portal',
    title: record.title || 'Untitled railway facility reference',
    plainSummary: record.plainSummary || record.summary || '',
    issuingAuthority: record.issuingAuthority || record.authority || '',
    officialTermKeys: Array.isArray(record.officialTermKeys) ? [...record.officialTermKeys] : [],
    routingSteps: Array.isArray(record.routingSteps) ? [...record.routingSteps] : [],
    boundaryNote: record.boundaryNote || '',
    verificationStatus: record.verificationStatus || 'incomplete',
    isIllustrativeSample: Boolean(record.isIllustrativeSample ?? true),
    supersededBy: record.supersededBy || null,
    conflictsWith: Array.isArray(record.conflictsWith) ? [...record.conflictsWith] : [],
    provenance: {
      sourceName: record.provenance?.sourceName || record.sourceName || 'Source name not recorded',
      sourceUrl: record.provenance?.sourceUrl || record.sourceUrl || '',
      publishedAt: record.provenance?.publishedAt || record.publishedAt || '',
      effectiveAt: record.provenance?.effectiveAt || record.publishedAt || '',
      lastVerifiedAt: record.provenance?.lastVerifiedAt || record.verifiedAt || '',
      documentVersion: record.provenance?.documentVersion || record.version || '0.9.0',
      retrievalStatus: record.provenance?.retrievalStatus || 'unavailable',
      checksumRef: record.provenance?.checksumRef || null,
    },
    amendmentHistory: Array.isArray(record.amendmentHistory) ? [...record.amendmentHistory] : [],
    reviewerNotes: Array.isArray(record.reviewerNotes) ? [...record.reviewerNotes] : [],
  };
}

/**
 * Validates that a draft stays minimal and within expected bounds.
 */
export function validateCitizenDraft(draft) {
  const errors = {};
  if (!draft || typeof draft !== 'object') {
    return { valid: false, errors: { form: 'Draft data is invalid.' } };
  }
  if (!FACILITY_CATEGORIES.includes(draft.facilityCategory)) {
    errors.facilityCategory = 'Select a station passenger facility category.';
  }
  if (!String(draft.stationName || '').trim() || String(draft.stationName || '').trim().length < 2) {
    errors.stationName = 'Enter the station name or public code (no personal address).';
  }
  if (!String(draft.issueSummary || '').trim() || String(draft.issueSummary || '').trim().length < 10) {
    errors.issueSummary = 'Describe the facility issue factually in at least 10 characters.';
  }
  if (draft.observedDate && !isValidIsoDate(draft.observedDate)) {
    errors.observedDate = 'Use a valid date (YYYY-MM-DD).';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}
