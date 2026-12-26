/**
 * @file scenarios.js
 * @description Fictional sample scenarios for the Street Vendor Certificate,
 * Town Vending Committee and Appeal Workflow (NSOC26 — Issue #3803).
 * These scenarios cover every test case named in the acceptance criteria:
 * missing data, changed rules, stale links, and state variations.
 *
 * Non-adjudication: these are fictional records for testing organizational
 * and flagging logic only. They do not determine vending entitlement or
 * declare any notice or relocation valid or invalid.
 */

import {
  WORKSPACE_SCHEMA_VERSION,
  WORKSPACE_CATALOG_VERSION,
  LAST_VERIFIED_DATE,
  VENDING_ZONE_CATEGORIES,
  CERTIFICATE_CATEGORIES,
  WORKFLOW_STATUSES,
  AUTHORITY_SCOPE,
  TVC_DIRECTORY,
  EVIDENCE_CHECKLIST_ITEMS,
  GLOSSARY,
  APPLICATION_REFERENCE_TRACKING,
} from '../catalog.js';

/**
 * Empty record template with all fields initialized.
 */
export const EMPTY_RECORD = {
  recordId: '',
  caseId: '',
  vendorLabel: '',
  identityRef: '',
  phoneRef: '',
  emailRef: '',
  municipality: '',
  district: '',
  state: '',
  currentZone: '',
  surveyZone: '',
  certificateCategory: 'interim_pending',
  certificateNo: '',
  certificateIssueDate: '',
  certificateExpiryDate: '',
  surveyRecorded: false,
  surveyDate: '',
  surveyId: '',
  surveyCommittee: '',
  currentCommittee: '',
  noticeIssuer: '',
  noticeDate: '',
  noticeType: 'omission',
  status: 'survey_pending',
  timelineEvents: [],
  applicationReferences: [],
  localNotices: [],
  checkedEvidenceIds: [],
  lastSourceVerification: LAST_VERIFIED_DATE,
  humanReviewFlag: false,
  humanReviewNote: '',
};

/**
 * Scenario 1: Missing survey entry — vendor omitted from the published survey list.
 * Tests: missing_survey_entry flag, source verification, district/state identification.
 */
export const MISSING_SURVEY = {
  id: 'missing_survey',
  label: 'Missing Survey Entry',
  description:
    'Fictional vendor surveyed during ward drive whose name is omitted from the published draft roll.',
  record: {
    ...EMPTY_RECORD,
    caseId: 'SV-2026-W14-001',
    vendorLabel: 'Vendor A (Tea Stall)',
    municipality: 'Demo Nagar Nigam',
    district: 'West District',
    state: 'Maharashtra',
    noticeType: 'omission',
    status: 'survey_pending',
    surveyRecorded: false,
    surveyZone: 'natural_market',
    certificateCategory: 'provisional',
    noticeIssuer: 'tvc',
    noticeDate: '2026-10-05',
    // No survey date or ID — will trigger missing_survey_entry flag
    localNotices: [
      {
        id: 'ln-1',
        title: 'Local draft notice DNC/TVC/2026/114 invites written omissions objections within the notified display window.',
        issuer: 'Demo Nagar Nigam TVC (North)',
        publicationDate: '2026-10-05',
        summary:
          'Verify active dates directly with the TVC office. Objection window closes 30 days after publication.',
      },
    ],
    // No timeline events yet — user must add them
  },
};

/**
 * Scenario 2: Certificate expired, renewal pending — certificate expired while
 * renewal application remains pending beyond the reference window.
 * Tests: certificate_expired flag, source verification stale, renewal delay tracking.
 */
