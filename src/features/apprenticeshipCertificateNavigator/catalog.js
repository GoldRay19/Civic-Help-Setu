/**
 * Reference catalog for the Government Apprenticeship Certificate Verification
 * and Record Correction Navigator (Issue #5497).
 *
 * Dates reflect static curated reference metadata — always confirm live rules,
 * portal workflows, and SLA windows on the official government portals listed below.
 */

export const STORAGE_KEY = 'chs_apprenticeship_cert_navigator_v1';
export const CATALOG_REVIEWED_ON = '2026-12-25';

export const VERIFICATION_BOUNDARY = {
  title: 'What certificate verification does — and does not — guarantee',
  verificationMeans: [
    'Confirms whether the stated apprenticeship completion record, trade, training period, and assessment status appear consistently across the official portal and issuing authority records.',
    'Helps identify which record holder (employer/establishment, training provider/BTP, or official portal authority) must initiate or approve a correction before re-issuing or updating a record.',
    'Documents discrepancies and follow-up acknowledgements so your correction request can be tracked or escalated cleanly.',
  ],
  doesNotGuarantee: [
    'Not a guarantee of qualification equivalence or statutory recognition by every recruiting board, university, licensing body, or foreign credential evaluator — confirm acceptance rules directly with the receiving authority.',
    'Not a guarantee of employment, campus placement, reservation eligibility, stipend payout, or regulatory licence.',
    'This workspace does not connect live to government portals, verify QR signatures, or submit official correction requests on your behalf.',
  ],
  shortDisclaimer:
    'Certificate verification confirms record consistency only. It does NOT guarantee qualification recognition, licensing equivalence, or employment/placement.',
};

export const PRIVACY_NOTICE =
  'Do NOT enter full Aadhaar numbers, PAN, bank account/IFSC numbers, passwords, OTPs, PINs, CVVs, bearer tokens, or full certificate QR secrets / signed verification URLs. Use short masked references only (for example, ASSMT-****-42).';

