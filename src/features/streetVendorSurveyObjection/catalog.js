/**
 * @file catalog.js
 * @description Metadata, verified official sources, separated statutory vs. local
 * implementation guidance, evidence checklists, survey-record request steps, and
 * fictional sample scenarios for the Public Street Vendor Survey Objection and
 * Certificate Renewal Case Workspace (#5480).
 *
 * Non-adjudication policy: this catalog organizes procedural steps and records only.
 * It does not determine vending entitlement or declare any relocation or notice invalid.
 */

export const WORKSPACE_METADATA = Object.freeze({
  issueNumber: 5480,
  title: 'Public Street Vendor Survey Objection and Certificate Renewal Case Workspace',
  schemaVersion: '1.0.0',
  dataVersion: '2026.12.2',
  lastUpdated: '2026-12-25',
  statutoryReviewedAt: '2026-12-25',
  storageKey: 'chs_street_vendor_survey_objection_v1',
  nonAdjudicationNotice:
    'Record-organization workspace only. It does not determine vending entitlement, grant approval, file any application, or declare any notice or relocation invalid.',
});

export const VENDING_ZONE_OPTIONS = Object.freeze([
  { id: 'vending_zone', label: 'Designated Vending Zone' },
  { id: 'restricted_vending_zone', label: 'Restricted / Time-Band Vending Zone' },
  { id: 'no_vending_zone', label: 'No-Vending Zone (Notified)' },
  { id: 'natural_market', label: 'Natural Market / Weekly Haat' },
  { id: 'under_revision', label: 'Zone Under Revision / Unconfirmed' },
]);

export const CERTIFICATE_CATEGORY_OPTIONS = Object.freeze([
  { id: 'stationary', label: 'Stationary Vendor (Fixed Pitch)' },
  { id: 'mobile', label: 'Mobile Vendor (Cart / Foot / Cycle)' },
  { id: 'peripatetic', label: 'Peripatetic / Weekly Market Vendor' },
  { id: 'provisional_or_unissued', label: 'Provisional / Survey Slip Only / Unissued' },
]);

export const NOTICE_ISSUER_OPTIONS = Object.freeze([
  { id: 'tvc', label: 'Town Vending Committee (TVC)' },
  { id: 'municipal_corporation', label: 'Municipal Corporation / ULB Vending Cell' },
  { id: 'nagar_palika', label: 'Nagar Palika / Town Panchayat / Council' },
  { id: 'zone_committee', label: 'Reconstituted / Zonal Vending Committee' },
  { id: 'enforcement_or_other', label: 'Estate / Enforcement Wing or Other Notice Issuer' },
]);

export const CASE_STATUS_OPTIONS = Object.freeze([
  { id: 'survey_pending', label: 'Survey Record Requested / Pending' },
  { id: 'objection_drafting', label: 'Objection Under Preparation' },
  { id: 'objection_submitted', label: 'Objection Submitted (Awaiting Response)' },
  { id: 'renewal_pending', label: 'Certificate Renewal Submitted / Delayed' },
  { id: 'relocation_notice_received', label: 'Relocation Notice Received (Reviewing)' },
  { id: 'hearing_scheduled', label: 'Hearing / Representation Scheduled' },
  { id: 'response_received', label: 'Official Response / Update Recorded' },
]);

export const UPDATE_TYPE_OPTIONS = Object.freeze([
  { id: 'hearing', label: 'Hearing / Appearance' },
  { id: 'objection_filing', label: 'Objection / Representation Filed' },
  { id: 'record_request', label: 'Survey Record Copy Request' },
  { id: 'response', label: 'Official Written Response' },
  { id: 'official_update', label: 'Local Notice / Official Update' },
]);

export const UPDATE_STATUS_OPTIONS = Object.freeze([
  { id: 'planned', label: 'Planned' },
  { id: 'submitted', label: 'Submitted' },
  { id: 'scheduled', label: 'Scheduled' },
  { id: 'pending_response', label: 'Pending Response' },
  { id: 'completed', label: 'Recorded / Completed' },
]);

