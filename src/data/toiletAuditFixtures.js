/**

 * Deterministic test fixtures covering missing fields, conflicting records,
 * stale sources, invalid calendar dates, future dates, publication-after-verify
 * dates, invalid URLs/jurisdictions, duplicate IDs, near-duplicates, unavailable
 * authorities, and prohibited PII payloads (#4317).

 * Test & edge-case fixtures for Public Toilet Availability, Accessibility
 * and Maintenance Audit Network (#4317).
 *
 * Covers:
 *  - missing fields
 *  - conflicting records
 *  - stale sources
 *  - invalid dates (non-calendar, future verified date, publication > verified)
 *  - unavailable authorities
 *  - duplicate import records (exact ID and near-duplicate facility)
 *  - PII-bearing payloads (rejected by zero-PII guard)

 */

import {
  AUTHORITY_LEVELS,
  FIELD_DATA_STATUS,
  FRESHNESS_TIERS,
  RECORD_TYPES,
  SEARCH_CATEGORIES,
  TOILET_AUDIT_SCHEMA_VERSION,
  VERIFICATION_STATUS,

} from '../constants/toiletAuditSchema.js';

} from '../constants/toiletAuditNetwork.js';


export const FIXTURE_VALID_RECORD = Object.freeze({
  id: 'PTA-KA-BBMP-901',
  schemaVersion: TOILET_AUDIT_SCHEMA_VERSION,
  recordVersion: 1,
  recordType: RECORD_TYPES.FACILITY_AUDIT,

  title: 'Indiranagar 100 Feet Road Municipal Public Toilet Fixture',
  plainLanguageTitle: 'Public toilet block in Indiranagar (Bengaluru)',

  title: 'Indiranagar 100 Feet Road Test Sanitation Block',
  plainLanguageTitle: 'Test public toilet block in Indiranagar (Bengaluru)',

  authorityLevel: AUTHORITY_LEVELS.MUNICIPAL,
  jurisdictionCode: 'IN-KA-BBMP',
  jurisdiction: {
    scope: 'municipal',
    state: 'Karnataka',
    district: 'Bengaluru Urban',
    municipality: 'BBMP',
    ward: '112 - Indiranagar',
  },
  categories: [SEARCH_CATEGORIES.OPENING_STATUS, SEARCH_CATEGORIES.WATER],
  keywords: ['indiranagar', 'water', 'open'],
  source: {
    title: 'BBMP Sanitation Register Fixture',
    issuingAuthority: 'BBMP',
    jurisdiction: 'Bengaluru Urban',
    url: 'https://bbmp.gov.in/',
    publicationDate: '2026-10-01',
    lastVerifiedDate: '2026-12-15',
  },
  verificationStatus: VERIFICATION_STATUS.VERIFIED,
  freshnessTier: FRESHNESS_TIERS.MUNICIPAL_DIRECTORY,
  officialRequirements: ['Open daily during posted municipal hours.'],

  explanatoryTips: ['Record only observable facility facts.'],
  userObservations: [],
  maintainerNotes: ['Synthetic fixture for automated tests.'],
});

export const FIXTURE_MISSING_FIELDS = Object.freeze({

  explanatoryTips: ['Record only facility-level observations.'],
  userObservations: [],
  maintainerNotes: ['Synthetic unit test fixture.'],
});

export const FIXTURE_MISSING_FIELDS_RECORD = Object.freeze({

  id: 'PTA-KA-BBMP-902',
  schemaVersion: TOILET_AUDIT_SCHEMA_VERSION,
  recordVersion: 1,
  recordType: RECORD_TYPES.FACILITY_AUDIT,
  title: 'Incomplete Record Fixture',
  authorityLevel: AUTHORITY_LEVELS.MUNICIPAL,
  jurisdictionCode: 'IN-KA-BBMP',


  // jurisdiction missing

  categories: [],
  source: {
    title: '',
    issuingAuthority: 'BBMP',


    // url & lastVerifiedDate missing

  },
  verificationStatus: VERIFICATION_STATUS.UNVERIFIED,
  freshnessTier: FRESHNESS_TIERS.MUNICIPAL_DIRECTORY,
});

export const FIXTURE_CONFLICTING_RECORD = Object.freeze({
  ...FIXTURE_VALID_RECORD,
  id: 'PTA-KA-BBMP-903',
  title: 'Conflicting Municipal Portal Notice Fixture',
  verificationStatus: VERIFICATION_STATUS.CONFLICTING,
  conflictNote: 'Two official circulars list different opening hours (06:00 vs 07:00).',
  fieldStatuses: {
    opening_status: FIELD_DATA_STATUS.CONFLICTING,
  },
});

