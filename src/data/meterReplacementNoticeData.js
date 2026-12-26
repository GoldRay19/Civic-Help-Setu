/**
 * @file meterReplacementNoticeData.js
 * @description Domain catalog, authority-separated source records with version/amendment
 * history, guided citizen journey steps, required-vs-optional evidence checklist, and
 * plain-language glossary for Electricity Meter Replacement Notice and Consumption Dispute
 * Evidence (#6124).
 *
 * Scope & Non-Impersonation Notice:
 * - Civic Help Setu is an independent civic-information platform.
 * - All user-entered entries are strictly separated from officially confirmed references.
 * - No live utility status, guaranteed deadlines, fees, approvals, or outcomes are fabricated.
 */

export const REPLACEMENT_SCHEMA_VERSION = 'meter-replacement-dispute/v1';

export const ENTRY_ORIGINS = Object.freeze({
  USER_ENTERED: 'user_entered',
  OFFICIALLY_CONFIRMED_REF: 'officially_confirmed_ref',
});

export const ENTRY_ORIGIN_LABELS = Object.freeze({
  user_entered: {
    label: 'User-entered note',
    plainLabel: 'Added by you (not official status)',
    disclaimer: 'This entry was typed by the resident and has not been verified by a utility or regulator.',
  },
  officially_confirmed_ref: {
    label: 'Official reference cited',
    plainLabel: 'Copied from an official notice or slip',
    disclaimer: 'Resident-transcribed reference from a paper/portal document. Always confirm directly with the issuing utility.',
  },
});

export const VERIFICATION_STATUSES = Object.freeze({
  VERIFIED: 'verified',
  STALE: 'stale',
  CONFLICTING: 'conflicting',
  INCOMPLETE: 'incomplete',
  UNAVAILABLE: 'unavailable',
  SUPERSEDED: 'superseded',
  AWAITING_VERIFICATION: 'awaiting_verification',
});

export const JURISDICTION_LEVELS = Object.freeze([
  { id: 'national', label: 'National (Central Ministry / Statutory)', order: 1 },
  { id: 'state', label: 'State (Electricity Regulatory Commission)', order: 2 },
  { id: 'district', label: 'District / Zonal (CGRF & Ombudsman)', order: 3 },
  { id: 'municipal', label: 'Municipal (Local Body Coordination Note)', order: 4 },
  { id: 'agency', label: 'Agency-Specific (DISCOM / Meter Lab)', order: 5 },
]);

export const REPLACEMENT_NOTICE_TYPES = Object.freeze([
  {
    id: 'scheduled_smart_meter',
    label: 'Scheduled Smart / Prepaid Meter Replacement',
    plainLabel: 'Utility plans to install a new smart meter',
  },
  {
    id: 'defective_or_fast_meter',
    label: 'Defective / Fast / Stopped Meter Replacement',
    plainLabel: 'Meter reported faulty, fast, slow, or stuck',
  },
  {
    id: 'burnt_or_damaged_meter',
    label: 'Burnt / Physically Damaged Meter',
    plainLabel: 'Meter was burnt, cracked, or damaged',
  },
  {
    id: 'stolen_or_missing_meter',
    label: 'Stolen / Missing Meter Notice',
    plainLabel: 'Meter missing or stolen (keep police/utility acknowledgement)',
  },
  {
    id: 'periodic_calibration_swap',
    label: 'Periodic Testing / Calibration Swap',
    plainLabel: 'Routine replacement for calibration or age',
  },
  {
    id: 'consumer_requested_change',
    label: 'Consumer-Requested Meter Change',
    plainLabel: 'You asked the utility to replace or upgrade the meter',
  },
]);

export const METER_TEST_TYPES = Object.freeze([
  {
    id: 'check_meter_onsite',
    label: 'On-Site Check Meter Comparison',
    plainLabel: 'Second test meter run alongside yours on site',
  },
  {
    id: 'discom_lab_test',
    label: 'DISCOM Testing Laboratory',
    plainLabel: 'Meter sent to the electricity company lab',
  },
  {
    id: 'nabl_accredited_lab',
    label: 'Independent NABL-Accredited / State Lab',
    plainLabel: 'Independent certified lab test (if internal report is disputed)',
  },
]);