export const EXPIRED_CERTIFICATE_RENEWAL_PENDING = {
  id: 'expired_cert_renewal_pending',
  label: 'Expired Certificate with Renewal Pending',
  description:
    'Fictional vendor whose certificate expired while renewal application is pending beyond the local response window.',
  record: {
    ...EMPTY_RECORD,
    caseId: 'SV-2021-MULB-0503',
    vendorLabel: 'Vendor D (Flower Seller)',
    municipality: 'Model Urban Local Body',
    district: 'East Ward',
    state: 'Karnataka',
    noticeType: 'renewal_application',
    status: 'renewal_pending',
    certificateNo: 'COV-MULB-2021-0503',
    certificateIssueDate: '2021-12-01',
    certificateExpiryDate: '2026-11-30', // expired
    surveyRecorded: true,
    surveyDate: '2021-09-10',
    surveyId: 'SRV-MULB-2021-503',
    surveyZone: 'restricted_vending_zone',
    currentZone: 'restricted_vending_zone',
    certificateCategory: 'stationary',
    lastSourceVerification: '2026-01-15', // stale — over a year ago
    humanReviewFlag: true,
    humanReviewNote: 'Renewal pending 71 days past local 30-day window. Requires human verification of status with ULB.',
    timelineEvents: [
      {
        id: 'tl-rd-1',
        date: '2026-10-15',
        type: 'objection_filing',
        authority: 'Model ULB Vending Desk',
        referenceNo: 'REN-2026-3098',
        status: 'submitted',
        summary: 'Renewal form and receipt submitted on 2026-10-15; no written status update logged.',
      },
      {
        id: 'tl-rd-2',
        date: '2026-12-02',
        type: 'response',
        authority: 'Ward 5 Helpdesk',
        referenceNo: 'HD-REM-2026-12',
        status: 'pending_response',
        followUpDate: '2026-12-29',
        summary: 'Follow-up reminder logged; awaiting written update on certificate renewal.',
      },
    ],
    localNotices: [
      {
        id: 'ln-2',
        title: 'Local renewal circular MULB/COV/2026/09 notes a 30-day illustrative processing window.',
        issuer: 'Model ULB',
        publicationDate: '2026-01-15',
        summary:
          'Verify current processing status and receipt ledger at the ward vending desk.',
      },
    ],
    checkedEvidenceIds: ['inc-renewal-receipt'],
  },
};

/**
 * Scenario 3: Zone revision — vending zone revised from designated to restricted.
 * Tests: zone_revision flag, TVC directory lookup, source expiry warnings.
 */
export const ZONE_REVISION = {
  id: 'zone_revision',
  label: 'Vending Zone Revision',
  description:
    'Fictional relocation notice following reclassification of a vending zone to restricted/no-vending.',
  record: {
    ...EMPTY_RECORD,
    caseId: 'SV-2023-SNP-0102',
    vendorLabel: 'Vendor C (Bookstall)',
    municipality: 'Sample Nagar Palika',
    district: 'South Zone',
    state: 'Tamil Nadu',
    noticeType: 'zone_revision',
    status: 'hearing_scheduled',
    surveyRecorded: true,
    surveyDate: '2023-11-02',
    surveyId: 'SRV-SNP-2023-114',
    surveyZone: 'vending_zone',
    currentZone: 'restricted_vending_zone', // revised zone
    certificateCategory: 'stationary',
    certificateNo: 'COV-SNP-2024-0102',
    certificateIssueDate: '2024-01-15',
    certificateExpiryDate: '2027-01-14',
    lastSourceVerification: '2026-05-01', // relatively recent
    humanReviewFlag: false,
    timelineEvents: [
      {
        id: 'tl-zr-1',
        date: '2026-11-15',
        type: 'official_update',
        authority: 'Sample Nagar Palika Estate Wing',
        referenceNo: 'SNP/TVC/ZONE-REV/2026-88',
        summary: 'Written relocation notice delivered referencing revised zone map. Zone reclassified from designated to restricted.',
      },
      {
        id: 'tl-zr-2',
        date: '2027-01-06',
        type: 'hearing',
        authority: 'Grievance / TVC Review Desk',
        referenceNo: 'HRG-2027-019',
        status: 'scheduled',
        summary: 'Bring copies of both zone circulars and dated representation.',
      },
    ],
    localNotices: [
      {
        id: 'ln-3',
        title: 'Local circular SNP/TVC/ZONE-REV/2026-88 lists Library Crossing under revised zone map.',
        issuer: 'Sample Nagar Palika TVC',
        publicationDate: '2026-11-15',
        summary:
          'Does not by itself confirm final adjudication; verify minutes and hearing notice locally.',
      },
    ],
    checkedEvidenceIds: ['rel-written-notice', 'rel-prior-zone-map'],
  },
};