export const VERIFIED_OFFICIAL_SOURCES = Object.freeze([
  {
    id: 'src-street-vendors-act-2014',
    title: 'Street Vendors (Protection of Livelihood and Regulation of Street Vending) Act, 2014 (Act No. 7 of 2014)',
    authority: 'Parliament of India / India Code Digital Repository',
    jurisdiction: 'India (Central Statutory Framework)',
    tier: 'statutory',
    url: 'https://www.indiacode.nic.in/bitstream/123456789/19057/1/sv_act_2014.pdf',
    effectiveDate: '2014-05-01',
    lastVerifiedDate: '2026-12-25',
    version: '2014 Act (central baseline)',
    verificationStatus: 'verified_official',
    note: 'Primary central statute covering surveys, TVC functions, certificates of vending, renewal terms, relocation procedure, and grievance redressal.',
  },
  {
    id: 'src-mohua-portal',
    title: 'Ministry of Housing and Urban Affairs (MoHUA) — Urban Livelihoods & Street Vending',
    authority: 'Ministry of Housing and Urban Affairs, Government of India',
    jurisdiction: 'India (Central Ministry)',
    tier: 'statutory',
    url: 'https://mohua.gov.in/',
    effectiveDate: '2014-05-01',
    lastVerifiedDate: '2026-12-25',
    version: 'Official portal',
    verificationStatus: 'verified_official',
    note: 'National policy context and guidance; check your State/UT Urban Development Department for notified state rules and schemes.',
  },
  {
    id: 'src-rti-online',
    title: 'RTI Online Portal (Government of India)',
    authority: 'Department of Personnel and Training (DoPT)',
    jurisdiction: 'India (Central Public Authorities; State portals differ)',
    tier: 'statutory',
    url: 'https://rtionline.gov.in/',
    effectiveDate: '2013-01-01',
    lastVerifiedDate: '2026-12-25',
    version: 'Official portal',
    verificationStatus: 'verified_official',
    note: 'For requesting copies of records from central public authorities. Municipal bodies usually accept record requests at their own PIO counter or State RTI portal.',
  },
  {
    id: 'src-services-india',
    title: 'National Government Services Portal',
    authority: 'National Informatics Centre (NIC), Government of India',
    jurisdiction: 'India (Cross-state service directory)',
    tier: 'local_reference',
    url: 'https://services.india.gov.in/',
    effectiveDate: '2014-01-01',
    lastVerifiedDate: '2026-12-25',
    version: 'Official portal',
    verificationStatus: 'verified_official',
    note: 'Use to locate your State/UT municipal portal, e-Nagarpalika, or urban local body directory for active local implementation notices.',
  },
  {
    id: 'src-pm-svanidhi',
    title: 'PM SVANidhi Portal (Working Capital Micro-Credit Scheme)',
    authority: 'Ministry of Housing and Urban Affairs (MoHUA)',
    jurisdiction: 'India (Central Sector Scheme)',
    tier: 'local_reference',
    url: 'https://pmsvanidhi.mohua.gov.in/',
    effectiveDate: '2020-06-01',
    lastVerifiedDate: '2026-12-25',
    version: 'Official portal',
    verificationStatus: 'verified_official',
    note: 'Separate from statutory CoV: PM SVANidhi is a working-capital loan scheme for vendors, not a substitute for TVC survey certification or vending zone permissions.',
  },
  {
    id: 'src-mcd-street-vendor-portal',
    title: 'MCD Street Vendor Citizen Portal — information and help desk',
    authority: 'Municipal Corporation of Delhi (MCD)',
    jurisdiction: 'MCD areas, Delhi; other Delhi local bodies are not covered by this entry',
    tier: 'local_reference',
    url: 'https://mcdonline.nic.in/stvendor/web/citizen/info',
    effectiveDate: 'Not stated on the portal page',
    lastVerifiedDate: '2026-12-25',
    version: 'Official citizen portal; page publication date not shown',
    verificationStatus: 'verified_official',
    note: 'The portal shows Citizen Response Centre/help-desk number 155305. This is portal support, not a direct TVC contact. Ask MCD to confirm the active ward/zone TVC and filing route.',
  },
]);

export const CITY_TVC_DIRECTORY = Object.freeze([
  Object.freeze({
    id: 'delhi-mcd-street-vendor-helpdesk',
    city: 'Delhi',
    localAuthority: 'Municipal Corporation of Delhi (MCD)',
    coverage: 'MCD areas only. Confirm the responsible local body for the vending site; this entry does not cover every Delhi jurisdiction.',
    committee: 'Ward/zone Town Vending Committee (TVC)',
    directTvcContactStatus: 'not_published',
    helpdeskLabel: 'MCD Citizen Response Centre / street-vendor portal help desk',
    phone: '155305',
    email: 'support-mcd@mcd.nic.in',
    portalUrl: 'https://mcdonline.nic.in/stvendor/web/citizen/info',
    sourceId: 'src-mcd-street-vendor-portal',
    lastVerifiedDate: '2026-12-25',
  }),
]);

