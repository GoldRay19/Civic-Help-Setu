/**
 * Synthetic edge-case test fixtures for Issue #5233.
 * Covers stale sources, future/invalid dates, conflicting notices, duplicate
 * records, missing required fields, cross-jurisdiction authority mismatches,
 * collapsed family-benefit/account-closure workflows, invalid uploads, and
 * sensitive identifier inputs.
 */

import {
  RECORD_STATUSES,
  RECORD_TIERS,
  RECORD_TYPES,
  SCHEME_CONTROLS,
} from './catalog.js';

export const STALE_SOURCE_RECORD = {
  stableId: 'PFT-KA-KHAJANE-2025-901',
  version: 1,
  schemaVersion: 1,
  title: 'Stale State Treasury Circular Record',
  jurisdiction: 'KA',
  locality: 'Karnataka · Legacy Treasury Circular',
  authority: 'KA_TREASURY',
  schemeControl: SCHEME_CONTROLS.STATE_TREASURY,
  recordTier: RECORD_TIERS.OFFICIAL_PUBLIC,
  recordType: RECORD_TYPES.FAMILY_PENSION_PATHWAY,
  sourceTitle: 'Karnataka Archived Pension Circular',
  sourceUrl: 'https://ipgrs.karnataka.gov.in/',
  publicationDate: '2025-01-15',
  effectiveDate: '2025-01-15',
  lastVerifiedDate: '2025-02-01',
  status: RECORD_STATUSES.OFFICIAL_PUBLISHED,
  officialClaim: 'Historical circular requiring re-verification with District Treasury.',
  explanatoryGuidance: 'Verify current process before acting.',
  documentChecklist: ['Death certificate', 'Treasury PPO copy'],
  notificationSteps: ['Report pensioner death to bank and District Treasury.'],
  familyBenefitSteps: ['Submit family pension request to District Treasury.'],
  accountClosureSteps: ['Handle sole bank account closure separately after arrears.'],
  paymentFollowUpSteps: ['Verify lifetime arrears credit.'],
  relationships: { amendments: [], referrals: [], followUpActions: [], linkedDuplicates: [] },
  verifiedUpdates: [],
  communityObservations: [],
  history: [],
};

export const FUTURE_DATE_RECORD = {
  ...STALE_SOURCE_RECORD,
  stableId: 'PFT-IN-CPAO-2027-902',
  jurisdiction: 'IN',
  authority: 'IN_CPAO_DOPPW',
  schemeControl: SCHEME_CONTROLS.CENTRAL_CIVIL,
  sourceUrl: 'https://cpao.nic.in/',
  publicationDate: '2026-12-01',
  lastVerifiedDate: '2027-06-15',
};

export const INVALID_CALENDAR_DATE_RECORD = {
  ...STALE_SOURCE_RECORD,
  stableId: 'PFT-MH-TREASURY-2026-903',
  jurisdiction: 'MH',
  authority: 'MH_TREASURY',
  sourceUrl: 'https://aaplesarkar.mahaonline.gov.in/',
  publicationDate: '2026-02-30',
  lastVerifiedDate: '2026-02-30',
};

export const CONFLICTING_RECORDS = [
  {
    stableId: 'PFT-DL-TREASURY-2026-904',
    version: 1,
    schemaVersion: 1,
    title: 'Delhi Treasury Family Pension Notice (Conflicting Observation)',
    jurisdiction: 'DL',
    locality: 'Delhi (NCT) · District PAO',
    authority: 'DL_TREASURY',
    schemeControl: SCHEME_CONTROLS.STATE_TREASURY,
    recordTier: RECORD_TIERS.OFFICIAL_PUBLIC,
    recordType: RECORD_TYPES.AMENDMENT_NOTICE,
    sourceTitle: 'Delhi e-District & PAO Circular',
    sourceUrl: 'https://edistrict.delhigovt.nic.in/',
    publicationDate: '2026-11-01',
    effectiveDate: '2026-11-01',
    lastVerifiedDate: '2026-12-10',
    status: RECORD_STATUSES.CONFLICTING_NOTICE,
    officialClaim: 'PAO requires separate Form 14 submission when spouse is unlisted.',
    explanatoryGuidance: 'Check directly with PAO counter.',
    documentChecklist: ['Death certificate', 'PAO PPO record'],
    notificationSteps: ['Notify PAO and bank immediately.'],
    familyBenefitSteps: ['Submit Form 14 to parent PAO.'],
    accountClosureSteps: ['Close sole bank account separately under RBI rules.'],
    paymentFollowUpSteps: ['Verify arrears via PAO desk.'],
    relationships: { amendments: [], referrals: [], followUpActions: [], linkedDuplicates: [] },
    verifiedUpdates: [],
    communityObservations: [
      {
        id: 'OBS-CONF-1',
        observationTier: RECORD_TIERS.COMMUNITY_OBSERVATION,
        submissionKind: 'source_conflict',
        workflowStage: 'family_benefit',
        jurisdiction: 'DL',
        observedDate: '2026-12-20',
        summary: 'Local PAO desk instructed bank-level conversion instead of fresh Form 14; circular link contradicts counter notice.',
        moderationStatus: 'pending_review',
      },
    ],
    history: [],
  },
];