export const OFFICIAL_PORTALS = [
  {
    id: 'naps',
    name: 'Apprenticeship India (NAPS)',
    shortName: 'NAPS',
    owner: 'Ministry of Skill Development and Entrepreneurship (MSDE) / DGT',
    url: 'https://www.apprenticeshipindia.gov.in/',
    sourceUrl: 'https://www.msde.gov.in/offerings/schemes-and-services/details/national-apprenticeship-promotion-scheme-naps-YjM4ATMtQWa?persona=Business-owner',
    helpdeskNote: 'Use the official candidate grievance / helpdesk option inside your signed-in portal or published state adviser directory.',
    scope: 'Designated & optional trade apprenticeships, contracts, attendance, assessment registration, and NAC workflows.',
    sourceDate: null,
    sourceDateNote: 'Publication or effective date is not stated on the linked MSDE page.',
    lastReviewed: '2026-12-25',
    sourceReviewStatus: 'reviewed',
    ownershipType: 'Central Apprenticeship Portal',
    supportsLegacy: false,
    supportsTrades: ['Designated', 'Optional'],
    offlineEscalation: 'Regional Directorate of Skill Development and Entrepreneurship (RDSDE) or State Apprenticeship Adviser (SAA) with printed contract & acknowledgement.',
  },
  {
    id: 'nats',
    name: 'National Apprenticeship Training Scheme (NATS)',
    shortName: 'NATS',
    owner: 'Ministry of Education (MoE) / BOAT & BOPT Regional Boards',
    url: 'https://nats.education.gov.in/',
    sourceUrl: 'https://nats.education.gov.in/',
    helpdeskNote: 'Contact the designated regional Board of Apprenticeship Training (BOAT) / Board of Practical Training (BOPT) for your state.',
    scope: 'Graduate, technician (diploma), and technician (vocational) apprenticeship enrolment, contracts, and Certificate of Proficiency (CoP).',
    sourceDate: null,
    sourceDateNote: 'Publication or effective date is not stated on the linked NATS page.',
    lastReviewed: '2026-12-25',
    sourceReviewStatus: 'reviewed',
    ownershipType: 'Central Education Apprenticeship Portal',
    supportsLegacy: true,
    supportsTrades: ['Graduate', 'Technician (Diploma)', 'Technician (Vocational)'],
    offlineEscalation: 'Regional BOAT/BOPT office written representation quoting masked enrolment reference and establishment confirmation.',
  },
  {
    id: 'skill_india_digital',
    name: 'Skill India Digital Hub (SIDH) / NCVT MIS',
    shortName: 'SIDH / NCVT MIS',
    owner: 'Ministry of Skill Development and Entrepreneurship (MSDE) / Directorate General of Training (DGT)',
    url: 'https://www.skillindiadigital.gov.in/',
    sourceUrl: 'https://www.skillindiadigital.gov.in/',
    helpdeskNote: 'Check certificate repository sync and historical trade/AITT verification notices published by DGT.',
    scope: 'Unified skill/apprenticeship certificate lookup, legacy NCVT MIS / AITT trade records, and digital credential visibility.',
    sourceDate: null,
    sourceDateNote: 'Publication date not established; the linked page needs manual content review.',
    lastReviewed: null,
    sourceReviewStatus: 'needs_manual_review',
    ownershipType: 'National Digital Credential Hub',
    supportsLegacy: true,
    supportsTrades: ['Designated', 'Legacy AITT / NCVT'],
    offlineEscalation: 'DGT / RDSDE grievance desk or ITI/training provider principal forwarding legacy register extracts.',
  },
  {
    id: 'cpgrams',
    name: 'CPGRAMS (Centralised Public Grievance Redress and Monitoring System)',
    shortName: 'CPGRAMS',
    owner: 'Department of Administrative Reforms and Public Grievances (DARPG), Government of India',
    url: 'https://pgportal.gov.in/',
    sourceUrl: 'https://pgportal.gov.in/Home/AboutUs',
    helpdeskNote: 'CPGRAMS accepts grievances concerning government organisations and public service delivery. Check the official portal for the applicable organisation and route; it does not itself edit apprenticeship records.',
    scope: 'Government public-grievance channel. Acceptance and handling of an apprenticeship-related grievance are determined by the receiving authority.',
    sourceDate: null,
    sourceDateNote: 'Publication or effective date is not stated on the linked CPGRAMS page.',
    lastReviewed: '2026-12-25',
    sourceReviewStatus: 'reviewed',
    ownershipType: 'Central Grievance Escalation Channel',
    supportsLegacy: true,
    supportsTrades: ['All'],
    offlineEscalation: 'No offline apprenticeship-specific route is confirmed by the linked source. Follow the channel published by the responsible government organisation.',
  },
  {
    id: 'msde_directory',
    name: 'MSDE / RDSDE & State Apprenticeship Adviser Directory',
    shortName: 'MSDE / SAA',
    owner: 'Ministry of Skill Development and Entrepreneurship (MSDE) & Respective State Governments',
    url: 'https://www.msde.gov.in/offerings/schemes-and-services/details/national-apprenticeship-promotion-scheme-naps-YjM4ATMtQWa?persona=Business-owner',
    sourceUrl: 'https://www.msde.gov.in/offerings/schemes-and-services/details/national-apprenticeship-promotion-scheme-naps-YjM4ATMtQWa?persona=Business-owner',
    helpdeskNote: 'Use the official MSDE page to understand authority roles, then confirm the current state or regional office details on the relevant government site. This catalog does not provide a verified contact directory.',
    scope: 'Administrative oversight of apprenticeship contracts, legacy pre-portal registers, and establishment closure/merger handovers.',
    sourceDate: null,
    sourceDateNote: 'Publication or effective date is not stated on the linked MSDE page.',
    lastReviewed: '2026-12-25',
    sourceReviewStatus: 'reviewed',
    ownershipType: 'Regulatory Oversight Authority',
    supportsLegacy: true,
    supportsTrades: ['All'],
    offlineEscalation: 'The linked source does not confirm one nationwide offline correction route. Ask the responsible state or regional authority which channel applies.',
  },
];

