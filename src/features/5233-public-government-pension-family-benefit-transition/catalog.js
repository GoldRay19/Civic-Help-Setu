/**
 * Public Government Pension Family Benefit Transition and Document Readiness Planner (#5233)
 *
 * Curated, source-linked domain catalog covering separated pension transition
 * workflows after a pensioner's death:
 *   1. Official death notification & pension stoppage (preventing overpayment / DLC misuse)
 *   2. Family pension / survivor benefit claim & sanctioning authority hand-offs
 *   3. Deceased pensioner bank account closure, joint-survivor deletion & nominee claims
 *   4. Lifetime arrears, terminal dues & payment follow-up reconciliation
 *
 * Safety & Non-Goals:
 * - Never determines legal heirship, succession rights, or family pension eligibility.
 * - Never collects Aadhaar, VID, PAN, PPO/UAN/PRAN numbers, bank accounts, IFSC,
 *   phones, emails, OTPs, PINs, passwords, or raw uploaded document bytes.
 * - Never claims an application, death report, or grievance was filed with any authority.
 * - Never fabricates official district directories or unverified circulars.
 */

import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

export const SCHEMA_VERSION = 1;
export const CATALOG_VERSION = '2026.12.5233';
export const GUIDE_VERIFIED_DATE = '2026-12-28';

export const NON_LEGAL_HEIRSHIP_NOTICE =
  'Non-determination notice: Civic Help Setu does NOT determine legal heirship, succession priority, family pension eligibility, or benefit amounts, and does NOT submit any death notification, claim, or bank request to any government or bank portal. Confirm entitlement and submit records directly through the competent pension authority, bank, or civil legal-heir authority.';

export const PRIVACY_MINIMIZATION_NOTICE =
  'Privacy protection: Do not enter names, Aadhaar numbers, Virtual IDs, PAN, PPO/PRAN/UAN numbers, bank account numbers, IFSC codes, phone numbers, email addresses, OTPs, or passwords. Optional document checks run strictly in your browser; files are never uploaded to any server.';

export const RECORD_TIERS = Object.freeze({
  OFFICIAL_PUBLIC: 'official_public',
  EXPLANATORY_GUIDANCE: 'explanatory_guidance',
  COMMUNITY_OBSERVATION: 'community_observation',
  PRIVATE_NOTE: 'private_note',
});

export const RECORD_TIER_LABELS = Object.freeze({
  [RECORD_TIERS.OFFICIAL_PUBLIC]: 'Official Government / Statutory Source',
  [RECORD_TIERS.EXPLANATORY_GUIDANCE]: 'Explanatory Transition Guidance (Non-Statutory)',
  [RECORD_TIERS.COMMUNITY_OBSERVATION]: 'Unverified Community Observation',
  [RECORD_TIERS.PRIVATE_NOTE]: 'Private Local Note (Device-Only)',
});

export const RECORD_TYPES = Object.freeze({
  FAMILY_PENSION_PATHWAY: 'family_pension_pathway',
  DEATH_NOTIFICATION_CHANNEL: 'death_notification_channel',
  BANK_ACCOUNT_CLOSURE_RULE: 'bank_account_closure_rule',
  PAYMENT_FOLLOWUP_NOTICE: 'payment_followup_notice',
  AMENDMENT_NOTICE: 'amendment_notice',
});

export const RECORD_TYPE_LABELS = Object.freeze({
  [RECORD_TYPES.FAMILY_PENSION_PATHWAY]: 'Family Pension & Survivor Claim Pathway',
  [RECORD_TYPES.DEATH_NOTIFICATION_CHANNEL]: 'Death Notification & Stoppage Channel',
  [RECORD_TYPES.BANK_ACCOUNT_CLOSURE_RULE]: 'Bank Account Closure / Joint Conversion Rule',
  [RECORD_TYPES.PAYMENT_FOLLOWUP_NOTICE]: 'Payment Arrears & Follow-Up Channel',
  [RECORD_TYPES.AMENDMENT_NOTICE]: 'Official Amendment / Superseding Notice',
});

export const SCHEME_CONTROLS = Object.freeze({
  CENTRAL_CIVIL: 'central_civil',
  DEFENCE_SPARSH: 'defence_sparsh',
  EPFO_STATUTORY: 'epfo_statutory',
  NPS_PFRDA: 'nps_pfrda',
  STATE_TREASURY: 'state_treasury',
  BANKING_PDA_CLOSURE: 'banking_pda_closure',
});

export const SCHEME_CONTROL_LABELS = Object.freeze({
  [SCHEME_CONTROLS.CENTRAL_CIVIL]: 'Central Civil Pension (CPAO / DoPPW / CCS Rules)',
  [SCHEME_CONTROLS.DEFENCE_SPARSH]: 'Defence Pension (PCDA / SPARSH)',
  [SCHEME_CONTROLS.EPFO_STATUTORY]: 'EPFO Statutory Fund (EPS-95 / EPF / EDLI)',
  [SCHEME_CONTROLS.NPS_PFRDA]: 'National Pension System / UPS (PFRDA / CRA)',
  [SCHEME_CONTROLS.STATE_TREASURY]: 'State / UT Treasury Pension Administration',
  [SCHEME_CONTROLS.BANKING_PDA_CLOSURE]: 'Bank / RBI Deceased Depositor & Account Closure',
});

export const WORKFLOW_STAGES = Object.freeze({
  DEATH_NOTIFICATION: 'death_notification',
  FAMILY_BENEFIT: 'family_benefit',
  ACCOUNT_CLOSURE: 'account_closure',
  PAYMENT_FOLLOWUP: 'payment_followup',
});

export const WORKFLOW_STAGE_LABELS = Object.freeze({
  [WORKFLOW_STAGES.DEATH_NOTIFICATION]: '1. Death Notification & Pension Stoppage',
  [WORKFLOW_STAGES.FAMILY_BENEFIT]: '2. Family Pension / Benefit Claim',
  [WORKFLOW_STAGES.ACCOUNT_CLOSURE]: '3. Bank Account Closure / Joint Conversion',
  [WORKFLOW_STAGES.PAYMENT_FOLLOWUP]: '4. Arrears & Payment Follow-Up',
});

export const RECORD_STATUSES = Object.freeze({
  OFFICIAL_PUBLISHED: 'official_published',
  UNDER_REVIEW: 'under_review',
  CORRECTION_PENDING: 'correction_pending',
  CONFLICTING_NOTICE: 'conflicting_notice',
  SUPERSEDED: 'superseded',
  ARCHIVED: 'archived',
});

export const STATUS_DESCRIPTIONS = Object.freeze({
  [RECORD_STATUSES.OFFICIAL_PUBLISHED]: {
    label: 'Source Published & Verified',
    plainMeaning: 'Official source link and verification date are within the review window.',
    nextAction: 'Follow the separated notification, family benefit, and account closure steps; confirm current forms on the official portal.',
  },
  [RECORD_STATUSES.UNDER_REVIEW]: {
    label: 'Under Editorial Review',
    plainMeaning: 'A correction or amendment is currently being checked against primary sources.',
    nextAction: 'Verify requirements directly with the pension disbursing authority before acting.',
  },
  [RECORD_STATUSES.CORRECTION_PENDING]: {
    label: 'Correction Pending',
    plainMeaning: 'A user or reviewer flagged outdated or incomplete source metadata awaiting verification.',
    nextAction: 'Check the primary official URL directly and review flagged discrepancies.',
  },
  [RECORD_STATUSES.CONFLICTING_NOTICE]: {
    label: 'Conflicting Information Flagged',
    plainMeaning: 'Official notices or unverified reports disagree on forms, timelines, or channels.',
    nextAction: 'Do not rely on automated hand-off assumptions; confirm directly with the sanctioning authority or PDA.',
  },
  [RECORD_STATUSES.SUPERSEDED]: {
    label: 'Superseded by Newer Circular',
    plainMeaning: 'Preserved for historical continuity; a newer official record replaces this guidance.',
    nextAction: 'Open the linked superseding record before preparing documents.',
  },
  [RECORD_STATUSES.ARCHIVED]: {
    label: 'Archived Record',
    plainMeaning: 'Historical reference only; not active guidance.',
    nextAction: 'Search active records for your pension authority and jurisdiction.',
  },
});

