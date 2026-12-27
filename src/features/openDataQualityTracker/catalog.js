/**
 * @file catalog.js
 * @description Strictly separated immutable source catalogue records, official feedback
 * channel metadata, policy citations, issue categories, editorial queue statuses, and
 * editorial plain-language explanations for the Government Open Data Dataset Quality
 * Issue and Correction Request Tracker (Issue #6215).
 *
 * Rules:
 * - Source records are frozen and never mutated.
 * - Editorial explanations live in EDITORIAL_EXPLANATIONS, separate from source records.
 * - No fabricated government emails, phone numbers, SLAs, ticket guarantees, or live
 *   agency statuses.
 */

import {
  canonicalStableStringify,
  sha256HexSync,
} from '../../data/dataQualityPortalData.js';

export const CATALOG_REFERENCE_DATE = '2026-12-27';
export const STALE_VERIFICATION_DAYS = 180;
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MiB safety cap for in-browser parsing
export const MAX_HASH_BYTES = 2 * 1024 * 1024; // 2 MiB synchronous SHA-256 cap to keep UI responsive
export const MAX_PARSED_ROWS = 5000; // Bounded preview/analysis row cap

export const ISSUE_CATEGORIES = Object.freeze([
  Object.freeze({ id: 'missing_values', labelKey: 'categories.missing_values' }),
  Object.freeze({ id: 'invalid_units', labelKey: 'categories.invalid_units' }),
  Object.freeze({ id: 'duplicate_rows', labelKey: 'categories.duplicate_rows' }),
  Object.freeze({ id: 'inconsistent_dates', labelKey: 'categories.inconsistent_dates' }),
  Object.freeze({ id: 'schema_change', labelKey: 'categories.schema_change' }),
  Object.freeze({ id: 'encoding_or_malformed', labelKey: 'categories.encoding_or_malformed' }),
  Object.freeze({ id: 'invalid_codes', labelKey: 'categories.invalid_codes' }),
  Object.freeze({ id: 'other', labelKey: 'categories.other' }),
]);

export const EDITORIAL_STATUSES = Object.freeze([
  'pending_review',
  'needs_redaction',
  'needs_source_check',
  'approved_for_public_log',
  'rejected_duplicate',
  'archived',
]);

export const PUBLIC_STATUS_VALUES = Object.freeze({
  NO_VERIFIED_RESPONSE: 'no_verified_official_response',
  PENDING_REVIEW: 'pending_editorial_review',
  OFFICIAL_RESPONSE_PUBLISHED: 'official_response_published',
});

export const OFFICIAL_POLICY_SOURCES = Object.freeze([
  Object.freeze({
    id: 'godl-india',
    title: 'Government Open Data License – India (GODL-India)',
    publisher: 'Open Government Data (OGD) Platform India',
    jurisdiction: 'India (Central)',
    sourceUrl: 'https://data.gov.in/sites/default/files/Gazette_Notification_OGDL.pdf',
    publicationDate: '2017-02-13',
    effectiveDate: '2017-02-13',
    lastVerifiedDate: '2026-12-27',
    dataKind: 'official_reference',
  }),
  Object.freeze({
    id: 'ogd-policies',
    title: 'Open Government Data Platform India Policies',
    publisher: 'Open Government Data (OGD) Platform India',
    jurisdiction: 'India (Central)',
    sourceUrl: 'https://data.gov.in/policies',
    publicationDate: '2017-02-13',
    effectiveDate: '2017-02-13',
    lastVerifiedDate: '2026-12-27',
    dataKind: 'official_reference',
  }),
  Object.freeze({
    id: 'cpgrams-portal',
    title: 'Centralized Public Grievance Redress and Monitoring System (CPGRAMS)',
    publisher: 'Department of Administrative Reforms and Public Grievances (DARPG)',
    jurisdiction: 'India (Central)',
    sourceUrl: 'https://pgportal.gov.in/',
    publicationDate: '2020-01-01',
    effectiveDate: '2020-01-01',
    lastVerifiedDate: '2026-12-27',
    dataKind: 'official_reference',
  }),
]);

