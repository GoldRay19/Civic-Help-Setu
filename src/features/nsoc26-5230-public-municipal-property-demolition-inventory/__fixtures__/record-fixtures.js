/**
 * Fixtures for the Public Municipal Property Demolition Inventory and Rehabilitation Status Explorer.
 * 
 * Fixtures include:
 * - Stale/conflicting sources
 * - Duplicate records
 * - Missing fields
 * - Invalid uploads
 * - Cross-jurisdiction cases
 */

// ---------------------------------------------------------------------------
// Stale source fixture
// ---------------------------------------------------------------------------

/**
 * A record with a stale source (last verified over 365 days ago).
 * Used to test staleness detection and user warnings.
 */
export const STALE_SOURCE_RECORD = {
  id: 'DEMO-00100-abc1',
  title: 'Old Demolition Notice',
  recordType: 'demolition_notice',
  authorityType: 'municipal_corporation',
  effectiveDate: '2023-06-01',
  noticeDate: '2023-05-15',
  jurisdiction: 'Old City District',
  responsibleAuthority: 'Old Municipal Corporation',
  sourceProvenance: {
    type: 'official',
    originalSource: 'government_portal',
    capturedAt: '2023-01-15T09:30:00Z',
    verifiedBy: 'system',
    verificationStatus: 'verified',
    lastVerifiedAt: '2023-01-10T00:00:00Z', // Over a year ago - stale
    url: 'https://old-municipal.example.org/notices/dn-001',
  },
  relationships: [],
  changeHistory: [],
  versionLastVerified: new Date('2023-01-15'),
  status: 'verified',
  confidence: {
    overall: 'medium',
    sourceReliability: 'medium',
    locationAccuracy: 'medium',
    dataCurrency: 'low', // Data is stale
    uncertaintyReasons: ['stale_source'],
  },
};

// ---------------------------------------------------------------------------
// Conflicting records fixture
// ---------------------------------------------------------------------------

/**
 * Two conflicting demolition notices for the same property/area,
 * one published in 2023 and one in 2024, with different authorities.
 * Used to test conflict flagging and transparency.
 */
export const CONFLICTING_RECORDS = [
  {
    id: 'DEMO-00200-xyz1',
    title: 'Demolition Notice - Riverfront Area',
    recordType: 'demolition_notice',
    authorityType: 'municipal_corporation',
    effectiveDate: '2023-10-15',
    noticeDate: '2023-10-01',
    jurisdiction: 'Riverfront District',
    responsibleAuthority: 'Riverfront Municipal Corporation',
    sourceProvenance: {
      type: 'official',
      originalSource: 'municipal_portal_2023',
      capturedAt: '2023-10-10T00:00:00Z',
      verifiedBy: 'system',
      verificationStatus: 'verified',
      lastVerifiedAt: '2023-10-15T00:00:00Z',
      url: 'https://municipal.example.org/notices/riverfront-2023',
    },
    relationships: [],
    changeHistory: [],
    status: 'published',
    confidence: {
      overall: 'high',
      sourceReliability: 'high',
      locationAccuracy: 'high',
      dataCurrency: 'low',
      uncertaintyReasons: [],
    },
  },
  {
    id: 'DEMO-00201-abc2',
    title: 'Demolition Notice - Riverfront Area (Amended)',
    recordType: 'amendment',
    authorityType: 'municipal_corporation',
    effectiveDate: '2024-03-01',
    noticeDate: '2024-02-15',
    jurisdiction: 'Riverfront District',
    responsibleAuthority: 'Updated Municipal Corporation',
    sourceProvenance: {
      type: 'official',
      originalSource: 'municipal_portal_2024',
      capturedAt: '2024-02-20T00:00:00Z',
      verifiedBy: 'system',
      verificationStatus: 'verified',
      lastVerifiedAt: '2024-02-25T00:00:00Z',
      url: 'https://municipal.example.org/notices/riverfront-2024-amended',
      supersessionHistory: [{
        version: '1.0',
        documentRef: 'DN-RF-2023-001',
        sourceUrl: 'https://municipal.example.org/notices/riverfront-2023',
        publishedAt: '2023-10-15',
        verifiedAt: '2023-10-20',
        effectiveFrom: '2023-10-15',
        effectiveTo: '2024-02-28',
        changeSummary: 'Amended notice reflecting revised demolition timeline and safety assessments.',
      }],
    },
    relationships: [{
      type: 'supersedes',
      targetRecordId: 'DEMO-00200-xyz1',
      targetRecordTitle: 'Demolition Notice - Riverfront Area',
    }],
    changeHistory: [],
    status: 'verified',
    confidence: {
      overall: 'high',
      sourceReliability: 'high',
      locationAccuracy: 'high',
      dataCurrency: 'medium',
      uncertaintyReasons: [],
    },
  },
];

