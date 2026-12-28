/**
 * Deterministic test fixtures covering missing fields, conflicting records,
 * stale sources, invalid calendar dates, future verification timestamps,
 * unsafe non-HTTPS / credential URLs, duplicate/conflicting IDs, and
 * unavailable jurisdictions for Issue #4300.
 */

import { SIGNAL_SAFETY_SCHEMA_VERSION } from '../constants/trafficSignalSafety.js';

export const VALID_SYNTHETIC_SIGNAL_RECORD = {
  id: 'TSJ-MH-TEST-901',
  schemaVersion: SIGNAL_SAFETY_SCHEMA_VERSION,
  recordVersion: 1,
  title: 'Synthetic Verified Municipal Traffic Signal Reference',
  authorityLevel: 'municipal',
  category: 'signal_fault_reporting',
  jurisdiction: {
    scope: 'municipal',
    state: 'Maharashtra',
    district: 'Mumbai',
    municipality: 'Brihanmumbai Municipal Corporation (BMC)',
  },
  source: {
    title: 'Synthetic Municipal Signal Reference',
    issuingAuthority: 'Brihanmumbai Municipal Corporation (BMC)',
    jurisdiction: 'Mumbai · Municipal',
    url: 'https://portal.mcgm.gov.in/',
    publicationDate: '2025-04-12',
    effectiveDate: '2025-04-12',
    lastVerifiedDate: '2026-12-20',
  },
  verificationStatus: 'verified',
  freshnessTier: 'grievance_helpline',
  supportedIncidentCategories: ['signal_blackout', 'unsafe_pedestrian_crossing'],
  officialRequirement: 'Report exact intersection names and signal fault category safely from the footpath.',
  explanatoryTip: 'Call 112 only for immediate life-safety hazards such as conflicting green phases.',
  communityObservationBoundary: 'User notes are unverified observations, not official dispatch records.',
  maintainerNote: 'Synthetic test fixture only.',
  limitationNotice: 'Does not constitute an official repair SLA or enforcement finding.',
};

export const FIXTURE_MISSING_FIELDS = {
  id: 'TSJ-TN-MISS-902',
  schemaVersion: SIGNAL_SAFETY_SCHEMA_VERSION,
  recordVersion: 1,
  title: '',
  authorityLevel: 'municipal',
  category: 'signal_fault_reporting',
  jurisdiction: { scope: 'municipal', state: 'Tamil Nadu' },
  source: {
    title: '',
    issuingAuthority: '',
    jurisdiction: 'Chennai',
    url: 'https://erp.chennaicorporation.gov.in/pgr/',
    publicationDate: null,
    lastVerifiedDate: '2026-12-20',
  },
  verificationStatus: 'verified',
  freshnessTier: 'grievance_helpline',
};

export const FIXTURE_CONFLICTING_PAIR = [
  {
    ...VALID_SYNTHETIC_SIGNAL_RECORD,
    id: 'TSJ-MH-CONF-903',
    title: 'Conflicting Junction Custodian Guidance Revision A',
    officialRequirement: 'Municipal traffic engineering maintains this junction controller.',
  },
  {
    ...VALID_SYNTHETIC_SIGNAL_RECORD,
    id: 'TSJ-MH-CONF-903',
    title: 'Conflicting Junction Custodian Guidance Revision B (Duplicate ID Conflict)',
    officialRequirement: 'State PWD corridor wing maintains this junction controller.',
  },
];

export const FIXTURE_ACTIVE_CONFLICTING_STATUS = {
  ...VALID_SYNTHETIC_SIGNAL_RECORD,
  id: 'TSJ-MH-CONF-904',
  verificationStatus: 'conflicting',
  title: 'Conflicting Signal Jurisdiction Circular Flagged for Maintainer Resolution',
};

export const FIXTURE_STALE_SOURCE = {
  ...VALID_SYNTHETIC_SIGNAL_RECORD,
  id: 'TSJ-MH-STALE-905',
  freshnessTier: 'repair_status_advisory', // 14-day review window
  source: {
    ...VALID_SYNTHETIC_SIGNAL_RECORD.source,
    lastVerifiedDate: '2026-11-01',
  },
};

export const FIXTURE_INVALID_CALENDAR_DATE = {
  ...VALID_SYNTHETIC_SIGNAL_RECORD,
  id: 'TSJ-MH-DATE-906',
  source: {
    ...VALID_SYNTHETIC_SIGNAL_RECORD.source,
    publicationDate: '2026-02-29', // 2026 is not a leap year
  },
};

export const FIXTURE_FUTURE_VERIFIED_DATE = {
  ...VALID_SYNTHETIC_SIGNAL_RECORD,
  id: 'TSJ-MH-FUT-907',
  source: {
    ...VALID_SYNTHETIC_SIGNAL_RECORD.source,
    lastVerifiedDate: '2027-07-01',
  },
};

export const FIXTURE_UNSAFE_URL = {
  ...VALID_SYNTHETIC_SIGNAL_RECORD,
  id: 'TSJ-MH-URL-908',
  source: {
    ...VALID_SYNTHETIC_SIGNAL_RECORD.source,
    url: 'http://user:pass@example.com/signal',
  },
};

export const FIXTURE_UNAVAILABLE_AUTHORITY = {
  ...VALID_SYNTHETIC_SIGNAL_RECORD,
  id: 'TSJ-XX-UNAV-909',
  authorityLevel: 'district',
  category: 'district_coordination',
  jurisdiction: {
    scope: 'district',
    state: 'Unlisted State',
    district: 'Unlisted District',
    municipality: null,
  },
  source: {
    title: 'Unavailable District Road Safety Desk',
    issuingAuthority: 'District Road Safety Committee (Unavailable)',
    jurisdiction: 'Unlisted District',
    url: null,
    publicationDate: null,
    lastVerifiedDate: '2026-12-20',
  },
  verificationStatus: 'missing',
};