export const SOURCE_FRESHNESS_DAYS = 90;

function parseSourceDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const parsed = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value
    ? null
    : parsed;
}

export function getSourceFreshness(
  lastVerifiedDate,
  referenceDate = new Date().toISOString().slice(0, 10),
) {
  const verified = parseSourceDate(lastVerifiedDate);
  const reference = parseSourceDate(referenceDate);
  if (!verified || !reference || verified > reference) return 'unverified';
  const elapsedDays = Math.floor((reference.getTime() - verified.getTime()) / 86400000);
  return elapsedDays >= SOURCE_FRESHNESS_DAYS ? 'stale' : 'current';
}

export function searchCityTvcDirectory(cityQuery = '') {
  const query = String(cityQuery).trim().toLowerCase();
  if (!query) return [...CITY_TVC_DIRECTORY];
  return CITY_TVC_DIRECTORY.filter((entry) =>
    [entry.city, entry.localAuthority, entry.committee].some((value) =>
      value.toLowerCase().includes(query),
    ),
  );
}

/**
 * Tier 1: General Central Statutory Process Guidance.
 * Kept intentionally distinct from local municipal implementation notices.
 */
export const STATUTORY_GUIDANCE = Object.freeze([
  {
    id: 'stat-survey-sec3',
    sourceId: 'src-street-vendors-act-2014',
    section: 'Section 3 — Survey of Street Vendors',
    tier: 'statutory',
    summary:
      'Outlines periodic survey of existing street vendors by the Town Vending Committee (TVC) within the local authority area (statutorily at least once every five years).',
    scopeNote:
      'This describes the central framework only. Survey schedules, cut-off dates, and enumerator lists are issued locally by each municipality/TVC.',
  },
  {
    id: 'stat-cov-sec4-5-6',
    sourceId: 'src-street-vendors-act-2014',
    section: 'Sections 4, 5 & 6 — Certificate of Vending & Categories',
    tier: 'statutory',
    summary:
      'Describes issuance of Certificates of Vending (CoV) by the TVC across categories (stationary, mobile, or any other category notified in the scheme), subject to undertakings and conditions.',
    scopeNote:
      'Actual application forms, category nomenclature, and fee schedules are prescribed in the applicable State/UT rules and scheme.',
  },
  {
    id: 'stat-renewal-sec8-9',
    sourceId: 'src-street-vendors-act-2014',
    section: 'Sections 8 & 9 — Validity, Renewal, Cancellation & Suspension',
    tier: 'statutory',
    summary:
      'Addresses certificate validity periods, renewal procedures, and conditions for cancellation or suspension after following prescribed process under the local scheme.',
    scopeNote:
      'Renewal timelines, late-fee terms, and digital/counter channels must be checked against your active local municipal notice.',
  },
  {
    id: 'stat-relocation-sec18',
    sourceId: 'src-street-vendors-act-2014',
    section: 'Section 18 — Relocation Notice Process',
    tier: 'statutory',
    summary:
      'Sets out procedural concepts for relocation of vendors, including written notice and opportunity norms as elaborated in the Act and applicable State/UT scheme.',
    scopeNote:
      'This workspace does not assess or declare whether any specific relocation notice is valid or invalid. Seek qualified legal aid or the Grievance Redressal Committee for adjudication.',
  },
  {
    id: 'stat-grc-sec20',
    sourceId: 'src-street-vendors-act-2014',
    section: 'Section 20 — Grievance Redressal Committee (GRC) & Appeals',
    tier: 'statutory',
    summary:
      'Provides for a Grievance Redressal Committee to examine vendor grievances and an appeal route to the local authority against committee decisions.',
    scopeNote:
      'Check the current State notification and municipal office order to confirm the active GRC chairperson, filing address, and appeal window.',
  },
  {
    id: 'stat-tvc-sec22',
    sourceId: 'src-street-vendors-act-2014',
    section: 'Sections 21 & 22 — Town Vending Committee & Vending Plan',
    tier: 'statutory',
    summary:
      'Describes constitution of the TVC and preparation of local vending plans every five years. A city may reconstitute or split ward-level/zonal TVCs over time.',
    scopeNote:
      'Confirm which committee currently holds jurisdiction over your ward/zone if municipal boundaries or TVC terms have changed.',
  },
]);