export const PORTAL_STATUS_OPTIONS = [
  {
    id: 'reachable',
    label: 'Portal reachable (normal workflow)',
    summary: 'Follow the standard online correction route and keep acknowledgement references.',
  },
  {
    id: 'intermittent',
    label: 'Slow / intermittent errors',
    summary: 'Prepare all documents offline first, retry during off-peak hours, and record timestamped error screenshots (without passwords or tokens).',
  },
  {
    id: 'down',
    label: 'Portal down / maintenance / outage',
    summary: 'Switch to fallback evidence preservation and offline/alternate escalation channels until official service resumes.',
  },
];

export const BATCH_ERAS = [
  {
    id: 'current_2022_plus',
    label: 'Current digital portal (2022 onwards)',
    shortLabel: '2022+ (Digital)',
    custodyNote:
      'Most contract, attendance, and assessment entries are initiated digitally on NAPS, NATS, or SIDH. Employer and training provider still hold underlying attendance and internal assessment source logs.',
    archiveGuidance:
      'Confirm whether the latest portal certificate reflects the signed contract version before raising a grievance.',
    extraSourceRequired: false,
  },
  {
    id: 'transitional_2018_2021',
    label: 'Transitional portal migration (2018–2021)',
    shortLabel: '2018–2021 (Migration)',
    custodyNote:
      'Records may be split between older Apprenticeship/NCVT MIS portals and newer NAPS/NATS/SIDH views. Migration mismatches in trade code, batch year, or spelling are common.',
    archiveGuidance:
      'Compare original contract printouts/emails against the migrated portal view and request legacy-to-new record mapping from the regional authority (RDSDE/BOAT/BOPT).',
    extraSourceRequired: true,
  },
  {
    id: 'historical_pre_2018',
    label: 'Historical / legacy batch (before 2018)',
    shortLabel: 'Pre-2018 (Legacy)',
    custodyNote:
      'Pre-digital records are typically held in physical registers at the employer establishment, ITI/training institute, and State Apprenticeship Adviser (SAA) / RDSDE / regional BOAT archives rather than live self-service dashboards.',
    archiveGuidance:
      'Do not expect instant online editing. Gather attested physical copies, old roll/hall-ticket numbers (masked when shared publicly), and request archive verification through SAA/RDSDE/DGT or the regional Board.',
    extraSourceRequired: true,
  },
];

export const PROVIDER_CHANGE_REASONS = [
  { id: 'none', label: 'No provider change (same establishment / training provider)' },
  { id: 'transferred', label: 'Transferred to a new employer / training establishment' },
  { id: 'merged', label: 'Original provider merged / renamed / acquired' },
  { id: 'closed', label: 'Original provider or establishment closed / deregistered' },
  { id: 're_registered', label: 'Establishment re-registered under a new portal code' },
];