export const TEST_REQUEST_STATUSES = Object.freeze([
  { id: 'preparing', label: 'Preparing Request (Local Draft)', plainLabel: 'Not submitted yet' },
  { id: 'requested', label: 'Request Logged (User-Recorded)', plainLabel: 'You noted a request date' },
  { id: 'fee_paid_ref', label: 'Test Fee Receipt Referenced', plainLabel: 'You have a masked receipt reference' },
  { id: 'witnessed_scheduled', label: 'Witnessed Test Date Noted', plainLabel: 'Scheduled date noted locally' },
  { id: 'report_received', label: 'Report Copy Received', plainLabel: 'You received a test report copy' },
  { id: 'escalated', label: 'Escalated to CGRF / Ombudsman', plainLabel: 'Taken to grievance forum' },
]);

export const REPLACEMENT_JOURNEY_STEPS = Object.freeze([
  {
    id: 'notice_review',
    order: 1,
    label: 'Step 1: Review Replacement Notice',
    plainLabel: 'Check why and when the meter is being replaced',
    guidance:
      'Verify the issuing electricity company name, notice date, masked notice reference, and reason for replacement. Keep the original paper or SMS copy safely off this public tool.',
  },
  {
    id: 'reading_handoff',
    order: 2,
    label: 'Step 2: Record Old → New Meter Handoff',
    plainLabel: 'Write down old meter final reading and new meter starting reading',
    guidance:
      'Never open, break seals, or touch electrical wiring. Note visible serial numbers, old meter final reading, new meter opening reading, and sealing memo reference from the safe exterior display.',
  },
  {
    id: 'test_request',
    order: 3,
    label: 'Step 3: Track Meter Test Request (If Needed)',
    plainLabel: 'Ask for a witnessed meter accuracy test if consumption jumps',
    guidance:
      'If readings look unusually high after replacement or before removal, keep a masked record of any check-meter, DISCOM lab, or independent NABL lab request and receipt reference.',
  },
  {
    id: 'billing_dispute',
    order: 4,
    label: 'Step 4: Compare Pre- vs. Post-Replacement Bills',
    plainLabel: 'Compare typical past usage with billed units after replacement',
    guidance:
      'Use past 3–6 bills alongside your chronological readings to check whether billed units jumped sharply or skipped carrying forward the old meter closing reading accurately.',
  },
  {
    id: 'escalation_packet',
    order: 5,
    label: 'Step 5: Prepare Printable Packet & Official Escalation',
    plainLabel: 'Print or export your summary and follow official grievance forums',
    guidance:
      'Civic Help Setu does not submit complaints. Review your masked summary, redact sensitive details, and file directly through your DISCOM desk, CGRF, or State Electricity Ombudsman.',
  },
]);

export const REPLACEMENT_EVIDENCE_CHECKLIST = Object.freeze([
  {
    id: 'mrn-chk-notice-copy',
    stepId: 'notice_review',
    required: true,
    label: 'Meter replacement notice copy (date, issuing office & masked reference)',
    plainLabel: 'Copy of the replacement notice showing the date and company name',
    whyItHelps: 'Shows whether advance notice was issued and what reason the utility recorded for swapping the meter.',
  },
  {
    id: 'mrn-chk-old-serial-final',
    stepId: 'reading_handoff',
    required: true,
    label: 'Old meter serial number, final visible reading & safe dated photo',
    plainLabel: 'Old meter number and its final reading before removal',
    whyItHelps: 'Prevents closing units from being misread or billed twice during the transition to the new meter.',
  },
  {
    id: 'mrn-chk-new-serial-opening',
    stepId: 'reading_handoff',
    required: true,
    label: 'New meter serial number, opening reading & installation date',
    plainLabel: 'New meter number and its starting reading on day one',
    whyItHelps: 'Confirms the new meter started from zero (or a documented non-zero opening reading).',
  },
  {
    id: 'mrn-chk-sealing-memo',
    stepId: 'reading_handoff',
    required: true,
    label: 'Signed meter-change / sealing memo reference (masked)',
    plainLabel: 'Meter-change slip given by the technician after fitting the new meter',
    whyItHelps: 'Records old/new serial numbers, multiplying factor, seal status, and technician visit date.',
  },
  {
    id: 'mrn-chk-pre-post-bills',
    stepId: 'billing_dispute',
    required: true,
    label: 'At least 3 bills before replacement and first 1–2 bills after replacement',
    plainLabel: 'Past bills before the swap and new bills after the swap',
    whyItHelps: 'Provides a clear baseline so abnormal unit jumps or carryover errors are easy for reviewers to inspect.',
  },
  {
    id: 'mrn-chk-test-receipt',
    stepId: 'test_request',
    required: false,
    label: 'Meter test request acknowledgement or masked fee receipt (if requested)',
    plainLabel: 'Receipt for a meter test request (optional if no test requested)',
    whyItHelps: 'Documents the date you asked for a check meter or lab test under your State Supply Code.',
  },
  {
    id: 'mrn-chk-nabl-report',
    stepId: 'test_request',
    required: false,
    label: 'DISCOM or NABL-accredited lab calibration report (if completed)',
    plainLabel: 'Lab accuracy report copy (optional until testing finishes)',
    whyItHelps: 'Supports independent review of fast/slow meter claims without relying on estimates.',
  },
  {
    id: 'mrn-chk-multiplying-factor',
    stepId: 'reading_handoff',
    required: false,
    label: 'Multiplying factor (MF) & tariff category printed on bills',
    plainLabel: 'Multiplying factor shown on the bill (optional for standard homes)',
    whyItHelps: 'Changes in multiplying factor can make a normal reading look several times larger on the bill.',
  },
  {
    id: 'mrn-chk-cgrf-docket',
    stepId: 'escalation_packet',
    required: false,
    label: 'Prior DISCOM billing-desk docket number or written reply (for CGRF escalation)',
    plainLabel: 'Complaint number or reply from the electricity office (if escalating)',
    whyItHelps: 'CGRF and Ombudsman offices typically ask for proof that you approached the utility desk first.',
  },
]);

