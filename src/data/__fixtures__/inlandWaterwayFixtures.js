/**
 * @file inlandWaterwayFixtures.js
 * @description Synthetic test fixtures for Inland Waterway Terminal Facility and
 * Cargo Service Notice Directory (#6225). Never contains real citizen records or
 * restricted navigation/security data.
 */

export const SYNTHETIC_TERMINAL_MULTI_AGENCY = Object.freeze({
  id: 'trm-test-multi-agency',
  name: 'Synthetic Twin-Agency River Terminal',
  code: 'TEST-NWX-01',
  waterway: 'NW-1 (Ganga-Bhagirathi-Hooghly)',
  waterwayCode: 'NW-1',
  jurisdiction: 'West Bengal',
  district: 'Hooghly',
  primaryAuthority: 'Inland Waterways Authority of India (IWAI)',
  operatingAuthorities: [
    {
      name: 'Inland Waterways Authority of India (IWAI)',
      level: 'central',
      role: 'Cargo jetty & fairway notices',
      officialUrl: 'https://iwai.nic.in/',
    },
    {
      name: 'Transport Department, Government of West Bengal',
      level: 'state',
      role: 'Passenger ferry boarding ghat',
      officialUrl: 'https://transport.wb.gov.in/',
    },
  ],
  isMultiAgency: true,
  facilityType: 'mixed_separated',
  serviceModes: ['cargo', 'passenger'],
  passengerServices: {
    available: true,
    label: 'State passenger ferry boarding',
    scheduleSummary: 'Synthetic passenger timetable summary.',
    accessibilityNote: 'Check locally.',
    sourceId: 'src-wb-transport',
  },
  cargoFacilities: {
    officiallyListed: true,
    cargoCategories: ['break_bulk', 'agri_produce'],
    handlingServices: ['Barge transfer (synthetic)'],
    listedSourceId: 'src-iwai-portal',
    verificationNote: 'Officially listed synthetic fixture.',
  },
  publishedSchedule: {
    summary: 'Synthetic seasonal schedule fixture.',
    standardHours: 'Check official notice.',
    seasonalSchedules: [
      {
        id: 'sch-syn-monsoon',
        season: 'monsoon',
        label: 'Monsoon Reduced Window',
        effectiveFrom: '2026-06-15',
        effectiveTo: '2026-10-15',
        summary: 'Monsoon restriction window.',
        sourceId: 'src-wb-transport',
        status: 'active',
      },
      {
        id: 'sch-syn-dry',
        season: 'dry_lean',
        label: 'Dry-Lean Season Window',
        effectiveFrom: '2026-11-01',
        effectiveTo: '2027-03-31',
        summary: 'Dry-lean draft check window.',
        sourceId: 'src-iwai-portal',
        status: 'active',
      },
    ],
  },
  contact: {
    officeName: 'Synthetic Terminal Desk',
    officialPortalUrl: 'https://iwai.nic.in/',
    phone: null,
    email: null,
    addressNote: 'Hooghly test corridor.',
    missingContactNotice: 'No direct phone stored.',
  },
  tariffSchedule: {
    status: 'published_official',
    title: 'Synthetic Tariff Link',
    officialUrl: 'https://iwai.nic.in/',
    effectiveDate: '2026-04-01',
    summary: 'Verify on official portal.',
  },
  sourceId: 'src-iwai-portal',
  publicationDate: '2026-03-15',
  effectiveDate: '2026-04-01',
  lastVerifiedDate: '2026-12-20',
  reviewIntervalDays: 60,
  hasConflict: false,
  conflictDetails: null,
  missingFields: [],
  restrictedDetailsExcluded: true,
});

export const SYNTHETIC_CONFLICTING_TERMINAL = Object.freeze({
  ...SYNTHETIC_TERMINAL_MULTI_AGENCY,
  id: 'trm-test-conflict',
  name: 'Synthetic Conflict Terminal',
  hasConflict: true,
  conflictDetails: {
    summary: 'Two sources list different effective dates for winter shift hours.',
    flaggedDate: '2026-12-21',
    status: 'open_editorial_review',
    conflictingSources: ['src-iwai-portal', 'src-wb-transport'],
  },
});

export const SYNTHETIC_RESTRICTED_TEXT_PAYLOAD =
  'Vessel schedule overlaps naval exclusion zone and classified bathymetry chart near patrol timing 03:00.';

export const SYNTHETIC_PII_PAYLOAD =
  'Contact Ravi at 9876543210 or ravi.example@test.org with Aadhaar 2345 6789 0123 and PAN ABCDE1234F.';

export const SYNTHETIC_AMENDED_NOTICE_CHAIN = Object.freeze([
  {
    id: 'ntc-syn-v1',
    terminalId: 'trm-test-multi-agency',
    waterwayCode: 'NW-1',
    jurisdiction: 'West Bengal',
    district: 'Hooghly',
    type: 'dredging_advisory',
    severity: 'advisory',
    status: 'superseded',
    title: 'Synthetic Dredging Advisory v1',
    summary: 'Original synthetic dredging notice.',
    publicationDate: '2026-11-01',
    effectiveFrom: '2026-11-05',
    effectiveTo: '2026-11-30',
    lastVerifiedDate: '2026-11-15',
    sourceId: 'src-iwai-portal',
    officialSourceUrl: 'https://iwai.nic.in/',
    supersedesNoticeId: null,
    supersededByNoticeId: 'ntc-syn-v2',
    updatesTimeline: [
      { date: '2026-11-01', action: 'published', summary: 'Initial notice.', sourceUrl: 'https://iwai.nic.in/' },
      { date: '2026-11-15', action: 'superseded', summary: 'Replaced by v2.', sourceUrl: 'https://iwai.nic.in/' },
    ],
  },
  {
    id: 'ntc-syn-v2',
    terminalId: 'trm-test-multi-agency',
    waterwayCode: 'NW-1',
    jurisdiction: 'West Bengal',
    district: 'Hooghly',
    type: 'dredging_advisory',
    severity: 'warning',
    status: 'amended',
    title: 'Synthetic Dredging Advisory v2',
    summary: 'Amended synthetic dredging notice extending end date.',
    publicationDate: '2026-11-15',
    effectiveFrom: '2026-11-16',
    effectiveTo: '2026-12-31',
    lastVerifiedDate: '2026-12-10',
    sourceId: 'src-iwai-portal',
    officialSourceUrl: 'https://iwai.nic.in/',
    supersedesNoticeId: 'ntc-syn-v1',
    supersededByNoticeId: null,
    updatesTimeline: [
      { date: '2026-11-15', action: 'published', summary: 'Issued replacing v1.', sourceUrl: 'https://iwai.nic.in/' },
      { date: '2026-12-10', action: 'amended', summary: 'Clarified effective window.', sourceUrl: 'https://iwai.nic.in/' },
    ],
  },
]);