/**
 * Scenario 4: Changed committee jurisdiction — ward transferred from old TVC to new zonal committee.
 * Tests: changed_committee_jurisdiction flag, TVC directory, source verification.
 */
export const CHANGED_COMMITTEE_JURISDICTION = {
  id: 'changed_jurisdiction',
  label: 'Changed Committee Jurisdiction',
  description:
    'Fictional municipal reorganization transferring a ward from an old TVC to a newly constituted zonal committee.',
  record: {
    ...EMPTY_RECORD,
    caseId: 'SV-2022-OLD-884',
    vendorLabel: 'Vendor E (Tailoring Kiosk)',
    municipality: 'Demo Metro Corporation (Zone C)',
    district: 'East Ward',
    state: 'Maharashtra',
    noticeType: 'zone_revision',
    status: 'objection_filed',
    surveyRecorded: true,
    surveyDate: '2022-05-04',
    surveyId: 'SRV-OLDTVC-2022-884',
    surveyZone: 'vending_zone',
    currentZone: 'vending_zone',
    certificateCategory: 'stationary',
    certificateNo: 'COV-OLD-2022-884',
    certificateIssueDate: '2022-08-20',
    certificateExpiryDate: '2027-08-19',
    surveyCommittee: 'Old Municipal Council TVC',
    currentCommittee: 'Demo Metro Zonal TVC — Zone C',
    committeeChanged: true,
    lastSourceVerification: '2026-09-01',
    humanReviewFlag: true,
    humanReviewNote: 'Record transfer between old and new TVC committees pending. Verify file forwarding references.',
    timelineEvents: [
      {
        id: 'tl-cj-1',
        date: '2026-09-12',
        type: 'record_request',
        authority: 'Demo Metro Zonal TVC — Zone C',
        referenceNo: 'TRF-2026-109',
        status: 'pending_response',
        followUpDate: '2026-12-31',
        summary: 'Requested confirmation that 2022 survey file was transferred from old council.',
      },
      {
        id: 'tl-cj-2',
        date: '2027-01-11',
        type: 'hearing',
        authority: 'Zone C TVC Secretariat',
        referenceNo: 'TVC-ZC-HRG-14',
        status: 'scheduled',
        followUpDate: '2027-01-11',
        summary: 'Verify active committee authority list and file number mapping.',
      },
    ],
    localNotices: [
      {
        id: 'ln-4',
        title: 'Reorganization notice UDD/REORG/2026/402 cites ward merger effective 2026-04-01.',
        issuer: 'Demo Metro Corporation',
        publicationDate: '2026-04-01',
        summary:
          'Confirm record transfer status between old and new TVC secretariats.',
      },
    ],
    checkedEvidenceIds: ['rel-committee-change', 'om-written-request'],
  },
};

/**
 * Scenario 5: Duplicate certificates — two certificate entries with same number but conflicting categories.
 * Tests: duplicate_certificate flag, evidence checklist, source verification.
 */
export const DUPLICATE_CERTIFICATE = {
  id: 'duplicate_certificate',
  label: 'Duplicate Certificates',
  description:
    'Fictional record where two certificate entries share the same reference number with conflicting category details.',
  record: {
    ...EMPTY_RECORD,
    caseId: 'SV-2024-EMC-00418',
    vendorLabel: 'Vendor B (Vegetable Cart)',
    municipality: 'Example Municipal Corporation',
    district: 'Central Ward',
    state: 'Delhi',
    noticeType: 'duplicate_certificate',
    status: 'objection_submitted',
    surveyRecorded: true,
    surveyDate: '2024-03-19',
    surveyId: 'SRV-EMC-2024-0912',
    surveyZone: 'vending_zone',
    certificateCategory: 'mobile',
    certificateNo: 'COV-EMC-2024-00418',
    certificateIssueDate: '2024-06-10',
    certificateExpiryDate: '2027-06-09',
    // Second certificate entry with same number but different category
    certificateRecords: [
      {
        id: 'cert-1',
        certificateNo: 'COV-EMC-2024-00418',
        category: 'stationary',
        zone: 'vending_zone',
        issuer: 'Example Municipal Corporation',
        issueDate: '2024-06-10',
        expiryDate: '2027-06-09',
      },
      {
        id: 'cert-2',
        certificateNo: 'COV-EMC-2024-00418',
        category: 'mobile',
        zone: 'restricted_vending_zone',
        issuer: 'Example Municipal Corporation (Zone 2 Desk)',
        issueDate: '2024-06-10',
        expiryDate: '2027-06-09',
      },
    ],
    lastSourceVerification: '2026-11-01',
    humanReviewFlag: true,
    humanReviewNote: 'Duplicate certificate number detected. Request master register reconciliation.',
    timelineEvents: [
      {
        id: 'tl-dc-1',
        date: '2026-11-04',
        type: 'objection_filing',
        authority: 'EMC Vending Cell',
        referenceNo: 'OBJ-DUP-2026-77',
        status: 'submitted',
        summary: 'Submitted discrepancy note requesting written reconciliation of duplicate CoV number.',
      },
    ],
    localNotices: [
      {
        id: 'ln-5',
        title: 'Local digitization notice EMC/IT/2026/29 announced portal migration of 2024 paper certificates.',
        issuer: 'Example Municipal Corporation',
        publicationDate: '2026-11-01',
        summary:
          'Confirm which certificate record is treated as active after migration.',
      },
    ],
    checkedEvidenceIds: ['inc-cov-copies', 'inc-category-proof'],
  },
};

