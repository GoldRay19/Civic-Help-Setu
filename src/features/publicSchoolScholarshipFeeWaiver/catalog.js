/**
 * @file catalog.js
 * @description Read-only official disclosure catalog for Public School Scholarship and
 * Fee Waiver Rule Comparison Across Education Boards (#5456).
 *
 * Non-invention & provenance rules:
 * - Every URL below is an official government/board portal referenced in this repository.
 * - Specific rupee amounts, waiver percentages, income ceilings, closing dates, and
 *   individual phone/email contacts are NOT fabricated. Where a rule depends on the active
 *   academic-year circular, it is explicitly marked `not_stated_in_source` / verify notice.
 * - Verified official disclosures live strictly separate from user-submitted observations
 *   and device-only private notes.
 */

export const REFERENCE_DATE = '2026-12-25';
export const STALE_AFTER_DAYS = 180;

export const NON_REPLACEMENT_NOTICE =
  'Information and follow-up workspace only: This tool helps residents locate official education board disclosures, compare terminology across jurisdictions, and organize enquiries and evidence. It does NOT determine eligibility, approve fee waivers, award scholarships, or replace the school, District/Block Education Officer (DEO/BEO), examination board, or scholarship portal authority.';

export const PRIVACY_NOTICE =
  'Privacy by default: Never enter passwords, OTPs, PINs, Aadhaar, PAN, bank account numbers, IFSC codes, student roll numbers, phone numbers, or email addresses. Do not upload sensitive documents here. Private notes stay only on your device.';

export const NON_FABRICATION_NOTICE =
  'No fabricated figures: Rupee amounts, income ceilings, waiver percentages, closing dates, and office contacts are intentionally omitted unless verified directly from an active circular. Always check the linked official source for the current academic year.';

export const DATA_LANES = Object.freeze({
  OFFICIAL_VERIFIED: 'official_verified',
  USER_OBSERVATION: 'user_observation',
  PRIVATE_NOTE: 'private_note',
});

export const INSTRUMENT_TYPES = Object.freeze([
  {
    id: 'statutory_free_education',
    label: 'Statutory Free Education (RTE)',
    definition:
      'Legal entitlement framework for elementary education (Classes I–VIII) under the RTE Act, 2009 — distinct from discretionary merit scholarships or exam-fee waivers.',
  },
  {
    id: 'scholarship',
    label: 'Scholarship',
    definition:
      'Financial grant or award paid toward study costs under notified central or state scheme guidelines (for example, via National Scholarship Portal or state portals). Not interchangeable with a school fee waiver.',
  },
  {
    id: 'fee_waiver',
    label: 'Fee Waiver / Exemption',
    definition:
      'Non-collection or cancellation of specified school, tuition, or examination fee heads under an active board, government, or institutional circular.',
  },
  {
    id: 'fee_concession',
    label: 'Fee Concession',
    definition:
      'Partial reduction of a notified fee head (such as examination or admission fee) subject to category, documentation, and academic-year circular conditions.',
  },
  {
    id: 'fee_reimbursement',
    label: 'Fee Reimbursement',
    definition:
      'Post-payment or verified-enrollment reimbursement against prescribed fee heads paid/payable under a state or central scheme — distinct from an upfront waiver.',
  },
]);

export const JURISDICTION_SCOPES = Object.freeze([
  { id: 'all', label: 'All Jurisdictions' },
  { id: 'central', label: 'Central / All-India' },
  { id: 'state_ut', label: 'State / UT Board' },
]);

export const STATUS_TERMINOLOGY = Object.freeze([
  {
    id: 'verified_current',
    label: 'Verified Current',
    meaning:
      'Official portal metadata was checked within the last 180 days with no unresolved conflicting notice logged in this catalog.',
    caution: 'Still confirm academic-year circulars and closing dates before applying.',
  },
  {
    id: 'stale',
    label: 'Stale (>180 days)',
    meaning:
      'Last-verified date is more than 180 days old relative to the reference date. Circulars, fee heads, or portal paths may have changed.',
    caution: 'Open the official source directly and submit a correction report if updated.',
  },
  {
    id: 'conflicting',
    label: 'Conflicting / Ambiguous',
    meaning:
      'Two notices, versions, or board/state disclosures overlap with potentially divergent rules, OR an unverified observation flags a discrepancy pending authority confirmation.',
    caution: 'Do not assume which rule prevails; seek written clarification from the responsible office.',
  },
  {
    id: 'superseded',
    label: 'Superseded Version',
    meaning:
      'An older academic-year circular or version preserved in version history for reference and comparison.',
    caution: 'Check the latest active circular before relying on historical terminology.',
  },
  {
    id: 'unverified_observation',
    label: 'Unverified User Observation',
    meaning:
      'A resident-submitted note or discrepancy report. It is strictly separated from verified official disclosures and is NOT an official finding.',
    caution: 'Must be corroborated against an official board or government circular.',
  },
  {
    id: 'not_stated_in_source',
    label: 'Not Stated in Reference Catalog',
    meaning:
      'Fee amount, income ceiling, percentage, or deadline varies by active circular or was not verified inside this static reference record.',
    caution: 'Never rely on third-party guesses; consult the official source URL.',
  },
]);

export const DEPENDENCY_LIBRARY = Object.freeze({
  bonafide_enrolment: 'School bonafide / current academic-year enrolment confirmation',
  udise_school_code: 'Recognised school UDISE+ / board affiliation code confirmation',
  income_cert: 'Valid financial-year income certificate (only if required by the active circular)',
  category_cert: 'Applicable statutory category or disability certificate (only if required by the active circular)',
  board_reg_record: 'Active board registration stage record (Classes IX–XII, where applicable)',
  fee_receipt_breakup: 'Official fee receipt separating tuition, exam, and other fee heads',
  single_benefit_check: 'Declaration checking overlap with any other active scholarship/waiver rule',
  institute_kyc: 'School/institute nodal officer verification & active portal KYC',
  digilocker_sync: 'Optional DigiLocker issued-document verification where supported by the board',
});