export const VALID_STATUS_TRANSITIONS = Object.freeze({
  [RECORD_STATUSES.OFFICIAL_PUBLISHED]: [
    RECORD_STATUSES.UNDER_REVIEW,
    RECORD_STATUSES.CORRECTION_PENDING,
    RECORD_STATUSES.CONFLICTING_NOTICE,
    RECORD_STATUSES.SUPERSEDED,
    RECORD_STATUSES.ARCHIVED,
  ],
  [RECORD_STATUSES.UNDER_REVIEW]: [
    RECORD_STATUSES.OFFICIAL_PUBLISHED,
    RECORD_STATUSES.CORRECTION_PENDING,
    RECORD_STATUSES.CONFLICTING_NOTICE,
    RECORD_STATUSES.SUPERSEDED,
  ],
  [RECORD_STATUSES.CORRECTION_PENDING]: [
    RECORD_STATUSES.UNDER_REVIEW,
    RECORD_STATUSES.OFFICIAL_PUBLISHED,
    RECORD_STATUSES.CONFLICTING_NOTICE,
    RECORD_STATUSES.SUPERSEDED,
  ],
  [RECORD_STATUSES.CONFLICTING_NOTICE]: [
    RECORD_STATUSES.UNDER_REVIEW,
    RECORD_STATUSES.OFFICIAL_PUBLISHED,
    RECORD_STATUSES.SUPERSEDED,
  ],
  [RECORD_STATUSES.SUPERSEDED]: [RECORD_STATUSES.ARCHIVED],
  [RECORD_STATUSES.ARCHIVED]: [],
});

export const FRESHNESS_WINDOWS_DAYS = Object.freeze({
  [RECORD_TYPES.FAMILY_PENSION_PATHWAY]: 90,
  [RECORD_TYPES.DEATH_NOTIFICATION_CHANNEL]: 90,
  [RECORD_TYPES.BANK_ACCOUNT_CLOSURE_RULE]: 90,
  [RECORD_TYPES.PAYMENT_FOLLOWUP_NOTICE]: 60,
  [RECORD_TYPES.AMENDMENT_NOTICE]: 90,
  community_observation: 30,
  default: 90,
});

export const JURISDICTIONS = Object.freeze({
  IN: 'All-India / Central',
  MH: 'Maharashtra',
  DL: 'Delhi (NCT)',
  KA: 'Karnataka',
  TN: 'Tamil Nadu',
  UP: 'Uttar Pradesh',
});

export const AUTHORITIES = Object.freeze({
  IN_CPAO_DOPPW: 'Central Pension Accounting Office (CPAO) & DoPPW',
  IN_PCDA_SPARSH: 'PCDA (Pensions) / SPARSH Defence Portal',
  IN_EPFO: 'Employees’ Provident Fund Organisation (EPFO)',
  IN_PFRDA_NPS: 'Pension Fund Regulatory and Development Authority (PFRDA / NPS Trust)',
  IN_RBI_BANK: 'Reserve Bank of India (RBI) & Disbursing Bank Branch',
  IN_NALSA: 'National Legal Services Authority (NALSA) / District Courts',
  MH_TREASURY: 'Directorate of Accounts & Treasuries, Maharashtra',
  DL_TREASURY: 'Directorate of Pensions / Delhi Treasuries & e-District',
  KA_TREASURY: 'Directorate of Pensions & Small Savings / Khajane-II, Karnataka',
  TN_TREASURY: 'Department of Treasuries and Accounts (IFHRMS), Tamil Nadu',
  UP_TREASURY: 'Directorate of Pension / UP Treasury (e-Pension)',
  DISTRICT_TREASURY_UNVERIFIED: 'District Sub-Treasury / Pension Cell (Verify Locally)',
});

export const JURISDICTION_AUTHORITIES = Object.freeze({
  IN: ['IN_CPAO_DOPPW', 'IN_PCDA_SPARSH', 'IN_EPFO', 'IN_PFRDA_NPS', 'IN_RBI_BANK', 'IN_NALSA'],
  MH: ['MH_TREASURY', 'IN_CPAO_DOPPW', 'IN_EPFO', 'IN_PFRDA_NPS', 'IN_RBI_BANK', 'IN_NALSA'],
  DL: ['DL_TREASURY', 'IN_CPAO_DOPPW', 'IN_EPFO', 'IN_PFRDA_NPS', 'IN_RBI_BANK', 'IN_NALSA'],
  KA: ['KA_TREASURY', 'IN_CPAO_DOPPW', 'IN_EPFO', 'IN_PFRDA_NPS', 'IN_RBI_BANK', 'IN_NALSA'],
  TN: ['TN_TREASURY', 'IN_CPAO_DOPPW', 'IN_EPFO', 'IN_PFRDA_NPS', 'IN_RBI_BANK', 'IN_NALSA'],
  UP: ['UP_TREASURY', 'IN_CPAO_DOPPW', 'IN_EPFO', 'IN_PFRDA_NPS', 'IN_RBI_BANK', 'IN_NALSA'],
});

export const DEFAULT_SOURCE_URLS = Object.freeze({
  IN_CPAO_DOPPW: 'https://cpao.nic.in/',
  IN_PCDA_SPARSH: 'https://sparsh.defencepension.gov.in/',
  IN_EPFO: 'https://www.epfindia.gov.in/',
  IN_PFRDA_NPS: 'https://www.pfrda.org.in/',
  IN_RBI_BANK: 'https://www.rbi.org.in/',
  IN_NALSA: 'https://nalsa.gov.in/legal-aid/',
  MH_TREASURY: 'https://aaplesarkar.mahaonline.gov.in/',
  DL_TREASURY: 'https://edistrict.delhigovt.nic.in/',
  KA_TREASURY: 'https://ipgrs.karnataka.gov.in/',
  TN_TREASURY: 'https://cmcell.tn.gov.in/',
  UP_TREASURY: 'https://jansunwai.up.nic.in/',
  DISTRICT_TREASURY_UNVERIFIED: null,
});

export const REQUIRED_FIELDS = Object.freeze([
  'stableId',
  'title',
  'jurisdiction',
  'locality',
  'authority',
  'schemeControl',
  'recordTier',
  'recordType',
  'sourceTitle',
  'publicationDate',
  'status',
  'officialClaim',
]);

export const SEARCH_SYNONYMS = Object.freeze({
  ppo: ['pension payment order', 'revised ppo', 'cpao', 'sparsh'],
  'form 14': ['ccs (pension) rules', 'ccs pension', 'central civil family pension'],
  'form 10d': ['eps-95', 'eps 95', 'epfo', 'widow pension'],
  'form 20': ['epf', 'provident fund', 'epfo'],
  'form 5if': ['edli', 'deposit linked insurance', 'epfo'],
  sparsh: ['defence', 'pcda', 'army', 'navy', 'air force'],
  nps: ['pfrda', 'cra', 'ups', 'annuity', 'death exit'],
  'account closure': ['bank account', 'joint account', 'either or survivor', 'nominee', 'rbi'],
  'joint account': ['either or survivor', 'former or survivor', 'bank conversion'],
  arrears: ['lifetime arrears', 'overpayment', 'recovery'],
  'legal heir': ['succession', 'tehsildar', 'civil court', 'nalsa'],
  'life certificate': ['jeevan pramaan', 'dlc', 'stoppage'],
  treasury: ['state treasury', 'maharashtra', 'delhi', 'karnataka', 'tamil nadu', 'uttar pradesh'],
});

export const EVIDENCE_POLICY = Object.freeze({
  allowedExtensions: ['.jpg', '.jpeg', '.png', '.webp', '.pdf'],
  allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'],
  blockedExtensions: ['.exe', '.js', '.mjs', '.sh', '.bat', '.svg', '.html', '.htm', '.xml', '.zip'],
  maxSizeBytes: 5 * 1024 * 1024,
  maxItems: 15,
  requirementSummary:
    'Optional local readiness check only (JPG, PNG, WEBP, or PDF up to 5 MB). EXIF/location tags in JPEG/PNG are stripped locally; raw document bytes never leave your browser.',
});

