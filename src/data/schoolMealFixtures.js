/**
 * Edge-case test and QA fixtures for the School Midday Meal Quality and Delivery
 * Oversight Portal (#4289):
 *  - valid minimal record
 *  - missing fields
 *  - stale sources (exceeding volatility review window)
 *  - invalid calendar dates & date ordering
 *  - future last-verified date
 *  - unsafe / non-HTTPS URLs
 *  - identical duplicate vs conflicting duplicate IDs
 *  - unavailable / unlisted state or authority
 *  - PII / student-identity contaminated notes
 */

import { SCHOOL_MEAL_SCHEMA_VERSION } from '../constants/schoolMealOversight.js';

const VALID_MINIMAL_FIXTURE = Object.freeze({
  id: 'MDM-TEST-VALID-001',
  schemaVersion: SCHOOL_MEAL_SCHEMA_VERSION,
  recordVersion: 1,
  title: 'Fixture Valid State Education Portal',
  authorityLevel: 'state',
  category: 'state_grievance_portal',
  jurisdiction: {
    scope: 'state',
    state: 'Kerala',
    district: null,
    municipality: null,
  },
  source: {
    title: 'Fixture State Education Portal',
    issuingAuthority: 'Fixture Department of General Education',
    jurisdiction: 'Kerala',
    url: 'https://pmposhan.education.gov.in/',
    publicationDate: '2026-01-15',
    effectiveDate: null,
    lastVerifiedDate: '2026-12-20',
  },
  verificationStatus: 'verified',
  freshnessTier: 'state_grievance_portal',
  supportedIssueTypes: ['meal_not_served'],
  officialRequirement: 'State department portal indexes district PM POSHAN contacts.',
  explanatoryTip: 'Confirm block education office locally without adding student names.',
  maintainerNote: 'Fixture for unit tests.',
  limitationNotice: 'External portal only.',
});

export const SCHOOL_MEAL_EDGE_FIXTURES = Object.freeze({
  validMinimal: VALID_MINIMAL_FIXTURE,

  missingFields: {
    id: 'MDM-TEST-MISS-002',
    title: '',
    authorityLevel: 'state',
    // missing schemaVersion, recordVersion, category, jurisdiction, source, verificationStatus, freshnessTier
  },

  staleSource: {
    id: 'MDM-TEST-STALE-003',
    schemaVersion: SCHOOL_MEAL_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'Stale Helpline Directory Fixture',
    authorityLevel: 'state',
    category: 'helpline_directory',
    jurisdiction: { scope: 'state', state: 'Rajasthan', district: null, municipality: null },
    source: {
      title: 'Old Helpline Notice',
      issuingAuthority: 'Fixture State Education Cell',
      jurisdiction: 'Rajasthan',
      url: 'https://pmposhan.education.gov.in/',
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2025-01-01', // exceeds 30-day portal_helpline window
    },
    verificationStatus: 'verified',
    freshnessTier: 'portal_helpline',
    supportedIssueTypes: ['meal_not_served'],
    officialRequirement: 'Historic helpline notice.',
    explanatoryTip: 'Confirm live helpline on state portal.',
    maintainerNote: 'Stale fixture.',
    limitationNotice: 'Outdated.',
  },

  invalidDate: {
    id: 'MDM-TEST-BADDATE-004',
    schemaVersion: SCHOOL_MEAL_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'Invalid Calendar Date Fixture',
    authorityLevel: 'central',
    category: 'statutory_framework',
    jurisdiction: { scope: 'central', state: 'All-India / Central', district: null, municipality: null },
    source: {
      title: 'Impossible Date Source',
      issuingAuthority: 'Fixture Authority',
      jurisdiction: 'All India',
      url: 'https://pmposhan.education.gov.in/',
      publicationDate: '2026-02-30',
      effectiveDate: null,
      lastVerifiedDate: '2026-13-45',
    },
    verificationStatus: 'verified',
    freshnessTier: 'statutory_rules',
    supportedIssueTypes: ['meal_not_served'],
    officialRequirement: 'Invalid date test.',
    explanatoryTip: 'Tip.',
    maintainerNote: 'Note.',
    limitationNotice: 'None.',
  },

  futureVerifiedDate: {
    id: 'MDM-TEST-FUTURE-005',
    schemaVersion: SCHOOL_MEAL_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'Future Verified Date Fixture',
    authorityLevel: 'central',
    category: 'helpline_directory',
    jurisdiction: { scope: 'central', state: 'All-India / Central', district: null, municipality: null },
    source: {
      title: 'Future Date Helpline',
      issuingAuthority: 'Fixture Authority',
      jurisdiction: 'All India',
      url: 'https://pmposhan.education.gov.in/',
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2099-05-01',
    },
    verificationStatus: 'verified',
    freshnessTier: 'portal_helpline',
    supportedIssueTypes: ['follow_up_or_unresolved_reply'],
    officialRequirement: 'Future date test.',
    explanatoryTip: 'Tip.',
    maintainerNote: 'Note.',
    limitationNotice: 'None.',
  },

  unsafeUrl: {
    id: 'MDM-TEST-URL-006',
    schemaVersion: SCHOOL_MEAL_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'Unsafe URL Fixture',
    authorityLevel: 'state',
    category: 'state_grievance_portal',
    jurisdiction: { scope: 'state', state: 'Bihar', district: null, municipality: null },
    source: {
      title: 'Unsafe Protocol Source',
      issuingAuthority: 'Fixture Authority',
      jurisdiction: 'Bihar',
      url: ['java', 'script:alert(1)'].join(''),
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-20',
    },
    verificationStatus: 'verified',
    freshnessTier: 'state_grievance_portal',
    supportedIssueTypes: ['meal_not_served'],
    officialRequirement: 'Unsafe URL test.',
    explanatoryTip: 'Tip.',
    maintainerNote: 'Note.',
    limitationNotice: 'None.',
  },

  duplicateIdentical: { ...VALID_MINIMAL_FIXTURE },

  duplicateConflicting: {
    id: 'MDM-TEST-VALID-001',
    schemaVersion: SCHOOL_MEAL_SCHEMA_VERSION,
    recordVersion: 1,
    title: 'Conflicting Title For Same ID',
    authorityLevel: 'state',
    category: 'state_grievance_portal',
    jurisdiction: { scope: 'state', state: 'Kerala', district: null, municipality: null },
    source: {
      title: 'Different Portal Title',
      issuingAuthority: 'Fixture Department of General Education',
      jurisdiction: 'Kerala',
      url: 'https://pgportal.gov.in/',
      publicationDate: null,
      effectiveDate: null,
      lastVerifiedDate: '2026-12-20',
    },
    verificationStatus: 'verified',
    freshnessTier: 'state_grievance_portal',
    supportedIssueTypes: ['meal_not_served'],
    officialRequirement: 'Conflicting requirement text.',
    explanatoryTip: 'Tip.',
    maintainerNote: 'Conflicting duplicate fixture.',
    limitationNotice: 'External portal only.',
  },

  unavailableStateCase: {
    issueType: 'meal_not_served',
    state: 'Assam',
    schoolType: 'govt_school',
  },

  piiContaminatedNote:
    'Parent Aadhaar 5544 3322 1100 phone 9876543210 email test.parent@example.org reported meal shortage.',

  childHealthContaminatedNote:
    'Student Roll #14 Class 4-B had diarrhea and fever after school meal.',
});