export const OFFICIAL_BOARD_RECORDS = Object.freeze([
  {
    id: 'rte-dsel-central',
    lane: DATA_LANES.OFFICIAL_VERIFIED,
    boardCode: 'RTE / DSEL',
    boardName: 'Ministry of Education — DSEL (RTE Framework)',
    jurisdiction: 'India (Central Framework; State/UT rules implement)',
    jurisdictionScope: 'central',
    instrumentType: 'statutory_free_education',
    classesCovered: 'Classes I–VIII (Elementary)',
    ruleTitle: 'Right of Children to Free and Compulsory Education (RTE) Act, 2009 Framework',
    version: '2026-27.v1',
    academicYear: '2026-27',
    sourceTitle: 'Department of School Education & Literacy — RTE Portal',
    sourceUrl: 'https://dsel.education.gov.in/rte',
    secondarySources: [
      { title: 'UDISE+ Official Portal', url: 'https://udiseplus.gov.in' },
    ],
    effectiveDate: '2010-04-01',
    publicationDate: '2009-08-27',
    lastVerifiedDate: '2026-12-19',
    recordStatus: 'active',
    conflictFlag: null,
    feeAmountNote: 'not_stated_in_source',
    deadlineNote: 'State/UT admission & fee-rule schedules vary; check active state RTE notification.',
    eligibilitySummary:
      'Provides the central statutory framework for elementary education (Classes I–VIII). Specific state notifications define local implementation, reimbursement mechanisms, and school-level documentation.',
    ruleScopeNote:
      'Does NOT automatically apply to Classes IX–XII or replace separate state-specific RTE rules, admission lotteries, or board exam-fee circulars.',
    authorityOwnership: {
      issuingAuthority: 'Department of School Education & Literacy (MoE) / Respective State Education Dept.',
      nodalOffice: 'Block / District Education Officer (BEO / DEO)',
      verificationBody: 'School Management & Local Education Authority',
      grievanceRoute: 'State RTE / Commission for Protection of Child Rights & State Education Dept. grievance route',
    },
    processStages: [
      {
        stageId: 'identify_school_scope',
        label: '1. Confirm school & class scope',
        owner: 'Resident / School office',
        terminology: 'Verify whether the school is government, aided, or private unaided and confirm the class band (I–VIII vs IX–XII).',
      },
      {
        stageId: 'check_state_rte_rules',
        label: '2. Read active State/UT RTE rules',
        owner: 'State Education Dept.',
        terminology: 'Implementation rules, fee-reimbursement schedules, and documentation differ across states and UTs.',
      },
      {
        stageId: 'document_fee_breakup',
        label: '3. Obtain written fee breakup if disputed',
        owner: 'School Accounts Office',
        terminology: 'Request itemised fee heads and the exact governing circular reference in writing.',
      },
      {
        stageId: 'escalate_written_enquiry',
        label: '4. File written enquiry if unresolved',
        owner: 'BEO / DEO',
        terminology: 'Attach copies (with sensitive IDs redacted) and retain a dated acknowledgement.',
      },
    ],
    notices: [
      {
        noticeId: 'rte-portal-ref',
        title: 'RTE Act 2009 Overview & State Implementation Reference',
        referenceLabel: 'Statute — RTE Act, 2009',
        status: 'active',
        date: '2026-12-19',
        summary: 'Official DSEL portal page pointing to statutory RTE framework; verify state-specific rules locally.',
      },
    ],
    dependencies: ['bonafide_enrolment', 'udise_school_code', 'fee_receipt_breakup'],
    versionHistory: [
      {
        version: '2025-26.v1',
        effectiveDate: '2025-04-01',
        status: 'superseded',
        summary: 'Prior academic-year reference entry; check current state implementation orders for 2026-27.',
      },
      {
        version: '2026-27.v1',
        effectiveDate: '2026-04-01',
        status: 'active',
        summary: 'Current catalog reference linked to DSEL RTE portal (last verified 2026-12-19).',
      },
    ],
  },
  {
    id: 'nsp-central-scholarships',
    lane: DATA_LANES.OFFICIAL_VERIFIED,
    boardCode: 'NSP',
    boardName: 'National Scholarship Portal (Central & Participating Schemes)',
    jurisdiction: 'India (All Boards — Scheme-Specific)',
    jurisdictionScope: 'central',
    instrumentType: 'scholarship',
    classesCovered: 'Pre-Matric & Post-Matric (Scheme-Specific)',
    ruleTitle: 'Central & Participating School Scholarship Disclosures via NSP',
    version: '2026-27.v1',
    academicYear: '2026-27',
    sourceTitle: 'National Scholarship Portal — All Scholarships',
    sourceUrl: 'https://scholarships.gov.in/All-Scholarships',
    secondarySources: [
      { title: 'National Scholarship Portal Home', url: 'https://scholarships.gov.in/' },
    ],
    effectiveDate: '2026-04-01',
    publicationDate: '2026-04-01',
    lastVerifiedDate: '2026-12-05',
    recordStatus: 'active',
    conflictFlag: null,
    feeAmountNote: 'not_stated_in_source',
    deadlineNote: 'Closing dates vary per scheme and academic cycle; verify on scholarships.gov.in/All-Scholarships.',
    eligibilitySummary:
      'Single official entry point for multiple centrally sponsored and participating state school scholarships. Each scheme publishes its own guidelines PDF, renewal rules, and overlap restrictions.',
    ruleScopeNote:
      'Holding an NSP scholarship does NOT automatically waive school tuition or board exam fees. Check each scheme guideline for whether combining with a fee waiver or state scholarship is restricted.',
    authorityOwnership: {
      issuingAuthority: 'Respective Central Ministry / Department hosting the scheme on NSP',
      nodalOffice: 'School Institute Nodal Officer (INO) & District/State Nodal Officer (DNO/SNO)',
      verificationBody: 'Institute KYC & Multi-level Nodal Verification',
      grievanceRoute: 'Scheme ministry grievance channel listed inside the active NSP scheme guideline',
    },
    processStages: [
      {
        stageId: 'check_scheme_guideline',
        label: '1. Select exact scheme guideline PDF',
        owner: 'Applicant / Parent',
        terminology: 'Verify whether the scheme is fresh or renewal, pre-matric or post-matric, and check active overlap restrictions.',
      },
      {
        stageId: 'institute_verification',
        label: '2. Institute Nodal Officer verification',
        owner: 'School INO',
        terminology: 'School verifies enrolment and institute KYC mapping on NSP before the notified deadline.',
      },
      {
        stageId: 'district_state_verification',
        label: '3. District / State Nodal Officer review',
        owner: 'DNO / SNO',
        terminology: 'Status terms like "defective" or "pending verification" require checking the exact portal remark.',
      },
      {
        stageId: 'sanction_and_disbursement',
        label: '4. Sanction & disbursement status',
        owner: 'Scheme Ministry / Bank',
        terminology: 'Distinguish "approved/sanctioned" from "payment initiated" and "credited".',
      },
    ],
    notices: [
      {
        noticeId: 'nsp-ay-2026-27',
        title: 'Academic Year 2026-27 Announcements',
        referenceLabel: 'NSP Home Announcements',
        status: 'active',
        date: '2026-12-05',
        summary: 'Home page indicates AY 2026-27 announcements. Always type scholarships.gov.in directly and avoid lookalike sites.',
      },
    ],
    dependencies: ['bonafide_enrolment', 'institute_kyc', 'income_cert', 'category_cert', 'single_benefit_check'],
    versionHistory: [
      {
        version: '2025-26.v1',
        effectiveDate: '2025-04-01',
        status: 'superseded',
        summary: 'Previous academic-year guideline set; do not rely on 2025-26 closing dates.',
      },
      {
        version: '2026-27.v1',
        effectiveDate: '2026-04-01',
        status: 'active',
        summary: 'Active catalog entry pointing to NSP All Scholarships directory.',
      },
    ],
  },
  {
    id: 'cbse-central',
    lane: DATA_LANES.OFFICIAL_VERIFIED,
    boardCode: 'CBSE',
    boardName: 'Central Board of Secondary Education (CBSE)',
    jurisdiction: 'India (CBSE-Affiliated Schools)',
    jurisdictionScope: 'central',
    instrumentType: 'fee_waiver',
    classesCovered: 'Classes IX–XII (Exam Fee & Board Scholarship Circulars)',
    ruleTitle: 'CBSE Board Scholarship & Examination Fee Concession Disclosures',
    version: '2026-27.v1',
    academicYear: '2026-27',
    sourceTitle: 'CBSE Official Website',
    sourceUrl: 'https://www.cbse.gov.in',
    secondarySources: [
      { title: 'DigiLocker Official Portal', url: 'https://www.digilocker.gov.in' },
      { title: 'COBSE Equivalence Framework', url: 'https://www.cobse.org.in' },
    ],
    effectiveDate: '2026-04-01',
    publicationDate: '2026-04-01',
    lastVerifiedDate: '2026-12-19',
    recordStatus: 'active',
    conflictFlag: null,
    feeAmountNote: 'not_stated_in_source',
    deadlineNote: 'Verify active CBSE LOC / circular deadlines on cbse.gov.in and through the school.',
    eligibilitySummary:
      'Board-level circulars govern examination-fee concessions and board-administered scholarship notifications (separate from school tuition fees, which are governed by state fee rules and school affiliation norms).',
    ruleScopeNote:
      'CBSE examination-fee concessions apply only as notified for the specific exam cycle and category. Do not assume CBSE rules override state tuition-fee regulations or private school fee circulars.',
    authorityOwnership: {
      issuingAuthority: 'Central Board of Secondary Education (CBSE)',
      nodalOffice: 'Affiliated School Principal / Regional Office',
      verificationBody: 'CBSE Regional Office & Scholarship Unit',
      grievanceRoute: 'CBSE Regional Office written representation per active circular',
    },
    processStages: [
      {
        stageId: 'check_cbse_circular',
        label: '1. Locate active-year CBSE circular',
        owner: 'Resident / School',
        terminology: 'Separate "Board scholarship scheme" notices from "Examination LOC fee concession" notices.',
      },
      {
        stageId: 'school_verification_loc',
        label: '2. School verification during registration/LOC',
        owner: 'Affiliated School',
        terminology: 'Confirm whether fee concession must be flagged before final List of Candidates (LOC) submission.',
      },
      {
        stageId: 'regional_office_review',
        label: '3. Regional Office acknowledgement & review',
        owner: 'CBSE Regional Office',
        terminology: 'Retain written school submission confirmation without sharing full ID numbers publicly.',
      },
    ],
    notices: [
      {
        noticeId: 'cbse-portal-check',
        title: 'CBSE Main Circulars & Scholarship Portal Entry',
        referenceLabel: 'Check active circular number on cbse.gov.in',
        status: 'active',
        date: '2026-12-19',
        summary: 'Consult latest Main Website circulars for the exact exam year; older notices may be superseded.',
      },
    ],
    dependencies: ['board_reg_record', 'bonafide_enrolment', 'fee_receipt_breakup', 'digilocker_sync'],
    versionHistory: [
      {
        version: '2025-26.v1',
        effectiveDate: '2025-04-01',
        status: 'superseded',
        summary: 'Prior exam cycle; fee schedules and submission dates require annual re-verification.',
      },
      {
        version: '2026-27.v1',
        effectiveDate: '2026-04-01',
        status: 'active',
        summary: 'Current CBSE portal reference entry (last verified 2026-12-19).',
      },
    ],
  },
  {
    id: 'cisce-central',
    lane: DATA_LANES.OFFICIAL_VERIFIED,
    boardCode: 'CISCE',
    boardName: 'Council for the Indian School Certificate Examinations (CISCE)',
    jurisdiction: 'India (ICSE / ISC Affiliated Schools)',
    jurisdictionScope: 'central',
    instrumentType: 'fee_concession',
    classesCovered: 'Classes IX–XII (ICSE / ISC)',
    ruleTitle: 'CISCE Affiliated School Fee & Board Exam Concession Reference',
    version: '2025-26.v1',
    academicYear: '2026-27',
    sourceTitle: 'CISCE Official Website',
    sourceUrl: 'https://cisce.org',
    secondarySources: [
      { title: 'COBSE Official Portal', url: 'https://www.cobse.org.in' },
    ],
    effectiveDate: '2025-04-01',
    publicationDate: '2025-04-01',
    lastVerifiedDate: '2025-11-10',
    recordStatus: 'active',
    conflictFlag: null,
    feeAmountNote: 'not_stated_in_source',
    deadlineNote: 'Confirm current academic-year notices through cisce.org and the affiliated school office.',
    eligibilitySummary:
      'CISCE sets examination regulations and circulars for ICSE/ISC schools; tuition-fee waivers and state scholarship eligibility are governed separately by state education rules and school policies.',
    ruleScopeNote:
      'Source verification date is over 180 days old in this catalog — explicitly flagged as stale so users re-verify on cisce.org before citing.',
    authorityOwnership: {
      issuingAuthority: 'CISCE Council',
      nodalOffice: 'Affiliated School Principal / Head of School',
      verificationBody: 'CISCE Council & State Education Dept. (for state scholarships)',
      grievanceRoute: 'School Management Committee / CISCE official communication channel',
    },
    processStages: [
      {
        stageId: 'confirm_fee_head',
        label: '1. Separate board fee vs school tuition',
        owner: 'Resident / School office',
        terminology: 'Clarify whether the enquiry covers ICSE/ISC examination fees or school-level tuition/other charges.',
      },
      {
        stageId: 'verify_current_notice',
        label: '2. Request current-year official circular',
        owner: 'Head of School',
        terminology: 'Ask for the dated written policy or board circular governing any concession.',
      },
      {
        stageId: 'check_external_scholarship',
        label: '3. Check NSP / State scholarship compatibility',
        owner: 'Applicant / School INO',
        terminology: 'Some state/central scholarships depend on school recognition code rather than board name alone.',
      },
    ],
    notices: [
      {
        noticeId: 'cisce-stale-ref',
        title: 'CISCE Official Portal Reference (Re-verification Due)',
        referenceLabel: 'No circular number pinned in catalog',
        status: 'stale',
        date: '2025-11-10',
        summary: 'Entry has exceeded 180-day freshness threshold. Verify active ICSE/ISC notices directly on cisce.org.',
      },
    ],
    dependencies: ['bonafide_enrolment', 'board_reg_record', 'fee_receipt_breakup'],
    versionHistory: [
      {
        version: '2025-26.v1',
        effectiveDate: '2025-04-01',
        status: 'active',
        summary: 'Last verified 2025-11-10 — requires fresh verification for 2026-27.',
      },
    ],
  },
  {
    id: 'nios-open-schooling',
    lane: DATA_LANES.OFFICIAL_VERIFIED,
    boardCode: 'NIOS',
    boardName: 'National Institute of Open Schooling (NIOS)',
    jurisdiction: 'India (Open & Distance Schooling)',
    jurisdictionScope: 'central',
    instrumentType: 'fee_concession',
    classesCovered: 'Secondary (Class X) & Senior Secondary (Class XII)',
    ruleTitle: 'NIOS Admission & Examination Fee Concession Disclosures',
    version: '2026-27.v1',
    academicYear: '2026-27',
    sourceTitle: 'NIOS Official Website',
    sourceUrl: 'https://www.nios.ac.in',
    secondarySources: [
      { title: 'COBSE Equivalence Framework', url: 'https://www.cobse.org.in' },
    ],
    effectiveDate: '2026-04-01',
    publicationDate: '2026-04-01',
    lastVerifiedDate: '2026-12-19',
    recordStatus: 'active',
    conflictFlag: null,
    feeAmountNote: 'not_stated_in_source',
    deadlineNote: 'Admission block & exam-fee windows follow the current NIOS prospectus on nios.ac.in.',
    eligibilitySummary:
      'Open-schooling prospectus specifies notified admission and fee-concession categories separately from regular day-school boards.',
    ruleScopeNote:
      'Study-mode rules differ: verify whether an external central/state scholarship covers open/distance learners before assuming eligibility.',
    authorityOwnership: {
      issuingAuthority: 'National Institute of Open Schooling (NIOS)',
      nodalOffice: 'NIOS Regional Centre / Accredited Institution (AI)',
      verificationBody: 'NIOS Admission / Examination Branch',
      grievanceRoute: 'NIOS Regional Centre & published public-grievance route',
    },
    processStages: [
      {
        stageId: 'check_prospectus_category',
        label: '1. Check current NIOS prospectus',
        owner: 'Learner / Parent',
        terminology: 'Verify admission block, concession category, and exact fee heads (admission vs exam vs practical).',
      },
      {
        stageId: 'verify_scholarship_study_mode',
        label: '2. Confirm open-school eligibility for external scholarships',
        owner: 'Learner / Scholarship Nodal Officer',
        terminology: 'Some scholarship schemes limit awards to regular/full-time schools only.',
      },
      {
        stageId: 'retain_regional_ack',
        label: '3. Track enquiry with Regional Centre',
        owner: 'NIOS Regional Centre',
        terminology: 'Keep dated correspondence and mask enrolment/reference numbers before sharing.',
      },
    ],
    notices: [
      {
        noticeId: 'nios-prospectus-note',
        title: 'NIOS Prospectus & Fee Notification Entry',
        referenceLabel: 'Current academic-year prospectus',
        status: 'active',
        date: '2026-12-19',
        summary: 'Confirm active block dates and fee concession clauses directly from nios.ac.in.',
      },
    ],
    dependencies: ['bonafide_enrolment', 'category_cert', 'single_benefit_check'],
    versionHistory: [
      {
        version: '2026-27.v1',
        effectiveDate: '2026-04-01',
        status: 'active',
        summary: 'Catalog entry aligned to NIOS official website verification.',
      },
    ],
  },
  {
    id: 'delhi-doe-edudel',
    lane: DATA_LANES.OFFICIAL_VERIFIED,
    boardCode: 'DL-DoE',
    boardName: 'Delhi Directorate of Education (Edudel)',
    jurisdiction: 'NCT of Delhi',
    jurisdictionScope: 'state_ut',
    instrumentType: 'fee_waiver',
    classesCovered: 'Government / Aided / Private Recognised Schools (Circular-Specific)',
    ruleTitle: 'Delhi DoE School Fee Regulation, Concessions & Circular Disclosures',
    version: '2026-27.v1',
    academicYear: '2026-27',
    sourceTitle: 'Directorate of Education, GNCTD (Edudel)',
    sourceUrl: 'https://www.edudel.nic.in',
    secondarySources: [
      { title: 'National Scholarship Portal', url: 'https://scholarships.gov.in/' },
    ],
    effectiveDate: '2026-04-01',
    publicationDate: '2026-04-01',
    lastVerifiedDate: '2026-12-19',
    recordStatus: 'conflicting_notice',
    conflictFlag:
      'Overlapping jurisdiction check: Schools in Delhi may be affiliated to CBSE while also governed by GNCTD Directorate of Education circulars on fee regulation and concessions. Compare both circulars rather than assuming one supersedes the other.',
    feeAmountNote: 'not_stated_in_source',
    deadlineNote: 'Verify active DoE circular timelines on edudel.nic.in.',
    eligibilitySummary:
      'Published circulars on Edudel address Delhi government/aided/private recognised school fee compliance, concessions, and state-level education support schemes.',
    ruleScopeNote:
      'Jurisdiction overlap: A CBSE-affiliated school in Delhi is subject to CBSE exam-fee rules AND applicable Delhi DoE school fee/admission circulars.',
    authorityOwnership: {
      issuingAuthority: 'Directorate of Education, Government of NCT of Delhi',
      nodalOffice: 'District / Zonal Deputy Director of Education (DDE)',
      verificationBody: 'School Head & Zonal Education Office',
      grievanceRoute: 'Zonal DDE / Delhi DoE public grievance channel',
    },
    processStages: [
      {
        stageId: 'check_edudel_circular',
        label: '1. Locate latest Edudel circular',
        owner: 'Resident / School',
        terminology: 'Confirm the exact circular date and whether it applies to government, aided, or private unaided schools.',
      },
      {
        stageId: 'reconcile_board_overlap',
        label: '2. Reconcile Delhi DoE vs Board (e.g., CBSE) rules',
        owner: 'School / Zonal DDE',
        terminology: 'Separate school tuition/annual fees (DoE) from board registration/exam fees (CBSE/board).',
      },
      {
        stageId: 'document_enquiry',
        label: '3. Submit written enquiry to Zonal DDE if conflicting',
        owner: 'Zonal DDE',
        terminology: 'Attach both circular titles/dates and request written confirmation of the governing rule.',
      },
    ],
    notices: [
      {
        noticeId: 'dl-overlap-notice',
        title: 'Dual-Authority Disclosure Note (DoE Circulars vs Board Exam Rules)',
        referenceLabel: 'Check active circular on edudel.nic.in',
        status: 'conflicting',
        date: '2026-12-19',
        summary: 'Residents frequently encounter separate rules for school tuition fees and board examination fees; verify both issuing authorities.',
      },
    ],
    dependencies: ['bonafide_enrolment', 'fee_receipt_breakup', 'udise_school_code', 'income_cert'],
    versionHistory: [
      {
        version: '2025-26.v1',
        effectiveDate: '2025-04-01',
        status: 'superseded',
        summary: 'Prior academic-year entry; confirm active 2026-27 DoE circulars.',
      },
      {
        version: '2026-27.v1',
        effectiveDate: '2026-04-01',
        status: 'active',
        summary: 'Flagged for dual-authority overlap check between DoE circulars and affiliated examination board rules.',
      },
    ],
  },
  {
    id: 'mh-msbshse',
    lane: DATA_LANES.OFFICIAL_VERIFIED,
    boardCode: 'MSBSHSE',
    boardName: 'Maharashtra State Board (MSBSHSE)',
    jurisdiction: 'Maharashtra',
    jurisdictionScope: 'state_ut',
    instrumentType: 'fee_concession',
    classesCovered: 'Classes IX–XII (SSC / HSC)',
    ruleTitle: 'Maharashtra State Board Fee Concession & Examination Notice Reference',
    version: '2026-27.v1',
    academicYear: '2026-27',
    sourceTitle: 'Maharashtra State Board of Secondary & Higher Secondary Education',
    sourceUrl: 'https://mahahsscboard.in',
    secondarySources: [
      { title: 'National Scholarship Portal', url: 'https://scholarships.gov.in/' },
    ],
    effectiveDate: '2026-04-01',
    publicationDate: '2026-04-01',
    lastVerifiedDate: '2026-12-19',
    recordStatus: 'active',
    conflictFlag: null,
    feeAmountNote: 'not_stated_in_source',
    deadlineNote: 'Confirm current SSC/HSC exam-fee and concession schedules on mahahsscboard.in.',
    eligibilitySummary:
      'State board notifications cover SSC/HSC examination fees and board-level fee rules; state tuition scholarships and reimbursements are handled by separate Maharashtra education/welfare departments.',
    ruleScopeNote:
      'Maharashtra state board exam-fee circulars do not replace central NSP or state scholarship portal guidelines.',
    authorityOwnership: {
      issuingAuthority: 'MSBSHSE (Divisional Boards) / Maharashtra School Education Dept.',
      nodalOffice: 'School Head / Divisional Board Office',
      verificationBody: 'Divisional Board & Education Officer (Secondary)',
      grievanceRoute: 'MSBSHSE Divisional Board written enquiry route',
    },
    processStages: [
      {
        stageId: 'identify_divisional_board',
        label: '1. Confirm divisional board & exam stream',
        owner: 'Resident / School',
        terminology: 'Identify SSC vs HSC and the applicable Maharashtra divisional board.',
      },
      {
        stageId: 'verify_fee_head_rule',
        label: '2. Check current exam-fee vs scholarship rule',
        owner: 'School Office',
        terminology: 'Separate board exam-fee concessions from state tuition/maintenance scholarships.',
      },
      {
        stageId: 'keep_school_ack',
        label: '3. Retain dated acknowledgement for concession requests',
        owner: 'School / Divisional Board',
        terminology: 'Confirm the active academic year is listed on the submitted form.',
      },
    ],
    notices: [
      {
        noticeId: 'mh-board-ref',
        title: 'MSBSHSE Official Board Notices Portal',
        referenceLabel: 'Verify active GR / circular on mahahsscboard.in',
        status: 'active',
        date: '2026-12-19',
        summary: 'Confirm latest SSC/HSC exam circular and applicable state Government Resolutions.',
      },
    ],
    dependencies: ['bonafide_enrolment', 'board_reg_record', 'fee_receipt_breakup', 'category_cert'],
    versionHistory: [
      {
        version: '2026-27.v1',
        effectiveDate: '2026-04-01',
        status: 'active',
        summary: 'Current Maharashtra state board catalog reference.',
      },
    ],
  },
  {
    id: 'up-upmsp-scholarship',
    lane: DATA_LANES.OFFICIAL_VERIFIED,
    boardCode: 'UPMSP',
    boardName: 'Uttar Pradesh Board (UPMSP) & UP Scholarship Portal',
    jurisdiction: 'Uttar Pradesh',
    jurisdictionScope: 'state_ut',
    instrumentType: 'fee_reimbursement',
    classesCovered: 'Pre-Matric (Classes IX–X) & Post-Matric (Classes XI–XII)',
    ruleTitle: 'UP Scholarship & Fee Reimbursement Disclosures (School Stage)',
    version: '2026-27.v1',
    academicYear: '2026-27',
    sourceTitle: 'Uttar Pradesh Scholarship & Fee Reimbursement Online System',
    sourceUrl: 'https://scholarship.up.gov.in',
    secondarySources: [
      { title: 'UPMSP Official Board Portal', url: 'https://upmsp.edu.in' },
    ],
    effectiveDate: '2026-04-01',
    publicationDate: '2026-04-01',
    lastVerifiedDate: '2026-12-19',
    recordStatus: 'active',
    conflictFlag: null,
    feeAmountNote: 'not_stated_in_source',
    deadlineNote: 'Verify current cycle timetable directly on scholarship.up.gov.in.',
    eligibilitySummary:
      'State portal publishes pre-matric and post-matric scholarship and fee-reimbursement guidelines, timetable notices, and institution verification workflows separate from UPMSP examination registration.',
    ruleScopeNote:
      'Fee reimbursement is NOT an upfront school fee waiver; confirm payment timelines and institution verification cut-offs on scholarship.up.gov.in.',
    authorityOwnership: {
      issuingAuthority: 'UP Social Welfare / Backward Class / Minority Welfare Dept. (scheme-specific) & UPMSP (exam rules)',
      nodalOffice: 'School Head / District Inspector of Schools (DIOS) & District Welfare Officer',
      verificationBody: 'Institution Forwarding & District Verification Committee',
      grievanceRoute: 'Departmental grievance route published on scholarship.up.gov.in',
    },
    processStages: [
      {
        stageId: 'check_timetable',
        label: '1. Confirm active academic-year timetable',
        owner: 'Applicant / School',
        terminology: 'Timetables for Pre-Matric and Post-Matric (Classes XI–XII) often differ from one another.',
      },
      {
        stageId: 'institution_forwarding',
        label: '2. Track school verification & forwarding',
        owner: 'School / DIOS',
        terminology: 'Ensure the status distinguishes "submitted by student" from "forwarded by institution".',
      },
      {
        stageId: 'district_reimbursement_status',
        label: '3. Track district committee & disbursement notice',
        owner: 'District Welfare Officer',
        terminology: 'Never enter passwords, OTPs, or bank numbers in third-party trackers.',
      },
    ],
    notices: [
      {
        noticeId: 'up-portal-ref',
        title: 'UP Scholarship & Fee Reimbursement Portal Notice Board',
        referenceLabel: 'Current academic-year timetable PDF',
        status: 'active',
        date: '2026-12-19',
        summary: 'Confirm active cycle dates and separate scholarship vs fee-reimbursement status definitions.',
      },
    ],
    dependencies: ['bonafide_enrolment', 'income_cert', 'category_cert', 'institute_kyc', 'fee_receipt_breakup'],
    versionHistory: [
      {
        version: '2026-27.v1',
        effectiveDate: '2026-04-01',
        status: 'active',
        summary: 'Verified UP Scholarship portal and UPMSP secondary reference.',
      },
    ],
  },
  {
    id: 'ka-kseab',
    lane: DATA_LANES.OFFICIAL_VERIFIED,
    boardCode: 'KSEAB',
    boardName: 'Karnataka School Examination and Assessment Board (KSEAB)',
    jurisdiction: 'Karnataka',
    jurisdictionScope: 'state_ut',
    instrumentType: 'fee_concession',
    classesCovered: 'SSLC / PUC (State Board Schools)',
    ruleTitle: 'Karnataka KSEAB Examination Fee & Concession Circular Reference',
    version: '2026-27.v1',
    academicYear: '2026-27',
    sourceTitle: 'Karnataka School Examination and Assessment Board',
    sourceUrl: 'https://kseab.karnataka.gov.in',
    secondarySources: [
      { title: 'National Scholarship Portal', url: 'https://scholarships.gov.in/' },
    ],
    effectiveDate: '2026-04-01',
    publicationDate: '2026-04-01',
    lastVerifiedDate: '2026-12-19',
    recordStatus: 'active',
    conflictFlag: null,
    feeAmountNote: 'not_stated_in_source',
    deadlineNote: 'Confirm active SSLC/PUC exam-fee circulars on kseab.karnataka.gov.in.',
    eligibilitySummary:
      'KSEAB publishes state examination notifications and fee circulars; separate Karnataka welfare/scholarship schemes publish independent eligibility and reimbursement criteria.',
    ruleScopeNote:
      'Verify whether any fee concession applies to examination fees only or also to school/college tuition fees under a separate department order.',
    authorityOwnership: {
      issuingAuthority: 'Karnataka School Examination and Assessment Board (KSEAB)',
      nodalOffice: 'School Head / Block & Deputy Director of Public Instruction (DDPI)',
      verificationBody: 'KSEAB & District Education Office',
      grievanceRoute: 'DDPI / KSEAB official enquiry channel',
    },
    processStages: [
      {
        stageId: 'check_kseab_notice',
        label: '1. Check latest KSEAB exam-fee circular',
        owner: 'Resident / School',
        terminology: 'Verify academic year and SSLC/PUC level before relying on fee exemptions.',
      },
      {
        stageId: 'confirm_fee_breakup',
        label: '2. Request itemised receipt from school',
        owner: 'School Accounts',
        terminology: 'Distinguish board exam fee from school/other fees.',
      },
    ],
    notices: [
      {
        noticeId: 'ka-kseab-ref',
        title: 'KSEAB Official Circular Portal',
        referenceLabel: 'Verify active SSLC/PUC notice',
        status: 'active',
        date: '2026-12-19',
        summary: 'Consult kseab.karnataka.gov.in for current exam-fee notifications.',
      },
    ],
    dependencies: ['bonafide_enrolment', 'board_reg_record', 'fee_receipt_breakup'],
    versionHistory: [
      {
        version: '2026-27.v1',
        effectiveDate: '2026-04-01',
        status: 'active',
        summary: 'Active KSEAB portal reference.',
      },
    ],
  },
  {
    id: 'tn-dge',
    lane: DATA_LANES.OFFICIAL_VERIFIED,
    boardCode: 'TN-DGE',
    boardName: 'Tamil Nadu Directorate of Government Examinations (DGE)',
    jurisdiction: 'Tamil Nadu',
    jurisdictionScope: 'state_ut',
    instrumentType: 'fee_waiver',
    classesCovered: 'Classes X, XI & XII (State Board)',
    ruleTitle: 'Tamil Nadu DGE Examination Fee & Exemption Notice Reference',
    version: '2026-27.v1',
    academicYear: '2026-27',
    sourceTitle: 'Directorate of Government Examinations, Tamil Nadu',
    sourceUrl: 'https://www.dge.tn.gov.in',
    secondarySources: [
      { title: 'National Scholarship Portal', url: 'https://scholarships.gov.in/' },
    ],
    effectiveDate: '2026-04-01',
    publicationDate: '2026-04-01',
    lastVerifiedDate: '2026-12-19',
    recordStatus: 'active',
    conflictFlag: null,
    feeAmountNote: 'not_stated_in_source',
    deadlineNote: 'Confirm active examination fee and exemption schedules on dge.tn.gov.in.',
    eligibilitySummary:
      'DGE Tamil Nadu publishes SSLC/HSC examination fee notifications and exemption orders separately from state welfare scholarships and school-level fee regulations.',
    ruleScopeNote:
      'Medium-of-instruction, school category, and exam-attempt rules vary by Government Order (G.O.). Confirm the active G.O. before assuming exemption.',
    authorityOwnership: {
      issuingAuthority: 'Directorate of Government Examinations (DGE), Tamil Nadu',
      nodalOffice: 'School Head / Chief Educational Officer (CEO)',
      verificationBody: 'DGE Regional Office & CEO',
      grievanceRoute: 'CEO / DGE written enquiry channel',
    },
    processStages: [
      {
        stageId: 'check_dge_go',
        label: '1. Confirm active exam circular / G.O.',
        owner: 'Resident / School',
        terminology: 'Verify whether exemption covers regular candidates only or also private/supplemental candidates.',
      },
      {
        stageId: 'confirm_receipt',
        label: '2. Match school collection against official circular',
        owner: 'School Office',
        terminology: 'Ask for written fee breakup referencing the active DGE order.',
      },
    ],
    notices: [
      {
        noticeId: 'tn-dge-ref',
        title: 'TN DGE Official Notifications Portal',
        referenceLabel: 'Verify active G.O. / circular on dge.tn.gov.in',
        status: 'active',
        date: '2026-12-19',
        summary: 'Current examination-fee and exemption notifications must be checked per exam cycle.',
      },
    ],
    dependencies: ['bonafide_enrolment', 'board_reg_record', 'fee_receipt_breakup'],
    versionHistory: [
      {
        version: '2026-27.v1',
        effectiveDate: '2026-04-01',
        status: 'active',
        summary: 'Current TN DGE catalog reference.',
      },
    ],
  },
  {
    id: 'wb-wbbse-scholarship',
    lane: DATA_LANES.OFFICIAL_VERIFIED,
    boardCode: 'WBBSE',
    boardName: 'West Bengal Board (WBBSE) & Minority Scholarship Portal',
    jurisdiction: 'West Bengal',
    jurisdictionScope: 'state_ut',
    instrumentType: 'scholarship',
    classesCovered: 'Classes V–X (Board & State Schemes — Scheme-Specific)',
    ruleTitle: 'West Bengal Secondary Board & State Scholarship Reference',
    version: '2026-27.v1',
    academicYear: '2026-27',
    sourceTitle: 'West Bengal Board of Secondary Education (WBBSE)',
    sourceUrl: 'https://wbbse.wb.gov.in',
    secondarySources: [
      { title: 'WBMDFC Aikyashree Scholarship Portal', url: 'https://wbmdfcscholarship.in' },
    ],
    effectiveDate: '2026-04-01',
    publicationDate: '2026-04-01',
    lastVerifiedDate: '2026-12-19',
    recordStatus: 'active',
    conflictFlag: null,
    feeAmountNote: 'not_stated_in_source',
    deadlineNote: 'Verify active scheme dates on wbmdfcscholarship.in and board exam notices on wbbse.wb.gov.in.',
    eligibilitySummary:
      'Separates WBBSE board/examination disclosures from dedicated West Bengal scholarship portals such as Aikyashree (for eligible minority-community schemes).',
    ruleScopeNote:
      'Do not assume every state scholarship applies to all boards or categories; verify scheme-specific board coverage on the official portal.',
    authorityOwnership: {
      issuingAuthority: 'WBBSE (board rules) / Respective WB Scholarship Department (scheme rules)',
      nodalOffice: 'School Head / District Inspector of Schools (SE)',
      verificationBody: 'School Verification & District Scholarship Nodal Office',
      grievanceRoute: 'Relevant portal helpdesk or DI (SE) office',
    },
    processStages: [
      {
        stageId: 'separate_board_vs_scheme',
        label: '1. Separate board exam notice vs state scholarship',
        owner: 'Resident / School',
        terminology: 'Use WBBSE for exam-fee rules and the relevant scholarship portal for cash awards/stipends.',
      },
      {
        stageId: 'track_institute_verification',
        label: '2. Track school verification status',
        owner: 'School Office',
        terminology: 'Retain acknowledgement reference privately; never share bank details publicly.',
      },
    ],
    notices: [
      {
        noticeId: 'wb-board-ref',
        title: 'WBBSE & State Scholarship Portal Reference',
        referenceLabel: 'Verify active academic-year notices',
        status: 'active',
        date: '2026-12-19',
        summary: 'Confirm scheme-specific eligibility and board coverage on official portals.',
      },
    ],
    dependencies: ['bonafide_enrolment', 'udise_school_code', 'income_cert', 'single_benefit_check'],
    versionHistory: [
      {
        version: '2026-27.v1',
        effectiveDate: '2026-04-01',
        status: 'active',
        summary: 'Current West Bengal catalog reference.',
      },
    ],
  },
  {
    id: 'rj-rbse',
    lane: DATA_LANES.OFFICIAL_VERIFIED,
    boardCode: 'RBSE',
    boardName: 'Board of Secondary Education, Rajasthan (RBSE)',
    jurisdiction: 'Rajasthan',
    jurisdictionScope: 'state_ut',
    instrumentType: 'fee_concession',
    classesCovered: 'Classes IX–XII (State Board)',
    ruleTitle: 'Rajasthan RBSE Examination Fee & Concession Circular Reference',
    version: '2025-26.v1',
    academicYear: '2026-27',
    sourceTitle: 'Board of Secondary Education, Rajasthan (RBSE)',
    sourceUrl: 'https://rajeduboard.rajasthan.gov.in',
    secondarySources: [
      { title: 'National Scholarship Portal', url: 'https://scholarships.gov.in/' },
    ],
    effectiveDate: '2025-07-01',
    publicationDate: '2025-07-01',
    lastVerifiedDate: '2025-10-15',
    recordStatus: 'active',
    conflictFlag: null,
    feeAmountNote: 'not_stated_in_source',
    deadlineNote: 'Confirm current academic-year notices directly on rajeduboard.rajasthan.gov.in.',
    eligibilitySummary:
      'RBSE issues board exam circulars, fee structures, and notified concession categories annually. State scholarship portals remain separate.',
    ruleScopeNote:
      'Source metadata is more than 180 days old in this reference catalog — flagged as stale pending fresh check on rajeduboard.rajasthan.gov.in.',
    authorityOwnership: {
      issuingAuthority: 'Board of Secondary Education, Rajasthan (RBSE), Ajmer',
      nodalOffice: 'School Head / District Education Officer (DEO)',
      verificationBody: 'RBSE Examination Branch',
      grievanceRoute: 'DEO / RBSE official enquiry route',
    },
    processStages: [
      {
        stageId: 'verify_rbse_circular',
        label: '1. Verify latest academic-year RBSE circular',
        owner: 'Resident / School',
        terminology: 'Re-check exam fee schedules and concession annexures before paying fees.',
      },
      {
        stageId: 'confirm_receipt_rbse',
        label: '2. Keep itemised receipt & written enquiry copy',
        owner: 'School Office',
        terminology: 'Request board circular reference if a concession is declined.',
      },
    ],
    notices: [
      {
        noticeId: 'rj-rbse-stale',
        title: 'RBSE Official Portal Reference (Re-verification Due)',
        referenceLabel: 'Check latest annual circular',
        status: 'stale',
        date: '2025-10-15',
        summary: 'Entry exceeds 180-day verification threshold; verify directly before relying.',
      },
    ],
    dependencies: ['bonafide_enrolment', 'board_reg_record', 'fee_receipt_breakup'],
    versionHistory: [
      {
        version: '2025-26.v1',
        effectiveDate: '2025-07-01',
        status: 'active',
        summary: 'Last verified 2025-10-15 — re-verification due for 2026-27.',
      },
    ],
  },
]);