export const MISSING_FIELDS_RECORD = {
  stableId: 'PFT-TN-MISSING-905',
  version: 1,
  schemaVersion: 1,
  title: 'Incomplete State Notice',
  jurisdiction: 'TN',
  locality: '',
  authority: 'TN_TREASURY',
  schemeControl: SCHEME_CONTROLS.STATE_TREASURY,
  recordTier: RECORD_TIERS.OFFICIAL_PUBLIC,
  recordType: RECORD_TYPES.FAMILY_PENSION_PATHWAY,
  sourceTitle: '',
  sourceUrl: '',
  publicationDate: '2026-10-01',
  lastVerifiedDate: null,
  status: RECORD_STATUSES.CORRECTION_PENDING,
  officialClaim: '',
  documentChecklist: [],
  notificationSteps: [],
  familyBenefitSteps: [],
  accountClosureSteps: [],
  paymentFollowUpSteps: [],
  relationships: { amendments: [], referrals: [], followUpActions: [], linkedDuplicates: [] },
};

export const CROSS_JURISDICTION_MISMATCH_RECORD = {
  ...STALE_SOURCE_RECORD,
  stableId: 'PFT-MH-CROSS-906',
  jurisdiction: 'MH',
  authority: 'TN_TREASURY',
  sourceUrl: 'https://cmcell.tn.gov.in/',
  lastVerifiedDate: '2026-12-20',
};

export const COLLAPSED_CLOSURE_BENEFIT_RECORD = {
  ...STALE_SOURCE_RECORD,
  stableId: 'PFT-IN-COLLAPSED-907',
  jurisdiction: 'IN',
  authority: 'IN_CPAO_DOPPW',
  schemeControl: SCHEME_CONTROLS.CENTRAL_CIVIL,
  sourceUrl: 'https://cpao.nic.in/',
  lastVerifiedDate: '2026-12-20',
  familyBenefitSteps: ['Close the bank account first and apply for family pension together in one step.'],
  accountClosureSteps: [],
};

export const DUPLICATE_RECORDS = [
  {
    ...STALE_SOURCE_RECORD,
    stableId: 'PFT-IN-DUP-908',
    jurisdiction: 'IN',
    authority: 'IN_CPAO_DOPPW',
    schemeControl: SCHEME_CONTROLS.CENTRAL_CIVIL,
    sourceUrl: 'https://cpao.nic.in/',
    lastVerifiedDate: '2026-12-20',
  },
  {
    ...STALE_SOURCE_RECORD,
    stableId: 'PFT-IN-DUP-908',
    jurisdiction: 'IN',
    authority: 'IN_CPAO_DOPPW',
    schemeControl: SCHEME_CONTROLS.CENTRAL_CIVIL,
    sourceUrl: 'https://cpao.nic.in/',
    lastVerifiedDate: '2026-12-20',
  },
];

export const INVALID_UPLOAD_FIXTURES = {
  blockedSvg: {
    name: 'ppo-scan.svg',
    type: 'image/svg+xml',
    size: 512,
    bytes: new Uint8Array([0x3c, 0x73, 0x76, 0x67]),
  },
  magicMismatch: {
    name: 'death-cert.jpg',
    type: 'image/jpeg',
    size: 512,
    bytes: new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31]), // PDF magic bytes masquerading as JPEG
  },
  emptyFile: {
    name: 'empty.pdf',
    type: 'application/pdf',
    size: 0,
    bytes: new Uint8Array([]),
  },
  oversizedPdf: {
    name: 'huge-pension-book.pdf',
    type: 'application/pdf',
    size: 6 * 1024 * 1024,
    bytes: new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d]),
  },
  piiFilename: {
    name: 'aadhaar-1234-5678-9012-scan.pdf',
    type: 'application/pdf',
    size: 1024,
    bytes: new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d]),
  },
};

export const SENSITIVE_INPUT_FIXTURES = {
  aadhaar: 'Aadhaar number 1234 5678 9012',
  pan: 'PAN ABCDE1234F attached',
  ppo: 'PPO No MH/123456/2020',
  bankAccount: 'A/C 123456789012 IFSC SBIN0001234',
  phone: 'Call +91 9876543210 for update',
  email: 'family.member@example.org',
  otp: 'OTP 445566 and netbanking password',
};