export const REPLACEMENT_GLOSSARY = Object.freeze([
  {
    term: 'Sealing / Meter-Change Memo',
    plainMeaning:
      'A written slip prepared when a technician removes the old meter and fits a new one, listing both serial numbers, final/opening readings, date, and seal condition.',
  },
  {
    term: 'Opening vs. Closing Reading',
    plainMeaning:
      'The closing (final) reading is the last number shown on the removed meter. The opening reading is the starting number on the newly installed meter.',
  },
  {
    term: 'Multiplying Factor (MF)',
    plainMeaning:
      'A number printed on electricity bills that multiplies the difference between two meter readings to get billed units. Usually 1 for standard domestic meters.',
  },
  {
    term: 'Smart Meter Swap Notice',
    plainMeaning:
      'An advance communication telling a resident that a distribution company intends to replace an existing meter with a smart meter under an approved programme.',
  },
  {
    term: 'Check Meter / Witnessed Test',
    plainMeaning:
      'Running a calibrated reference meter alongside your installed meter or testing the meter in a lab while you or your representative are invited to observe.',
  },
  {
    term: 'CGRF & Electricity Ombudsman',
    plainMeaning:
      'Independent statutory forums under Section 42(5) and 42(6) of the Electricity Act, 2003 where electricity consumers can escalate unresolved billing and meter disputes.',
  },
]);

/**
 * Authority-separated source registry with publication/effective dates, last-verified
 * timestamps, explicit verification statuses, and preserved version/amendment histories.
 * Only official government/regulator domains verified in the repository are cited.
 */