export const DOCUMENT_READINESS_CHECKLIST_ITEMS = Object.freeze([
  {
    id: 'death_certificate_issued',
    track: WORKFLOW_STAGES.DEATH_NOTIFICATION,
    label: 'Official municipal/registrar Death Certificate copy obtained (keep registration number private)',
    requiredNote: 'Needed by every pension authority and bank branch.',
  },
  {
    id: 'ppo_or_scheme_reference_located',
    track: WORKFLOW_STAGES.DEATH_NOTIFICATION,
    label: 'Pension Payment Order (PPO) / UAN / PRAN / Treasury ID located physically at home',
    requiredNote: 'Do not enter the actual ID number into Civic Help Setu.',
  },
  {
    id: 'stoppage_intimation_sent',
    track: WORKFLOW_STAGES.DEATH_NOTIFICATION,
    label: 'Pension Disbursing Bank / SPARSH / Treasury notified of date of death to stop regular pension',
    requiredNote: 'Prevents overpayment recovery and confirms Jeevan Pramaan must never be filed.',
  },
  {
    id: 'family_claim_form_confirmed',
    track: WORKFLOW_STAGES.FAMILY_BENEFIT,
    label: 'Correct family benefit claim form confirmed with authority (e.g. Form 14 / SPARSH / Form 10D / NPS exit)',
    requiredNote: 'Confirm whether bank-linked joint pensioner auto-transition or fresh sanction applies.',
  },
  {
    id: 'nominee_relationship_records_assembled',
    track: WORKFLOW_STAGES.FAMILY_BENEFIT,
    label: 'Official relationship & identity proof category ready for offline/portal inspection',
    requiredNote: 'Legal heirship or succession disputes go to Tehsildar / Civil Court / NALSA.',
  },
  {
    id: 'bank_joint_vs_sole_checked',
    track: WORKFLOW_STAGES.ACCOUNT_CLOSURE,
    label: 'Checked whether pension bank account is Joint (Either/Former or Survivor) or Sole with/without Nominee',
    requiredNote: 'Bank account closure/conversion follows RBI rules separately from pension sanction.',
  },
  {
    id: 'arrears_before_closure_verified',
    track: WORKFLOW_STAGES.ACCOUNT_CLOSURE,
    label: 'Confirmed lifetime arrears & family pension account impact BEFORE closing the bank account',
    requiredNote: 'Closing a sole account prematurely can cause lifetime-arrears credit rejection.',
  },
  {
    id: 'payment_reconciliation_receipt_saved',
    track: WORKFLOW_STAGES.PAYMENT_FOLLOWUP,
    label: 'Saved dated acknowledgement receipt for stoppage, family claim, and arrears/gratuity enquiry',
    requiredNote: 'Record only non-identifying milestones and dates locally.',
  },
]);

export const OFFICIAL_HANDOFF_CHANNELS = Object.freeze([
  {
    id: 'ch-cpao',
    schemeControl: SCHEME_CONTROLS.CENTRAL_CIVIL,
    name: 'Central Pension Accounting Office (CPAO) & DoPPW',
    purpose: 'Central civil pension rules, Form 14 guidance, and CPAO pensioner handbooks.',
    url: 'https://cpao.nic.in/',
    grievanceUrl: 'https://pgportal.gov.in/pension',
    grievanceLabel: 'CPENGRAMS (Central Pension Grievances)',
    cannotDoNote: 'Only covers Central Civil pensions; does not govern State Treasuries, EPFO, or corporate trusts.',
  },
  {
    id: 'ch-sparsh',
    schemeControl: SCHEME_CONTROLS.DEFENCE_SPARSH,
    name: 'SPARSH (PCDA Defence Pensions)',
    purpose: 'Defence pensioner death reporting, family pension initiation, and SPARSH service centres.',
    url: 'https://sparsh.defencepension.gov.in/',
    grievanceUrl: 'https://pgportal.gov.in/pension',
    grievanceLabel: 'SPARSH Grievance / CPENGRAMS',
    cannotDoNote: 'Defence pensioners migrated to SPARSH must report via SPARSH / Defence Pension Service Centres rather than legacy civil portals.',
  },
  {
    id: 'ch-epfo',
    schemeControl: SCHEME_CONTROLS.EPFO_STATUTORY,
    name: 'EPFO Member / Death Claim Services (Form 10D, 20, 5IF)',
    purpose: 'EPS-95 family pension, EPF death balance claim, and EDLI insurance instructions.',
    url: 'https://www.epfindia.gov.in/',
    grievanceUrl: 'https://epfigms.gov.in/',
    grievanceLabel: 'EPFiGMS Grievance Portal',
    cannotDoNote: 'Use EPFiGMS for EPFO claims; CPENGRAMS does not administer EPFO regional offices.',
  },
  {
    id: 'ch-pfrda',
    schemeControl: SCHEME_CONTROLS.NPS_PFRDA,
    name: 'PFRDA / NPS Trust Exit & Family Annuity Guidance',
    purpose: 'NPS/UPS death withdrawal, nominee vs family pension option, and CRA settlement rules.',
    url: 'https://www.pfrda.org.in/',
    grievanceUrl: 'https://pgportal.gov.in/',
    grievanceLabel: 'CPGRAMS / PFRDA Grievance Desk',
    cannotDoNote: 'Confirm whether subscriber opted for Central/State family pension under OPS/UPS vs NPS corpus.',
  },
  {
    id: 'ch-rbi',
    schemeControl: SCHEME_CONTROLS.BANKING_PDA_CLOSURE,
    name: 'Reserve Bank of India (RBI) Deceased Depositor & Bank Branch Rules',
    purpose: 'Joint survivor deletion, nominee settlement, and separate bank account closure guidelines.',
    url: 'https://www.rbi.org.in/',
    grievanceUrl: 'https://cms.rbi.org.in/',
    grievanceLabel: 'RBI Integrated Ombudsman (CMS)',
    cannotDoNote: 'Bank branch closure settles bank balances under RBI rules; it does NOT sanction government family pension.',
  },
  {
    id: 'ch-nalsa',
    schemeControl: SCHEME_CONTROLS.STATE_TREASURY,
    name: 'NALSA Legal Services Authority (For Legal Heirship / Succession Help)',
    purpose: 'Free legal aid clinics for succession certificates, civil court filings, or contested claims.',
    url: 'https://nalsa.gov.in/legal-aid/',
    grievanceUrl: 'https://nalsa.gov.in/faqs/',
    grievanceLabel: 'NALSA Helpline 15100 Info',
    cannotDoNote: 'Civic Help Setu never determines legal heirship; consult Tehsildar, Civil Court, or DLSA/NALSA.',
  },
]);

export const FOLLOW_UP_STAGE_TRANSITIONS = Object.freeze({
  Preparing: ['Death reported to PDA/bank', 'Family claim submitted', 'Bank closure check started'],
  'Death reported to PDA/bank': [
    'Pension stoppage confirmed',
    'Family claim submitted',
    'Bank account action separated',
    'Authority notice received',
  ],
  'Pension stoppage confirmed': [
    'Family claim submitted',
    'Bank account action separated',
    'Lifetime arrears requested',
    'Authority notice received',
  ],
  'Family claim submitted': [
    'Acknowledgement received',
    'Authority notice received',
    'Bank account action separated',
    'Payment follow-up logged',
    'Revised PPO / sanction received',
  ],
  'Acknowledgement received': [
    'Authority notice received',
    'Payment follow-up logged',
    'Bank account action separated',
    'Revised PPO / sanction received',
  ],
  'Authority notice received': [
    'Clarification submitted',
    'Payment follow-up logged',
    'Revised PPO / sanction received',
  ],
  'Clarification submitted': [
    'Authority notice received',
    'Payment follow-up logged',
    'Revised PPO / sanction received',
  ],
  'Bank account action separated': [
    'Family claim submitted',
    'Lifetime arrears requested',
    'Payment follow-up logged',
    'Revised PPO / sanction received',
  ],
  'Lifetime arrears requested': [
    'Payment follow-up logged',
    'Revised PPO / sanction received',
    'Authority notice received',
  ],
  'Payment follow-up logged': [
    'Authority notice received',
    'Grievance escalated officially',
    'Revised PPO / sanction received',
  ],
  'Grievance escalated officially': [
    'Authority notice received',
    'Payment follow-up logged',
    'Revised PPO / sanction received',
  ],
  'Revised PPO / sanction received': ['Closed by family'],
  'Closed by family': ['Payment follow-up logged'],
});

