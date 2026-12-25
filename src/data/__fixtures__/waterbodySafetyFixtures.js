/**
 * @file waterbodySafetyFixtures.js
 * @description Reusable test fixtures for Public Waterbody Recreation Safety
 * Notice and Seasonal Access Restriction Directory (#4903).
 */

export const VALID_OFFICIAL_NOTICE_SUBMISSION = Object.freeze({
  waterbodyId: 'wb-hussainsagar-hyd',
  authorityId: 'auth-tg-tourism-water',
  issuerName: 'Telangana Tourism Boating & Water Safety Unit',
  jurisdiction: 'Telangana',
  noticeType: 'warning',
  severity: 'restricted',
  title: 'Morning Fog Visibility Restriction for Pedal Boats',
  summary: 'Pedal and row boat departures paused before 08:30 until lake visibility exceeds 250 metres.',
  affectedActivities: ['boating_kayaking'],
  effectiveFrom: '2026-12-24',
  effectiveUntil: '2027-01-20',
  issuedAt: '2026-12-24',
  lastVerifiedAt: '2026-12-24',
  sourceTitle: 'TTDC Winter Fog Boating Bulletin #TTDC-2026-92',
  sourceRefNumber: 'TTDC-2026-92',
  sourceUrl: 'https://tourism.telangana.gov.in/',
  supersedesNoticeId: 'ntc-hyd-2026-09-reopen',
});

export const STALE_EXPIRED_NOTICE = Object.freeze({
  id: 'ntc-fixture-stale-expired',
  waterbodyId: 'wb-hussainsagar-hyd',
  authorityId: 'auth-hmda-lake',
  issuerName: 'HMDA Lake Protection & Conservation Cell',
  jurisdiction: 'Telangana',
  noticeType: 'advisory',
  severity: 'open',
  title: 'Expired October Rowing Regatta Advisory',
  summary: 'Historical regatta window whose effective period ended in October.',
  affectedActivities: ['water_sports'],
  effectiveFrom: '2026-10-01',
  effectiveUntil: '2026-10-20',
  issuedAt: '2026-10-01',
  lastVerifiedAt: '2026-10-15',
  stalenessWindowDays: 30,
  sourceTitle: 'HMDA Regatta Advisory #HMDA-REG-2026-1',
  sourceRefNumber: 'HMDA-REG-2026-1',
  sourceUrl: 'https://www.hmda.gov.in/',
  verificationStatus: 'verified',
});

export const VALID_COMMUNITY_OBSERVATION = Object.freeze({
  waterbodyId: 'wb-powai-lake-mum',
  category: 'signage_missing_or_damaged',
  coarseZone: 'Powai Lake Garden North Gate',
  observedDate: '2026-12-24',
  note: 'Crocodile warning signboard near the north pavilion rail is tilted and partially blocked by branches.',
  evidenceRef: 'Public Pavilion Fence Check',
});

export const SENSITIVE_COORDINATE_OBSERVATION = Object.freeze({
  waterbodyId: 'wb-sukhna-lake-chd',
  category: 'algae_or_contamination',
  coarseZone: 'Nesting island 30.7421, 76.8188',
  observedDate: '2026-12-24',
  note: 'Observed foam near bird nesting shoal at 30.7421, 76.8188.',
  evidenceRef: 'Field check',
});

export const PII_LEAK_OBSERVATION = Object.freeze({
  waterbodyId: 'wb-haridwar-ghat-uk',
  category: 'broken_railing_or_ramp',
  coarseZone: 'Main Ghat Steps',
  observedDate: '2026-12-24',
  note: 'Guard contact 9876543210 or aadhaar 2345 6789 0123 reported at gate.',
  evidenceRef: 'Note',
});

export const VALID_CITIZEN_WATCHLIST_DRAFT = Object.freeze({
  consentGranted: true,
  selectedWaterbodyId: 'wb-sukhna-lake-chd',
  selectedActivity: 'boating_kayaking',
  watchlistSiteIds: ['wb-sukhna-lake-chd', 'wb-tehri-koti-reservoir'],
  checkedItems: {
    'chk-activity-status': true,
    'chk-issuer-dates': true,
  },
  privateNote: 'Family visit planned Saturday morning; confirm CITCO pier lifejacket rule before leaving.',
});