export const DISCREPANCY_TYPES = [
  {
    id: 'name_spelling',
    label: 'Name / spelling discrepancy',
    shortLabel: 'Spelling',
    description: 'Minor spelling error, swapped initials, or mismatch between contract, profile, and certificate name.',
    primaryCustodians: ['portal', 'employer', 'training_provider'],
    defaultPortals: ['naps', 'nats', 'skill_india_digital'],
    keyRule:
      'Start with the official portal profile lock status. If the field is locked after contract verification or assessment, ask the establishment or institute to endorse the correction before escalating to the regional authority.',
  },
  {
    id: 'trade_mismatch',
    label: 'Trade or discipline mismatch',
    shortLabel: 'Trade',
    description: 'Wrong trade name, legacy trade code, designated vs optional label, or incorrect engineering/diploma branch.',
    primaryCustodians: ['employer', 'training_provider', 'portal'],
    defaultPortals: ['naps', 'skill_india_digital', 'nats'],
    keyRule:
      'Trade mismatches usually stem from contract registration or assessment mapping. Collect the original signed contract and syllabus/basic-training letter before requesting a trade code correction.',
  },
  {
    id: 'duration_mismatch',
    label: 'Training duration / contract period mismatch',
    shortLabel: 'Duration',
    description: 'Start/end dates, training duration, extension, or break-in-training period do not match actual completion.',
    primaryCustodians: ['employer', 'portal', 'training_provider'],
    defaultPortals: ['naps', 'nats', 'msde_directory'],
    keyRule:
      'Establishments own attendance and practical-training start/end logs. Obtain a period-wise attendance reconciliation signed by the establishment before requesting portal duration amendment.',
  },
  {
    id: 'assessment_incomplete',
    label: 'Incomplete or pending assessment / marks',
    shortLabel: 'Assessment',
    description: 'Assessment marked pending/absent, missing practical or theory marks, or unlinked assessment reference.',
    primaryCustodians: ['training_provider', 'employer', 'portal'],
    defaultPortals: ['naps', 'skill_india_digital', 'msde_directory'],
    keyRule:
      'Verify who uploaded each component: the employer/establishment normally submits practical/on-the-job marks and attendance, while the assessing body/portal publishes theory/final exam results.',
  },
  {
    id: 'duplicate_profile',
    label: 'Duplicate candidate profiles / split records',
    shortLabel: 'Duplicate profile',
    description: 'More than one candidate registration exists, causing contract, attendance, or assessment records to split across profiles.',
    primaryCustodians: ['portal', 'employer', 'training_provider'],
    defaultPortals: ['naps', 'nats', 'cpgrams'],
    keyRule:
      'Never create a third profile to work around a duplicate. Ask portal support or the regional authority to merge or deactivate the inactive record while confirming which profile holds your signed contract.',
  },
  {
    id: 'provider_change',
    label: 'Provider / establishment change or closure',
    shortLabel: 'Provider change',
    description: 'Training moved between providers, or the original establishment merged, renamed, or closed before updating records.',
    primaryCustodians: ['employer', 'training_provider', 'portal'],
    defaultPortals: ['msde_directory', 'naps', 'nats', 'cpgrams'],
    keyRule:
      'Document both the outgoing and successor establishment details plus any handover/NOC letter. If the original establishment is closed, route archive verification through RDSDE, SAA, or the regional BOAT/BOPT.',
  },
  {
    id: 'verification_only',
    label: 'Certificate verification / missing certificate',
    shortLabel: 'Verification',
    description: 'Completed apprenticeship but certificate does not display, fails lookup, or requires pre-employment authenticity confirmation.',
    primaryCustodians: ['portal', 'employer', 'training_provider'],
    defaultPortals: ['skill_india_digital', 'naps', 'nats'],
    keyRule:
      'Confirm that completion, attendance, and final assessment statuses are all approved before assuming the certificate is invalid. Never share full QR secret strings or signed token URLs publicly.',
  },
];

export const RECORD_CUSTODIANS = [
  {
    id: 'employer',
    title: 'Employer / Establishment',
    badge: 'Workplace records',
    summary: 'Holds operational apprenticeship records created during on-the-job training.',
    records: [
      'Signed apprenticeship contract copy and amendments / extensions',
      'Period-wise attendance sheets and leave / break-in-training logs',
      'Practical / on-the-job training assessment and supervisor sign-off',
      'Stipend disbursement summaries (masked; do not upload bank credentials)',
      'Relieving, transfer, NOC, merger, or handover letter if provider changed',
    ],
  },
  {
    id: 'training_provider',
    title: 'Training Establishment / Institute / BTP',
    badge: 'Classroom & trade records',
    summary: 'Holds basic training, classroom attendance, trade mapping, and internal evaluation records.',
    records: [
      'Basic Training Provider (BTP) / ITI enrolment and trade-code mapping',
      'Related instruction / classroom attendance and internal test records',
      'Historical batch registers and old roll-number logs (pre-2018 / migration)',
      'Endorsement letter confirming candidate name spelling against admission record',
      'Previous training provider handover memo (for changed/merged providers)',
    ],
  },
  {
    id: 'portal',
    title: 'Official Apprenticeship Portal & Authority',
    badge: 'Published record',
    summary: 'Owns the central portal profile, contract approval state, published assessment link, and issued certificate.',
    records: [
      'Portal registration & profile status (active, locked, or duplicate flag)',
      'Digitally approved contract status and establishment portal code',
      'Assessment registration, hall-ticket status, and published result summary',
      'Issued certificate metadata (verification status, trade, batch, duration)',
      'Grievance ticket, correction approval audit log, and regional SAA/RDSDE/BOAT archives',
    ],
  },
];

