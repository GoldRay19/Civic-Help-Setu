/**
 * @file consumerFacilitationFixtures.js
 * @description 100% synthetic, PII-free fixtures for unit and integration testing of
 * District Consumer Facilitation Centre Service Coverage and Appointment Directory (#6133).
 *
 * Notice: Any strings matching PII/secret formats are strictly synthetic test sentinels
 * crafted to verify blocking and redaction logic (never real user data or credentials).
 */

export const SYNTHETIC_VALID_SOURCE = Object.freeze({
  id: 'src-test-valid-district',
  title: 'Synthetic District Facilitation Notice (Test Fixture)',
  issuingAuthority: 'District Consumer Disputes Redressal Commission (Synthetic Test)',
  authorityLevel: 'district',
  jurisdiction: 'Test District, Test State',
  sourceUrl: 'https://e-jagriti.gov.in/',
  publicationDate: '2026-10-01',
  effectiveDate: '2026-10-15',
  lastVerifiedAt: '2026-12-20',
  reviewIntervalDays: 90,
  verificationStatus: 'verified',
  availabilityStatus: 'available',
  contentScope: 'verified_source',
  version: 'v1.0',
  supersededBy: null,
  hasConflict: false,
  conflictNote: '',
  missingFields: [],
  reviewerNotes: 'Synthetic verified source fixture.',
  amendmentHistory: [],
});

export const SYNTHETIC_INVALID_SOURCE = Object.freeze({
  id: 'src-test-invalid',
  title: 'Invalid Test Source',
  issuingAuthority: 'Unknown Blog',
  authorityLevel: 'district',
  jurisdiction: 'Test District',
  sourceUrl: 'javascript:alert(1)',
  publicationDate: '2026-12-25',
  effectiveDate: '2026-12-01',
  lastVerifiedAt: '2026-11-01',
  reviewIntervalDays: -10,
  verificationStatus: 'verified',
  availabilityStatus: 'available',
  contentScope: 'verified_source',
  version: 'v1.0',
  hasConflict: false,
  missingFields: [],
});

export const SYNTHETIC_INCOMPLETE_SOURCE = Object.freeze({
  id: 'src-test-incomplete',
  title: 'Incomplete District Notice Fixture',
  issuingAuthority: 'Test Commission',
  authorityLevel: 'state',
  jurisdiction: 'Test State',
  sourceUrl: '',
  publicationDate: null,
  effectiveDate: null,
  lastVerifiedAt: null,
  reviewIntervalDays: 90,
  verificationStatus: 'awaiting_verification',
  availabilityStatus: 'limited',
  contentScope: 'general_guidance',
  version: 'v0.1',
  hasConflict: false,
  missingFields: ['sourceUrl', 'publicationDate', 'effectiveDate', 'lastVerifiedAt'],
});

export const SYNTHETIC_STALE_SOURCE = Object.freeze({
  id: 'src-test-stale',
  title: 'Stale State Consumer Notice Fixture',
  issuingAuthority: 'State Consumer Affairs Department (Test)',
  authorityLevel: 'state',
  jurisdiction: 'Test State',
  sourceUrl: 'https://consumeraffairs.nic.in/',
  publicationDate: '2024-01-10',
  effectiveDate: '2024-02-01',
  lastVerifiedAt: '2025-01-01',
  reviewIntervalDays: 90,
  verificationStatus: 'verified',
  availabilityStatus: 'available',
  contentScope: 'verified_source',
  version: 'v1.0',
  supersededBy: null,
  hasConflict: false,
  missingFields: [],
});

export const SYNTHETIC_CONFLICTING_SOURCE = Object.freeze({
  id: 'src-test-conflict',
  title: 'Conflicting Portal Transition Fixture',
  issuingAuthority: 'Test State Commission',
  authorityLevel: 'state',
  jurisdiction: 'Test State',
  sourceUrl: 'https://edaakhil.nic.in/',
  publicationDate: '2025-02-01',
  effectiveDate: '2025-02-01',
  lastVerifiedAt: '2026-12-10',
  reviewIntervalDays: 90,
  verificationStatus: 'verified',
  availabilityStatus: 'limited',
  contentScope: 'verified_source',
  version: 'v1.0',
  supersededBy: 'src-test-valid-district',
  hasConflict: true,
  conflictNote: 'Two notices cite different filing portals for the same district.',
  missingFields: [],
});

export const SYNTHETIC_DUPLICATE_RECORDS = Object.freeze([
  {
    id: 'dup-1',
    title: 'e-Jagriti Online Consumer Commission Portal',
    issuingAuthority: 'Department of Consumer Affairs / NIC',
    authorityLevel: 'national',
    jurisdiction: 'All India',
    sourceUrl: 'https://e-jagriti.gov.in/',
  },
  {
    id: 'dup-2',
    title: 'e-Jagriti Online Consumer Commission Portal (Copy)',
    issuingAuthority: 'Department of Consumer Affairs / NIC',
    authorityLevel: 'national',
    jurisdiction: 'All India',
    sourceUrl: 'https://e-jagriti.gov.in',
  },
  {
    id: 'dup-3',
    title: 'District Legal Aid Facilitation Info',
    issuingAuthority: 'National Legal Services Authority',
    authorityLevel: 'agency',
    jurisdiction: 'All India',
    sourceUrl: 'https://nalsa.gov.in/',
  },
]);

export const SYNTHETIC_PII_SENTINELS = Object.freeze({
  aadhaarText: 'Test sentinel id 1234 5678 9012 for negative validation',
  panText: 'Test sentinel code ABCDE1234F in note',
  phoneText: 'Call +91 9876543210 for callback test',
  emailText: 'Write to synthetic.user@example.invalid',
  otpText: 'OTP: 482910',
  passwordText: 'password=SyntheticTestValue!',
  bankText: 'Account 1234567890123456 IFSC ABCD0123456',
});

export const SYNTHETIC_ACTORS = Object.freeze({
  anonymous: null,
  citizen: { id: 'syn-citizen-1', role: 'citizen', username: 'Synthetic Resident' },
  reviewer: { id: 'syn-admin-1', role: 'admin', username: 'Synthetic Reviewer' },
});