export const OFFICIAL_FEEDBACK_CHANNELS = Object.freeze({
  ogd_feedback: Object.freeze({
    id: 'ogd_feedback',
    channelName: 'OGD Platform India (data.gov.in) Dataset Feedback / Suggest Dataset',
    channelUrl: 'https://data.gov.in/',
    channelType: 'dataset_portal_feedback',
    ticketNumberReturned: 'unconfirmed_per_portal',
    ticketNumberSummary:
      'Whether a tracking or ticket number is returned depends on the specific dataset portal form. Verify directly on the official portal page; this tool does not assume or generate a ticket number.',
    submissionNotes:
      'Reference the exact dataset title, version, resource URL, publication date, affected field name, and anonymized sample.',
    lastVerifiedDate: '2026-12-27',
  }),
  cpgrams_grievance: Object.freeze({
    id: 'cpgrams_grievance',
    channelName: 'CPGRAMS Public Grievance Portal',
    channelUrl: 'https://pgportal.gov.in/',
    channelType: 'central_grievance_portal',
    ticketNumberReturned: 'yes_verified',
    ticketNumberSummary:
      'CPGRAMS issues a registration number upon valid submission through its official web workflow. Always confirm the acknowledgement receipt directly on pgportal.gov.in.',
    submissionNotes:
      'Do not attach personal data of third parties. Select the concerned ministry or department manually on the official portal.',
    lastVerifiedDate: '2026-12-27',
  }),
  publisher_portal: Object.freeze({
    id: 'publisher_portal',
    channelName: 'Publishing Ministry / Agency Official Website',
    channelUrl: 'https://data.gov.in/policies',
    channelType: 'publisher_direct',
    ticketNumberReturned: 'unconfirmed_per_portal',
    ticketNumberSummary:
      'Agency-direct feedback forms vary; many do not issue automated ticket numbers. Record your own submission date locally instead of assuming an official tracking ID.',
    submissionNotes:
      'Check the dataset metadata page for the official Nodal Officer / Chief Data Officer link published by the agency. Do not rely on third-party contact lists.',
    lastVerifiedDate: '2026-12-27',
  }),
});

function freezeDatasetEntry(entry) {
  const schemaFields = Object.freeze(entry.schemaFields.map((f) => Object.freeze({ ...f })));
  const payloadForHash = {
    id: entry.id,
    title: entry.title,
    publisher: entry.publisher,
    jurisdiction: entry.jurisdiction,
    version: entry.version,
    publicationDate: entry.publicationDate,
    effectiveDate: entry.effectiveDate,
    sourceUrl: entry.sourceUrl,
    licence: entry.licence,
    schemaFields,
  };
  const sourceChecksum = sha256HexSync(canonicalStableStringify(payloadForHash));
  return Object.freeze({
    ...entry,
    schemaFields,
    sourceChecksum,
    checksumAlgorithm: 'SHA-256',
  });
}

/**
 * Source catalogue records (STRICTLY separate from EDITORIAL_EXPLANATIONS).
 * Every dataset explicitly declares jurisdiction, sourceUrl, effectiveDate,
 * publicationDate, lastVerifiedDate, version, revisionStatus, licence,
 * feedbackChannelId, and dataKind.
 */
