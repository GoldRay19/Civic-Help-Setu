/**
 * Deliberate edge-case fixtures for testing and QA of the PDS ePoS Transaction
 * Failure and Ration Denial Case Builder (#4307):
 *  - missing fields
 *  - conflicting records
 *  - stale sources
 *  - invalid & future dates
 *  - duplicate record IDs
 *  - unsafe URLs
 *  - unavailable authorities
 */

import { PDS_EPOS_SCHEMA_VERSION } from '../constants/pdsEposCase.js';

export const PDS_EPOS_EDGE_FIXTURES = Object.freeze({
  validMinimal: {
    id: 'PDS-TEST-VALID-001',
    schemaVersion: PDS_EPOS_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'Fixture Valid State PDS Portal',
    authorityLevel: 'state',
    category: 'state_grievance_portal',
    jurisdiction: {
      scope: 'state',
      state: 'Gujarat',
      district: null,
      municipality: null,
    },
    source: {
      title: 'Test State Food Portal',
      issuingAuthority: 'Test Food & Civil Supplies Dept',
      jurisdiction: 'Gujarat',
      url: 'https://nfsa.gov.in/',
      publicationDate: '2026-01-15',
      lastVerifiedDate: '2026-12-20',
    },
    verificationStatus: 'verified',
    freshnessTier: 'state_grievance_portal',
    supportedIssueTypes: ['biometric_auth_failure'],
    officialRequirement: 'State portal handles online ration card grievance intake.',
    explanatoryTip: 'Note the visit date without adding Aadhaar digits.',
    maintainerNote: 'Fixture for unit tests.',
    limitationNotice: 'External portal only.',
  },

  missingFields: {
    id: 'PDS-TEST-MISS-002',
    title: '',
    authorityLevel: 'state',
    // missing schemaVersion, recordVersion, category, jurisdiction, source, verificationStatus, freshnessTier
  },

  staleSource: {
    id: 'PDS-TEST-STALE-003',
    schemaVersion: PDS_EPOS_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'Stale ePoS Status Fixture',
    authorityLevel: 'state',
    category: 'epos_transaction_portal',
    jurisdiction: { scope: 'state', state: 'Rajasthan', district: null, municipality: null },
    source: {
      title: 'Old ePoS Notice',
      issuingAuthority: 'Test Dept',
      jurisdiction: 'Rajasthan',
      url: 'https://nfsa.gov.in/',
      publicationDate: null,
      lastVerifiedDate: '2025-01-01', // way beyond 30-day epos_portal_status tier
    },
    verificationStatus: 'verified',
    freshnessTier: 'epos_portal_status',
    supportedIssueTypes: ['epos_connectivity_outage'],
    officialRequirement: 'Historic ePoS gateway instruction.',
    explanatoryTip: 'Check live portal.',
    maintainerNote: 'Stale fixture.',
    limitationNotice: 'Outdated.',
  },

  invalidDate: {
    id: 'PDS-TEST-BADDATE-004',
    schemaVersion: PDS_EPOS_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'Invalid Calendar Date Fixture',
    authorityLevel: 'central',
    category: 'statutory_framework',
    jurisdiction: { scope: 'central', state: 'All-India / Central', district: null, municipality: null },
    source: {
      title: 'Impossible Date Source',
      issuingAuthority: 'Test Authority',
      jurisdiction: 'All India',
      url: 'https://nfsa.gov.in/',
      publicationDate: '2026-02-30',
      lastVerifiedDate: '2026-13-45',
    },
    verificationStatus: 'verified',
    freshnessTier: 'statutory_rules',
    supportedIssueTypes: ['quantity_shortfall_or_weighment'],
    officialRequirement: 'Bad date test.',
    explanatoryTip: 'Tip.',
    maintainerNote: 'Note.',
    limitationNotice: 'None.',
  },

  futureVerifiedDate: {
    id: 'PDS-TEST-FUTURE-005',
    schemaVersion: PDS_EPOS_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'Future Verified Date Fixture',
    authorityLevel: 'central',
    category: 'helpline_directory',
    jurisdiction: { scope: 'central', state: 'All-India / Central', district: null, municipality: null },
    source: {
      title: 'Future Date Helpline',
      issuingAuthority: 'Test Authority',
      jurisdiction: 'All India',
      url: 'https://nfsa.gov.in/',
      publicationDate: null,
      lastVerifiedDate: '2099-01-01',
    },
    verificationStatus: 'verified',
    freshnessTier: 'helpline_directory',
    supportedIssueTypes: ['biometric_auth_failure'],
    officialRequirement: 'Future verification test.',
    explanatoryTip: 'Tip.',
    maintainerNote: 'Note.',
    limitationNotice: 'None.',
  },

  unsafeUrl: {
    id: 'PDS-TEST-URL-006',
    schemaVersion: PDS_EPOS_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'Unsafe URL Fixture',
    authorityLevel: 'central',
    category: 'state_grievance_portal',
    jurisdiction: { scope: 'central', state: 'All-India / Central', district: null, municipality: null },
    source: {
      title: 'Bad Scheme',
      issuingAuthority: 'Test Authority',
      jurisdiction: 'All India',
      url: ['java', 'script:alert(1)'].join(''),
      publicationDate: null,
      lastVerifiedDate: '2026-12-25',
    },
    verificationStatus: 'verified',
    freshnessTier: 'state_grievance_portal',
    supportedIssueTypes: [],
    officialRequirement: 'Unsafe URL test.',
    explanatoryTip: 'Tip.',
    maintainerNote: 'Note.',
    limitationNotice: 'None.',
  },

  conflictingRecord: {
    id: 'PDS-TEST-CONF-007',
    schemaVersion: PDS_EPOS_SCHEMA_VERSION,
    recordVersion: 2,
    title: 'Conflicting State Helpline Fixture',
    authorityLevel: 'state',
    category: 'helpline_directory',
    jurisdiction: { scope: 'state', state: 'Kerala', district: null, municipality: null },
    source: {
      title: 'Conflicting Helpline Circular',
      issuingAuthority: 'Test Authority',
      jurisdiction: 'Kerala',
      url: 'https://nfsa.gov.in/portal/toll_free_no.aspx',
      publicationDate: null,
      lastVerifiedDate: '2026-12-20',
    },
    verificationStatus: 'conflicting',
    freshnessTier: 'helpline_directory',
    supportedIssueTypes: ['biometric_auth_failure'],
    officialRequirement: 'Two notices list different toll-free routing numbers.',
    explanatoryTip: 'Verify on the official state portal.',
    maintainerNote: 'Do not present as single current fact until reconciled.',
    limitationNotice: 'Conflict unresolved.',
  },

  unavailableAuthorityState: 'Lakshadweep',

  duplicateBatch: [
    {
      id: 'PDS-TEST-DUP-008',
      schemaVersion: PDS_EPOS_SCHEMA_VERSION,
      recordVersion: 1,
      title: 'First Record',
      authorityLevel: 'state',
      category: 'state_grievance_portal',
      jurisdiction: { scope: 'state', state: 'Assam', district: null, municipality: null },
      source: {
        title: 'First Source',
        issuingAuthority: 'Assam Food Dept',
        jurisdiction: 'Assam',
        url: 'https://nfsa.gov.in/',
        publicationDate: null,
        lastVerifiedDate: '2026-12-20',
      },
      verificationStatus: 'verified',
      freshnessTier: 'state_grievance_portal',
      supportedIssueTypes: ['biometric_auth_failure'],
      officialRequirement: 'First requirement.',
      explanatoryTip: 'Tip.',
      maintainerNote: 'Note.',
      limitationNotice: 'None.',
    },
    {
      id: 'PDS-TEST-DUP-008',
      schemaVersion: PDS_EPOS_SCHEMA_VERSION,
      recordVersion: 2,
      title: 'Duplicate Record ID',
      authorityLevel: 'state',
      category: 'state_grievance_portal',
      jurisdiction: { scope: 'state', state: 'Assam', district: null, municipality: null },
      source: {
        title: 'Second Source',
        issuingAuthority: 'Assam Food Dept',
        jurisdiction: 'Assam',
        url: 'https://nfsa.gov.in/',
        publicationDate: null,
        lastVerifiedDate: '2026-12-21',
      },
      verificationStatus: 'verified',
      freshnessTier: 'state_grievance_portal',
      supportedIssueTypes: ['biometric_auth_failure'],
      officialRequirement: 'Should be rejected as duplicate.',
      explanatoryTip: 'Tip.',
      maintainerNote: 'Note.',
      limitationNotice: 'None.',
    },
  ],

  piiContaminatedText:
    'Caller Ramesh 9876543210 Aadhaar 1234 5678 9012 OTP 445566 email test@example.com PAN ABCDE1234F account 12345678901234',
});