/**
 * Tier 2: Local Implementation Notice Types to Verify Independently.
 * These are NOT statutory rules; users must verify current local orders.
 */
export const LOCAL_IMPLEMENTATION_CHECKPOINTS = Object.freeze([
  {
    id: 'local-survey-list',
    title: 'Published TVC Survey Roll / Ward Notice',
    tier: 'local',
    detail:
      'Check the exact publication date, ward/zone list, objection window, and issuing officer signature on the municipal notice board or official ULB portal.',
  },
  {
    id: 'local-zone-notification',
    title: 'Revised Vending Zone Map / Schedule Circular',
    tier: 'local',
    detail:
      'Compare any new circular number and effective date against the earlier vending zone notification referenced on your certificate or survey slip.',
  },
  {
    id: 'local-renewal-circular',
    title: 'Renewal Window, Fee & Portal Notice',
    tier: 'local',
    detail:
      'Confirm whether the active Urban Local Body accepts online or in-person renewal, the notified maintenance fee, and receipt acknowledgement process.',
  },
  {
    id: 'local-tvc-reconstitution',
    title: 'TVC Constitution / Reconstitution Order',
    tier: 'local',
    detail:
      'Verify whether a newer municipal order transferred your vending area to a newly formed zonal TVC, merged municipality, or different office.',
  },
]);

/**
 * Step-by-step guidance on requesting a copy of survey records and identifying
 * the relevant Town Vending Committee or local authority.
 */
export const RECORD_REQUEST_STEPS = Object.freeze([
  {
    id: 'req-identify-body',
    title: '1. Identify the active Urban Local Body (ULB) and TVC',
    detail:
      'Note the city/town name, ward number, zone office, and notice issuer printed on your latest slip or circular. Confirm whether boundaries or committees were recently reorganized.',
  },
  {
    id: 'req-check-public-list',
    title: '2. Request inspection of the published survey extract',
    detail:
      'Ask the TVC Secretariat or municipal vending cell for the published survey roll/extract covering your ward, market name, and survey date range. Record the notice number and display date.',
  },
  {
    id: 'req-submit-written',
    title: '3. Submit a dated written request for a copy of your record',
    detail:
      'Include only the information the office requires, such as a survey slip/token number (if any), market or ward, and approximate survey date. Keep a stamped receipt, diary number, or portal acknowledgement.',
  },
  {
    id: 'req-pio-rti',
    title: '4. Ask about the municipal record-copy / RTI channel if unavailable',
    detail:
      'If survey entries or committee minutes are not supplied over the counter, note the name/designation of the Public Information Officer (PIO) or State RTI portal route for your local body.',
  },
  {
    id: 'req-avoid-sharing-sensitive',
    title: '5. Share masked references only where permitted',
    detail:
      'Do not attach unnecessary bank details, OTPs, or unmasked ID numbers to public correspondence. Check the municipality’s official document checklist for what originals are only shown for verification.',
  },
]);