export const ACKNOWLEDGEMENT_STATUSES = [
  { id: 'draft', label: 'Draft prepared (not submitted)' },
  { id: 'evidence_pending', label: 'Collecting missing evidence' },
  { id: 'submitted', label: 'Submitted — awaiting acknowledgement' },
  { id: 'acknowledged', label: 'Acknowledged (ticket reference saved)' },
  { id: 'awaiting_custodian', label: 'Awaiting employer / training provider action' },
  { id: 'portal_downtime_blocked', label: 'Blocked by portal downtime / maintenance' },
  { id: 'escalated', label: 'Escalated to RDSDE / SAA / BOAT / CPGRAMS' },
  { id: 'resolved', label: 'Resolved — certificate/record re-verified' },
  { id: 'rejected', label: 'Rejected / clarification requested' },
];

export const BASE_CHECKLIST_ITEMS = [
  {
    id: 'official_domain_verified',
    label: 'Confirmed the genuine government portal domain (.gov.in) before signing in',
    priority: 'required',
    custodian: 'portal',
    guidance: 'Avoid third-party agents or look-alike sites. Never share OTPs or passwords.',
  },
  {
    id: 'masked_contract_copy',
    label: 'Signed apprenticeship contract copy (with unrelated personal IDs masked)',
    priority: 'required',
    custodian: 'employer',
    guidance: 'Needed to prove trade, contract period, provider name, and registration era.',
  },
  {
    id: 'masked_reference_saved',
    label: 'Masked assessment / contract reference recorded (no full Aadhaar or QR secret)',
    priority: 'required',
    custodian: 'portal',
    guidance: 'Use last 2–4 characters or masked notation (e.g., ASSMT-****-42).',
  },
  {
    id: 'screenshot_mismatch',
    label: 'Dated screenshot of the discrepancy (crop/blur passwords, QR codes, and IDs)',
    priority: 'required',
    custodian: 'portal',
    guidance: 'Capture the visible field name, current incorrect value, and portal page date.',
  },
];

