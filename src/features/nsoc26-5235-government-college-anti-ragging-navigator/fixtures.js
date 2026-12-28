/**
 * @file fixtures.js
 * @description Test and verification fixtures for Issue #5235 covering:
 *  - stale sources
 *  - conflicting sources
 *  - duplicate records
 *  - missing / incomplete fields
 *  - invalid / dangerous uploads
 *  - cross-jurisdiction routing cases
 */

export const FIXTURE_REFERENCE_DATE = '2026-12-28';

export const FIXTURE_STALE_SOURCE = {
  id: 'fixture-stale-college-notice',
  title: 'Stale State College Anti-Ragging Circular (2024)',
  summary: 'Older circular exceeding the 180-day freshness window.',
  jurisdiction: { tier: 'state', stateCode: 'UP', locality: 'Kanpur' },
  responsibleAuthority: 'State Collegiate Desk (Sample Fixture)',
  authorityType: 'state_higher_education',
  recordType: 'circular_amendment',
  contentLayer: 'official_verified',
  status: 'verified',
  contacts: { helpline: '1800-180-5522', email: null, portalLabel: 'Official Portal' },
  missingFields: [],
  sourceUrl: 'https://highereducation.up.gov.in/',
  sourceTitle: 'Sample 2024 Circular',
  publicationDate: '2024-07-01',
  lastVerifiedDate: '2025-01-15',
  version: 1,
  versionHistory: [{ version: 1, effectiveDate: '2024-07-01', status: 'verified', summary: 'Initial fixture' }],
  relationships: [],
  tags: ['stale', 'fixture'],
};

export const FIXTURE_CONFLICTING_SOURCES = [
  {
    id: 'fixture-conflict-state-5day',
    title: 'State Act Inquiry Window (5-Day Committee Inquiry)',
    summary: 'Asserts 5-day Principal inquiry timeline before forwarding.',
    jurisdiction: { tier: 'state', stateCode: 'MH', locality: 'Pune' },
    responsibleAuthority: 'DHE Maharashtra',
    authorityType: 'state_higher_education',
    recordType: 'statutory_regulation',
    contentLayer: 'official_verified',
    status: 'conflicting',
    conflictDetails: 'Differs from UGC 24-hour FIR threshold for cognizable offences.',
    sourceUrl: 'https://dhepune.gov.in/',
    publicationDate: '1999-05-15',
    lastVerifiedDate: '2026-12-15',
    version: 1,
    relationships: [],
    tags: ['conflict', 'maharashtra'],
  },
  {
    id: 'fixture-conflict-ugc-24h',
    title: 'UGC 24-Hour FIR Mandate (Regulation 7)',
    summary: 'Requires Head of Institution to file FIR within 24 hours of receipt.',
    jurisdiction: { tier: 'central', stateCode: 'IN', locality: 'All India' },
    responsibleAuthority: 'University Grants Commission (UGC)',
    authorityType: 'ugc_regulator',
    recordType: 'statutory_regulation',
    contentLayer: 'official_verified',
    status: 'conflicting',
    conflictDetails: 'Central UGC rule mandates 24-hour FIR; stricter timeline governs.',
    sourceUrl: 'https://www.ugc.gov.in/',
    publicationDate: '2009-07-04',
    lastVerifiedDate: '2026-12-20',
    version: 1,
    relationships: [],
    tags: ['conflict', 'ugc', '24 hour fir'],
  },
];

export const FIXTURE_DUPLICATE_RECORDS = [
  {
    id: 'fixture-dup-1',
    title: 'National Anti-Ragging Helpline',
    jurisdiction: { tier: 'central', stateCode: 'IN', locality: 'All India' },
    responsibleAuthority: 'University Grants Commission (UGC)',
    authorityType: 'ugc_regulator',
    recordType: 'reporting_channel',
    contentLayer: 'official_verified',
    status: 'verified',
    sourceUrl: 'https://www.antiragging.in/',
    publicationDate: '2009-07-04',
    lastVerifiedDate: '2026-12-20',
    version: 1,
    relationships: [],
  },
  {
    id: 'fixture-dup-2',
    title: 'National Anti-Ragging Helpline (Duplicate Entry)',
    jurisdiction: { tier: 'central', stateCode: 'IN', locality: 'All India' },
    responsibleAuthority: 'University Grants Commission (UGC)',
    authorityType: 'ugc_regulator',
    recordType: 'reporting_channel',
    contentLayer: 'official_verified',
    status: 'verified',
    sourceUrl: 'https://www.antiragging.in',
    publicationDate: '2009-07-04',
    lastVerifiedDate: '2026-12-20',
    version: 1,
    relationships: [],
  },
];

export const FIXTURE_MISSING_FIELDS_RECORD = {
  id: 'fixture-missing-fields',
  title: '',
  jurisdiction: { tier: 'institutional', stateCode: '', locality: '' },
  responsibleAuthority: '',
  authorityType: 'college_committee',
  recordType: 'institutional_contact',
  contentLayer: 'official_verified',
  status: 'verified',
  sourceUrl: 'http://insecure.example.com/notice',
  publicationDate: '2026-02-30',
  lastVerifiedDate: 'invalid-date',
  relationships: [{ type: 'amends', targetId: 'fixture-missing-fields' }],
};

export const FIXTURE_CROSS_JURISDICTION_CASES = [
  {
    name: 'Central-funded autonomous college in Delhi with missing campus extension',
    stateCode: 'DL',
    tier: 'institutional',
    expectedFallbackIds: ['ugc-national-helpline-1800', 'dl-higher-education-state-desk'],
  },
  {
    name: 'State Government Arts College in Tamil Nadu with stale state circular',
    stateCode: 'TN',
    tier: 'state',
    expectedFallbackIds: ['ugc-national-helpline-1800', 'ugc-esamadhaan-escalation'],
  },
  {
    name: 'Government College in Maharashtra with State Act vs UGC 24h FIR conflict',
    stateCode: 'MH',
    tier: 'state',
    expectedFallbackIds: ['ugc-national-helpline-1800', 'mh-dhe-pune-colleges'],
  },
];

export const FIXTURE_INVALID_UPLOADS = [
  {
    name: 'payload.exe',
    bytes: new Uint8Array([0x4d, 0x5a, 0x90, 0x00, 0x03]),
    expectedCode: 'EXECUTABLE_REJECTED',
  },
  {
    name: 'fake-image.svg',
    bytes: new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'),
    expectedCode: 'EXECUTABLE_REJECTED',
  },
  {
    name: 'scripted.pdf',
    bytes: new TextEncoder().encode('%PDF-1.7\n1 0 obj\n<< /JS (app.alert(1)) >>\nendobj\n%%EOF'),
    expectedCode: 'UNSAFE_OR_INVALID_FILE',
  },
  {
    name: 'spoofed.png',
    bytes: new Uint8Array([0x7f, 0x45, 0x4c, 0x46, 0x02]),
    expectedCode: 'UNSUPPORTED_OR_EXECUTABLE_CONTENT',
  },
];