export const BASELINE_RECORDS = Object.freeze([
  {
    stableId: 'PFT-IN-CPAO-2026-001',
    version: 2,
    schemaVersion: SCHEMA_VERSION,
    title: 'Central Civil Pensioner Death Notification & Family Pension Transition (CPAO / DoPPW)',
    jurisdiction: 'IN',
    locality: 'All-India · Central Civil Ministries & Disbursing Banks',
    authority: 'IN_CPAO_DOPPW',
    schemeControl: SCHEME_CONTROLS.CENTRAL_CIVIL,
    recordTier: RECORD_TIERS.OFFICIAL_PUBLIC,
    recordType: RECORD_TYPES.FAMILY_PENSION_PATHWAY,
    sourceTitle: 'Central Pension Accounting Office (CPAO) & DoPPW CCS (Pension) Rules Guidance',
    sourceUrl: 'https://cpao.nic.in/',
    secondarySourceUrl: 'https://doppw.gov.in/',
    grievanceUrl: 'https://pgportal.gov.in/pension',
    publicationDate: '2026-04-15',
    effectiveDate: '2026-04-15',
    lastVerifiedDate: '2026-12-20',
    status: RECORD_STATUSES.OFFICIAL_PUBLISHED,
    officialClaim:
      'Under CCS (Pension) Rules and CPAO procedures, if the spouse is already co-authorised in the Pension Payment Order (PPO) with a joint pension bank account, the Pension Disbursing Bank verifies the death certificate and starts family pension without routing a fresh sanction through CPAO; otherwise, Form 14 is submitted through the Head of Office / Pay & Accounts Office to issue a revised PPO.',
    explanatoryGuidance:
      'Always separate reporting the pensioner’s death (Step 1) from claiming family pension (Step 2) and deciding whether to convert or close the bank account (Step 3). Never submit a Jeevan Pramaan life certificate for a deceased pensioner.',
    provenanceNote: 'Verified against CPAO Scheme Booklet & DoPPW circulars. Supersedes legacy 2021 single-channel circular.',
    documentChecklist: [
      'Official death certificate of the pensioner',
      'Copy of existing PPO showing co-authorisation status (if joint spouse listed)',
      'Form 14 application (required when spouse is not co-authorised or another family claimant applies)',
      'Family claimant identity & age category proof (present directly to bank/office)',
      'Bank passbook / account status check showing whether account is Joint or Sole',
    ],
    notificationSteps: [
      'Inform the Pension Disbursing Bank branch (CPPC) and Head of Office promptly with the date of death so regular monthly pension stops.',
      'Do NOT submit an annual Jeevan Pramaan life certificate after death; continuing regular pension creates an overpayment recovery liability.',
      'Obtain a written or stamped acknowledgement of death intimation from the bank branch.',
    ],
    familyBenefitSteps: [
      'Check PPO Part II: if the surviving spouse is already co-authorised in the PPO and holds a joint account, request the Pension Disbursing Bank / CPPC to commence family pension directly.',
      'If no spouse is co-authorised in the PPO (or another eligible family member claims), submit Form 14 with the death certificate through the Head of Office / PAO for CPAO revised PPO sanction.',
      'Wait for the revised Family Pension PPO confirmation before assuming the monthly amount or effective date.',
    ],
    accountClosureSteps: [
      'Do NOT close a joint pension account immediately if the co-authorised spouse will continue receiving family pension into that same account — ask the bank to delete the deceased holder’s name and re-categorise the account.',
      'Only initiate bank account closure (under RBI deceased-depositor rules) if the account was Sole or not used for family pension, AND only after checking lifetime pension arrears.',
      'Bank branch account closure or nominee balance payout does NOT grant or substitute for government family pension sanction.',
    ],
    paymentFollowUpSteps: [
      'Track the last regular pension date and request calculation of Lifetime Arrears of Pension (days lived in the month of death up to date of death).',
      'Reconcile first family pension credit and any arrear differential against the revised PPO.',
      'If delayed beyond published citizen-charter timelines, lodge a grievance on CPENGRAMS (https://pgportal.gov.in/pension) with bank/office acknowledgement details.',
    ],
    relationships: {
      supersedesId: 'PFT-IN-CPAO-2021-000',
      amendments: ['PFT-IN-CPAO-2026-001-AMD'],
      referrals: ['PFT-IN-RBI-BANK-2026-010'],
      followUpActions: ['Confirm CPPC acknowledgement', 'Verify lifetime arrears credit', 'Track CPENGRAMS if delayed'],
      linkedDuplicates: [],
    },
    verifiedUpdates: [
      {
        id: 'UPD-CPAO-2026-01',
        date: '2026-12-20',
        authority: 'IN_CPAO_DOPPW',
        sourceUrl: 'https://cpao.nic.in/',
        summary: 'Confirmed separation between joint-PPO bank-level family pension start and Form 14 PAO/CPAO route.',
      },
    ],
    communityObservations: [],
    history: [
      {
        version: 1,
        date: '2026-04-15',
        action: 'created',
        actorRole: 'reviewer',
        summary: 'Published baseline Central Civil family transition guidance.',
      },
      {
        version: 2,
        date: '2026-12-20',
        action: 'updated',
        actorRole: 'reviewer',
        summary: 'Added explicit lifetime-arrears check before sole bank account closure.',
      },
    ],
  },
  {
    stableId: 'PFT-IN-SPARSH-2026-002',
    version: 1,
    schemaVersion: SCHEMA_VERSION,
    title: 'Defence Pensioner Death Reporting & Family Pension Transition (PCDA / SPARSH)',
    jurisdiction: 'IN',
    locality: 'All-India · Defence Forces & Civilian Defence Pensioners',
    authority: 'IN_PCDA_SPARSH',
    schemeControl: SCHEME_CONTROLS.DEFENCE_SPARSH,
    recordTier: RECORD_TIERS.OFFICIAL_PUBLIC,
    recordType: RECORD_TYPES.DEATH_NOTIFICATION_CHANNEL,
    sourceTitle: 'SPARSH (System for Pension Administration Raksha) Death Reporting & Family Pension',
    sourceUrl: 'https://sparsh.defencepension.gov.in/',
    secondarySourceUrl: 'https://pgportal.gov.in/pension',
    grievanceUrl: 'https://pgportal.gov.in/pension',
    publicationDate: '2026-06-10',
    effectiveDate: '2026-06-10',
    lastVerifiedDate: '2026-12-21',
    status: RECORD_STATUSES.OFFICIAL_PUBLISHED,
    officialClaim:
      'For defence pensioners migrated to SPARSH, death reporting and family pension initiation are routed through the SPARSH portal, SPARSH Service Centres, or Record Offices/PDAs rather than legacy bank-only processing. Separate ordinary family pension vs special/liberalised family pension determinations belong solely to PCDA (Pensions) / Record Office.',
    explanatoryGuidance:
      'Confirm first whether the pensioner’s PPO was migrated to SPARSH. Migrated accounts cannot be transitioned solely at a local bank counter without SPARSH death reporting.',
    provenanceNote: 'Verified against SPARSH public portal documentation.',
    documentChecklist: [
      'Official Death Certificate',
      'Original / migrated SPARSH PPO record reference (keep number offline)',
      'Joint / Next-of-Kin bank account confirmation for family pension credit',
      'Zila Sainik Board / Record Office verification documents where applicable',
    ],
    notificationSteps: [
      'Report the pensioner’s death on SPARSH ("Report Event -> Death") or at the nearest SPARSH Service Centre / Record Office to halt regular pension disbursement.',
      'Do not attempt DLC / Jeevan Pramaan authentication after the pensioner’s death.',
      'Save the SPARSH acknowledgement token number offline on paper.',
    ],
    familyBenefitSteps: [
      'Check if spouse/family details are already verified in the SPARSH profile to initiate family pension directly after death verification.',
      'If family details were unrecorded or contested, submit claimant application through the Record Office / Zila Sainik Board / SPARSH Service Centre.',
      'Track generation of the Corrigendum / Family Pension PPO in SPARSH.',
    ],
    accountClosureSteps: [
      'Verify with the SPARSH-linked bank branch whether the surviving spouse wishes to retain the joint account for family pension before closing any account.',
      'Close or settle non-pension accounts separately under RBI deceased-depositor norms without assuming bank closure updates SPARSH.',
    ],
    paymentFollowUpSteps: [
      'Check Lifetime Arrears (LTA) status inside SPARSH alongside first family pension disbursement.',
      'Raise discrepancies through SPARSH Grievance module or CPENGRAMS (https://pgportal.gov.in/pension) quoting the SPARSH acknowledgement offline.',
    ],
    relationships: {
      amendments: [],
      referrals: ['PFT-IN-RBI-BANK-2026-010'],
      followUpActions: ['Confirm SPARSH migration status', 'Track LTA and Corrigendum PPO'],
      linkedDuplicates: [],
    },
    verifiedUpdates: [],
    communityObservations: [],
    history: [
      {
        version: 1,
        date: '2026-06-10',
        action: 'created',
        actorRole: 'reviewer',
        summary: 'Published Defence SPARSH transition pathway.',
      },
    ],
  },
  {
    stableId: 'PFT-IN-EPFO-2026-003',
    version: 1,
    schemaVersion: SCHEMA_VERSION,
    title: 'EPFO Member / Pensioner Death Transition: EPS-95 Family Pension (Form 10D), EPF (Form 20) & EDLI (Form 5IF)',
    jurisdiction: 'IN',
    locality: 'All-India · EPFO Regional Offices & Exempted Establishments',
    authority: 'IN_EPFO',
    schemeControl: SCHEME_CONTROLS.EPFO_STATUTORY,
    recordTier: RECORD_TIERS.OFFICIAL_PUBLIC,
    recordType: RECORD_TYPES.FAMILY_PENSION_PATHWAY,
    sourceTitle: 'Employees’ Provident Fund Organisation (EPFO) Composite Death Claim Forms',
    sourceUrl: 'https://www.epfindia.gov.in/',
    secondarySourceUrl: 'https://epfigms.gov.in/',
    grievanceUrl: 'https://epfigms.gov.in/',
    publicationDate: '2026-05-01',
    effectiveDate: '2026-05-01',
    lastVerifiedDate: '2026-12-22',
    status: RECORD_STATUSES.OFFICIAL_PUBLISHED,
    officialClaim:
      'EPFO separates monthly widow/children/nominee pension under EPS-95 (Form 10D) from lump-sum Provident Fund settlement (Form 20) and Employees’ Deposit Linked Insurance benefit (Form 5IF). Grievances are governed by EPFiGMS, not Central DoPPW CPENGRAMS.',
    explanatoryGuidance:
      'Check whether the deceased was already an EPS-95 pensioner receiving monthly pension via PPO or died while in service (requiring employer attestation on Forms 20, 10D, and 5IF).',
    provenanceNote: 'Verified against EPFO official portal instructions. DoPPW/CPENGRAMS does not administer EPFO claims.',
    documentChecklist: [
      'Death certificate of the member/pensioner',
      'Form 10D (EPS-95 monthly family/widow/children pension)',
      'Form 20 (lump-sum EPF accumulation if member died in service)',
      'Form 5IF (EDLI insurance benefit if death occurred during active service)',
      'Claimant bank account cancelled cheque / passbook proof (for EPFO credit)',
    ],
    notificationSteps: [
      'If the deceased was an active EPS-95 pensioner, report death immediately to the Pension Disbursing Bank and the concerned EPFO Regional Office to stop monthly pension.',
      'If death occurred in service, notify the employer HR / establishment to confirm Member UAN status and employer attestation.',
    ],
    familyBenefitSteps: [
      'Submit EPS-95 Family Pension claim (Form 10D) separately from any lump-sum EPF Form 20 or EDLI Form 5IF claim.',
      'Where e-Nomination was missing or employer closed, obtain official attestation as directed by the EPFO Regional Office (not self-assessed eligibility).',
      'Keep the EPFO acknowledgement number privately for monthly pension and lump-sum tracking.',
    ],
    accountClosureSteps: [
      'Wait for EPFO Form 20 / Form 5IF / EPS-95 PPO credit bank confirmation before closing any linked family bank account.',
      'Settle the deceased’s personal bank account separately with the bank branch under RBI deceased-depositor procedures.',
    ],
    paymentFollowUpSteps: [
      'Track Form 10D monthly pension PPO separately from Form 20 and Form 5IF lump-sum credits.',
      'For delayed claims or rejections, escalate on EPFiGMS (https://epfigms.gov.in/) referencing the EPFO Regional Office.',
    ],
    relationships: {
      amendments: [],
      referrals: ['PFT-IN-RBI-BANK-2026-010'],
      followUpActions: ['Separate Form 10D vs Form 20 vs Form 5IF tracking', 'Escalate on EPFiGMS'],
      linkedDuplicates: [],
    },
    verifiedUpdates: [],
    communityObservations: [],
    history: [
      {
        version: 1,
        date: '2026-05-01',
        action: 'created',
        actorRole: 'reviewer',
        summary: 'Published EPFO separated death-claim workflow.',
      },
    ],
  },
  {
    stableId: 'PFT-IN-NPS-2026-004',
    version: 1,
    schemaVersion: SCHEMA_VERSION,
    title: 'NPS / Unified Pension Scheme (PFRDA / CRA) Death Exit & Family Annuity Transition',
    jurisdiction: 'IN',
    locality: 'All-India · Government & Corporate NPS / CRA Nodal Offices',
    authority: 'IN_PFRDA_NPS',
    schemeControl: SCHEME_CONTROLS.NPS_PFRDA,
    recordTier: RECORD_TIERS.OFFICIAL_PUBLIC,
    recordType: RECORD_TYPES.FAMILY_PENSION_PATHWAY,
    sourceTitle: 'PFRDA Exit & Withdrawals under National Pension System Regulations',
    sourceUrl: 'https://www.pfrda.org.in/',
    secondarySourceUrl: 'https://pgportal.gov.in/',
    grievanceUrl: 'https://pgportal.gov.in/',
    publicationDate: '2026-07-01',
    effectiveDate: '2026-07-01',
    lastVerifiedDate: '2026-12-19',
    status: RECORD_STATUSES.OFFICIAL_PUBLISHED,
    officialClaim:
      'Under PFRDA Exit Regulations, death claims depend on whether the subscriber was covered under Government Sector NPS (with option/rules for family pension under CCS/UPS rules vs NPS corpus exit) or All-Citizen/Corporate NPS (corpus/annuity to nominee or legal heir via CRA and Nodal Office).',
    explanatoryGuidance:
      'Confirm with the subscriber’s Drawing & Disbursing Officer (DDO) / Pay & Accounts Office (PAO) or Nodal Office whether the family receives government family pension (transferring NPS corpus as notified) or CRA death-withdrawal annuity/lump sum.',
    provenanceNote: 'Verified against PFRDA official portal. Rules differ sharply between Government Sector and All-Citizen NPS.',
    documentChecklist: [
      'Death certificate of the NPS subscriber',
      'Death withdrawal form notified by CRA / Nodal Office (DDO/PAO/POP)',
      'Claimant bank proof & KYC category required by CRA / Annuity Service Provider',
      'Option confirmation record if Government employee covered by family pension vs NPS rules',
    ],
    notificationSteps: [
      'Notify the DDO / PAO (for government employees) or Point of Presence / CRA (for non-government subscribers) of the death to freeze contributions/annuity.',
      'If the subscriber was already drawing an NPS annuity, notify the Annuity Service Provider (ASP) immediately to check annuity plan terms (e.g. Return of Purchase Price or Joint Life Spouse Annuity).',
    ],
    familyBenefitSteps: [
      'Verify with the DDO/PAO whether statutory Government Family Pension applies (instead of CRA lump sum) before signing irrevocable withdrawal options.',
      'Submit the CRA death-claim packet through the Nodal Office / POP rather than unverified third parties.',
    ],
    accountClosureSteps: [
      'Keep the claimant’s active bank account open until CRA / ASP settles annuity or lump-sum proceeds.',
      'Handle closure of the deceased subscriber’s personal bank account independently with the bank branch.',
    ],
    paymentFollowUpSteps: [
      'Track PRAN exit processing through the Nodal Office / CRA acknowledgement.',
      'Escalate unresolved delays via PFRDA / CPGRAMS (https://pgportal.gov.in/).',
    ],
    relationships: {
      amendments: [],
      referrals: ['PFT-IN-CPAO-2026-001', 'PFT-IN-RBI-BANK-2026-010'],
      followUpActions: ['Confirm Government family pension option vs CRA exit', 'Notify ASP if already annuitized'],
      linkedDuplicates: [],
    },
    verifiedUpdates: [],
    communityObservations: [],
    history: [
      {
        version: 1,
        date: '2026-07-01',
        action: 'created',
        actorRole: 'reviewer',
        summary: 'Published PFRDA / NPS death transition guide.',
      },
    ],
  },
  {
    stableId: 'PFT-MH-TREASURY-2026-005',
    version: 1,
    schemaVersion: SCHEMA_VERSION,
    title: 'Maharashtra State Government Pensioner Family Pension Transition (State Treasury / Sevaarth)',
    jurisdiction: 'MH',
    locality: 'Maharashtra · District Treasury Offices & Sub-Treasuries',
    authority: 'MH_TREASURY',
    schemeControl: SCHEME_CONTROLS.STATE_TREASURY,
    recordTier: RECORD_TIERS.OFFICIAL_PUBLIC,
    recordType: RECORD_TYPES.FAMILY_PENSION_PATHWAY,
    sourceTitle: 'Government of Maharashtra Treasury / Aaple Sarkar Pension Portal',
    sourceUrl: 'https://aaplesarkar.mahaonline.gov.in/',
    grievanceUrl: 'https://aaplesarkar.mahaonline.gov.in/',
    publicationDate: '2026-03-20',
    effectiveDate: '2026-03-20',
    lastVerifiedDate: '2026-12-18',
    status: RECORD_STATUSES.OFFICIAL_PUBLISHED,
    officialClaim:
      'Maharashtra State Government pensions are governed by Maharashtra Civil Services (Pension) Rules and administered through District Treasury Offices and Pension Disbursing Banks — NOT by Central CPAO or CPENGRAMS.',
    explanatoryGuidance:
      'Confirm whether the spouse is already nominated in the State Treasury PPO. District-level sub-treasury phone lists are not published here; verify your District Treasury office locally.',
    provenanceNote: 'State Treasury scope separated from Central CPAO. District office directory feed is unverified (sourceUrl restricted to state portal).',
    documentChecklist: [
      'Death certificate from local registrar',
      'State Treasury PPO copy (confirm spouse joint-authorisation)',
      'Prescribed Maharashtra Treasury family pension application & life/non-remarriage declaration format',
      'Bank account confirmation with IFSC at treasury-authorised branch (kept offline)',
    ],
    notificationSteps: [
      'Report the pensioner’s death immediately to the Pension Disbursing Bank and the concerned District Treasury Office.',
      'Obtain stamped receipt confirming pension stoppage date.',
    ],
    familyBenefitSteps: [
      'Submit family pension commencement application to the District Treasury Office / authorised bank branch per Maharashtra Treasury instructions.',
      'Check if original sanctioning department Head of Office countersignature is needed when spouse name is absent on PPO.',
    ],
    accountClosureSteps: [
      'If a joint pension account is already linked for family pension, request bank conversion/deletion of deceased name instead of closing the account.',
      'Any separate sole bank account closure follows RBI deceased-depositor norms independently of Treasury pension orders.',
    ],
    paymentFollowUpSteps: [
      'Request lifetime arrears up to date of death from the District Treasury / bank.',
      'Escalate unresolved state pension delays through Aaple Sarkar (https://aaplesarkar.mahaonline.gov.in/) or District Treasury Officer.',
    ],
    relationships: {
      amendments: [],
      referrals: ['PFT-IN-RBI-BANK-2026-010'],
      followUpActions: ['Confirm District Treasury Office counter', 'Verify lifetime arrears'],
      linkedDuplicates: [],
    },
    verifiedUpdates: [],
    communityObservations: [],
    history: [
      {
        version: 1,
        date: '2026-03-20',
        action: 'created',
        actorRole: 'reviewer',
        summary: 'Published Maharashtra State Treasury family pension pathway.',
      },
    ],
  },
  {
    stableId: 'PFT-DL-TREASURY-2026-006',
    version: 1,
    schemaVersion: SCHEMA_VERSION,
    title: 'Delhi (NCT) Government & Municipal Pension Family Transition (Delhi Treasuries / e-District)',
    jurisdiction: 'DL',
    locality: 'Delhi (NCT) · Pay & Accounts Offices & District Treasuries',
    authority: 'DL_TREASURY',
    schemeControl: SCHEME_CONTROLS.STATE_TREASURY,
    recordTier: RECORD_TIERS.OFFICIAL_PUBLIC,
    recordType: RECORD_TYPES.FAMILY_PENSION_PATHWAY,
    sourceTitle: 'Government of NCT of Delhi e-District & PGMS Grievance Portal',
    sourceUrl: 'https://edistrict.delhigovt.nic.in/',
    secondarySourceUrl: 'https://pgms.delhi.gov.in/',
    grievanceUrl: 'https://pgms.delhi.gov.in/',
    publicationDate: '2026-05-12',
    effectiveDate: '2026-05-12',
    lastVerifiedDate: '2026-12-17',
    status: RECORD_STATUSES.OFFICIAL_PUBLISHED,
    officialClaim:
      'Delhi NCT / municipal employee family pensions are handled by the respective Pay & Accounts Office (PAO) or Municipal Pension Cell (MCD/NDMC) rather than Central CPAO unless governed under Central Civil pools. Keep Delhi social-assistance Widow Pension (WCD) separate from service-employee family pension.',
    explanatoryGuidance:
      'Confirm whether the deceased pensioner belonged to GNCTD/PAO, MCD, or Central Civil service before visiting a counter, and never confuse social-welfare widow pension with service family pension.',
    provenanceNote: 'Verified against Delhi e-District & PGMS portals.',
    documentChecklist: [
      'Death certificate from MCD/NDMC/Delhi Cantonment registrar',
      'PPO / Pensioner ID reference from the PAO or Municipal Pension Cell',
      'Family pension claim application required by the parent PAO/Department',
      'Surviving spouse / claimant bank account proof (offline)',
    ],
    notificationSteps: [
      'Notify the Pension Disbursing Bank and the parent PAO / Municipal Pension Cell of the death immediately.',
      'Ensure regular pension stops before closing or modifying bank mandates.',
    ],
    familyBenefitSteps: [
      'Confirm if the PAO / bank permits direct spouse family pension commencement from joint PPO or requires fresh parent-department sanction.',
      'Separate service family pension claims from Delhi social-security widow pension (WCD e-District).',
    ],
    accountClosureSteps: [
      'Keep the joint pension account open for survivor conversion if family pension will credit there.',
      'Close sole accounts separately at the bank branch after checking lifetime arrears.',
    ],
    paymentFollowUpSteps: [
      'Reconcile lifetime arrears and revised family pension start month with the PAO / bank.',
      'Escalate GNCTD delays via PGMS Delhi (https://pgms.delhi.gov.in/).',
    ],
    relationships: {
      amendments: [],
      referrals: ['PFT-IN-RBI-BANK-2026-010'],
      followUpActions: ['Confirm GNCTD PAO vs MCD vs Central CPAO jurisdiction'],
      linkedDuplicates: [],
    },
    verifiedUpdates: [],
    communityObservations: [],
    history: [
      {
        version: 1,
        date: '2026-05-12',
        action: 'created',
        actorRole: 'reviewer',
        summary: 'Published Delhi NCT family pension pathway.',
      },
    ],
  },
  {
    stableId: 'PFT-KA-KHAJANE-2026-007',
    version: 1,
    schemaVersion: SCHEMA_VERSION,
    title: 'Karnataka State Treasury / Khajane-II Family Pension Transition',
    jurisdiction: 'KA',
    locality: 'Karnataka · District Treasuries & Khajane-II Pension Desk',
    authority: 'KA_TREASURY',
    schemeControl: SCHEME_CONTROLS.STATE_TREASURY,
    recordTier: RECORD_TIERS.OFFICIAL_PUBLIC,
    recordType: RECORD_TYPES.FAMILY_PENSION_PATHWAY,
    sourceTitle: 'Government of Karnataka Integrated Public Grievance Redressal System (iPGRS)',
    sourceUrl: 'https://ipgrs.karnataka.gov.in/',
    grievanceUrl: 'https://ipgrs.karnataka.gov.in/',
    publicationDate: '2026-04-25',
    effectiveDate: '2026-04-25',
    lastVerifiedDate: '2026-12-16',
    status: RECORD_STATUSES.OFFICIAL_PUBLISHED,
    officialClaim:
      'Karnataka State Government service pensions disbursed through District Treasuries / Khajane-II require death intimation to the Disbursing Bank and District Treasury before processing family pension or lifetime arrears under Karnataka Civil Services Rules.',
    explanatoryGuidance:
      'Confirm whether the pension is disbursed via bank-linked Treasury or Accountant General (AG Karnataka) PPO sanction.',
    provenanceNote: 'Verified against Karnataka official portal.',
    documentChecklist: [
      'Official death certificate',
      'Karnataka Treasury / AG PPO reference (keep offline)',
      'Prescribed family pension application & non-remarriage declaration',
      'Bank account confirmation (offline)',
    ],
    notificationSteps: [
      'Inform the Disbursing Bank and District Treasury Office with death certificate copy.',
      'Retain stamped death-intimation receipt.',
    ],
    familyBenefitSteps: [
      'Follow District Treasury / AG Karnataka family pension commencement procedure.',
      'Do not rely on Central CPAO forms for State Treasury PPOs.',
    ],
    accountClosureSteps: [
      'Separate bank deceased-depositor closure from Treasury family pension commencement.',
      'Retain joint account if converting for family pension; check lifetime arrears before sole closure.',
    ],
    paymentFollowUpSteps: [
      'Follow up lifetime arrears and monthly family pension commencement with the District Treasury.',
      'Escalate unresolved issues via Karnataka iPGRS (https://ipgrs.karnataka.gov.in/).',
    ],
    relationships: {
      amendments: [],
      referrals: ['PFT-IN-RBI-BANK-2026-010'],
      followUpActions: ['Confirm AG Karnataka vs District Treasury processing'],
      linkedDuplicates: [],
    },
    verifiedUpdates: [],
    communityObservations: [],
    history: [
      {
        version: 1,
        date: '2026-04-25',
        action: 'created',
        actorRole: 'reviewer',
        summary: 'Published Karnataka Treasury family pension guide.',
      },
    ],
  },
  {
    stableId: 'PFT-TN-TREASURY-2026-008',
    version: 1,
    schemaVersion: SCHEMA_VERSION,
    title: 'Tamil Nadu State Treasury (IFHRMS) Family Pension Transition & Arrears Follow-Up',
    jurisdiction: 'TN',
    locality: 'Tamil Nadu · District Treasuries & Pay and Accounts Offices',
    authority: 'TN_TREASURY',
    schemeControl: SCHEME_CONTROLS.STATE_TREASURY,
    recordTier: RECORD_TIERS.OFFICIAL_PUBLIC,
    recordType: RECORD_TYPES.FAMILY_PENSION_PATHWAY,
    sourceTitle: 'Government of Tamil Nadu CM Cell & Treasury Grievance Channel',
    sourceUrl: 'https://cmcell.tn.gov.in/',
    grievanceUrl: 'https://cmcell.tn.gov.in/',
    publicationDate: '2026-05-18',
    effectiveDate: '2026-05-18',
    lastVerifiedDate: '2026-12-15',
    status: RECORD_STATUSES.OFFICIAL_PUBLISHED,
    officialClaim:
      'Tamil Nadu State pensions administered under District Treasuries / IFHRMS require separate death reporting to stop pension credit and formal family pension sanction / bank conversion per Tamil Nadu Pension Rules.',
    explanatoryGuidance:
      'Confirm with the District Treasury / Pension Pay Office (Chennai) whether spouse family pension begins on PPO verification or needs AG Tamil Nadu authorisation.',
    provenanceNote: 'Verified against Tamil Nadu official grievance portal.',
    documentChecklist: [
      'Death certificate',
      'Tamil Nadu Treasury / PPO reference (keep offline)',
      'Legal-relationship & non-remarriage declaration required by Treasury',
      'Claimant bank passbook copy (offline)',
    ],
    notificationSteps: [
      'Report death immediately to the Pension Pay Office / District Treasury and bank branch.',
      'Never submit Jeevan Pramaan / annual mustering after pensioner death.',
    ],
    familyBenefitSteps: [
      'Apply to the Pension Pay Office / District Treasury for family pension transition.',
      'Check if AG Tamil Nadu revised authorisation is needed for non-spouse claimants.',
    ],
    accountClosureSteps: [
      'Keep bank account closure strictly separate from Treasury family pension commencement.',
      'Verify lifetime arrears before closing any sole pension account.',
    ],
    paymentFollowUpSteps: [
      'Track lifetime arrears and initial family pension payout with the Treasury.',
      'Escalate unresolved state pension delays at https://cmcell.tn.gov.in/.',
    ],
    relationships: {
      amendments: [],
      referrals: ['PFT-IN-RBI-BANK-2026-010'],
      followUpActions: ['Confirm Pension Pay Office vs District Treasury'],
      linkedDuplicates: [],
    },
    verifiedUpdates: [],
    communityObservations: [],
    history: [
      {
        version: 1,
        date: '2026-05-18',
        action: 'created',
        actorRole: 'reviewer',
        summary: 'Published Tamil Nadu Treasury family pension transition record.',
      },
    ],
  },
  {
    stableId: 'PFT-UP-TREASURY-2026-009',
    version: 1,
    schemaVersion: SCHEMA_VERSION,
    title: 'Uttar Pradesh State Treasury (e-Pension) Family Pension Transition & Payment Follow-Up',
    jurisdiction: 'UP',
    locality: 'Uttar Pradesh · District Treasuries & e-Pension Cells',
    authority: 'UP_TREASURY',
    schemeControl: SCHEME_CONTROLS.STATE_TREASURY,
    recordTier: RECORD_TIERS.OFFICIAL_PUBLIC,
    recordType: RECORD_TYPES.PAYMENT_FOLLOWUP_NOTICE,
    sourceTitle: 'Government of Uttar Pradesh Jansunwai Grievance & Treasury Portal',
    sourceUrl: 'https://jansunwai.up.nic.in/',
    grievanceUrl: 'https://jansunwai.up.nic.in/',
    publicationDate: '2026-06-05',
    effectiveDate: '2026-06-05',
    lastVerifiedDate: '2026-12-14',
    status: RECORD_STATUSES.OFFICIAL_PUBLISHED,
    officialClaim:
      'Uttar Pradesh State Treasury pensions require prompt death notification to the District Treasury and disbursing bank so regular pension stops cleanly before lifetime arrears and family pension start.',
    explanatoryGuidance:
      'Check directly with the District Treasury Office whether joint PPO bank transition applies or fresh Head-of-Office e-Pension forwarding is required.',
    provenanceNote: 'Verified against UP Jansunwai official portal.',
    documentChecklist: [
      'Registered Death Certificate',
      'UP Treasury PPO reference (offline)',
      'Treasury family pension claim packet & declaration',
      'Bank account confirmation (offline)',
    ],
    notificationSteps: [
      'Notify both the bank branch and UP District Treasury Office immediately upon death.',
      'Obtain acknowledgement receipt to prevent overpayment recovery issues.',
    ],
    familyBenefitSteps: [
      'Initiate family pension verification at the District Treasury / parent department.',
      'Track revised family pension credit separately from lifetime arrears.',
    ],
    accountClosureSteps: [
      'Do not close a joint pension account if converting it for family pension.',
      'Handle sole account closure independently with the bank under RBI norms after lifetime arrears clear.',
    ],
    paymentFollowUpSteps: [
      'Monitor stoppage, lifetime arrears, and family pension start date.',
      'Lodge unresolved state treasury delays via Jansunwai (https://jansunwai.up.nic.in/).',
    ],
    relationships: {
      amendments: [],
      referrals: ['PFT-IN-RBI-BANK-2026-010'],
      followUpActions: ['Track Treasury acknowledgement', 'Escalate on Jansunwai if delayed'],
      linkedDuplicates: [],
    },
    verifiedUpdates: [],
    communityObservations: [],
    history: [
      {
        version: 1,
        date: '2026-06-05',
        action: 'created',
        actorRole: 'reviewer',
        summary: 'Published UP Treasury family pension transition record.',
      },
    ],
  },
  {
    stableId: 'PFT-IN-RBI-BANK-2026-010',
    version: 1,
    schemaVersion: SCHEMA_VERSION,
    title: 'Bank Deceased-Pensioner Account Closure, Joint Survivor Conversion & Nominee Claim (Separate from Pension Sanction)',
    jurisdiction: 'IN',
    locality: 'All-India · Scheduled Commercial & Public Sector Banks',
    authority: 'IN_RBI_BANK',
    schemeControl: SCHEME_CONTROLS.BANKING_PDA_CLOSURE,
    recordTier: RECORD_TIERS.OFFICIAL_PUBLIC,
    recordType: RECORD_TYPES.BANK_ACCOUNT_CLOSURE_RULE,
    sourceTitle: 'Reserve Bank of India (RBI) Deceased Depositor Settlement Guidelines & CMS',
    sourceUrl: 'https://www.rbi.org.in/',
    grievanceUrl: 'https://cms.rbi.org.in/',
    publicationDate: '2026-03-01',
    effectiveDate: '2026-03-01',
    lastVerifiedDate: '2026-12-23',
    status: RECORD_STATUSES.OFFICIAL_PUBLISHED,
    officialClaim:
      'Under RBI deceased-depositor instructions, settlement of balances in a deceased person’s bank account (joint survivor deletion, registered nominee payout, or bank indemnity/succession claim) is governed by banking rules and is strictly separate from government family pension sanction.',
    explanatoryGuidance:
      'Never assume closing a bank account stops government pension cleanly everywhere, and never assume bank nomination equals legal heirship or family pension entitlement. Always check lifetime arrears and family pension credit rules BEFORE closing a pension account.',
    provenanceNote: 'Verified against RBI public guidelines. Bank balance claims and government pension sanctions are legally distinct.',
    documentChecklist: [
      'Official death certificate (verified against original at branch)',
      'Bank account mode check: Joint (Either/Former or Survivor) vs Sole with Nominee vs Sole without Nominee',
      'Bank deceased-depositor claim form obtained directly from the home branch',
      'Succession / legal-heir documents ONLY if requested by bank for non-nominated sole accounts above bank threshold',
    ],
    notificationSteps: [
      'Inform the bank branch separately in two capacities: (a) as Pension Disbursing Bank to stop monthly pension, and (b) as account-holding bank for account status.',
      'Ensure no regular post-death pension credits remain unreconciled before account settlement.',
    ],
    familyBenefitSteps: [
      'A bank nominee can receive the bank balance on behalf of legal heirs, but bank nomination does NOT decide pension eligibility or legal heirship.',
      'For family pension continuation, complete the separate pension authority workflow (CPAO, SPARSH, EPFO, NPS, or State Treasury).',
    ],
    accountClosureSteps: [
      'Joint account ("Either or Survivor" / "Former or Survivor"): surviving spouse may request deletion of deceased holder name and convert account instead of closing it if family pension will use it.',
      'Sole account with registered nominee: submit bank nominee settlement form after verifying whether lifetime pension arrears will still be credited to that account or to claimant account.',
      'Sole account without nominee: follow bank branch deceased-depositor threshold & indemnity/legal-heir procedure; consult NALSA/Civil Court for succession certificates if required.',
    ],
    paymentFollowUpSteps: [
      'Request a written statement of any post-death pension credits returned or lifetime arrears pending.',
      'If a bank unreasonably delays deceased-depositor settlement beyond RBI timelines, escalate to the bank’s Principal Nodal Officer and then RBI CMS (https://cms.rbi.org.in/).',
    ],
    relationships: {
      amendments: [],
      referrals: ['PFT-IN-CPAO-2026-001', 'PFT-IN-SPARSH-2026-002', 'PFT-IN-EPFO-2026-003'],
      followUpActions: ['Confirm joint vs sole account type', 'Check lifetime arrears before closure'],
      linkedDuplicates: [],
    },
    verifiedUpdates: [],
    communityObservations: [],
    history: [
      {
        version: 1,
        date: '2026-03-01',
        action: 'created',
        actorRole: 'reviewer',
        summary: 'Published separated bank account closure & RBI deceased-depositor record.',
      },
    ],
  },
]);

