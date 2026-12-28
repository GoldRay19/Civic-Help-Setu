/**
 * Deterministic test fixtures covering missing fields, conflicting duplicates,
 * active conflicting status, stale sources, invalid calendar dates,
 * future verification dates, unsafe URLs, and unavailable authorities (#4301).
 */

import { HOSPITAL_QUEUE_SCHEMA_VERSION } from '../constants/hospitalQueueNavigator.js';

export const VALID_SYNTHETIC_HOSPITAL_RECORD = {
  id: 'HQN-MH-TEST-901',
  schemaVersion: HOSPITAL_QUEUE_SCHEMA_VERSION,
  recordVersion: 1,
  title: 'Synthetic Verified Municipal Hospital OPD Channel Reference',
  authorityLevel: 'municipal',
  category: 'appointment_channel',
  jurisdiction: {
    scope: 'municipal',
    state: 'Maharashtra',
    district: 'Mumbai',
    municipality: 'Brihanmumbai Municipal Corporation',
  },
  source: {
    title: 'Synthetic Municipal Hospital Portal Reference',
    issuingAuthority: 'Brihanmumbai Municipal Corporation (BMC)',
    jurisdiction: 'Mumbai · Municipal',
    url: 'https://portal.mcgm.gov.in/',
    publicationDate: '2025-02-10',
    effectiveDate: '2025-02-10',
    lastVerifiedDate: '2026-12-20',
  },
  verificationStatus: 'verified',
  freshnessTier: 'appointment_channel_helpline',
  supportedIssueCategories: ['appointment_booking_barrier', 'token_cutoff_or_queue_opacity'],
  officialRequirement: 'Official registration counter hours and token rules are published at the hospital helpdesk.',
  explanatoryTip: 'Confirm whether ORS pre-booking applies to the chosen specialty before travelling.',
  communityObservationBoundary: 'Observations here do not reflect live OPD queue length.',
  maintainerNote: 'Synthetic unit-test fixture only.',
  limitationNotice: 'Does not guarantee slot availability.',
};

export const FIXTURE_MISSING_FIELDS = {
  id: 'HQN-TN-MISS-902',
  schemaVersion: HOSPITAL_QUEUE_SCHEMA_VERSION,
  recordVersion: 1,
  title: '',
  authorityLevel: 'municipal',
  category: 'appointment_channel',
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
  freshnessTier: 'appointment_channel_helpline',
};

export const FIXTURE_CONFLICTING_PAIR = [
  {
    ...VALID_SYNTHETIC_HOSPITAL_RECORD,
    id: 'HQN-MH-CONF-903',
    title: 'Conflicting OPD Token Cutoff Guidance Revision A',
    officialRequirement: 'Walk-in token counter listed at Gate 1.',
  },
  {
    ...VALID_SYNTHETIC_HOSPITAL_RECORD,
    id: 'HQN-MH-CONF-903',
    title: 'Conflicting OPD Token Cutoff Guidance Revision B (Duplicate ID Conflict)',
    officialRequirement: 'Walk-in token counter listed at Gate 3.',
  },
];

export const FIXTURE_ACTIVE_CONFLICTING_STATUS = {
  ...VALID_SYNTHETIC_HOSPITAL_RECORD,
  id: 'HQN-MH-CONF-904',
  verificationStatus: 'conflicting',
  title: 'Conflicting Hospital OPD Circular Flagged for Maintainer Resolution',
};

export const FIXTURE_STALE_SOURCE = {
  ...VALID_SYNTHETIC_HOSPITAL_RECORD,
  id: 'HQN-MH-STALE-905',
  freshnessTier: 'opd_schedule_token_notice', // 14-day review interval
  source: {
    ...VALID_SYNTHETIC_HOSPITAL_RECORD.source,
    lastVerifiedDate: '2026-08-01',
  },
};

export const FIXTURE_INVALID_CALENDAR_DATE = {
  ...VALID_SYNTHETIC_HOSPITAL_RECORD,
  id: 'HQN-MH-DATE-906',
  source: {
    ...VALID_SYNTHETIC_HOSPITAL_RECORD.source,
    publicationDate: '2026-02-29', // 2026 is not a leap year
  },
};

export const FIXTURE_FUTURE_VERIFIED_DATE = {
  ...VALID_SYNTHETIC_HOSPITAL_RECORD,
  id: 'HQN-MH-FUT-907',
  source: {
    ...VALID_SYNTHETIC_HOSPITAL_RECORD.source,
    lastVerifiedDate: '2027-06-01',
  },
};

export const FIXTURE_UNSAFE_URL = {
  ...VALID_SYNTHETIC_HOSPITAL_RECORD,
  id: 'HQN-MH-URL-908',
  source: {
    ...VALID_SYNTHETIC_HOSPITAL_RECORD.source,
    url: 'http://user:pass@example.com/hospital-opd',
  },
};

export const FIXTURE_UNAVAILABLE_AUTHORITY = {
  ...VALID_SYNTHETIC_HOSPITAL_RECORD,
  id: 'HQN-XX-UNAV-909',
  authorityLevel: 'district',
  category: 'district_coordination',
  jurisdiction: {
    scope: 'district',
    state: 'Unlisted State',
    district: 'Unlisted District',
    municipality: null,
  },
  source: {
    title: 'Unavailable District Hospital Directory',
    issuingAuthority: 'District CMO / Civil Surgeon (Unavailable)',
    jurisdiction: 'Unlisted District',
    url: null,
    publicationDate: null,
    lastVerifiedDate: '2026-12-20',
  },
  verificationStatus: 'missing',
};