export const FIXTURE_STALE_RECORD = Object.freeze({
  ...FIXTURE_VALID_RECORD,
  id: 'PTA-MH-BMC-904',
  jurisdictionCode: 'IN-MH-BMC',
  jurisdiction: {
    scope: 'municipal',
    state: 'Maharashtra',
    district: 'Mumbai',
    municipality: 'BMC',
    ward: 'Ward A',
  },

  freshnessTier: FRESHNESS_TIERS.LIVE_STATUS,
  source: {
    title: 'Stale Status Update Fixture',

  freshnessTier: FRESHNESS_TIERS.LIVE_STATUS, // 7-day threshold
  source: {
    title: 'Old Municipal Status Update Fixture',

    issuingAuthority: 'BMC',
    jurisdiction: 'Mumbai',
    url: 'https://portal.mcgm.gov.in/',
    publicationDate: '2026-01-10',

    lastVerifiedDate: '2026-02-01',
  },
});

export const FIXTURE_INVALID_CALENDAR_DATE = Object.freeze({

    lastVerifiedDate: '2026-02-01', // > 7 days old relative to 2026-12-24
  },
});

export const FIXTURE_INVALID_CALENDAR_DATE_RECORD = Object.freeze({

  ...FIXTURE_VALID_RECORD,
  id: 'PTA-DL-NDMC-905',
  jurisdictionCode: 'IN-DL-NDMC',
  source: {
    ...FIXTURE_VALID_RECORD.source,

    publicationDate: '2026-02-30',
    lastVerifiedDate: '2026-13-45',
  },
});

export const FIXTURE_FUTURE_VERIFIED_DATE = Object.freeze({

    publicationDate: '2026-02-30', // Impossible date
    lastVerifiedDate: '2026-13-45', // Impossible date
  },
});

export const FIXTURE_FUTURE_VERIFIED_DATE_RECORD = Object.freeze({

  ...FIXTURE_VALID_RECORD,
  id: 'PTA-DL-NDMC-906',
  jurisdictionCode: 'IN-DL-NDMC',
  source: {
    ...FIXTURE_VALID_RECORD.source,
    publicationDate: '2026-10-01',
    lastVerifiedDate: '2099-01-01',
  },
});


export const FIXTURE_PUB_AFTER_VERIFIED = Object.freeze({

export const FIXTURE_PUB_AFTER_VERIFIED_RECORD = Object.freeze({

  ...FIXTURE_VALID_RECORD,
  id: 'PTA-DL-NDMC-907',
  jurisdictionCode: 'IN-DL-NDMC',
  source: {
    ...FIXTURE_VALID_RECORD.source,
    publicationDate: '2026-12-20',
    lastVerifiedDate: '2026-12-01',
  },
});


export const FIXTURE_INVALID_URL_AND_JURISDICTION = Object.freeze({
  ...FIXTURE_VALID_RECORD,
  id: 'PTA-XX-BAD-908',
  authorityLevel: 'unknown_council',

export const FIXTURE_INVALID_URL_AND_JURISDICTION_RECORD = Object.freeze({
  ...FIXTURE_VALID_RECORD,
  id: 'PTA-XX-BAD-908',
  authorityLevel: 'alien_council',

  jurisdictionCode: 'IN-UNKNOWN-99',
  source: {
    ...FIXTURE_VALID_RECORD.source,
    url: `${'java'}script:alert(1)`,
  },
});


export const FIXTURE_DUPLICATE_ID = Object.freeze({
  ...FIXTURE_VALID_RECORD,
  id: 'PTA-KA-BBMP-001',
  title: 'Duplicate ID Fixture',
});

export const FIXTURE_NEAR_DUPLICATE_FACILITY = Object.freeze({

export const FIXTURE_UNAVAILABLE_AUTHORITY_QUERY = Object.freeze({
  query: 'Shillong Ward 99 Public Toilet',
  state: 'Meghalaya',
  municipality: 'Shillong Municipal Board',
});

export const FIXTURE_DUPLICATE_ID_RECORD = Object.freeze({
  ...FIXTURE_VALID_RECORD,
  id: 'PTA-KA-BBMP-001', // collides with catalog record
  title: 'Duplicate ID Test Entry',
});

export const FIXTURE_NEAR_DUPLICATE_FACILITY_RECORD = Object.freeze({

  ...FIXTURE_VALID_RECORD,
  id: 'PTA-KA-BBMP-909',
  title: 'Koramangala 5th Block Community Sanitation Complex',
  jurisdiction: {
    scope: 'municipal',
    state: 'Karnataka',
    district: 'Bengaluru Urban',
    municipality: 'Bruhat Bengaluru Mahanagara Palike (BBMP)',
    ward: '150 - Bellandur',
  },
});


export const FIXTURE_UNAVAILABLE_AUTHORITY_QUERY = Object.freeze({
  query: 'Shillong Ward 99 Public Toilet',
  state: 'Meghalaya',
  municipality: 'Shillong Municipal Board',
});

export const FIXTURE_PII_PAYLOADS = Object.freeze([
  'Caretaker phone is 9876543210 near gate 2',
  'My Aadhaar number is 2345 6789 0123 for follow-up',

export const FIXTURE_PII_PAYLOADS = Object.freeze([
  'Caretaker Rajesh phone is 9876543210 near gate 2',
  'My Aadhaar number is 2345 6789 0123 for complaint follow-up',

  'PAN ABCDE1234F attached for verification',
  'Email me at citizen@example.com with updates',
  'Here is my OTP 482910 and password to log in',
]);