export const REPLACEMENT_AUTHORITATIVE_SOURCES = Object.freeze([
  {
    id: 'mrn-src-electricity-act-42',
    sourceName: 'Electricity Act, 2003 — Sections 42(5) & 42(6) (CGRF & Ombudsman)',
    issuingAuthority: 'Parliament of India / India Code',
    authorityLevel: 'national',
    jurisdiction: 'All India',
    guidanceKind: 'verified_source',
    url: 'https://indiacode.gov.in/',
    publicationDate: '2003-05-26',
    effectiveDate: '2003-06-10',
    lastVerifiedAt: '2026-12-11',
    reviewIntervalDays: 180,
    verificationStatus: VERIFICATION_STATUSES.VERIFIED,
    supersededById: null,
    conflictNote: '',
    missingFields: [],
    summary:
      'Establishes Consumer Grievance Redressal Forums (CGRF) at distribution licensees and an independent Electricity Ombudsman for unresolved consumer representations.',
    versionHistory: [
      {
        version: 'Act 36 of 2003',
        date: '2003-06-10',
        status: 'effective',
        summary: 'Statutory basis for Section 42(5) CGRF and Section 42(6) Electricity Ombudsman.',
      },
    ],
  },
  {
    id: 'mrn-src-mop-consumer-rules',
    sourceName: 'Electricity (Rights of Consumers) Rules, 2020 — Metering & Testing Framework',
    issuingAuthority: 'Ministry of Power, Government of India',
    authorityLevel: 'national',
    jurisdiction: 'All India',
    guidanceKind: 'verified_source',
    url: 'https://powermin.gov.in/en/content/electricity-rights-consumers-rules-2020',
    publicationDate: '2020-12-31',
    effectiveDate: '2020-12-31',
    lastVerifiedAt: '2026-12-10',
    reviewIntervalDays: 90,
    verificationStatus: VERIFICATION_STATUSES.VERIFIED,
    supersededById: null,
    conflictNote: '',
    missingFields: [],
    summary:
      'Sets national consumer-rights baseline for billing transparency, provisional billing caps, meter replacement handling, and consumer requests for meter testing. Exact state fees and timelines depend on SERC orders.',
    versionHistory: [
      {
        version: '2020 Base Rules',
        date: '2020-12-31',
        status: 'superseded',
        summary: 'Original rules notified by Ministry of Power.',
      },
      {
        version: 'Amended Consumer Rules Reference',
        date: '2024-02-22',
        status: 'effective',
        summary: 'Verify latest Ministry of Power gazette amendments directly on powermin.gov.in.',
      },
    ],
  },
  {
    id: 'mrn-src-cea-metering',
    sourceName: 'CEA (Installation and Operation of Meters) Regulations',
    issuingAuthority: 'Central Electricity Authority (CEA)',
    authorityLevel: 'national',
    jurisdiction: 'All India',
    guidanceKind: 'verified_source',
    url: 'https://cea.nic.in/regulations/',
    publicationDate: '2006-03-17',
    effectiveDate: '2006-03-17',
    lastVerifiedAt: '2026-12-05',
    reviewIntervalDays: 120,
    verificationStatus: VERIFICATION_STATUSES.VERIFIED,
    supersededById: null,
    conflictNote: '',
    missingFields: [],
    summary:
      'Covers technical standards, accuracy classes, seals, and calibration requirements for consumer meters and testing references.',
    versionHistory: [
      {
        version: '2006 Regulations',
        date: '2006-03-17',
        status: 'amended',
        summary: 'Base CEA metering regulation; check cea.nic.in for subsequent amendments.',
      },
    ],
  },
  {
    id: 'mrn-src-forum-of-regulators',
    sourceName: 'Forum of Regulators — State Electricity Regulatory Commission Index',
    issuingAuthority: 'Forum of Regulators (FoR)',
    authorityLevel: 'state',
    jurisdiction: 'All India',
    guidanceKind: 'verified_source',
    url: 'https://forumofregulators.gov.in/',
    publicationDate: '2024-01-01',
    effectiveDate: '2024-01-01',
    lastVerifiedAt: '2026-12-11',
    reviewIntervalDays: 120,
    verificationStatus: VERIFICATION_STATUSES.VERIFIED,
    supersededById: null,
    conflictNote: '',
    missingFields: [],
    summary:
      'Use this official index to reach your State Commission for state-specific Supply Code rules, meter replacement notices, testing fees, and tariff orders.',
    versionHistory: [
      {
        version: 'Directory Index',
        date: '2024-01-01',
        status: 'effective',
        summary: 'Official portal directory linking to SERCs across Indian states and UTs.',
      },
    ],
  },
  {
    id: 'mrn-src-derc-supply-code',
    sourceName: 'DERC (Supply Code and Performance Standards) Regulations — Defective & Replaced Meters',
    issuingAuthority: 'Delhi Electricity Regulatory Commission (DERC)',
    authorityLevel: 'state',
    jurisdiction: 'Delhi',
    guidanceKind: 'verified_source',
    url: 'https://www.derc.gov.in/regulations',
    publicationDate: '2017-08-17',
    effectiveDate: '2017-09-01',
    lastVerifiedAt: '2026-12-12',
    reviewIntervalDays: 60,
    verificationStatus: VERIFICATION_STATUSES.VERIFIED,
    supersededById: null,
    conflictNote: '',
    missingFields: [],
    summary:
      'Delhi-specific Supply Code rules governing meter testing, defective/burnt meter replacement, and billing reassessment. Do not apply Delhi-specific formulas to other states.',
    versionHistory: [
      {
        version: '2017 Supply Code',
        date: '2017-09-01',
        status: 'effective',
        summary: 'Verify subsequent DERC amendment orders before citing specific deadlines or fees.',
      },
    ],
  },
  {
    id: 'mrn-src-merc-supply-code-stale',
    sourceName: 'MERC (Electricity Supply Code and Standards of Performance) Regulations',
    issuingAuthority: 'Maharashtra Electricity Regulatory Commission (MERC)',
    authorityLevel: 'state',
    jurisdiction: 'Maharashtra',
    guidanceKind: 'verified_source',
    url: 'https://www.merc.gov.in/regulations/',
    publicationDate: '2021-01-29',
    effectiveDate: '2021-02-01',
    lastVerifiedAt: '2026-06-01',
    reviewIntervalDays: 90,
    verificationStatus: VERIFICATION_STATUSES.STALE,
    supersededById: null,
    conflictNote: '',
    missingFields: ['latestSmartMeterAmendmentRef'],
    summary:
      'Maharashtra state rules for meter inspection, replacement memos, and IGRC/CGRF escalation. Verification date is older than 90 days—re-check MERC website.',
    versionHistory: [
      {
        version: '2021 Supply Code',
        date: '2021-02-01',
        status: 'needs_recheck',
        summary: 'Last checked 2026-06-01; check for newer smart-meter replacement amendments.',
      },
    ],
  },
  {
    id: 'mrn-src-uperc-conflict',
    sourceName: 'UP Electricity Supply Code — Smart Meter & Provisional True-Up Rules',
    issuingAuthority: 'Uttar Pradesh Electricity Regulatory Commission (UPERC)',
    authorityLevel: 'state',
    jurisdiction: 'Uttar Pradesh',
    guidanceKind: 'verified_source',
    url: 'https://www.uperc.org/App_File/SupplyCode2005.pdf',
    publicationDate: '2005-02-18',
    effectiveDate: '2005-02-18',
    lastVerifiedAt: '2026-12-01',
    reviewIntervalDays: 60,
    verificationStatus: VERIFICATION_STATUSES.CONFLICTING,
    supersededById: null,
    conflictNote:
      'Reported tension between older 2005 post-paid meter replacement procedures and newer smart-prepaid operational circulars. Confirm current clause on uperc.org.',
    missingFields: ['currentAmendmentOrderNumber'],
    summary:
      'Uttar Pradesh state supply code reference. Flagged for conflicting circular guidance regarding smart-meter transition billing.',
    versionHistory: [
      {
        version: 'Supply Code 2005',
        date: '2005-02-18',
        status: 'conflicting',
        summary: 'Check subsequent UPERC amendment orders on uperc.org.',
      },
    ],
  },
  {
    id: 'mrn-src-uperc-old-draft-superseded',
    sourceName: 'Legacy Provisional Billing Summary Note (Archived)',
    issuingAuthority: 'Civic Help Setu Editorial Archive',
    authorityLevel: 'state',
    jurisdiction: 'Uttar Pradesh',
    guidanceKind: 'general_guidance',
    url: 'https://www.uperc.org',
    publicationDate: '2023-04-01',
    effectiveDate: '2023-04-01',
    lastVerifiedAt: '2024-03-01',
    reviewIntervalDays: 90,
    verificationStatus: VERIFICATION_STATUSES.SUPERSEDED,
    supersededById: 'mrn-src-uperc-conflict',
    conflictNote: 'Archived summary superseded by current UPERC Supply Code reference entry.',
    missingFields: [],
    summary: 'Historical summary retained strictly for audit and amendment comparison. Do not rely on this archived entry.',
    versionHistory: [
      {
        version: 'v1 Editorial Note',
        date: '2023-04-01',
        status: 'superseded',
        summary: 'Superseded by mrn-src-uperc-conflict.',
      },
    ],
  },
  {
    id: 'mrn-src-cgrf-district-guidance',
    sourceName: 'District CGRF & Electricity Ombudsman Representation Procedure (General Guidance)',
    issuingAuthority: 'State-Notified CGRF & Ombudsman Offices',
    authorityLevel: 'district',
    jurisdiction: 'All India',
    guidanceKind: 'general_guidance',
    url: 'https://forumofregulators.gov.in/',
    publicationDate: '2025-01-01',
    effectiveDate: '2025-01-01',
    lastVerifiedAt: '2026-12-10',
    reviewIntervalDays: 120,
    verificationStatus: VERIFICATION_STATUSES.INCOMPLETE,
    supersededById: null,
    conflictNote: '',
    missingFields: ['districtOfficeAddressList', 'filingFormDownloadUrl'],
    summary:
      'General guidance only: obtain exact CGRF filing forms, regional office addresses, and hearing schedules from your distribution licensee bill or State Commission website.',
    versionHistory: [
      {
        version: 'General Guidance v1',
        date: '2025-01-01',
        status: 'incomplete',
        summary: 'District-level office lists and forms are maintained separately by each DISCOM/SERC.',
      },
    ],
  },
  {
    id: 'mrn-src-municipal-boundary-note',
    sourceName: 'Municipal Body Boundary Notice (Electricity Meters vs. Municipal Water/Local Tax)',
    issuingAuthority: 'Civic Help Setu — Jurisdiction Reference',
    authorityLevel: 'municipal',
    jurisdiction: 'All India',
    guidanceKind: 'general_guidance',
    url: 'https://consumerhelpline.gov.in',
    publicationDate: '2026-01-15',
    effectiveDate: '2026-01-15',
    lastVerifiedAt: null,
    reviewIntervalDays: 90,
    verificationStatus: VERIFICATION_STATUSES.UNAVAILABLE,
    supersededById: null,
    conflictNote: '',
    missingFields: ['municipalSpecificElectricityRole'],
    summary:
      'Electricity meters are normally regulated by the State Electricity Regulatory Commission and operated by the DISCOM—not municipal water offices. Check this boundary before filing a complaint.',
    versionHistory: [
      {
        version: 'Boundary Note v1',
        date: '2026-01-15',
        status: 'unavailable',
        summary: 'No universal municipal authority exists for electricity metering; consult local DISCOM.',
      },
    ],
  },
  {
    id: 'mrn-src-nabl-lab-agency',
    sourceName: 'Agency-Level Witnessed Meter Testing & NABL Lab Verification',
    issuingAuthority: 'DISCOM Meter Testing Labs & NABL (nabl-india.org)',
    authorityLevel: 'agency',
    jurisdiction: 'All India',
    guidanceKind: 'verified_source',
    url: 'https://nabl-india.org',
    publicationDate: '2025-05-01',
    effectiveDate: '2025-05-01',
    lastVerifiedAt: '2026-11-28',
    reviewIntervalDays: 120,
    verificationStatus: VERIFICATION_STATUSES.VERIFIED,
    supersededById: null,
    conflictNote: '',
    missingFields: ['stateWiseLabFeeSchedule'],
    summary:
      'Meter test bookings, sealing memos, and laboratory fees are administered by the agency/DISCOM; verify accredited third-party laboratories directly on nabl-india.org.',
    versionHistory: [
      {
        version: 'Lab Verification Note',
        date: '2025-05-01',
        status: 'effective',
        summary: 'Confirm exact accredited lab availability and DISCOM referral rules locally.',
      },
    ],
  },
  {
    id: 'mrn-src-nch-helpline',
    sourceName: 'National Consumer Helpline (1915) — Parallel Facilitation Channel',
    issuingAuthority: 'Department of Consumer Affairs, Government of India',
    authorityLevel: 'national',
    jurisdiction: 'All India',
    guidanceKind: 'verified_source',
    url: 'https://consumerhelpline.gov.in',
    publicationDate: '2024-09-01',
    effectiveDate: '2024-09-01',
    lastVerifiedAt: '2026-12-16',
    reviewIntervalDays: 90,
    verificationStatus: VERIFICATION_STATUSES.VERIFIED,
    supersededById: null,
    conflictNote: '',
    missingFields: [],
    summary:
      'Advisory facilitation channel for logging unresolved utility service grievances alongside statutory DISCOM, CGRF, and Electricity Ombudsman proceedings.',
    versionHistory: [
      {
        version: 'NCH Facilitation Entry',
        date: '2024-09-01',
        status: 'effective',
        summary: 'Does not replace statutory Electricity Act Section 42(5)/(6) adjudication.',
      },
    ],
  },
]);

export const REPLACEMENT_DISCLAIMER =
  'Independent Civic Information Only: Civic Help Setu is not a government authority, electricity distribution company, CGRF, or Ombudsman. It does not file official requests, verify live utility case status, determine legal eligibility, or guarantee bill adjustment or resolution.';