export const CATALOG_DATASETS = Object.freeze([
  freezeDatasetEntry({
    id: 'lgd-directory-2026-v2',
    title: 'Local Government Directory (LGD) — State & District Codes',
    publisher: 'Ministry of Panchayati Raj (LGD)',
    jurisdiction: 'India (Central)',
    jurisdictionCode: 'IN-CENTRAL',
    sector: 'Administrative Boundaries',
    version: 'v2.4-2026',
    publicationDate: '2026-10-15',
    effectiveDate: '2026-11-01',
    lastVerifiedDate: '2026-12-20',
    sourceUrl: 'https://lgdirectory.gov.in/downloadDirectory.do',
    catalogueUrl: 'https://lgdirectory.gov.in/',
    licence: 'GODL-India',
    revisionStatus: 'current',
    supersedesId: 'lgd-directory-2025-v1',
    supersededById: null,
    availabilityStatus: 'available',
    dataKind: 'official_reference',
    feedbackChannelId: 'publisher_portal',
    sampleExpectedRows: 3,
    schemaFields: [
      { name: 'state_code', type: 'string', unit: 'code', required: true },
      { name: 'state_name', type: 'string', unit: 'text', required: true },
      { name: 'district_code', type: 'string', unit: 'code', required: true },
      { name: 'district_name', type: 'string', unit: 'text', required: true },
      { name: 'effective_date', type: 'date', unit: 'YYYY-MM-DD', required: true },
    ],
  }),
  freezeDatasetEntry({
    id: 'lgd-directory-2025-v1',
    title: 'Local Government Directory (LGD) — State & District Codes (Superseded)',
    publisher: 'Ministry of Panchayati Raj (LGD)',
    jurisdiction: 'India (Central)',
    jurisdictionCode: 'IN-CENTRAL',
    sector: 'Administrative Boundaries',
    version: 'v1.9-2025',
    publicationDate: '2025-04-01',
    effectiveDate: '2025-04-01',
    lastVerifiedDate: '2026-08-15',
    sourceUrl: 'https://lgdirectory.gov.in/downloadDirectory.do',
    catalogueUrl: 'https://lgdirectory.gov.in/',
    licence: 'GODL-India',
    revisionStatus: 'superseded',
    supersedesId: null,
    supersededById: 'lgd-directory-2026-v2',
    availabilityStatus: 'available',
    dataKind: 'official_reference',
    feedbackChannelId: 'publisher_portal',
    sampleExpectedRows: 3,
    schemaFields: [
      { name: 'state_code', type: 'string', unit: 'code', required: true },
      { name: 'state_name', type: 'string', unit: 'text', required: true },
      { name: 'dist_code', type: 'string', unit: 'code', required: true },
      { name: 'dist_name', type: 'string', unit: 'text', required: true },
    ],
  }),
  freezeDatasetEntry({
    id: 'nfsa-fps-allocation-2026',
    title: 'NFSA Fair Price Shop Allocation Summary',
    publisher: 'Department of Food and Public Distribution',
    jurisdiction: 'India (Central)',
    jurisdictionCode: 'IN-CENTRAL',
    sector: 'Public Distribution',
    version: '2026-Q3-r1',
    publicationDate: '2026-09-30',
    effectiveDate: '2026-10-01',
    lastVerifiedDate: '2026-12-10',
    sourceUrl: 'https://data.gov.in/catalog/nfsa-fair-price-shop-allocation',
    catalogueUrl: 'https://nfsa.gov.in/',
    licence: 'GODL-India',
    revisionStatus: 'current',
    supersedesId: null,
    supersededById: null,
    availabilityStatus: 'available',
    dataKind: 'official_reference',
    feedbackChannelId: 'ogd_feedback',
    sampleExpectedRows: 4,
    schemaFields: [
      { name: 'state_code', type: 'string', unit: 'code', required: true },
      { name: 'month', type: 'date', unit: 'YYYY-MM', required: true },
      { name: 'commodity', type: 'string', unit: 'text', required: true },
      { name: 'allocation_mt', type: 'number', unit: 'metric_tonnes', required: true },
      { name: 'fps_count', type: 'number', unit: 'count', required: true },
    ],
  }),
  freezeDatasetEntry({
    id: 'cpcb-water-quality-2025',
    title: 'CPCB Surface Water Quality Monitoring Extract',
    publisher: 'Central Pollution Control Board (CPCB)',
    jurisdiction: 'India (Central / State Boards)',
    jurisdictionCode: 'IN-CENTRAL',
    sector: 'Environment',
    version: '2025-ANNUAL-v1',
    publicationDate: '2025-11-20',
    effectiveDate: '2025-01-01',
    lastVerifiedDate: '2026-03-01', // Intentionally > 180 days before 2026-12-27 (stale)
    sourceUrl: 'https://cpcb.nic.in/water-quality-data/',
    catalogueUrl: 'https://cpcb.nic.in/',
    licence: 'GODL-India',
    revisionStatus: 'current',
    supersedesId: null,
    supersededById: null,
    availabilityStatus: 'available',
    dataKind: 'official_reference',
    feedbackChannelId: 'publisher_portal',
    sampleExpectedRows: 3,
    schemaFields: [
      { name: 'station_code', type: 'string', unit: 'code', required: true },
      { name: 'sampling_date', type: 'date', unit: 'YYYY-MM-DD', required: true },
      { name: 'dissolved_oxygen', type: 'number', unit: 'mg/L', required: true },
      { name: 'ph', type: 'number', unit: 'pH_0_14', required: true },
      { name: 'bod', type: 'number', unit: 'mg/L', required: false },
    ],
  }),
  freezeDatasetEntry({
    id: 'udise-accessibility-2025-26',
    title: 'UDISE+ School Accessibility Indicators',
    publisher: 'Ministry of Education (UDISE+)',
    jurisdiction: 'India (Central / States)',
    jurisdictionCode: 'IN-STATE',
    sector: 'Education',
    version: '2025-26-v1',
    publicationDate: '2026-08-12',
    effectiveDate: '2025-04-01',
    lastVerifiedDate: '2026-12-01',
    sourceUrl: 'https://udiseplus.gov.in/data-releases/accessibility-2025-26',
    catalogueUrl: 'https://udiseplus.gov.in/',
    licence: 'GODL-India',
    revisionStatus: 'current',
    supersedesId: null,
    supersededById: null,
    availabilityStatus: 'available',
    dataKind: 'official_reference',
    feedbackChannelId: 'cpgrams_grievance',
    sampleExpectedRows: 3,
    schemaFields: [
      { name: 'state_name', type: 'string', unit: 'text', required: true },
      { name: 'academic_year', type: 'string', unit: 'YYYY-YY', required: true },
      { name: 'ramp_pct', type: 'number', unit: 'percent', required: true },
      { name: 'accessible_toilet_pct', type: 'number', unit: 'percent', required: true },
      { name: 'published_date', type: 'date', unit: 'YYYY-MM-DD', required: true },
    ],
  }),
  freezeDatasetEntry({
    id: 'cpgrams-disposal-unavailable-demo',
    title: 'CPGRAMS Monthly Grievance Disposal Summary (Demo Unavailable Source)',
    publisher: 'DARPG (Illustrative Mirror Test)',
    jurisdiction: 'India (Central)',
    jurisdictionCode: 'IN-CENTRAL',
    sector: 'Public Grievances',
    version: '2026-06-demo',
    publicationDate: '2026-07-05',
    effectiveDate: '2026-06-01',
    lastVerifiedDate: '2026-05-01',
    sourceUrl: 'https://data.gov.in/resource/cpgrams-monthly-disposal',
    catalogueUrl: 'https://pgportal.gov.in/',
    licence: 'Unknown',
    revisionStatus: 'unavailable',
    supersedesId: null,
    supersededById: null,
    availabilityStatus: 'unavailable',
    dataKind: 'illustrative_demo',
    feedbackChannelId: 'ogd_feedback',
    sampleExpectedRows: 2,
    schemaFields: [
      { name: 'month', type: 'date', unit: 'YYYY-MM', required: true },
      { name: 'ministry_code', type: 'string', unit: 'code', required: true },
      { name: 'received_count', type: 'number', unit: 'count', required: true },
      { name: 'disposed_count', type: 'number', unit: 'count', required: true },
    ],
  }),
]);

