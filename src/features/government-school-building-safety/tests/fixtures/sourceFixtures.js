/**
 * @file sourceFixtures.js
 * @description Synthetic test fixtures covering normal, missing-field, conflicting,
 * stale, invalid/future-date, unavailable-authority, PII-violation, and unsafe-upload
 * cases for Government School Building Safety (#4290).
 */

import {
  SOURCE_TYPES,
  VERIFICATION_STATUSES,
  AUDIT_STATUSES,
} from '../../schemas/governmentSchoolBuildingSafetySchema.js';

export const VALID_OFFICIAL_SOURCE = {
  id: 'SRC-FIXTURE-RTE-2009',
  title: 'Right of Children to Free and Compulsory Education (RTE) Act, 2009',
  issuingAuthority: 'Ministry of Education, Government of India',
  authorityName: 'Ministry of Education, Government of India',
  jurisdictionLevel: 'central',
  jurisdiction: 'All India (Central Statutory Norms)',
  stateCode: 'ALL',
  categories: ['classrooms', 'sanitation', 'drinkingWater', 'ramps'],
  publicationDate: '2010-04-01',
  effectiveDate: '2010-04-01',
  reviewedAt: '2026-12-10',
  lastVerifiedDate: '2026-12-10',
  volatilityTier: 'statutory_norm',
  sourceType: SOURCE_TYPES.VERIFIED_OFFICIAL,
  verificationStatus: VERIFICATION_STATUSES.VERIFIED,
  availabilityState: 'available',
  official: true,
  url: 'https://www.education.gov.in/',
};

export const VALID_UNVERIFIED_SOURCE = {
  id: 'SRC-COMMUNITY-NOTE',
  title: 'Community School Safety Checklist Note',
  issuingAuthority: 'Unverified Community Note',
  authorityName: 'Unverified Community Note',
  jurisdictionLevel: 'institutional',
  jurisdiction: 'Unverified / No Official Jurisdiction',
  stateCode: 'ALL',
  categories: ['classrooms'],
  publicationDate: null,
  effectiveDate: '2026-08-01',
  reviewedAt: '2026-08-01',
  lastVerifiedDate: '2026-08-01',
  volatilityTier: 'safety_guideline',
  sourceType: SOURCE_TYPES.UNVERIFIED_COMMUNITY,
  verificationStatus: VERIFICATION_STATUSES.UNVERIFIED,
  availabilityState: 'partial',
  official: false,
  url: '',
};

export const SOURCE_MISSING_FIELDS = {
  id: 'SRC-MISSING-TITLE',
  authorityName: 'Unknown Authority',
  jurisdiction: 'Delhi (NCT)',
  effectiveDate: '2026-01-01',
  reviewedAt: '2026-12-01',
  sourceType: SOURCE_TYPES.VERIFIED_OFFICIAL,
  verificationStatus: VERIFICATION_STATUSES.VERIFIED,
  official: true,
  url: 'https://www.edudel.nic.in/',
};

export const SOURCE_INVALID_DATE = {
  id: 'SRC-BAD-DATE',
  title: 'Source with Impossible Calendar Date',
  authorityName: 'Test Education Dept',
  jurisdiction: 'State (Maharashtra)',
  effectiveDate: '2026-02-30',
  reviewedAt: '2026-12-01',
  sourceType: SOURCE_TYPES.VERIFIED_OFFICIAL,
  verificationStatus: VERIFICATION_STATUSES.VERIFIED,
  official: true,
  url: 'https://education.maharashtra.gov.in/',
};

export const SOURCE_FUTURE_VERIFIED_DATE = {
  id: 'SRC-FUTURE-DATE',
  title: 'Source Verified in Future',
  authorityName: 'Test Education Dept',
  jurisdiction: 'State (Delhi)',
  effectiveDate: '2026-04-01',
  reviewedAt: '2027-06-01',
  lastVerifiedDate: '2027-06-01',
  sourceType: SOURCE_TYPES.VERIFIED_OFFICIAL,
  verificationStatus: VERIFICATION_STATUSES.VERIFIED,
  official: true,
  url: 'https://www.edudel.nic.in/',
};

export const SOURCE_INVALID_URL = {
  id: 'SRC-BAD-URL',
  title: 'Source with Insecure HTTP URL',
  authorityName: 'Test Authority',
  jurisdiction: 'All India',
  effectiveDate: '2026-01-01',
  reviewedAt: '2026-12-01',
  sourceType: SOURCE_TYPES.VERIFIED_OFFICIAL,
  verificationStatus: VERIFICATION_STATUSES.VERIFIED,
  official: true,
  url: 'http://education.gov.in/',
};