export const DISCREPANCY_CHECKLIST_ITEMS = {
  name_spelling: [
    {
      id: 'name_proof_masked',
      label: 'Supporting name-spelling proof (masked education marksheet or government ID excerpt)',
      priority: 'required',
      custodian: 'training_provider',
      guidance: 'Submit only through the official portal upload flow; redact full identity numbers.',
    },
    {
      id: 'name_endorsement',
      label: 'Employer or training institute endorsement confirming exact spelling match',
      priority: 'conditional',
      custodian: 'employer',
      guidance: 'Required when the candidate profile field is locked after contract verification.',
    },
  ],
  trade_mismatch: [
    {
      id: 'trade_offer_letter',
      label: 'Original offer / selection letter specifying trade name and code',
      priority: 'required',
      custodian: 'employer',
      guidance: 'Shows intended trade at entry vs what was recorded on the portal.',
    },
    {
      id: 'trade_btp_letter',
      label: 'Training provider / BTP confirmation of basic training trade syllabus',
      priority: 'conditional',
      custodian: 'training_provider',
      guidance: 'Helps reconcile legacy or renamed trade codes across portal migrations.',
    },
  ],
  duration_mismatch: [
    {
      id: 'attendance_reconciliation',
      label: 'Period-wise attendance and practical training summary signed by establishment',
      priority: 'required',
      custodian: 'employer',
      guidance: 'Confirm exact start date, end date, and any approved extension or break period.',
    },
    {
      id: 'extension_amendment',
      label: 'Contract amendment, extension, or leave-approval memo (if applicable)',
      priority: 'conditional',
      custodian: 'employer',
      guidance: 'Include when actual completion moved beyond the original contract end date.',
    },
  ],
  assessment_incomplete: [
    {
      id: 'practical_marks_proof',
      label: 'Establishment confirmation of uploaded practical / sessional marks and attendance',
      priority: 'required',
      custodian: 'employer',
      guidance: 'Many pending results occur because practical marks were not submitted on the portal.',
    },
    {
      id: 'assessment_slip_masked',
      label: 'Assessment registration / hall-ticket acknowledgement (masked reference only)',
      priority: 'required',
      custodian: 'portal',
      guidance: 'Confirms whether the theory or practical exam slot was linked to your contract.',
    },
    {
      id: 'btp_internal_eval',
      label: 'Training provider internal / basic-training evaluation record',
      priority: 'conditional',
      custodian: 'training_provider',
      guidance: 'Include when classroom or basic training assessment is showing incomplete.',
    },
  ],
  duplicate_profile: [
    {
      id: 'dual_profile_masked_list',
      label: 'Masked summary of both profiles (active contract profile vs inactive duplicate)',
      priority: 'required',
      custodian: 'portal',
      guidance: 'List only masked registration tags, portal names, and creation years — no passwords.',
    },
    {
      id: 'no_third_profile_check',
      label: 'Confirmed no third account was created while awaiting de-duplication',
      priority: 'required',
      custodian: 'portal',
      guidance: 'Creating additional profiles splits attendance and assessment history further.',
    },
    {
      id: 'employer_active_profile_note',
      label: 'Employer confirmation identifying which profile holds the approved contract',
      priority: 'conditional',
      custodian: 'employer',
      guidance: 'Helps portal support preserve the correct contract and assessment link during merge.',
    },
  ],
  provider_change: [
    {
      id: 'outgoing_release_noc',
      label: 'Outgoing provider relieving / transfer / NOC or merger notice',
      priority: 'required',
      custodian: 'employer',
      guidance: 'Shows completion dates under the original provider before transfer or merger.',
    },
    {
      id: 'successor_acceptance',
      label: 'Successor provider acceptance letter or new establishment mapping reference',
      priority: 'conditional',
      custodian: 'employer',
      guidance: 'Attach when training continued under a new/renamed/merged establishment.',
    },
    {
      id: 'closure_proof',
      label: 'Public closure/deregistration notice or written communication record (if closed)',
      priority: 'conditional',
      custodian: 'training_provider',
      guidance: 'Use when requesting RDSDE/SAA/BOAT archive verification without the old employer.',
    },
  ],
  verification_only: [
    {
      id: 'completion_status_check',
      label: 'Checked contract completion, attendance, and assessment statuses are all closed/approved',
      priority: 'required',
      custodian: 'portal',
      guidance: 'Certificates commonly stay withheld until every underlying milestone shows approved.',
    },
    {
      id: 'qr_secret_redacted',
      label: 'Masked certificate metadata shared (kept raw QR secret/signed token private)',
      priority: 'required',
      custodian: 'portal',
      guidance: 'Share verification details only through official portals or trusted employers.',
    },
  ],
};

export const HISTORICAL_BATCH_CHECKLIST_ITEMS = [
  {
    id: 'legacy_register_extract',
    label: 'Attested extract from legacy training register / batch ledger (pre-2018 or migrated batch)',
    priority: 'required',
    custodian: 'training_provider',
    guidance: 'Physical registers often serve as primary source truth when older batches are missing online.',
  },
  {
    id: 'legacy_migration_comparison',
    label: 'Side-by-side note comparing old certificate/hall ticket vs migrated portal entry',
    priority: 'conditional',
    custodian: 'portal',
    guidance: 'Highlights trade-code renames, date format swaps, or truncated spelling from migration.',
  },
];

export const PROVIDER_CHANGE_CHECKLIST_ITEMS = [
  {
    id: 'provider_handover_log',
    label: 'Dual-provider training period split (months completed with original vs successor provider)',
    priority: 'required',
    custodian: 'employer',
    guidance: 'Prevents gaps or double-counting when the contract period spans two establishments.',
  },
  {
    id: 'provider_archive_contact',
    label: 'Recorded RDSDE / SAA / BOAT contact for original provider archive verification',
    priority: 'conditional',
    custodian: 'portal',
    guidance: 'Essential if the original provider is unresponsive, merged, or closed.',
  },
];