// ---------------------------------------------------------------------------
// Duplicate records fixture
// ---------------------------------------------------------------------------

/**
 * Two records with identical content but different IDs (created at different times).
 * Used to test duplicate detection and merging logic.
 */
export const DUPLICATE_RECORDS = [
  {
    id: 'DEMO-00300-dup1',
    title: 'Identical Demolition Notice',
    recordType: 'demolition_notice',
    authorityType: 'municipal_corporation',
    effectiveDate: '2024-01-15',
    noticeDate: '2024-01-10',
    jurisdiction: 'Duplicate District',
    responsibleAuthority: 'Municipal Corp',
    sourceProvenance: {
      type: 'official',
      originalSource: 'same_source',
      capturedAt: '2024-01-20T00:00:00Z',
      verifiedBy: 'system',
      verificationStatus: 'verified',
      lastVerifiedAt: '2024-01-25T00:00:00Z',
      url: 'https://municipal.example.org/notices/dup',
    },
    relationships: [],
    changeHistory: [],
    status: 'published',
  },
  {
    id: 'DEMO-00301-dup2',
    title: 'Identical Demolition Notice',
    recordType: 'demolition_notice',
    authorityType: 'municipal_corporation',
    effectiveDate: '2024-01-15',
    noticeDate: '2024-01-10',
    jurisdiction: 'Duplicate District',
    responsibleAuthority: 'Municipal Corp',
    sourceProvenance: {
      type: 'official',
      originalSource: 'same_source',
      capturedAt: '2024-01-21T00:00:00Z',
      verifiedBy: 'system',
      verificationStatus: 'verified',
      lastVerifiedAt: '2024-01-26T00:00:00Z',
      url: 'https://municipal.example.org/notices/dup',
    },
    relationships: [],
    changeHistory: [],
    status: 'published',
  },
];

// ---------------------------------------------------------------------------
// Missing fields fixture
// ---------------------------------------------------------------------------

/**
 * A record with missing required fields.
 * Used to test validation and uncertainty flagging.
 */
export const MISSING_FIELDS_RECORD = {
  id: 'DEMO-00400-missing',
  title: '', // Empty title - invalid
  recordType: 'demolition_notice', // Present
  authorityType: undefined, // Missing - will default to OTHER
  effectiveDate: undefined, // Missing - will use current date
  jurisdiction: '', // Empty jurisdiction
  responsibleAuthority: '', // Empty
  sourceProvenance: {
    type: 'citizen_submission',
    originalSource: 'user_input',
    capturedAt: new Date().toISOString(),
    verifiedBy: null,
    verificationStatus: 'pending',
    lastVerifiedAt: null,
    url: null, // Missing URL
  },
  relationships: [],
  changeHistory: [],
  status: 'community_observation', // Default to community observation when incomplete
  confidence: {
    overall: 'low',
    sourceReliability: 'low',
    locationAccuracy: 'low',
    dataCurrency: 'low',
    uncertaintyReasons: ['missing_required_fields'],
  },
};

// ---------------------------------------------------------------------------
// Invalid upload fixture
// ---------------------------------------------------------------------------

/**
 * An import record with invalid data (e.g., malformed date, invalid URL).
 * Used to test import validation and error handling.
 */
export const INVALID_UPLOAD_FIXTURE = {
  title: 'Invalid Record',
  recordType: 'demolition_notice',
  authorityType: 'municipal_corporation',
  effectiveDate: 'not-a-date', // Invalid date
  jurisdiction: 'Test',
  // Missing sourceUrl
};