export const SOURCE_CONFLICTING_RECORD = {
  id: 'SRC-CONFLICTING-01',
  title: 'Conflicting State Water Circular',
  issuingAuthority: 'State Education & PHED Cell',
  authorityName: 'State Education & PHED Cell',
  jurisdictionLevel: 'state',
  jurisdiction: 'Uttar Pradesh',
  stateCode: 'UP',
  categories: ['drinkingWater'],
  publicationDate: '2025-05-01',
  effectiveDate: '2025-05-01',
  reviewedAt: '2026-12-10',
  lastVerifiedDate: '2026-12-10',
  volatilityTier: 'inspection_circular',
  sourceType: SOURCE_TYPES.VERIFIED_OFFICIAL,
  verificationStatus: VERIFICATION_STATUSES.CONFLICTING,
  availabilityState: 'partial',
  official: true,
  url: 'https://jansunwai.up.nic.in/',
};

export const SOURCE_STALE_400_DAYS = {
  id: 'SRC-STALE-400',
  title: 'Stale Circular Checked Over 400 Days Ago',
  issuingAuthority: 'State Inspection Cell',
  authorityName: 'State Inspection Cell',
  jurisdictionLevel: 'state',
  jurisdiction: 'Delhi (NCT)',
  stateCode: 'DL',
  categories: ['fireExits'],
  publicationDate: '2025-01-01',
  effectiveDate: '2025-01-01',
  reviewedAt: '2025-01-01',
  lastVerifiedDate: '2025-01-01',
  volatilityTier: 'inspection_circular',
  sourceType: SOURCE_TYPES.VERIFIED_OFFICIAL,
  verificationStatus: VERIFICATION_STATUSES.VERIFIED,
  availabilityState: 'available',
  official: true,
  url: 'https://www.edudel.nic.in/',
};

export const SOURCE_UNAVAILABLE_AUTHORITY = {
  id: 'SRC-UNAVAILABLE-ULB',
  title: 'Unavailable Municipal Ward Contact Roster',
  issuingAuthority: 'Municipal Corporation School Board',
  authorityName: 'Municipal Corporation School Board',
  jurisdictionLevel: 'municipal',
  jurisdiction: 'Local Municipal School Wing',
  stateCode: 'OTHER',
  categories: ['sanitation'],
  publicationDate: null,
  effectiveDate: '2026-01-01',
  reviewedAt: '2026-12-20',
  lastVerifiedDate: '2026-12-20',
  volatilityTier: 'repair_contact_route',
  sourceType: SOURCE_TYPES.VERIFIED_OFFICIAL,
  verificationStatus: VERIFICATION_STATUSES.UNAVAILABLE,
  availabilityState: 'unavailable',
  official: true,
  url: '',
};

export const LEGACY_AUDIT_RECORD_V100 = {
  schemaVersion: '1.0.0',
  schoolId: 'UDISE-09150101101',
  schoolName: 'Govt Primary School Example',
  status: AUDIT_STATUSES.ACKNOWLEDGED,
  auditDate: '2026-12-15',
  inspectionDimensions: {
    classrooms: 70,
    sanitation: 45,
    drinkingWater: 50,
    electricalSafety: 40,
    fireExits: 35,
    ramps: 30,
    repairFollowUp: 60,
  },
  statusHistory: [
    { status: AUDIT_STATUSES.REPORTED, timestamp: '2026-12-10', actor: 'User', notes: 'Submitted to SMC' },
    { status: AUDIT_STATUSES.ACKNOWLEDGED, timestamp: '2026-12-15', actor: 'SMC', notes: 'Entered in register' },
  ],
};

export function createMinimalJpegWithExifGps() {
  // Valid JPEG containing APP1 Exif with GPS IFD tag (0x8825), SOF0, SOS, EOI
  const exifPayload = [
    0x45, 0x78, 0x69, 0x66, 0x00, 0x00, // Exif\0\0
    0x4d, 0x4d, 0x00, 0x2a, 0x00, 0x00, 0x00, 0x08, // TIFF MM
    0x00, 0x01, // 1 IFD entry
    0x88, 0x25, 0x00, 0x04, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x00, // GPS IFD tag
    0x00, 0x00, 0x00, 0x00,
  ];
  const app1Len = exifPayload.length + 2;
  return Uint8Array.from([
    0xff, 0xd8, // SOI
    0xff, 0xe1, (app1Len >> 8) & 0xff, app1Len & 0xff, ...exifPayload,
    0xff, 0xc0, 0x00, 0x0b, 0x08, 0x00, 0x01, 0x00, 0x01, 0x01, 0x01, 0x11, 0x00, // SOF0
    0xff, 0xda, 0x00, 0x08, 0x01, 0x01, 0x00, 0x00, 0x3f, 0x00, 0x7f, // SOS + minimal entropy
    0xff, 0xd9, // EOI
  ]);
}

export function createFakeExecutableBytes() {
  return Uint8Array.from([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00]); // MZ header
}