export const DEFAULT_CHECKLIST_ITEMS = Object.freeze([
  {
    id: 'chk-instrument-type',
    category: 'Scope & Terminology',
    label: 'Confirm whether the rule is a scholarship, fee waiver, fee concession, reimbursement, or RTE free-education rule',
  },
  {
    id: 'chk-jurisdiction-board',
    category: 'Scope & Terminology',
    label: 'Record both the education board (e.g., CBSE, CISCE, State Board) AND the state/UT jurisdiction',
  },
  {
    id: 'chk-active-year-circular',
    category: 'Official Source',
    label: 'Locate the active academic-year official circular URL and note its publication/effective date',
  },
  {
    id: 'chk-fee-breakup',
    category: 'Evidence',
    label: 'Collect an official fee receipt separating tuition, examination, lab/activity, and other fee heads',
  },
  {
    id: 'chk-dependencies',
    category: 'Evidence',
    label: 'Check only those documents explicitly required by the active circular (bonafide, income, category, or UDISE+ code)',
  },
  {
    id: 'chk-overlap-check',
    category: 'Dependencies',
    label: 'Verify whether combining a scholarship with a fee waiver or reimbursement is restricted under scheme guidelines',
  },
  {
    id: 'chk-nodal-owner',
    category: 'Follow-Up',
    label: 'Identify the responsible authority owner (School INO, Principal, BEO/DEO, or Board Regional Office)',
  },
  {
    id: 'chk-redact-private-copy',
    category: 'Privacy',
    label: 'Redact full identity numbers, bank accounts, OTPs, and phone numbers before sharing any enquiry summary',
  },
  {
    id: 'chk-dated-ack',
    category: 'Follow-Up',
    label: 'Retain a dated written acknowledgement and verify any appeal/grievance timelines directly with the office',
  },
]);

