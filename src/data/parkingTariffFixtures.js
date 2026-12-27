/**
 * Edge-case fixtures for unit, integration, and regression testing of the
 * Municipal Parking Fee Dispute Assistant (#4318).
 *
 * Covers: missing fields, conflicting records, stale sources, invalid dates,
 * unsafe/invalid URLs, bad enumerations, duplicate IDs, and unavailable authorities.
 */

export const PARKING_FIXTURE_MISSING_FIELDS = Object.freeze({
  id: 'PRK-FIX-MISSING-001',
  schemaVersion: '1.0.0',
  recordVersion: 1,
  title: '',
  authorityLevel: 'municipal',
  issuingAuthority: '',
  jurisdiction: { scope: 'municipality', state: '', district: null, municipality: '' },
  category: 'tariff_schedule',
  verificationStatus: 'unverified',
  tariffDataStatus: 'missing',
  freshnessTier: 'dynamic_tariff',
  source: {
    title: '',
    issuingAuthority: '',
    jurisdiction: '',
    url: '',
    publicationDate: null,
    lastVerifiedDate: '',
  },
  tariffs: [],
  officialRequirements: [],
  explanatoryTips: [],
  maintainerNotes: [],
  grievanceDestinations: [],
});

export const PARKING_FIXTURE_INVALID_DATES_AND_URL = Object.freeze({
  id: 'PRK-FIX-BADDATE-001',
  schemaVersion: '1.0.0',
  recordVersion: 1,
  title: 'Invalid Date & Unsafe URL Fixture',
  authorityLevel: 'invalid_tier',
  issuingAuthority: 'Fixture Authority',
  jurisdiction: { scope: 'state', state: 'TestState', district: null, municipality: null },
  category: 'unknown_category',
  verificationStatus: 'verified',
  tariffDataStatus: 'published_base_rates',
  freshnessTier: 'dynamic_tariff',
  source: {
    title: 'Fixture Source',
    issuingAuthority: 'Fixture Authority',
    jurisdiction: 'TestState',
    url: ['java', 'script:alert(1)'].join(''),
    publicationDate: '2026-02-30',
    lastVerifiedDate: 'not-a-date',
  },
  tariffs: [{ vehicleType: 'four_wheeler', hourlyRateInr: -50, dailyCapInr: 100 }],
  officialRequirements: ['Check rate board.'],
  explanatoryTips: [],
  maintainerNotes: [],
  grievanceDestinations: [{ label: 'Bad Link', url: 'http://insecure.example.com', channelType: 'portal' }],
});

export const PARKING_FIXTURE_STALE_SOURCE = Object.freeze({
  id: 'PRK-FIX-STALE-001',
  schemaVersion: '1.0.0',
  recordVersion: 1,
  title: 'Stale Tariff Schedule Fixture',
  authorityLevel: 'municipal',
  issuingAuthority: 'Sample Municipal Body',
  jurisdiction: { scope: 'municipality', state: 'Delhi', district: 'Central', municipality: 'SampleULB' },
  category: 'tariff_schedule',
  verificationStatus: 'verified',
  tariffDataStatus: 'published_base_rates',
  freshnessTier: 'dynamic_tariff',
  freshnessIntervalDays: 30,
  source: {
    title: 'Old Parking Rate Circular',
    issuingAuthority: 'Sample Municipal Body',
    jurisdiction: 'SampleULB, Delhi',
    url: 'https://ndmc.gov.in',
    publicationDate: '2024-01-10',
    lastVerifiedDate: '2024-06-01',
  },
  tariffs: [{ vehicleType: 'four_wheeler', siteType: 'surface_off_street', hourlyRateInr: 20, dailyCapInr: 100 }],
  conflicts: [],
  officialRequirements: ['Verify live board before citing.'],
  explanatoryTips: ['Keep receipt copy.'],
  maintainerNotes: ['Needs re-verification.'],
  grievanceDestinations: [{ label: 'Portal', url: 'https://ndmc.gov.in', channelType: 'portal' }],
  keywords: ['stale', 'sample'],
});

export const PARKING_FIXTURE_CONFLICTING = Object.freeze({
  id: 'PRK-FIX-CONFLICT-001',
  schemaVersion: '1.0.0',
  recordVersion: 2,
  title: 'Conflicting Parking Order Fixture',
  authorityLevel: 'municipal',
  issuingAuthority: 'Sample Municipal Body',
  jurisdiction: { scope: 'municipality', state: 'Karnataka', district: 'Bengaluru Urban', municipality: 'SampleULB' },
  category: 'tariff_schedule',
  verificationStatus: 'conflicting',
  tariffDataStatus: 'published_base_rates',
  freshnessTier: 'dynamic_tariff',
  freshnessIntervalDays: 30,
  source: {
    title: 'Conflicting Circular A vs Circular B',
    issuingAuthority: 'Sample Municipal Body',
    jurisdiction: 'Bengaluru, Karnataka',
    url: 'https://nammabengaluru.org.in',
    publicationDate: '2026-10-01',
    lastVerifiedDate: '2026-12-20',
  },
  tariffs: [
    { vehicleType: 'four_wheeler', siteType: 'surface_off_street', hourlyRateInr: 20, dailyCapInr: 100 },
  ],
  conflicts: [
    { type: 'contradictory_circulars', note: 'Circular A lists ₹20/hr while Circular B lists ₹30/hr for the same zone.' },
  ],
  officialRequirements: ['Verify active tender order at the site office.'],
  explanatoryTips: [],
  maintainerNotes: ['Hold automated comparison until reconciled.'],
  grievanceDestinations: [],
  keywords: ['conflict', 'contradictory'],
});