export const EVIDENCE_CHECKLIST_GROUPS = Object.freeze([
  {
    id: 'omissions',
    title: 'Omissions (Missing Survey Entries)',
    description: 'Use when a vendor or family entry does not appear in a published survey list or extract.',
    items: [
      {
        id: 'om-survey-token',
        label: 'Copy of survey acknowledgement slip, token, or enumerator visit note',
        hint: 'Record date, ward/market name, and slip number if available.',
      },
      {
        id: 'om-site-history',
        label: 'Dated photographs, market receipts, or earlier municipal challans showing pitch presence',
        hint: 'Keep timestamps visible; avoid including bystanders’ private details.',
      },
      {
        id: 'om-extract-copy',
        label: 'Copy or photo of the published survey extract/page showing the omission',
        hint: 'Note the list title, publication date, and issuing committee name.',
      },
      {
        id: 'om-written-request',
        label: 'Dated written request asking to inspect or obtain survey records',
        hint: 'Save stamped receipt or portal diary reference.',
      },
      {
        id: 'om-previous-comm',
        label: 'Previous representations or meeting attendance records submitted to the TVC',
        hint: 'Include any response or acknowledgement received.',
      },
    ],
  },
  {
    id: 'incorrect_particulars',
    title: 'Incorrect Particulars / Duplicate Certificates',
    description: 'Use when name, category, location, zone, or certificate numbers conflict across records.',
    items: [
      {
        id: 'inc-cov-copies',
        label: 'Copies of each certificate or provisional card showing conflicting or duplicate numbers',
        hint: 'Mask full Aadhaar or bank account digits before printing or sharing summaries.',
      },
      {
        id: 'inc-category-proof',
        label: 'Record of actual vending category and operating timings (stationary / mobile / weekly haat)',
        hint: 'Compare against what is printed on the certificate or draft list.',
      },
      {
        id: 'inc-spelling-ref',
        label: 'Masked identity/address reference note matching the correction requested',
        hint: 'Carry originals only for authorized in-person verification if notified.',
      },
      {
        id: 'inc-renewal-receipt',
        label: 'Renewal submission acknowledgement and fee payment receipt (reference number only)',
        hint: 'Do not include full bank account numbers or UPI PINs in exported notes.',
      },
      {
        id: 'inc-jurisdiction-order',
        label: 'Notice or order showing the issuing committee/authority for each conflicting document',
        hint: 'Helps clarify whether an older record was superseded by a reconstituted TVC.',
      },
    ],
  },
  {
    id: 'relocation_notices',
    title: 'Relocation Notices & Zone Revisions',
    description: 'Use to organize documents after receiving a relocation notice or revised vending zone circular.',
    items: [
      {
        id: 'rel-written-notice',
        label: 'Copy of the written relocation or zone-revision notice with issue and service dates',
        hint: 'Check notice reference number, issuer designation, and stated deadline.',
      },
      {
        id: 'rel-prior-zone-map',
        label: 'Earlier vending zone map/notification compared against the revised circular',
        hint: 'Record effective dates and ward boundary references for both documents.',
      },
      {
        id: 'rel-proposed-site',
        label: 'Written details of any proposed alternate site or timing schedule mentioned in the notice',
        hint: 'Note distance, amenities, or access details objectively without concluding validity.',
      },
      {
        id: 'rel-hearing-record',
        label: 'Hearing notice, written objection submitted, and stamped acknowledgement',
        hint: 'Track attendance dates, attendees, and minutes requested.',
      },
      {
        id: 'rel-committee-change',
        label: 'Any order indicating change in TVC/zone jurisdiction or delegated notice issuer',
        hint: 'Note which office is listed for submitting responses or appeals.',
      },
    ],
  },
]);

export const EMPTY_CASE = Object.freeze({
  caseTitle: '',
  applicantLabel: '',
  municipality: '',
  wardOrLocality: '',
  surveyDate: '',
  surveyReference: '',
  surveyEntryStatus: 'present', // 'present' | 'missing' | 'partial' | 'unknown'
  vendingZone: 'vending_zone',
  previousVendingZone: '',
  zoneRevisionDate: '',
  zoneRevisionNoticeRef: '',
  certificateCategory: 'stationary',
  certificateNumber: '',
  certificateIssueDate: '',
  certificateExpiryDate: '',
  duplicateCertificateNumber: '',
  duplicateIssuingAuthority: '',
  noticeIssuer: 'tvc',
  originalIssuingAuthority: '',
  currentCommitteeName: '',
  committeeChanged: false,
  committeeChangeOrderRef: '',
  renewalSubmittedDate: '',
  renewalStatus: 'not_due', // 'not_due' | 'due_soon' | 'submitted_pending' | 'delayed' | 'renewed'
  objectionStatus: 'objection_drafting',
  relocationNoticeDate: '',
  relocationNoticeRef: '',
  localNoticeSummary: '',
  // Optional sensitive reference fields (ALWAYS masked in exports & masked preview)
  identityRef: '',
  bankAccountRef: '',
  bankIfscRef: '',
  contactPhone: '',
  contactEmail: '',
  notes: '',
  activeChecklistGroups: ['omissions', 'incorrect_particulars', 'relocation_notices'],
  checkedEvidence: {},
  evidenceNotes: {},
  timelineEntries: [],
});

/**
 * Five fictional sample scenarios covering every test case named in issue #5480:
 * 1. Missing survey entry
 * 2. Duplicate certificates
 * 3. Zone revision
 * 4. Renewal delay
 * 5. Changed committee jurisdiction
 */