export function sanitizeText(value, max = 500) {
  return sanitizePlainText(value, { max, multiline: false });
}

export function validateSourceUrl(link) {
  if (!link) return { valid: false, reason: 'Missing official source URL.' };
  const safe = safeHttpUrl(link);
  if (!safe) {
    return { valid: false, reason: 'Source URL must be a valid http(s) URL without embedded credentials.' };
  }
  try {
    const url = new URL(safe);
    if (url.protocol !== 'https:') {
      return { valid: false, reason: 'Official source URL must use HTTPS.' };
    }
    if (url.port) {
      return { valid: false, reason: 'Official source URL must not specify custom ports.' };
    }
    const isGovDomain = /\.(gov|nic|org|bank)\.in$/i.test(url.hostname) || url.hostname === 'nalsa.gov.in';
    if (!isGovDomain) {
      return {
        valid: false,
        reason: 'Official source URL must belong to a recognized Indian government, statutory, or regulator domain (.gov.in, .nic.in, .org.in, .bank.in).',
      };
    }
    return { valid: true, url: safe };
  } catch {
    return { valid: false, reason: 'Invalid URL format.' };
  }
}

const AADHAAR_VID_REGEX = /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}(?:[\s-]?\d{4})?\b/;
const PAN_REGEX = /\b[A-Z]{5}\d{4}[A-Z]\b/i;
const PHONE_REGEX = /(?:\+91[\s-]?)?[6-9]\d{9}\b/;
const EMAIL_REGEX = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;
const IFSC_REGEX = /\b[A-Z]{4}0[A-Z0-9]{6}\b/;
const PPO_ID_REGEX = /\b(?:ppo|pension\s*(?:id|no\.?|number)|uan|pran|death\s*cert(?:ificate)?\s*(?:no\.?|number|id))\s*(?:no\.?|number|id|#|:|=)?\s*(?=[A-Z0-9/-]*\d)[A-Z0-9/-]{6,22}\b/i;
const BANK_ACCOUNT_REGEX = /\b(?:a\/c|acct|account)\s*(?:no\.?|number|#|:|=)?\s*\d{6,18}\b|\b\d{9,18}\b/i;
const SECRET_REGEX = /\b(?:otps?|one[\s-]?time[\s-]?passwords?|pins?(?:\s*(?:code|number))?|passwords?|passcodes?|cvv|mpin|tpin|net\s*banking|netbanking|user\s*id|login\s*id)\b/i;
const RAW_DATA_URI_REGEX = /data:(?:image|application)\/[a-z0-9.+-]+;base64,/i;

export function detectSensitiveData(input) {
  const text = typeof input === 'string' ? input : JSON.stringify(input || '');
  const matches = [];
  if (AADHAAR_VID_REGEX.test(text)) matches.push('aadhaar_or_vid_number');
  if (PAN_REGEX.test(text)) matches.push('pan_number');
  if (PHONE_REGEX.test(text)) matches.push('phone_number');
  if (EMAIL_REGEX.test(text)) matches.push('email_address');
  if (IFSC_REGEX.test(text)) matches.push('ifsc_code');
  if (PPO_ID_REGEX.test(text)) matches.push('ppo_uan_pran_or_certificate_id');
  if (BANK_ACCOUNT_REGEX.test(text)) matches.push('bank_account_or_long_numeric_id');
  if (SECRET_REGEX.test(text)) matches.push('otp_pin_password_or_bank_login');
  if (RAW_DATA_URI_REGEX.test(text)) matches.push('raw_embedded_file_payload');
  return matches;
}

export function redactIdentifiersForExport(value) {
  const raw = typeof value === 'string' ? value : JSON.stringify(value ?? '');
  return raw
    .replace(new RegExp(RAW_DATA_URI_REGEX.source, 'gi'), '[REDACTED_FILE_PAYLOAD]')
    .replace(new RegExp(AADHAAR_VID_REGEX.source, 'g'), '[REDACTED_ID]')
    .replace(new RegExp(PAN_REGEX.source, 'gi'), '[REDACTED_PAN]')
    .replace(new RegExp(PHONE_REGEX.source, 'g'), '[REDACTED_PHONE]')
    .replace(new RegExp(EMAIL_REGEX.source, 'g'), '[REDACTED_EMAIL]')
    .replace(new RegExp(IFSC_REGEX.source, 'g'), '[REDACTED_IFSC]')
    .replace(new RegExp(PPO_ID_REGEX.source, 'gi'), '[REDACTED_PENSION_REF]')
    .replace(new RegExp(BANK_ACCOUNT_REGEX.source, 'gi'), '[REDACTED_ACCOUNT]')
    .replace(new RegExp(SECRET_REGEX.source, 'gi'), '[REDACTED_CREDENTIAL]');
}

export function generateStableId(jurisdiction = 'IN', authority = 'IN_CPAO_DOPPW', suffix = '') {
  const cleanJur = String(jurisdiction || 'IN').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4) || 'IN';
  const cleanAuth = String(authority || 'AUTH').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10) || 'AUTH';
  const cleanSuffix = String(suffix || Date.now().toString(36)).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8) || '001';
  return `PFT-${cleanJur}-${cleanAuth}-${cleanSuffix}`;
}