/**
 * Editorial explanations kept strictly separate from authoritative source records.
 */
export const EDITORIAL_EXPLANATIONS = Object.freeze({
  'lgd-directory-2026-v2': Object.freeze({
    summary:
      'Reference code table used to link districts across government portals. Column names shifted from dist_code/dist_name in v1.9-2025 to district_code/district_name in v2.4-2026.',
    commonIssueHints: [
      'Check for renamed columns when comparing against v1.9-2025 exports.',
      'Verify effective_date formatting (YYYY-MM-DD) for newly notified districts.',
    ],
    maintainerNote: 'Re-verify quarterly against official LGD download notices.',
  }),
  'lgd-directory-2025-v1': Object.freeze({
    summary:
      'Superseded historical snapshot kept only so existing issue reports retain immutable provenance. New reports should target v2.4-2026 unless documenting historical archival defects.',
    commonIssueHints: [
      'Uses legacy field names dist_code and dist_name.',
    ],
    maintainerNote: 'Do not overwrite this entry; preserve link to supersededById.',
  }),
  'nfsa-fps-allocation-2026': Object.freeze({
    summary:
      'Aggregate state-level allocation figures. Never attach individual beneficiary ration-card numbers or household records when reporting anomalies.',
    commonIssueHints: [
      'Confirm whether allocation_mt is reported in metric tonnes or erroneously in quintals/kilograms.',
      'Check for duplicate (state_code, month, commodity) composite rows.',
    ],
    maintainerNote: 'Cross-check unit labels directly on the OGD resource page before forwarding.',
  }),
  'cpcb-water-quality-2025': Object.freeze({
    summary:
      'Environmental monitoring extracts. Note that this catalogue entry has exceeded the 180-day verification window and is flagged as stale until a maintainer re-checks the live page.',
    commonIssueHints: [
      'Check whether dissolved_oxygen or bod values contain blank strings or invalid units.',
      'Verify pH values lie within 0–14 before reporting an error.',
    ],
    maintainerNote: 'Needs manual source verification before public release of any derived status.',
  }),
  'udise-accessibility-2025-26': Object.freeze({
    summary:
      'Aggregate school infrastructure percentages. Keep reports limited to state/aggregate figures — exclude individual student or teacher identities.',
    commonIssueHints: [
      'Look for percentage values outside 0–100 or inconsistent date formats in published_date.',
    ],
    maintainerNote: 'Verify whether provisional vs final release notes were published.',
  }),
  'cpgrams-disposal-unavailable-demo': Object.freeze({
    summary:
      'Illustrative demonstration entry simulating an upstream dataset whose licence or live resource retrieval could not be verified. Used to test unavailable-source recovery guidance.',
    commonIssueHints: [
      'Do not assume upstream outage implies data removal or agency misconduct.',
    ],
    maintainerNote: 'Illustrative demo record only — not a live government outage alert.',
  }),
});