export const PARKING_FIXTURE_UNAVAILABLE_AUTHORITY = Object.freeze({
  id: 'PRK-FIX-UNAVAIL-001',
  schemaVersion: '1.0.0',
  recordVersion: 1,
  title: 'Unavailable Authority Fixture',
  authorityLevel: 'municipal',
  issuingAuthority: 'Unlisted Small Town Council',
  jurisdiction: { scope: 'municipality', state: 'Assam', district: 'Sample District', municipality: 'Unlisted Town' },
  category: 'municipal_grievance',
  verificationStatus: 'unsupported',
  tariffDataStatus: 'missing',
  freshnessTier: 'municipal_circular',
  freshnessIntervalDays: 90,
  source: {
    title: 'Unlisted Municipal Office',
    issuingAuthority: 'Unlisted Small Town Council',
    jurisdiction: 'Unlisted Town, Assam',
    url: 'https://pgportal.gov.in',
    publicationDate: null,
    lastVerifiedDate: '2026-12-01',
  },
  tariffs: [],
  conflicts: [],
  officialRequirements: ['Contact the local municipal office directly; no verified online parking tariff URL is stored here.'],
  explanatoryTips: ['Ask for a written tariff schedule copy.'],
  maintainerNotes: ['No authoritative municipal URL verified yet.'],
  grievanceDestinations: [],
  keywords: ['unavailable', 'unlisted'],
});

export const PARKING_FIXTURE_DUPLICATE_BATCH = Object.freeze([
  { ...PARKING_FIXTURE_STALE_SOURCE, id: 'PRK-DEL-DUP-001', recordVersion: 1 },
  { ...PARKING_FIXTURE_STALE_SOURCE, id: 'PRK-DEL-DUP-001', recordVersion: 2 },
  { ...PARKING_FIXTURE_STALE_SOURCE, id: 'PRK-DEL-DUP-002', recordVersion: 1 },
]);

export const PARKING_FIXTURE_SUPERSEDED = Object.freeze({
  ...PARKING_FIXTURE_STALE_SOURCE,
  id: 'PRK-FIX-SUPERSEDED-001',
  recordVersion: 1,
  title: 'Superseded Tariff Circular Fixture',
  verificationStatus: 'superseded',
  supersededBy: 'PRK-DEL-NDMC-001',
  source: {
    ...PARKING_FIXTURE_STALE_SOURCE.source,
    effectiveDate: '2024-01-15',
    lastVerifiedDate: '2026-12-20',
  },
  sourceVersions: [
    {
      version: 1,
      effectiveDate: '2024-01-15',
      publicationDate: '2024-01-10',
      lastVerifiedDate: '2026-12-20',
      status: 'superseded',
      changeSummary: 'Marked superseded by fixture replacement record PRK-DEL-NDMC-001.',
      sourceUrl: 'https://ndmc.gov.in',
    },
  ],
  amendmentHistory: [
    {
      version: 1,
      date: '2026-12-20',
      type: 'superseded',
      summary: 'Older sample circular replaced; retained for historical audit only.',
      origin: 'maintainer_note',
    },
  ],
});

export const PARKING_FIXTURE_INCOMPLETE_RECORD = Object.freeze({
  id: 'PRK-FIX-INCOMPLETE-001',
  schemaVersion: '1.0.0',
  recordVersion: 1,
  title: 'Incomplete Schedule Fixture',
  authorityLevel: 'municipal',
  issuingAuthority: 'Sample Civic Authority',
  jurisdiction: { scope: 'municipality', state: 'Delhi', district: 'West', municipality: 'SampleWestULB' },
  category: 'tariff_schedule',
  verificationStatus: 'incomplete',
  tariffDataStatus: 'missing',
  freshnessTier: 'municipal_circular',
  freshnessIntervalDays: 90,
  source: {
    title: 'Partial Notice Without Effective Date or Fee Table',
    issuingAuthority: 'Sample Civic Authority',
    jurisdiction: 'SampleWestULB, Delhi',
    url: 'https://mcdonline.nic.in',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedDate: '2026-12-20',
  },
  tariffs: [],
  conflicts: [],
  officialRequirements: [],
  explanatoryTips: [],
  maintainerNotes: ['Missing effective date and fee slabs — flagged for review.'],
  grievanceDestinations: [],
});

export const PARKING_FIXTURE_UNAVAILABLE_RECORD = Object.freeze({
  ...PARKING_FIXTURE_UNAVAILABLE_AUTHORITY,
  id: 'PRK-FIX-UNAVAILABLE-002',
  verificationStatus: 'unavailable',
  title: 'Unavailable Official Portal Fixture',
});

export const PARKING_FIXTURE_SENSITIVE_TEXT =
  'Sample user note: phone 9876543210, email citizen@example.com, Aadhaar 2345 6789 0123, PAN ABCDE1234F, card 4111 2222 3333 4444, OTP: 654321, UPI PIN 1234, Flat 12B, car DL01AB1234.';

export const PARKING_FIXTURE_RECEIPT_DUPLICATES = Object.freeze([
  {
    id: 'chr-1',
    eventDate: '2026-12-20',
    eventType: 'receipt_recorded',
    amountInr: 80,
    lotLandmark: 'Outer Circle Block B',
    receiptRef: 'RCP-001',
    summary: 'Paid ₹80 for 2 hours parking.',
    origin: 'user_entered',
  },
  {
    eventDate: '2026-12-20',
    eventType: 'receipt_recorded',
    amountInr: 80,
    lotLandmark: 'outer circle block b',
    receiptRef: 'rcp-001',
    summary: 'Duplicate entry for same parking slip.',
    origin: 'user_entered',
  },
]);