/**
 * Scenario 6: Omitted survey entry with supporting evidence — vendor has proof
 * of vending history but entry is missing from the published list.
 * Tests: omission flag, evidence checklist, source verification.
 */
export const OMITTED_SURVEY_WITH_EVIDENCE = {
  id: 'omitted_survey_evidence',
  label: 'Omitted Survey Entry with Evidence',
  description:
    'Fictional vendor whose entry was omitted from the survey list but has dated proof of vending history at the spot.',
  record: {
    ...EMPTY_RECORD,
    caseId: 'SV-2026-W14-OMIT',
    vendorLabel: 'Vendor F (Spice Cart)',
    municipality: 'Demo Nagar Nigam',
    district: 'West District',
    state: 'Maharashtra',
    noticeType: 'omission',
    status: 'objection_drafting',
    surveyRecorded: true,
    surveyDate: '2026-08-12',
    surveyId: '',
    surveyZone: 'natural_market',
    certificateCategory: 'mobile',
    noticeIssuer: 'tvc',
    noticeDate: '2026-10-08',
    // Has supporting evidence but survey entry still marked as issue
    localNotices: [
      {
        id: 'ln-6',
        title: 'Local draft notice DNC/TVC/2026/145 invites omissions objections.',
        issuer: 'Demo Nagar Nigam TVC (North)',
        publicationDate: '2026-10-08',
        summary:
          'Objection window closes 2026-11-07. Submit with stamped receipt.',
      },
    ],
    timelineEvents: [
      {
        id: 'tl-om-1',
        date: '2026-08-12',
        type: 'official_update',
        authority: 'Ward 14 Survey Team',
        referenceNo: 'FIELD-NOTE-0812',
        status: 'completed',
        summary: 'Survey team visited stall during morning round. Photograph taken.',
      },
      {
        id: 'tl-om-2',
        date: '2026-10-08',
        type: 'record_request',
        authority: 'Demo Nagar Nigam TVC Secretariat',
        referenceNo: 'REQ-2026-441',
        status: 'pending_response',
        followUpDate: '2026-12-30',
        summary: 'Requested extract copy of Ward 14 survey roll covering 2026-08-12.',
      },
    ],
    checkedEvidenceIds: ['om-site-history', 'om-extract-copy', 'om-written-request'],
    lastSourceVerification: '2026-12-25',
    humanReviewFlag: false,
  },
};

/**
 * Scenario 7: Appeal filed — vendor has filed an appeal against a TVC decision.
 * Tests: appeal_filed flag, application reference tracking, GRC milestones.
 */