// ---------------------------------------------------------------------------
// Cross-jurisdiction case fixture
// ---------------------------------------------------------------------------

/**
 * Records spanning multiple jurisdictions (state vs municipal).
 * Used to test cross-jurisdiction filtering and reporting.
 */
export const CROSS_JURISDICTION_CASES = [
  {
    id: 'DEMO-00500-state',
    title: 'State-Level Demolition Oversight',
    recordType: 'status_update',
    authorityType: 'state_urban_development',
    effectiveDate: '2024-05-01',
    jurisdiction: 'Statewide',
    responsibleAuthority: 'State Urban Development Department',
    sourceProvenance: {
      type: 'official',
      originalSource: 'state_portal',
      capturedAt: new Date().toISOString(),
      verifiedBy: 'system',
      verificationStatus: 'verified',
      lastVerifiedAt: new Date().toISOString(),
      url: 'https://state.example.org/oversight',
    },
    relationships: [],
    changeHistory: [],
    status: 'verified',
  },
  {
    id: 'DEMO-00501-municipal',
    title: 'Municipal-Level Demolition Notice',
    recordType: 'demolition_notice',
    authorityType: 'municipal_corporation',
    effectiveDate: '2024-03-15',
    jurisdiction: 'North Ward',
    responsibleAuthority: 'North Ward Municipal Corporation',
    sourceProvenance: {
      type: 'official',
      originalSource: 'municipal_portal',
      capturedAt: new Date().toISOString(),
      verifiedBy: 'system',
      verificationStatus: 'verified',
      lastVerifiedAt: new Date().toISOString(),
      url: 'https://municipal.example.org/north-ward',
    },
    relationships: [],
    changeHistory: [],
    status: 'published',
  },
];

// ---------------------------------------------------------------------------
// Rehabilitation announcement fixture
// ---------------------------------------------------------------------------

/**
 * A rehabilitation announcement record.
 * Used to test rehabilitation record type handling.
 */
export const REHABILITATION_ANNOUNCEMENT_FIXTURE = {
  id: 'DEMO-00600-rehab1',
  title: 'Water Tower Rehabilitation Complete',
  recordType: 'rehabilitation_announcement',
  authorityType: 'state_housing_board',
  effectiveDate: '2024-06-15',
  noticeDate: '2024-06-01',
  jurisdiction: 'Housing Zone 4',
  responsibleAuthority: 'State Housing Board',
  sourceProvenance: {
    type: 'official',
    originalSource: 'rehab_portal',
    capturedAt: new Date().toISOString(),
    verifiedBy: 'system',
    verificationStatus: 'verified',
    lastVerifiedAt: new Date().toISOString(),
    url: 'https://state.example.org/rehab/wh-001',
  },
  relationships: [],
  changeHistory: [],
  status: 'verified',
  confidence: {
    overall: 'high',
    sourceReliability: 'high',
    locationAccuracy: 'high',
    dataCurrency: 'high',
    uncertaintyReasons: [],
  },
};

// ---------------------------------------------------------------------------
// Status update fixture
// ---------------------------------------------------------------------------

/**
 * A status update record.
 * Used to test status update record type handling.
 */
export const STATUS_UPDATE_FIXTURE = {
  id: 'DEMO-00700-status1',
  title: 'Demolition Project Status Update',
  recordType: 'status_update',
  authorityType: 'district_administration',
  effectiveDate: '2024-04-10',
  noticeDate: '2024-04-08',
  jurisdiction: 'Central District',
  responsibleAuthority: 'District Administration Office',
  sourceProvenance: {
    type: 'official',
    originalSource: 'district_portal',
    capturedAt: new Date().toISOString(),
    verifiedBy: 'system',
    verificationStatus: 'verified',
    lastVerifiedAt: new Date().toISOString(),
    url: 'https://district.example.org/status/dp-001',
  },
  relationships: [],
  changeHistory: [],
  status: 'verification_in_progress',
  confidence: {
    overall: 'medium',
    sourceReliability: 'medium',
    locationAccuracy: 'medium',
    dataCurrency: 'medium',
    uncertaintyReasons: ['pending_verification'],
  },
};