export const DEFAULT_MILESTONES = Object.freeze([
  {
    id: 'ms-locate-circular',
    title: 'Locate active academic-year official circular',
    ownerRole: 'Resident / Parent',
    dependency: 'Official board or portal URL',
    status: 'not_started',
    targetNote: 'Confirm publication date & effective date directly on the portal.',
    maskedAckRef: '',
    history: [],
  },
  {
    id: 'ms-request-fee-breakup',
    title: 'Request itemised school fee breakup & governing rule',
    ownerRole: 'School Accounts / Head of School',
    dependency: 'Current fee receipt',
    status: 'not_started',
    targetNote: 'Separate tuition, exam, and discretionary fee heads.',
    maskedAckRef: '',
    history: [],
  },
  {
    id: 'ms-school-verification',
    title: 'Confirm school / Institute Nodal Officer verification',
    ownerRole: 'School INO / Principal',
    dependency: 'Bonafide enrolment & UDISE+ / board code',
    status: 'not_started',
    targetNote: 'Record exact portal status wording and check date.',
    maskedAckRef: '',
    history: [],
  },
  {
    id: 'ms-authority-enquiry',
    title: 'Submit written clarification / follow-up if unclear or conflicting',
    ownerRole: 'BEO / DEO / Board Regional Office',
    dependency: 'Redacted copy of circular & acknowledgement',
    status: 'not_started',
    targetNote: 'Do not assume approval or deadline extensions without written reply.',
    maskedAckRef: '',
    history: [],
  },
]);

export const OBSERVATION_CATEGORIES = Object.freeze([
  { id: 'circular_updated', label: 'Newer academic-year circular published' },
  { id: 'stale_link', label: 'Official link changed, moved, or broken' },
  { id: 'conflicting_notice', label: 'Conflicting rule between board and state/school' },
  { id: 'terminology_unclear', label: 'Unclear status wording or fee head distinction' },
  { id: 'other', label: 'Other factual metadata correction' },
]);