export function redactObservationForPublic(obs) {
  if (!obs || typeof obs !== 'object') return null;
  return {
    id: sanitizeText(obs.id || '', 64),
    observationTier: RECORD_TIERS.COMMUNITY_OBSERVATION,
    targetRecordId: sanitizeText(obs.targetRecordId || '', 64),
    submissionKind: sanitizeText(obs.submissionKind || 'community_observation', 40),
    workflowStage: sanitizeText(obs.workflowStage || '', 40),
    jurisdiction: sanitizeText(obs.jurisdiction || 'IN', 10),
    observedDate: sanitizeText(obs.observedDate || '', 20),
    summary: redactIdentifiersForExport(sanitizeText(obs.summary || '', 300)),
    suggestedSourceUrl: validateSourceUrl(obs.suggestedSourceUrl).valid ? obs.suggestedSourceUrl : null,
    moderationStatus: sanitizeText(obs.moderationStatus || 'pending_review', 32),
    duplicateOfId: obs.duplicateOfId ? sanitizeText(obs.duplicateOfId, 64) : null,
  };
}

export function redactRecordForPublic(record) {
  if (!record || typeof record !== 'object') return null;
  const safeObs = Array.isArray(record.communityObservations)
    ? record.communityObservations.map(redactObservationForPublic).filter(Boolean)
    : [];
  return {
    ...record,
    title: redactIdentifiersForExport(record.title || ''),
    locality: redactIdentifiersForExport(record.locality || ''),
    officialClaim: redactIdentifiersForExport(record.officialClaim || ''),
    explanatoryGuidance: redactIdentifiersForExport(record.explanatoryGuidance || ''),
    provenanceNote: redactIdentifiersForExport(record.provenanceNote || ''),
    communityObservations: safeObs,
    privateNotes: undefined,
  };
}