/**
 * Seeded illustrative reports demonstrating:
 * - Duplicate grouping by (datasetId, version, issueSignature)
 * - Verified official response publication (only one demo clearly labelled)
 * - Pending editorial review (no public agency status claimed)
 * - Superseded dataset report preserved with provenance
 */
export const SEED_REPORTS = Object.freeze([
  Object.freeze({
    id: 'RPT-DEMO-1001',
    datasetId: 'nfsa-fps-allocation-2026',
    version: '2026-Q3-r1',
    publicationDate: '2026-09-30',
    fieldName: 'allocation_mt',
    category: 'invalid_units',
    summary: 'Allocation figure appears 10x higher than metric tonnes label (possible quintal unit mismatch).',
    reproducibleExample: 'state_code,month,commodity,allocation_mt,fps_count\n27,2026-08,Wheat,145200,52400',
    sampleAnonymized: true,
    piiFindingsCount: 0,
    sourceChecksum: CATALOG_DATASETS.find((d) => d.id === 'nfsa-fps-allocation-2026').sourceChecksum,
    sampleChecksum: sha256HexSync('state_code,month,commodity,allocation_mt,fps_count\n27,2026-08,Wheat,145200,52400'),
    submittedByKind: 'illustrative_demo',
    editorialStatus: 'approved_for_public_log',
    editorialNotes: 'Illustrative demo record: anonymization verified, phrasing neutral.',
    editorialCheckedAt: '2026-12-18',
    createdAt: '2026-12-16',
    userTracking: Object.freeze({
      submittedDate: '2026-12-16',
      acknowledgementDate: '',
      responseDate: '',
      userReferenceNote: '',
      notes: 'Demo user-entered date only; not confirmed by agency.',
    }),
    officialResponse: null,
  }),
  Object.freeze({
    id: 'RPT-DEMO-1002',
    datasetId: 'nfsa-fps-allocation-2026',
    version: '2026-Q3-r1',
    publicationDate: '2026-09-30',
    fieldName: 'allocation_mt',
    category: 'invalid_units',
    summary: 'Duplicate report: allocation_mt values in 2026-08 row may use quintals instead of metric tonnes.',
    reproducibleExample: 'state_code,month,commodity,allocation_mt,fps_count\n27,2026-08,Wheat,145200,52400',
    sampleAnonymized: true,
    piiFindingsCount: 0,
    sourceChecksum: CATALOG_DATASETS.find((d) => d.id === 'nfsa-fps-allocation-2026').sourceChecksum,
    sampleChecksum: sha256HexSync('state_code,month,commodity,allocation_mt,fps_count\n27,2026-08,Wheat,145200,52400'),
    submittedByKind: 'illustrative_demo',
    editorialStatus: 'pending_review',
    editorialNotes: '',
    editorialCheckedAt: null,
    createdAt: '2026-12-20',
    userTracking: Object.freeze({
      submittedDate: '',
      acknowledgementDate: '',
      responseDate: '',
      userReferenceNote: '',
      notes: '',
    }),
    officialResponse: null,
  }),
  Object.freeze({
    id: 'RPT-DEMO-1003',
    datasetId: 'lgd-directory-2025-v1',
    version: 'v1.9-2025',
    publicationDate: '2025-04-01',
    fieldName: 'dist_code',
    category: 'schema_change',
    summary: 'Column dist_code renamed to district_code in subsequent release v2.4-2026.',
    reproducibleExample: 'state_code,state_name,dist_code,dist_name\n27,Maharashtra,490,Mumbai',
    sampleAnonymized: true,
    piiFindingsCount: 0,
    sourceChecksum: CATALOG_DATASETS.find((d) => d.id === 'lgd-directory-2025-v1').sourceChecksum,
    sampleChecksum: sha256HexSync('state_code,state_name,dist_code,dist_name\n27,Maharashtra,490,Mumbai'),
    submittedByKind: 'illustrative_demo',
    editorialStatus: 'approved_for_public_log',
    editorialNotes: 'Verified against official LGD v2.4-2026 changelog note (illustrative demo).',
    editorialCheckedAt: '2026-12-05',
    createdAt: '2026-11-28',
    userTracking: Object.freeze({
      submittedDate: '2026-11-28',
      acknowledgementDate: '2026-12-01',
      responseDate: '2026-12-05',
      userReferenceNote: '',
      notes: 'Illustrative demo showing how a verifiably published official response unlocks public status.',
    }),
    officialResponse: Object.freeze({
      verifiedPublished: true,
      sourceUrl: 'https://lgdirectory.gov.in/',
      publishedDate: '2026-11-01',
      verifiedDate: '2026-12-05',
      summary: 'Schema updated in v2.4-2026 (illustrative demo of published release note link).',
    }),
  }),
]);