export const DOWNTIME_CHECKLIST_ITEMS = [
  {
    id: 'downtime_evidence',
    label: 'Timestamped outage/error screenshot (HTTP code / maintenance banner, no session tokens)',
    priority: 'required',
    custodian: 'portal',
    guidance: 'Proves inability to submit online before a recruitment or verification deadline.',
  },
  {
    id: 'downtime_alt_channel_draft',
    label: 'Prepared offline email / registered-post representation with masked references',
    priority: 'required',
    custodian: 'portal',
    guidance: 'Keep a copy of the sent email or postal dispatch slip if the portal stays down.',
  },
];

export const SAMPLE_SCENARIOS = [
  {
    id: 'spelling_correction',
    label: 'Spelling correction',
    description: 'Minor name mismatch between signed contract and issued certificate on NAPS.',
    record: {
      portalId: 'naps',
      discrepancyType: 'name_spelling',
      batchEra: 'current_2022_plus',
      trainingProvider: 'Metro Technical Works (Establishment A)',
      providerChanged: false,
      providerChangeReason: 'none',
      previousProvider: '',
      providerHandoverDate: '',
      trade: 'Electrician (Designated)',
      batch: '2023–2024',
      contractStart: '2023-08-01',
      contractEnd: '2024-07-31',
      assessmentRef: 'ASSMT-****-19',
      portalStatus: 'reachable',
      discrepancySummary: 'Certificate omits middle initial present on signed apprenticeship contract and education marksheet.',
      notes: 'Requested establishment endorsement before uploading masked proof on official portal.',
    },
    checkedIds: ['official_domain_verified', 'masked_contract_copy', 'masked_reference_saved'],
    timeline: [
      {
        id: 'ev-sp-1',
        date: '2026-11-10',
        status: 'submitted',
        channel: 'Apprenticeship India (NAPS)',
        reference: 'TKT-****-401',
        summary: 'Submitted name-spelling discrepancy request with masked contract reference.',
        responseSummary: 'Portal marked field locked; asked for establishment endorsement.',
      },
      {
        id: 'ev-sp-2',
        date: '2026-11-18',
        status: 'awaiting_custodian',
        channel: 'Employer / Establishment',
        reference: 'EST-****-12',
        summary: 'Sent copy of masked marksheet excerpt to training coordinator for verification.',
        responseSummary: 'Awaiting signed endorsement letter.',
      },
    ],
  },
  {
    id: 'duplicate_profiles',
    label: 'Duplicate profiles',
    description: 'Contract approved on one profile while assessment appeared on an older duplicate.',
    record: {
      portalId: 'naps',
      discrepancyType: 'duplicate_profile',
      batchEra: 'current_2022_plus',
      trainingProvider: 'Shakti Precision Industries',
      providerChanged: false,
      providerChangeReason: 'none',
      previousProvider: '',
      providerHandoverDate: '',
      trade: 'Fitter (Designated)',
      batch: '2022–2024',
      contractStart: '2022-09-01',
      contractEnd: '2024-08-31',
      assessmentRef: 'DUP-****-08',
      portalStatus: 'reachable',
      discrepancySummary: 'Two profiles exist from college registration and employer onboarding; attendance and assessment are split.',
      notes: 'Confirmed no third account was created.',
    },
    checkedIds: ['official_domain_verified', 'no_third_profile_check'],
    timeline: [
      {
        id: 'ev-dp-1',
        date: '2026-10-22',
        status: 'acknowledged',
        channel: 'Apprenticeship India (NAPS)',
        reference: 'TKT-****-512',
        summary: 'Flagged duplicate candidate registration with masked tags for both profiles.',
        responseSummary: 'Ticket acknowledged; support asked for employer confirmation of active contract profile.',
      },
    ],
  },
  {
    id: 'changed_provider',
    label: 'Changed provider (historical)',
    description: 'Legacy 2016–2018 batch where the original provider merged into a successor firm.',
    record: {
      portalId: 'msde_directory',
      discrepancyType: 'provider_change',
      batchEra: 'historical_pre_2018',
      trainingProvider: 'Deccan Engineering Ltd (Successor)',
      providerChanged: true,
      providerChangeReason: 'merged',
      previousProvider: 'Old Deccan Foundry Works',
      providerHandoverDate: '2017-05-01',
      trade: 'Machinist (Legacy AITT)',
      batch: '2016–2018',
      contractStart: '2016-05-01',
      contractEnd: '2018-04-30',
      assessmentRef: 'AITT-****-77',
      portalStatus: 'reachable',
      discrepancySummary: 'Original provider merged mid-contract; migrated portal shows only the second year duration.',
      notes: 'Need attested legacy register extract and merger handover letter.',
    },
    checkedIds: ['official_domain_verified', 'masked_contract_copy', 'provider_handover_log'],
    timeline: [
      {
        id: 'ev-cp-1',
        date: '2026-10-05',
        status: 'evidence_pending',
        channel: 'MSDE / RDSDE & SAA',
        reference: 'SAA-****-88',
        summary: 'Requested archive verification instructions for pre-2018 merged establishment.',
        responseSummary: 'Advised to enclose legacy batch register extract plus handover memo.',
      },
    ],
  },
  {
    id: 'incomplete_assessment',
    label: 'Incomplete assessment',
    description: 'Practical training completed, but portal shows assessment pending / missing marks.',
    record: {
      portalId: 'skill_india_digital',
      discrepancyType: 'assessment_incomplete',
      batchEra: 'transitional_2018_2021',
      trainingProvider: 'Narmada Power Training Unit',
      providerChanged: false,
      providerChangeReason: 'none',
      previousProvider: '',
      providerHandoverDate: '',
      trade: 'Instrument Mechanic',
      batch: '2020–2021',
      contractStart: '2020-07-01',
      contractEnd: '2021-06-30',
      assessmentRef: 'ASM-****-33',
      portalStatus: 'reachable',
      discrepancySummary: 'Theory exam completed, but practical/sessional marks still show pending on migrated portal.',
      notes: 'Checking whether establishment submitted practical mark upload before migration cut-off.',
    },
    checkedIds: ['official_domain_verified', 'assessment_slip_masked'],
    timeline: [
      {
        id: 'ev-ia-1',
        date: '2026-11-02',
        status: 'awaiting_custodian',
        channel: 'Employer / Establishment',
        reference: 'HR-****-09',
        summary: 'Requested written confirmation of practical assessment upload date.',
        responseSummary: 'HR checking archived submission receipt.',
      },
    ],
  },
  {
    id: 'portal_downtime',
    label: 'Portal downtime',
    description: 'Official portal unavailable ahead of employer document verification date.',
    record: {
      portalId: 'nats',
      discrepancyType: 'verification_only',
      batchEra: 'current_2022_plus',
      trainingProvider: 'Coastal Rail Workshop',
      providerChanged: false,
      providerChangeReason: 'none',
      previousProvider: '',
      providerHandoverDate: '',
      trade: 'Diploma Technician (Mechanical)',
      batch: '2024–2025',
      contractStart: '2024-04-01',
      contractEnd: '2025-03-31',
      assessmentRef: 'COP-****-61',
      portalStatus: 'down',
      discrepancySummary: 'Portal showing maintenance/503 outage; unable to download fresh certificate verification view.',
      notes: 'Preserved timestamped outage screenshot and preparing offline regional BOAT email draft.',
    },
    checkedIds: ['official_domain_verified', 'downtime_evidence'],
    timeline: [
      {
        id: 'ev-pd-1',
        date: '2026-12-20',
        status: 'portal_downtime_blocked',
        channel: 'NATS / Regional BOAT',
        reference: 'OUTAGE-****-20',
        summary: 'Portal returned maintenance error across three attempts; saved timestamped screenshot without session cookies.',
        responseSummary: 'Pending portal restoration or alternate regional board confirmation.',
      },
    ],
  },
];
