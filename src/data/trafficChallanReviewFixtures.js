/**
 * Deterministic test fixtures covering missing fields, conflicting duplicate IDs,
 * active conflicting records, stale sources, invalid calendar dates, future
 * verification timestamps, unsafe non-HTTPS URLs, and unavailable authorities (#4299).
 */

import { CHALLAN_SCHEMA_VERSION } from '../constants/trafficChallanReview.js';

export const VALID_SYNTHETIC_RECORD = {
  id: 'ECR-MH-TEST-901',
  schemaVersion: CHALLAN_SCHEMA_VERSION,
  recordVersion: 1,
  title: 'Synthetic Verified Traffic E-Challan Source',
  authorityLevel: 'state',
  category: 'grievance_redressal',
  jurisdiction: {
    scope: 'state',
    state: 'Maharashtra',
    district: null,
    municipality: null,
  },
  source: {
    title: 'Synthetic NextGen e-Challan Reference',
    issuingAuthority: 'MoRTH / Maharashtra Traffic Police',
    jurisdiction: 'Maharashtra · State',
    url: 'https://echallan.parivahan.nic.in/grievance',
    publicationDate: '2025-03-10',
    effectiveDate: '2025-03-10',
    lastVerifiedDate: '2026-12-20',
  },
  verificationStatus: 'verified',
  freshnessTier: 'grievance_channel',
  supportedIssueTypes: ['wrong_vehicle_or_cloned_plate', 'signage_or_location_context'],
  officialRequirement: 'Official procedure requires challan number and factual discrepancy details.',
  explanatoryTip: 'Confirm issuing authority before opening external portal.',
  maintainerNote: 'Synthetic test fixture only.',
  limitationNotice: 'Does not automatically cancel any challan.',
};

export const FIXTURE_MISSING_FIELDS = {
  id: 'ECR-TN-MISS-902',
  schemaVersion: CHALLAN_SCHEMA_VERSION,
  recordVersion: 1,
  title: '',
  authorityLevel: 'state',
  category: 'grievance_redressal',
  jurisdiction: { scope: 'state', state: 'Tamil Nadu' },
  source: {
    title: '',
    issuingAuthority: '',
    jurisdiction: 'Tamil Nadu',
    url: 'https://echallan.parivahan.nic.in/grievance',
    publicationDate: null,
    lastVerifiedDate: '2026-12-20',
  },
  verificationStatus: 'verified',
  freshnessTier: 'grievance_channel',
};

export const FIXTURE_CONFLICTING_PAIR = [
  {
    ...VALID_SYNTHETIC_RECORD,
    id: 'ECR-MH-CONF-903',
    title: 'Conflicting E-Challan Portal Notice A',
    officialRequirement: 'Portal channel A listed for Maharashtra grievance tickets.',
  },
  {
    ...VALID_SYNTHETIC_RECORD,
    id: 'ECR-MH-CONF-903',
    title: 'Conflicting E-Challan Portal Notice B (Duplicate ID Conflict)',
    officialRequirement: 'Portal channel B listed for Maharashtra grievance tickets.',
  },
];

export const FIXTURE_ACTIVE_CONFLICTING_STATUS = {
  ...VALID_SYNTHETIC_RECORD,
  id: 'ECR-MH-CONF-904',
  verificationStatus: 'conflicting',
  title: 'Conflicting Traffic Notice Boundary Flagged for Maintainer Review',
};

export const FIXTURE_STALE_SOURCE = {
  ...VALID_SYNTHETIC_RECORD,
  id: 'ECR-MH-STALE-905',
  freshnessTier: 'payment_portal', // 30-day review window
  source: {
    ...VALID_SYNTHETIC_RECORD.source,
    lastVerifiedDate: '2026-08-01',
  },
};

export const FIXTURE_INVALID_CALENDAR_DATE = {
  ...VALID_SYNTHETIC_RECORD,
  id: 'ECR-MH-DATE-906',
  source: {
    ...VALID_SYNTHETIC_RECORD.source,
    publicationDate: '2026-02-29', // 2026 is not a leap year
  },
};

export const FIXTURE_FUTURE_VERIFIED_DATE = {
  ...VALID_SYNTHETIC_RECORD,
  id: 'ECR-MH-FUT-907',
  source: {
    ...VALID_SYNTHETIC_RECORD.source,
    lastVerifiedDate: '2027-06-01',
  },
};

export const FIXTURE_UNSAFE_URL = {
  ...VALID_SYNTHETIC_RECORD,
  id: 'ECR-MH-URL-908',
  source: {
    ...VALID_SYNTHETIC_RECORD.source,
    url: 'http://user:pass@example.com/echallan',
  },
};

export const FIXTURE_UNAVAILABLE_AUTHORITY = {
  ...VALID_SYNTHETIC_RECORD,
  id: 'ECR-XX-UNAV-909',
  authorityLevel: 'district',
  category: 'district_court_lok_adalat',
  jurisdiction: {
    scope: 'district',
    state: 'Unlisted State',
    district: 'Unlisted District Court',
    municipality: null,
  },
  source: {
    title: 'Unavailable District Traffic Court Registry',
    issuingAuthority: 'District Traffic Magistrate (Unavailable)',
    jurisdiction: 'Unlisted District',
    url: null,
    publicationDate: null,
    lastVerifiedDate: '2026-12-20',
  },
  verificationStatus: 'missing',
};