export const APPEAL_FILED = {
  id: 'appeal_filed',
  label: 'Appeal Filed',
  description:
    'Fictional vendor who has filed an appeal against a TVC decision to reject their Certificate of Vending renewal.',
  record: {
    ...EMPTY_RECORD,
    caseId: 'SV-2026-APPEAL-001',
    vendorLabel: 'Vendor G (Street Food Stall)',
    municipality: 'Model City',
    district: 'Central District',
    state: 'Karnataka',
    noticeType: 'appeal_filed',
    status: 'appeal_filed',
    surveyRecorded: true,
    surveyDate: '2026-05-20',
    surveyId: 'SRV-MODEL-2026-0520',
    surveyZone: 'designated',
    certificateCategory: 'stationary',
    certificateNo: 'COV-MODEL-2026-0101',
    certificateIssueDate: '2026-06-01',
    certificateExpiryDate: '2029-06-01',
    currentCommittee: 'Model City TVC',
    lastSourceVerification: '2026-12-25',
    humanReviewFlag: false,
    applicationReferences: [
      {
        id: 'ref-1',
        type: 'application_submitted',
        authority: 'Model City TVC',
        referenceNo: 'APP-2026-001',
        date: '2026-07-01',
        summary: 'Renewal application submitted with all required documents.',
      },
      {
        id: 'ref-2',
        type: 'appeal_filed',
        authority: 'Grievance Redressal Committee (GRC)',
        referenceNo: 'GRC-APPEAL-2026-15',
        date: '2026-08-15',
        summary: 'Appeal filed against TVC rejection of renewal. Awaiting GRC meeting date.',
      },
    ],
    timelineEvents: [
      {
        id: 'tl-ap-1',
        date: '2026-07-01',
        type: 'application_submitted',
        authority: 'Model City TVC',
        referenceNo: 'APP-2026-001',
        status: 'submitted',
        summary: 'Renewal application submitted with all required documents.',
      },
      {
        id: 'tl-ap-2',
        date: '2026-08-15',
        type: 'appeal_filing',
        authority: 'Grievance Redressal Committee (GRC)',
        referenceNo: 'GRC-APPEAL-2026-15',
        status: 'submitted',
        summary: 'Appeal filed against TVC rejection of renewal. Awaiting GRC meeting date.',
      },
      {
        id: 'tl-ap-3',
        date: 'TBD',
        type: 'appeal_decision',
        authority: 'GRC / Municipal Commissioner',
        referenceNo: '',
        status: 'pending_response',
        summary: 'Decision pending. Escalate to State Appellate Authority if GRC upholds rejection.',
      },
    ],
    localNotices: [
      {
        id: 'ln-7',
        title: 'GRC meeting schedule published for 2026-09-10.',
        issuer: 'Model City GRC',
        publicationDate: '2026-08-20',
        summary:
          'Vendor notified to attend. Bring all certificate copies, submission receipts, and prior correspondence.',
      },
    ],
    checkedEvidenceIds: ['appl-grc-ack', 'appl-appeal-form'],
  },
};

/**
 * Scenario 8: Low-bandwidth / minimal data — only essential fields filled in,
 * testing that the workspace works with minimal input and no PII.
 * Tests: low-bandwidth mode, no error on missing fields, source expiry warning.
 */
export const MINIMAL_RECORD = {
  id: 'minimal_record',
  label: 'Minimal Record (Low-Bandwidth)',
  description:
    'Fictional record with only essential fields filled in. No identity or bank details. Tests low-bandwidth and keyboard-accessible mode.',
  record: {
    ...EMPTY_RECORD,
    caseId: 'SV-MIN-001',
    vendorLabel: 'V',
    municipality: '',
    district: '',
    state: '',
    noticeType: 'omission',
    status: 'survey_pending',
    surveyRecorded: false,
    // No surveyZone, certificate details, PII, or timeline events
    lastSourceVerification: LAST_VERIFIED_DATE,
    humanReviewFlag: false,
  },
};

/* Export all scenarios as a single frozen map keyed by scenario ID. */
export const SAMPLE_SCENARIOS = Object.freeze({
  missing_survey: MISSING_SURVEY,
  expired_cert_renewal_pending: EXPIRED_CERTIFICATE_RENEWAL_PENDING,
  zone_revision: ZONE_REVISION,
  changed_jurisdiction: CHANGED_COMMITTEE_JURISDICTION,
  duplicate_certificate: DUPLICATE_CERTIFICATE,
  omitted_survey_evidence: OMITTED_SURVEY_WITH_EVIDENCE,
  appeal_filed: APPEAL_FILED,
  minimal_record: MINIMAL_RECORD,
});