export const SAMPLE_SCENARIOS = Object.freeze([
  {
    id: 'missing_survey',
    label: 'Missing Survey Entry',
    shortTag: 'Omission',
    description: 'Fictional vendor surveyed during ward drive whose name is omitted from the published draft roll.',
    data: {
      ...EMPTY_CASE,
      caseTitle: 'Sample: Missing Entry in Ward 14 Draft Survey Roll',
      applicantLabel: 'Fictional Vendor A (Tea Stall)',
      municipality: 'Demo Nagar Nigam',
      wardOrLocality: 'Ward 14 — Station Approach Natural Market',
      surveyDate: '2026-08-12',
      surveyReference: '',
      surveyEntryStatus: 'missing',
      vendingZone: 'natural_market',
      certificateCategory: 'provisional_or_unissued',
      noticeIssuer: 'tvc',
      originalIssuingAuthority: 'Demo Nagar Nigam TVC (North)',
      currentCommitteeName: 'Demo Nagar Nigam TVC (North)',
      renewalStatus: 'not_due',
      objectionStatus: 'objection_drafting',
      localNoticeSummary: 'Local draft notice DNC/TVC/2026/114 invites written omissions objections within the notified display window. Verify active dates directly with the TVC office.',
      identityRef: '4582 9103 7741',
      bankAccountRef: '391045672819',
      bankIfscRef: 'SBIN0004321',
      contactPhone: '9876501234',
      contactEmail: 'vendor.a@example.org',
      notes: 'Enumerator took photograph on 2026-08-12; draft list posted on 2026-10-05 omits this stall. Confirm with A/c ref 391045672819 not needed on objection form.',
      activeChecklistGroups: ['omissions'],
      checkedEvidence: {
        'om-site-history': true,
        'om-extract-copy': true,
      },
      evidenceNotes: {
        'om-survey-token': 'Only verbal token number recalled; requesting survey register copy.',
      },
      timelineEntries: [
        {
          id: 'tl-ms-1',
          date: '2026-08-12',
          type: 'official_update',
          authority: 'Ward 14 Survey Team',
          reference: 'FIELD-NOTE-0812',
          status: 'completed',
          followUpDate: '',
          notes: 'Survey team visited stall during morning round.',
        },
        {
          id: 'tl-ms-2',
          date: '2026-10-08',
          type: 'record_request',
          authority: 'Demo Nagar Nigam TVC Secretariat',
          reference: 'REQ-2026-441',
          status: 'pending_response',
          followUpDate: '2026-12-30',
          notes: 'Requested extract copy of Ward 14 survey roll covering 2026-08-12.',
        },
      ],
    },
  },
  {
    id: 'duplicate_certificate',
    label: 'Duplicate Certificates',
    shortTag: 'Duplicate CoV',
    description: 'Fictional record where two certificate entries share the same reference number with conflicting category details.',
    data: {
      ...EMPTY_CASE,
      caseTitle: 'Sample: Conflicting Duplicate Certificate Number',
      applicantLabel: 'Fictional Vendor B (Vegetable Cart)',
      municipality: 'Example Municipal Corporation',
      wardOrLocality: 'Ward 7 — Old Bus Stand Road',
      surveyDate: '2024-03-19',
      surveyReference: 'SRV-EMC-2024-0912',
      surveyEntryStatus: 'present',
      vendingZone: 'vending_zone',
      certificateCategory: 'mobile',
      certificateNumber: 'COV-EMC-2024-00418',
      certificateIssueDate: '2024-06-10',
      certificateExpiryDate: '2027-06-09',
      duplicateCertificateNumber: 'COV-EMC-2024-00418',
      duplicateIssuingAuthority: 'Example Municipal Corporation (Zone 2 Desk)',
      noticeIssuer: 'municipal_corporation',
      originalIssuingAuthority: 'Example Municipal Corporation TVC',
      currentCommitteeName: 'Example Municipal Corporation TVC',
      renewalStatus: 'not_due',
      objectionStatus: 'objection_submitted',
      localNoticeSummary: 'Local digitization notice EMC/IT/2026/29 announced portal migration of 2024 paper certificates. Confirm which certificate record is treated as active.',
      identityRef: 'ABCDE1234F',
      bankAccountRef: '50100234567890',
      bankIfscRef: 'HDFC0001234',
      contactPhone: '9123456789',
      notes: 'Portal shows stationary category on second PDF bearing the same number COV-EMC-2024-00418. Linked UPI vendor.b@okhdfcbank excluded from submission.',
      activeChecklistGroups: ['incorrect_particulars'],
      checkedEvidence: {
        'inc-cov-copies': true,
        'inc-category-proof': true,
      },
      evidenceNotes: {
        'inc-cov-copies': 'Both printed 2024 card and migrated 2026 PDF attached with masked ID.',
      },
      timelineEntries: [
        {
          id: 'tl-dc-1',
          date: '2026-11-04',
          type: 'objection_filing',
          authority: 'EMC Vending Cell',
          reference: 'OBJ-DUP-2026-77',
          status: 'submitted',
          followUpDate: '2026-12-28',
          notes: 'Submitted discrepancy note requesting written reconciliation of duplicate CoV number.',
        },
      ],
    },
  },
  {
    id: 'zone_revision',
    label: 'Zone Revision',
    shortTag: 'Zone Change',
    description: 'Fictional relocation notice following reclassification of a vending zone to restricted/no-vending.',
    data: {
      ...EMPTY_CASE,
      caseTitle: 'Sample: Vending Zone Reclassification & Relocation Notice',
      applicantLabel: 'Fictional Vendor C (Bookstall)',
      municipality: 'Sample Nagar Palika',
      wardOrLocality: 'Ward 22 — Library Crossing',
      surveyDate: '2023-11-02',
      surveyReference: 'SRV-SNP-2023-114',
      surveyEntryStatus: 'present',
      vendingZone: 'no_vending_zone',
      previousVendingZone: 'vending_zone',
      zoneRevisionDate: '2026-11-15',
      zoneRevisionNoticeRef: 'SNP/TVC/ZONE-REV/2026-88',
      certificateCategory: 'stationary',
      certificateNumber: 'COV-SNP-2024-0102',
      certificateIssueDate: '2024-01-15',
      certificateExpiryDate: '2027-01-14',
      noticeIssuer: 'municipal_corporation',
      originalIssuingAuthority: 'Sample Nagar Palika TVC',
      currentCommitteeName: 'Sample Nagar Palika TVC',
      renewalStatus: 'not_due',
      objectionStatus: 'relocation_notice_received',
      relocationNoticeDate: '2026-11-28',
      relocationNoticeRef: 'SNP/EST/REL/2026-219',
      localNoticeSummary: 'Local circular SNP/TVC/ZONE-REV/2026-88 lists Library Crossing under revised zone map. Does not by itself confirm final adjudication; verify minutes and hearing notice locally.',
      notes: 'Comparing 2024 vending zone map with 2026-11-15 revision circular before attending scheduled representation.',
      activeChecklistGroups: ['relocation_notices'],
      checkedEvidence: {
        'rel-written-notice': true,
        'rel-prior-zone-map': true,
      },
      timelineEntries: [
        {
          id: 'tl-zr-1',
          date: '2026-11-28',
          type: 'official_update',
          authority: 'Sample Nagar Palika Estate Wing',
          reference: 'SNP/EST/REL/2026-219',
          status: 'completed',
          followUpDate: '',
          notes: 'Written relocation notice delivered referencing revised zone map.',
        },
        {
          id: 'tl-zr-2',
          date: '2027-01-06',
          type: 'hearing',
          authority: 'Grievance / TVC Review Desk',
          reference: 'HRG-2027-019',
          status: 'scheduled',
          followUpDate: '2027-01-06',
          notes: 'Bring copies of both zone circulars and dated representation.',
        },
      ],
    },
  },
  {
    id: 'renewal_delay',
    label: 'Renewal Delay',
    shortTag: 'Renewal Delay',
    description: 'Fictional certificate expiry and renewal status recorded for follow-up; no processing window is implied.',
    data: {
      ...EMPTY_CASE,
      caseTitle: 'Sample: Delayed Certificate of Vending Renewal',
      applicantLabel: 'Fictional Vendor D (Flower Seller)',
      municipality: 'Model Urban Local Body',
      wardOrLocality: 'Ward 5 — East Market Gate',
      surveyDate: '2021-09-10',
      surveyReference: 'SRV-MULB-2021-503',
      surveyEntryStatus: 'present',
      vendingZone: 'restricted_vending_zone',
      certificateCategory: 'stationary',
      certificateNumber: 'COV-MULB-2021-0503',
      certificateIssueDate: '2021-12-01',
      certificateExpiryDate: '2026-11-30',
      noticeIssuer: 'tvc',
      originalIssuingAuthority: 'Model ULB TVC',
      currentCommitteeName: 'Model ULB TVC',
      renewalSubmittedDate: '2026-10-15',
      renewalStatus: 'delayed',
      objectionStatus: 'renewal_pending',
      localNoticeSummary: 'Fictional local renewal notice reference. Confirm the current processing status and any applicable timeline with the issuing office.',
      bankAccountRef: '998877665544',
      bankIfscRef: 'ICIC0002211',
      notes: 'Renewal form and receipt submitted on 2026-10-15; no written status update logged as of 2026-12-25 (71 days elapsed).',
      activeChecklistGroups: ['incorrect_particulars'],
      checkedEvidence: {
        'inc-renewal-receipt': true,
      },
      timelineEntries: [
        {
          id: 'tl-rd-1',
          date: '2026-10-15',
          type: 'objection_filing',
          authority: 'Model ULB Vending Desk',
          reference: 'REN-2026-3098',
          status: 'submitted',
          followUpDate: '',
          notes: 'Renewal packet submitted with acknowledgement slip.',
        },
        {
          id: 'tl-rd-2',
          date: '2026-12-02',
          type: 'response',
          authority: 'Ward 5 Helpdesk',
          reference: 'HD-REM-2026-12',
          status: 'pending_response',
          followUpDate: '2026-12-29',
          notes: 'Follow-up reminder logged; awaiting written update on certificate renewal.',
        },
      ],
    },
  },
  {
    id: 'changed_jurisdiction',
    label: 'Changed Committee Jurisdiction',
    shortTag: 'New TVC',
    description: 'Fictional municipal reorganization transferring a ward from an old TVC to a newly constituted zonal committee.',
    data: {
      ...EMPTY_CASE,
      caseTitle: 'Sample: Ward Transferred to Newly Constituted Zonal TVC',
      applicantLabel: 'Fictional Vendor E (Tailoring Kiosk)',
      municipality: 'Demo Metro Corporation (Zone C)',
      wardOrLocality: 'Ward 31 — Ring Road Market (formerly Ward 19)',
      surveyDate: '2022-05-04',
      surveyReference: 'SRV-OLDTVC-2022-884',
      surveyEntryStatus: 'partial',
      vendingZone: 'under_revision',
      certificateCategory: 'stationary',
      certificateNumber: 'COV-OLD-2022-884',
      certificateIssueDate: '2022-08-20',
      certificateExpiryDate: '2027-08-19',
      noticeIssuer: 'zone_committee',
      originalIssuingAuthority: 'Old Municipal Council TVC',
      currentCommitteeName: 'Demo Metro Zonal TVC — Zone C',
      committeeChanged: true,
      committeeChangeOrderRef: 'UDD/REORG/2026/402',
      renewalStatus: 'due_soon',
      objectionStatus: 'hearing_scheduled',
      localNoticeSummary: 'Reorganization notice UDD/REORG/2026/402 cites ward merger effective 2026-04-01. Confirm record transfer status between old and new TVC secretariats.',
      notes: 'Notice issued by Zone C Committee while original certificate was issued by Old Municipal Council TVC.',
      activeChecklistGroups: ['omissions', 'relocation_notices'],
      checkedEvidence: {
        'rel-committee-change': true,
        'om-written-request': true,
      },
      timelineEntries: [
        {
          id: 'tl-cj-1',
          date: '2026-09-12',
          type: 'record_request',
          authority: 'Demo Metro Zonal TVC — Zone C',
          reference: 'TRF-2026-109',
          status: 'pending_response',
          followUpDate: '2026-12-31',
          notes: 'Requested confirmation that 2022 survey file was transferred from old council.',
        },
        {
          id: 'tl-cj-2',
          date: '2027-01-11',
          type: 'hearing',
          authority: 'Zone C TVC Secretariat',
          reference: 'TVC-ZC-HRG-14',
          status: 'scheduled',
          followUpDate: '2027-01-11',
          notes: 'Verify active committee authority list and file number mapping.',
        },
      ],
    },
  },
]);
