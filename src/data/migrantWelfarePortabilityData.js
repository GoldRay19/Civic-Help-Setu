/**
 * @file migrantWelfarePortabilityData.js
 * @description Grounded data model, verified official portals/offices, portability rules,
 * checklists, multilingual document inventory, and sample fixtures for
 * Migrant Worker Welfare Entitlement Portability & Interstate Case Handover (#3779).
 *
 * Principles:
 * - Models Central, Origin-State, and Destination-State entitlements separately.
 * - Covers Ration (NFSA/ONORC), Social Security (e-Shram/EPFO/ESIC/PM-JAY/State pensions),
 *   and Worker-Board benefits (BOCW / State Labour Welfare Boards) from official sources only.
 * - Explicitly explains where re-registration is required rather than implying automatic transfer.
 * - Flags unknown, conflicting, missing, or expired sources (> 90 days) for human verification.
 * - Never collects Aadhaar numbers, bank account numbers, IFSC codes, OTPs, or passwords.
 */

export const SCHEMA_VERSION = '1.2.0';
export const STALE_VERIFICATION_DAYS = 90;
export const DEFAULT_REFERENCE_DATE = new Date().toISOString().slice(0, 10);

export const SOURCE_REVIEW_ISSUE_TYPES = Object.freeze({
  STALE_SOURCE: 'stale_source',
  BROKEN_LINK: 'broken_link',
  CONFLICTING_RULE: 'conflicting_rule',
  MISSING_RULE_METADATA: 'missing_rule_metadata',
  OTHER: 'other',
});

export const SOURCE_REVIEW_DRAFT_STATUS = 'LOCAL_DRAFT_NOT_SUBMITTED';
export const SOURCE_REVIEW_PENDING_STATUS = 'PENDING_HUMAN_REVIEW';

export const NO_CREDENTIALS_NOTICE =
  'Privacy & Security Guardrail: Never enter Aadhaar numbers, bank account numbers, IFSC codes, PAN, phone numbers, email addresses, OTPs, or passwords. All links open official government portals or offices only.';

export const NO_AUTO_TRANSFER_NOTICE =
  'No Automatic State-Board Transfer: While central identifiers (e-Shram UAN, EPFO UAN, ONORC ration lifting) work across India with required updates, State BOCW Welfare Boards and domicile social security schemes do NOT automatically transfer across states—fresh re-registration or formal case handover is required.';

export const ENTITLEMENT_LAYERS = Object.freeze({
  CENTRAL: 'CENTRAL',
  ORIGIN_STATE: 'ORIGIN_STATE',
  DESTINATION_STATE: 'DESTINATION_STATE',
});

export const BENEFIT_CATEGORIES = Object.freeze([
  { id: 'ration', label: 'Ration & Food Security (NFSA / ONORC)' },
  { id: 'social_security', label: 'Social Security (e-Shram, EPFO, ESIC, PM-JAY, Pensions)' },
  { id: 'worker_board', label: 'Worker Welfare Boards (BOCW & State Labour Boards)' },
]);

export const BENEFIT_CATEGORY_IDS = Object.freeze(BENEFIT_CATEGORIES.map((c) => c.id));

export const TRANSFER_MODES = Object.freeze({
  PORTABLE_NO_REREGISTRATION: 'PORTABLE_NO_REREGISTRATION',
  REQUIRES_ADDRESS_UPDATE: 'REQUIRES_ADDRESS_UPDATE',
  REQUIRES_REREGISTRATION: 'REQUIRES_REREGISTRATION',
  ORIGIN_ONLY_NO_TRANSFER: 'ORIGIN_ONLY_NO_TRANSFER',
  REQUIRES_HUMAN_VERIFICATION: 'REQUIRES_HUMAN_VERIFICATION',
});

export const RULE_VERIFICATION_STATUS = Object.freeze({
  VERIFIED: 'VERIFIED',
  EXPIRED_SOURCE: 'EXPIRED_SOURCE',
  CONFLICTING: 'CONFLICTING',
  UNKNOWN: 'UNKNOWN',
  MISSING_SOURCE: 'MISSING_SOURCE',
});

export const CHECKLIST_GROUPS = Object.freeze([
  { id: 'address', label: 'Address Updates' },
  { id: 'registration', label: 'Registration & Board Updates' },
  { id: 'identity', label: 'Identity & Record Hygiene' },
]);

export const HANDOVER_ITEM_TYPES = Object.freeze([
  { id: 'pending_application', label: 'Pending Benefit Application' },
  { id: 'active_grievance', label: 'Active Grievance / Appeal' },
  { id: 'benefit_claim_followup', label: 'Origin-State Claim Follow-up' },
  { id: 'board_reregistration', label: 'Destination Re-Registration Task' },
]);

export const HANDOVER_STATUSES = Object.freeze([
  { id: 'pending_origin', label: 'Pending at Origin Office' },
  { id: 'handover_requested', label: 'Interstate Handover / Closure Requested' },
  { id: 're_registration_started', label: 'Destination Re-Registration Started' },
  { id: 'grievance_filed', label: 'Official Grievance Filed (CPGRAMS / State Portal)' },
  { id: 'escalated', label: 'Escalated to Labour Commissioner / DLSA' },
  { id: 'resolved', label: 'Resolved / Confirmed' },
  { id: 'blocked_needs_verification', label: 'Blocked — Needs Human Verification' },
]);

export const SUPPORTED_LANGUAGES = Object.freeze([
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी (Hindi)' },
  { code: 'bn', label: 'বাংলা (Bengali)' },
  { code: 'ta', label: 'தமிழ் (Tamil)' },
]);

export const INDIAN_STATES_AND_UTS = Object.freeze([
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Delhi',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
]);

export const OFFICIAL_PORTAL_ALLOWLIST_DOMAINS = Object.freeze([
  '.gov.in',
  '.nic.in',
]);

/**
 * Verified official state portals and designated offices for mapped migrant corridors.
 * States outside this catalog are explicitly flagged as unmapped / requiring human verification.
 */
export const MIGRANT_STATE_PROFILES = Object.freeze({
  'Uttar Pradesh': {
    state: 'Uttar Pradesh',
    lastVerifiedAt: '2026-11-28',
    portals: {
      ration: {
        officeName: 'UP Food & Civil Supplies Department (FCS)',
        portalUrl: 'https://fcs.up.gov.in/',
        helplineNote: 'District Supply Officer (DSO) & Fair Price Shop e-PoS',
      },
      worker_board: {
        officeName: 'Uttar Pradesh Building and Other Construction Workers Welfare Board (UPBOCW)',
        portalUrl: 'https://upbocw.in/',
        helplineNote: 'Assistant Labour Commissioner (ALC) District Office',
      },
      social_security: {
        officeName: 'UP Labour Department & Social Welfare Portal',
        portalUrl: 'https://uplabour.gov.in/',
        helplineNote: 'District Social Welfare Officer / Jan Sunwai',
      },
    },
  },
  Bihar: {
    state: 'Bihar',
    lastVerifiedAt: '2026-11-24',
    portals: {
      ration: {
        officeName: 'Bihar Food & Consumer Protection Department (EPDS)',
        portalUrl: 'https://epds.bihar.gov.in/',
        helplineNote: 'Block / Sub-Divisional Supply Office',
      },
      worker_board: {
        officeName: 'Bihar Building and Other Construction Workers Welfare Board (BBOCWWB)',
        portalUrl: 'https://bocw.bihar.gov.in/',
        helplineNote: 'Labour Superintendent / Block Labour Enforcement Officer',
      },
      social_security: {
        officeName: 'Bihar Labour Resources Department',
        portalUrl: 'https://state.bihar.gov.in/labour/',
        helplineNote: 'District Labour Office / Lok Shikayat',
      },
    },
  },
  Odisha: {
    state: 'Odisha',
    lastVerifiedAt: '2026-11-20',
    portals: {
      ration: {
        officeName: 'Odisha Food Supplies & Consumer Welfare Department',
        portalUrl: 'https://foododisha.in/',
        helplineNote: 'Note: verify .gov.in portal redirect at Block Civil Supplies Office',
      },
      worker_board: {
        officeName: 'Odisha Building and Other Construction Workers Welfare Board (OB&OCWWB)',
        portalUrl: 'https://labour.odisha.gov.in/',
        helplineNote: 'District Labour Officer (DLO) Migrant Helpdesk',
      },
      social_security: {
        officeName: 'Odisha Social Security & Empowerment of Persons with Disabilities (SSEPD)',
        portalUrl: 'https://ssepd.odisha.gov.in/',
        helplineNote: 'District Social Security Officer',
      },
    },
  },
  Jharkhand: {
    state: 'Jharkhand',
    lastVerifiedAt: '2026-11-18',
    portals: {
      ration: {
        officeName: 'Jharkhand Aahar — Food, Public Distribution & Consumer Affairs',
        portalUrl: 'https://aahar.jharkhand.gov.in/',
        helplineNote: 'Block Supply Officer (BSO)',
      },
      worker_board: {
        officeName: 'Jharkhand Shramadhan / JBOCWWB',
        portalUrl: 'https://shramadhan.jharkhand.gov.in/',
        helplineNote: 'District Labour Superintendent',
      },
      social_security: {
        officeName: 'Jharkhand Department of Labour, Employment, Training & Skill Development',
        portalUrl: 'https://www.jharkhand.gov.in/labour',
        helplineNote: 'Migrant Control Room & District Welfare Office',
      },
    },
  },
  'West Bengal': {
    state: 'West Bengal',
    lastVerifiedAt: '2026-11-22',
    portals: {
      ration: {
        officeName: 'West Bengal Food & Supplies Department (Khadya Sathi)',
        portalUrl: 'https://food.wb.gov.in/',
        helplineNote: 'Inspector of Food & Supplies / Duare Sarkar',
      },
      worker_board: {
        officeName: 'West Bengal Karmasathi (Parijayee Shramik) & WBBOCWWB',
        portalUrl: 'https://karmasathips.wb.gov.in/',
        helplineNote: 'Assistant Labour Commissioner / Migrant Cell',
      },
      social_security: {
        officeName: 'West Bengal Labour Department (Bina Mulya Samajik Suraksha Yojana)',
        portalUrl: 'https://labour.wb.gov.in/',
        helplineNote: 'Regional Labour Office / BDO',
      },
    },
  },
  Maharashtra: {
    state: 'Maharashtra',
    lastVerifiedAt: '2026-12-01',
    portals: {
      ration: {
        officeName: 'Maharashtra Food, Civil Supplies & Consumer Protection (Mahafood)',
        portalUrl: 'https://mahafood.gov.in/',
        helplineNote: 'Rationing Officer / Tehsil Supply Office',
      },
      worker_board: {
        officeName: 'Maharashtra Building & Other Construction Workers Welfare Board (MBOCWWB)',
        portalUrl: 'https://mahabocw.in/',
        helplineNote: 'District Worker Facilitation Centre (WFC) / Labour Commissioner',
      },
      social_security: {
        officeName: 'Maharashtra Labour Department & Kamgar Kalyan Mandal',
        portalUrl: 'https://mahakamgar.maharashtra.gov.in/',
        helplineNote: 'Government Labour Officer (GLO)',
      },
    },
  },
  Delhi: {
    state: 'Delhi',
    lastVerifiedAt: '2026-12-02',
    portals: {
      ration: {
        officeName: 'Delhi Department of Food, Supplies & Consumer Affairs',
        portalUrl: 'https://nfs.delhigovt.nic.in/',
        helplineNote: 'Circle Food & Supply Office (FSO)',
      },
      worker_board: {
        officeName: 'Delhi Building and Other Construction Workers Welfare Board (DBOCWWB)',
        portalUrl: 'https://labour.delhi.gov.in/',
        helplineNote: 'District Labour Office / e-District Delhi',
      },
      social_security: {
        officeName: 'Delhi Labour Department & Social Welfare Portal',
        portalUrl: 'https://edistrict.delhigovt.nic.in/',
        helplineNote: 'District Social Welfare Office',
      },
    },
  },
  Karnataka: {
    state: 'Karnataka',
    lastVerifiedAt: '2026-11-29',
    portals: {
      ration: {
        officeName: 'Karnataka Ahara — Food, Civil Supplies & Consumer Affairs',
        portalUrl: 'https://ahara.karnataka.gov.in/',
        helplineNote: 'Taluk Food Inspector / Fair Price Shop',
      },
      worker_board: {
        officeName: 'Karnataka Building & Other Construction Workers Welfare Board (KBOCWWB)',
        portalUrl: 'https://klwbapps.karnataka.gov.in/',
        helplineNote: 'Labour Inspector / Karmika Sahayavani',
      },
      social_security: {
        officeName: 'Karnataka Department of Labour & Seva Sindhu',
        portalUrl: 'https://labour.karnataka.gov.in/',
        helplineNote: 'District Labour Officer / Seva Sindhu',
      },
    },
  },
  'Tamil Nadu': {
    state: 'Tamil Nadu',
    lastVerifiedAt: '2026-11-26',
    portals: {
      ration: {
        officeName: 'Tamil Nadu Public Distribution System (TNPDS)',
        portalUrl: 'https://www.tnpds.gov.in/',
        helplineNote: 'Taluk Supply Officer (TSO)',
      },
      worker_board: {
        officeName: 'Tamil Nadu Construction & Unorganised Workers Welfare Boards (TNCWWB)',
        portalUrl: 'https://tnuwwb.tn.gov.in/',
        helplineNote: 'Assistant Commissioner of Labour (Social Security Scheme)',
      },
      social_security: {
        officeName: 'Tamil Nadu Labour Welfare & Skill Development Department',
        portalUrl: 'https://www.labour.tn.gov.in/',
        helplineNote: 'Joint Commissioner of Labour / Migrant Helpdesk',
      },
    },
  },
  Gujarat: {
    state: 'Gujarat',
    lastVerifiedAt: '2026-11-21',
    portals: {
      ration: {
        officeName: 'Gujarat Food, Civil Supplies & Consumer Affairs',
        portalUrl: 'https://fcsca.gujarat.gov.in/',
        helplineNote: 'Mamlatdar / Zonal Food Office',
      },
      worker_board: {
        officeName: 'Gujarat Building & Other Construction Workers Welfare Board (GBOCWWB)',
        portalUrl: 'https://sanman.gujarat.gov.in/',
        helplineNote: 'District Labour Officer / e-Nirman Kendra',
      },
      social_security: {
        officeName: 'Gujarat Labour, Skill Development & Employment Department',
        portalUrl: 'https://labour.gujarat.gov.in/',
        helplineNote: 'Assistant Labour Commissioner',
      },
    },
  },
  Rajasthan: {
    state: 'Rajasthan',
    lastVerifiedAt: '2026-11-25',
    portals: {
      ration: {
        officeName: 'Rajasthan Food & Civil Supplies Department',
        portalUrl: 'https://food.rajasthan.gov.in/',
        helplineNote: 'District Supply Officer (DSO) / e-Mitra',
      },
      worker_board: {
        officeName: 'Rajasthan Building & Other Construction Workers Welfare Board (RBOCWWB)',
        portalUrl: 'https://labour.rajasthan.gov.in/',
        helplineNote: 'LDMS / Divisional Labour Office',
      },
      social_security: {
        officeName: 'Rajasthan Social Justice & Empowerment / RGPUWB',
        portalUrl: 'https://sje.rajasthan.gov.in/',
        helplineNote: 'District Social Justice Officer',
      },
    },
  },
  Telangana: {
    state: 'Telangana',
    lastVerifiedAt: '2026-11-19',
    portals: {
      ration: {
        officeName: 'Telangana Civil Supplies (EPDS)',
        portalUrl: 'https://epds.telangana.gov.in/',
        helplineNote: 'Mandal Revenue / Civil Supplies Circle Office',
      },
      worker_board: {
        officeName: 'Telangana Building & Other Construction Workers Welfare Board (TBOCWWB)',
        portalUrl: 'https://labour.telangana.gov.in/',
        helplineNote: 'Assistant Labour Officer (ALO)',
      },
      social_security: {
        officeName: 'Telangana Labour Department & Social Security',
        portalUrl: 'https://labour.telangana.gov.in/',
        helplineNote: 'Deputy Commissioner of Labour',
      },
    },
  },
});

/**
 * Verified Central / Nationwide portability rules separated cleanly from state rules.
 */
export const CENTRAL_PORTABILITY_RULES = Object.freeze([
  {
    id: 'central_onorc_ration',
    layer: ENTITLEMENT_LAYERS.CENTRAL,
    category: 'ration',
    title: 'One Nation One Ration Card (ONORC) — NFSA Foodgrain Portability',
    transferMode: TRANSFER_MODES.PORTABLE_NO_REREGISTRATION,
    requiresReRegistration: false,
    reRegistrationExplanation:
      'No re-registration needed for lifting NFSA rice/wheat. An active origin-state NFSA ration card seeded with Aadhaar works at any e-PoS Fair Price Shop in the destination state without cancelling the home card.',
    summary:
      'Migrant workers can lift their individual or family share of NFSA subsidized foodgrains in the destination state while family back home lifts the remaining balance.',
    sourceName: 'Department of Food & Public Distribution, Govt of India (NFSA / ONORC)',
    sourceUrl: 'https://nfsa.gov.in/',
    effectiveDate: '2022-06-21',
    lastVerifiedAt: '2026-12-01',
    verificationStatus: RULE_VERIFICATION_STATUS.VERIFIED,
    caveats: [
      'Aadhaar seeding of the migrant family member and biometric e-PoS authentication at the destination Fair Price Shop are required.',
      'Only NFSA Central entitlement quantities port; state-funded extra items (pulses, cooking oil, sugar, free state kits) do NOT port across borders.',
      'Do NOT surrender your origin-state ration card unless permanently shifting the entire household.',
    ],
  },
  {
    id: 'central_eshram_uan',
    layer: ENTITLEMENT_LAYERS.CENTRAL,
    category: 'social_security',
    title: 'e-Shram Universal Account Number (UAN) — Unorganised Worker Registry',
    transferMode: TRANSFER_MODES.REQUIRES_ADDRESS_UPDATE,
    requiresReRegistration: false,
    reRegistrationExplanation:
      'Your 12-digit e-Shram UAN stays valid nationwide for life. Do NOT create a duplicate UAN. Update your current destination address and occupation on eshram.gov.in.',
    summary:
      'Central registry for unorganised, construction, gig, and migrant workers linked to PMSBY accident insurance and central social security coordination.',
    sourceName: 'Ministry of Labour & Employment, Govt of India — e-Shram',
    sourceUrl: 'https://eshram.gov.in/',
    effectiveDate: '2021-08-26',
    lastVerifiedAt: '2026-12-04',
    verificationStatus: RULE_VERIFICATION_STATUS.VERIFIED,
    caveats: [
      'Update current/destination residential address on the e-Shram portal after relocation so local welfare alerts map accurately.',
      'e-Shram UAN does NOT automatically enrol you into a State BOCW Welfare Board; state board membership requires separate state registration.',
    ],
  },
  {
    id: 'central_epfo_uan',
    layer: ENTITLEMENT_LAYERS.CENTRAL,
    category: 'social_security',
    title: 'EPFO Provident Fund & EPS Pension — Universal Account Number (UAN)',
    transferMode: TRANSFER_MODES.PORTABLE_NO_REREGISTRATION,
    requiresReRegistration: false,
    reRegistrationExplanation:
      'UAN remains identical across interstate formal employers. Provide your existing UAN to the destination employer so a new Member ID links under the same UAN, then submit Form 13 online for PF balance transfer.',
    summary:
      'Provident Fund and Employees’ Pension Scheme service history remain portable nationwide when moving between covered establishments.',
    sourceName: 'Employees’ Provident Fund Organisation (EPFO)',
    sourceUrl: 'https://www.epfindia.gov.in/',
    effectiveDate: '2014-10-16',
    lastVerifiedAt: '2026-11-28',
    verificationStatus: RULE_VERIFICATION_STATUS.VERIFIED,
    caveats: [
      'Verify KYC (name, date of birth) matches before employer linking; do not generate a second UAN.',
      'Only applies to EPF-covered establishments; informal daily-wage sites without EPF coverage do not accrue UAN contributions.',
    ],
  },
  {
    id: 'central_esic_ip',
    layer: ENTITLEMENT_LAYERS.CENTRAL,
    category: 'social_security',
    title: 'ESIC Health & Maternity Insurance — Insured Person (IP) Portability',
    transferMode: TRANSFER_MODES.REQUIRES_ADDRESS_UPDATE,
    requiresReRegistration: false,
    reRegistrationExplanation:
      'Your ESIC Insurance Number stays valid across states. Update your destination dispensary / branch office and family residence ("Tic" details) via employer or ESIC portal.',
    summary:
      'Cashless medical care at ESIC dispensaries/hospitals and sickness/maternity cash benefits remain accessible across states for covered workers.',
    sourceName: 'Employees’ State Insurance Corporation (ESIC)',
    sourceUrl: 'https://www.esic.gov.in/',
    effectiveDate: '2020-01-01',
    lastVerifiedAt: '2026-11-25',
    verificationStatus: RULE_VERIFICATION_STATUS.VERIFIED,
    caveats: [
      'If changing to a non-ESIC employer or informal work, active medical benefit continues only for the remaining benefit period.',
      'Separate family-member dispensary tagging is needed if dependents stay in the origin state while you work in the destination state.',
    ],
  },
  {
    id: 'central_pmjay_health',
    layer: ENTITLEMENT_LAYERS.CENTRAL,
    category: 'social_security',
    title: 'Ayushman Bharat PM-JAY — Interstate Hospitalisation Portability',
    transferMode: TRANSFER_MODES.PORTABLE_NO_REREGISTRATION,
    requiresReRegistration: false,
    reRegistrationExplanation:
      'No state re-registration required for eligible SECC/PM-JAY beneficiaries seeking inpatient treatment at empanelled hospitals nationwide.',
    summary:
      'Up to Rs 5 lakh annual family secondary/tertiary inpatient cover at empanelled public and private hospitals across India.',
    sourceName: 'National Health Authority (NHA) — PM-JAY',
    sourceUrl: 'https://pmjay.gov.in/',
    effectiveDate: '2018-09-23',
    lastVerifiedAt: '2026-11-30',
    verificationStatus: RULE_VERIFICATION_STATUS.VERIFIED,
    caveats: [
      'Portability applies to Central PM-JAY packages; state-only co-branded top-ups or outpatient schemes may remain restricted to origin-state residents.',
      'Check hospital empanelment status and Ayushman Card verification at the PMJAY Aarogya Mitra desk before admission.',
    ],
  },
  {
    id: 'central_bocw_cess_framework',
    layer: ENTITLEMENT_LAYERS.CENTRAL,
    category: 'worker_board',
    title: 'BOCW Act 1996 & Interstate Migrant Workmen (RECS) / OSH Code Framework',
    transferMode: TRANSFER_MODES.REQUIRES_REREGISTRATION,
    requiresReRegistration: true,
    reRegistrationExplanation:
      'Central law mandates State Welfare Boards in each state, NOT a single automatic national BOCW fund transfer. Unless two states have a verified operational data-exchange MoU, workers relocating to a new state must register with the destination state BOCW Board.',
    summary:
      'Establishes statutory construction worker welfare boards at state level; cess is collected and administered separately by each state board.',
    sourceName: 'Ministry of Labour & Employment, Govt of India — BOCW / Labour Codes',
    sourceUrl: 'https://labour.gov.in/',
    effectiveDate: '1996-08-19',
    lastVerifiedAt: '2026-11-27',
    verificationStatus: RULE_VERIFICATION_STATUS.VERIFIED,
    caveats: [
      'Central advisories encourage portability via e-Shram, but operational benefit disbursement remains governed by each State BOCW Board’s rules.',
      'Never cancel an origin-state BOCW application with a pending payout until written disposal or formal closure is received.',
    ],
  },
]);

/**
 * State-specific origin & destination portability rules across ration, social_security, and worker_board.
 * Includes verified rules AND explicitly documented stale/conflicting/unknown rules so human verification
 * flags work transparently and never fabricate certainty.
 */
export const STATE_PORTABILITY_RULES = Object.freeze([
  // --- ORIGIN STATE RULES ---
  {
    id: 'origin_ration_state_addons',
    layer: ENTITLEMENT_LAYERS.ORIGIN_STATE,
    states: ['Uttar Pradesh', 'Bihar', 'Odisha', 'Jharkhand', 'West Bengal', 'Rajasthan', 'Tamil Nadu', 'Maharashtra'],
    category: 'ration',
    title: 'Origin-State Supplementary PDS Items & Home Ration Card Continuity',
    transferMode: TRANSFER_MODES.ORIGIN_ONLY_NO_TRANSFER,
    requiresReRegistration: false,
    reRegistrationExplanation:
      'Keep your origin-state ration card active for remaining household members; state-budgeted extra items (pulses, oil, sugar, free state kits) can only be drawn at origin Fair Price Shops.',
    summary:
      'Origin-state ration cards remain valid at home while migrant members draw NFSA grain quotas via ONORC elsewhere.',
    sourceName: 'State Food & Civil Supplies / NFSA State Portals',
    sourceUrl: 'https://nfsa.gov.in/',
    effectiveDate: '2023-01-01',
    lastVerifiedAt: '2026-11-26',
    verificationStatus: RULE_VERIFICATION_STATUS.VERIFIED,
    caveats: [
      'Do not apply for deletion from the origin ration card unless permanently shifting and applying for a brand-new destination household card.',
      'Biometric failure at destination FPS does not cancel your origin card; escalate via origin/destination District Supply Officer.',
    ],
  },
  {
    id: 'origin_social_security_domicile',
    layer: ENTITLEMENT_LAYERS.ORIGIN_STATE,
    states: ['Uttar Pradesh', 'Bihar', 'Odisha', 'Jharkhand', 'West Bengal', 'Rajasthan', 'Maharashtra', 'Delhi', 'Karnataka', 'Tamil Nadu', 'Gujarat', 'Telangana'],
    category: 'social_security',
    title: 'Origin-State Domicile Pensions & State Social Assistance Schemes',
    transferMode: TRANSFER_MODES.ORIGIN_ONLY_NO_TRANSFER,
    requiresReRegistration: false,
    reRegistrationExplanation:
      'State-funded old-age, widow, disability pensions, and state maternity grants do NOT automatically transfer to another state. Pending instalments or renewals must be tracked with the origin district office.',
    summary:
      'Domicile-linked state pensions remain governed by the issuing state’s social welfare rules and periodic life/residence verification.',
    sourceName: 'Ministry of Rural Development (NSAP) & State Social Welfare Portals',
    sourceUrl: 'https://nsap.nic.in/',
    effectiveDate: '2024-04-01',
    lastVerifiedAt: '2026-11-24',
    verificationStatus: RULE_VERIFICATION_STATUS.VERIFIED,
    caveats: [
      'Temporary migration for work should not trigger automatic cancellation, but annual physical/e-KYC verification rules vary by state.',
      'If permanently relocating, verify whether origin pension must be closed before applying in the destination state to avoid duplicate-benefit flags.',
    ],
  },
  {
    id: 'origin_worker_board_claims',
    layer: ENTITLEMENT_LAYERS.ORIGIN_STATE,
    states: ['Uttar Pradesh', 'Bihar', 'Odisha', 'Jharkhand', 'West Bengal', 'Rajasthan', 'Maharashtra', 'Delhi', 'Karnataka', 'Tamil Nadu', 'Gujarat', 'Telangana'],
    category: 'worker_board',
    title: 'Origin-State BOCW / Unorganised Worker Board Membership & Pending Claims',
    transferMode: TRANSFER_MODES.ORIGIN_ONLY_NO_TRANSFER,
    requiresReRegistration: false,
    reRegistrationExplanation:
      'Contributions and pending benefit claims (scholarship, maternity, tool-kit, marriage, medical aid) filed before relocation stay with the Origin State Board. They do NOT automatically migrate to the destination state board.',
    summary:
      'Origin BOCW registrations remain valid for claims accrued during the origin contribution period while active.',
    sourceName: 'State BOCW Welfare Board Portals & Ministry of Labour Advisory',
    sourceUrl: 'https://labour.gov.in/',
    effectiveDate: '2024-07-01',
    lastVerifiedAt: '2026-11-29',
    verificationStatus: RULE_VERIFICATION_STATUS.VERIFIED,
    caveats: [
      'Maintain masked acknowledgement receipt numbers in the Case Handover Tracker to follow up on pending origin claims.',
      'Dual simultaneous active BOCW memberships across two states may trigger audit objections during claim scrutiny—confirm state board rules before re-registering.',
    ],
  },
  // --- DESTINATION STATE RULES ---
  {
    id: 'dest_ration_permanent_shift',
    layer: ENTITLEMENT_LAYERS.DESTINATION_STATE,
    states: ['Maharashtra', 'Delhi', 'Karnataka', 'Tamil Nadu', 'Gujarat', 'Telangana', 'Rajasthan', 'Uttar Pradesh', 'West Bengal'],
    category: 'ration',
    title: 'Destination-State Ration Card vs ONORC Temporary Lifting',
    transferMode: TRANSFER_MODES.REQUIRES_REREGISTRATION,
    requiresReRegistration: true,
    reRegistrationExplanation:
      'Temporary migrants do NOT re-register (use ONORC). Only if relocating permanently to claim destination-state supplementary ration schemes must you obtain a Surrender/Deletion Certificate from origin and apply fresh in the destination state.',
    summary:
      'Distinguishes temporary ONORC foodgrain lifting from permanent destination household ration card re-registration.',
    sourceName: 'State Food & Civil Supplies Portals / NFSA Guidelines',
    sourceUrl: 'https://nfsa.gov.in/',
    effectiveDate: '2023-07-01',
    lastVerifiedAt: '2026-11-27',
    verificationStatus: RULE_VERIFICATION_STATUS.VERIFIED,
    caveats: [
      'Destination-state residence proof (rent agreement, employer/ward letter, or municipal confirmation) is required for a new destination ration card.',
      'Deleting your name from the origin card is irreversible without re-application back home.',
    ],
  },
  {
    id: 'dest_worker_board_maharashtra',
    layer: ENTITLEMENT_LAYERS.DESTINATION_STATE,
    states: ['Maharashtra'],
    category: 'worker_board',
    title: 'Maharashtra BOCW (MBOCWWB) — Fresh Registration for Migrant Construction Workers',
    transferMode: TRANSFER_MODES.REQUIRES_REREGISTRATION,
    requiresReRegistration: true,
    reRegistrationExplanation:
      'Origin-state BOCW cards do NOT auto-transfer into Maharashtra MBOCWWB. Workers working 90+ days in Maharashtra construction must register fresh via Worker Facilitation Centres (WFC) on mahabocw.in.',
    summary:
      'Requires 90-day construction employment certificate in Maharashtra, local address record, and annual renewal.',
    sourceName: 'Maharashtra Building & Other Construction Workers Welfare Board',
    sourceUrl: 'https://mahabocw.in/',
    effectiveDate: '2024-01-15',
    lastVerifiedAt: '2026-12-01',
    verificationStatus: RULE_VERIFICATION_STATUS.VERIFIED,
    caveats: [
      'Note: verify .gov.in/.in board office status at District WFC; 90-day work certificate must be issued by a registered contractor/employer or authorised municipal/gram officer.',
      'Wait periods apply for certain cash welfare claims after initial destination registration.',
    ],
  },
  {
    id: 'dest_worker_board_delhi',
    layer: ENTITLEMENT_LAYERS.DESTINATION_STATE,
    states: ['Delhi'],
    category: 'worker_board',
    title: 'Delhi BOCW (DBOCWWB) — Destination Registration & Annual Renewal',
    transferMode: TRANSFER_MODES.REQUIRES_REREGISTRATION,
    requiresReRegistration: true,
    reRegistrationExplanation:
      'Out-of-state BOCW registrations do not automatically convert into Delhi DBOCWWB benefits. Fresh registration through Delhi Labour / e-District with 90 days of Delhi construction work is required.',
    summary:
      'Covers construction workers working in NCT of Delhi for 90 days in the preceding 12 months.',
    sourceName: 'Delhi Labour Department (DBOCWWB)',
    sourceUrl: 'https://labour.delhi.gov.in/',
    effectiveDate: '2024-02-01',
    lastVerifiedAt: '2026-12-02',
    verificationStatus: RULE_VERIFICATION_STATUS.VERIFIED,
    caveats: [
      'Local Delhi residence proof and 90-day Delhi work verification are checked before smart-card issuance.',
      'Do not submit duplicate applications across Delhi districts.',
    ],
  },
  {
    id: 'dest_worker_board_karnataka',
    layer: ENTITLEMENT_LAYERS.DESTINATION_STATE,
    states: ['Karnataka'],
    category: 'worker_board',
    title: 'Karnataka KBOCWWB — Migrant Construction Worker Registration',
    transferMode: TRANSFER_MODES.REQUIRES_REREGISTRATION,
    requiresReRegistration: true,
    reRegistrationExplanation:
      'Requires fresh registration on Karnataka KBOCWWB / Seva Sindhu with 90-day Karnataka construction work certification; origin-state BOCW registration is not automatically transferred.',
    summary:
      'Provides destination-state construction worker benefits once registered and verified by Labour Inspector.',
    sourceName: 'Karnataka Building & Other Construction Workers Welfare Board',
    sourceUrl: 'https://klwbapps.karnataka.gov.in/',
    effectiveDate: '2024-03-10',
    lastVerifiedAt: '2026-11-29',
    verificationStatus: RULE_VERIFICATION_STATUS.VERIFIED,
    caveats: [
      'Confirm whether origin-state BOCW membership must be placed dormant/closed before claiming overlapping benefits.',
      'Official verification by jurisdictional Labour Inspector is mandatory.',
    ],
  },
  {
    id: 'dest_worker_board_tamil_nadu',
    layer: ENTITLEMENT_LAYERS.DESTINATION_STATE,
    states: ['Tamil Nadu'],
    category: 'worker_board',
    title: 'Tamil Nadu Construction & Unorganised Workers Board (TNCWWB)',
    transferMode: TRANSFER_MODES.REQUIRES_REREGISTRATION,
    requiresReRegistration: true,
    reRegistrationExplanation:
      'Fresh registration with Tamil Nadu Labour Welfare Board is required for state-board schemes; migrant workers must also verify employer Interstate Migrant Worker register compliance.',
    summary:
      'State welfare boards in Tamil Nadu administer separate construction and unorganised sector social security benefits.',
    sourceName: 'Tamil Nadu Unorganised Workers Welfare Board',
    sourceUrl: 'https://tnuwwb.tn.gov.in/',
    effectiveDate: '2024-05-01',
    lastVerifiedAt: '2026-11-26',
    verificationStatus: RULE_VERIFICATION_STATUS.VERIFIED,
    caveats: [
      'Official board verification and local address documentation are required at the Assistant Commissioner of Labour office.',
    ],
  },
  {
    id: 'dest_worker_board_gujarat',
    layer: ENTITLEMENT_LAYERS.DESTINATION_STATE,
    states: ['Gujarat'],
    category: 'worker_board',
    title: 'Gujarat GBOCWWB (e-Nirman / Sanman) — Fresh Registration',
    transferMode: TRANSFER_MODES.REQUIRES_REREGISTRATION,
    requiresReRegistration: true,
    reRegistrationExplanation:
      'Origin-state worker board cards do not transfer automatically into Gujarat e-Nirman; register at a Dhanvantari Arogya Rath / e-Nirman Kendra or via sanman.gujarat.gov.in.',
    summary:
      'Provides Gujarat BOCW card (e-Nirman) access after 90-day construction work proof in Gujarat.',
    sourceName: 'Gujarat Building & Other Construction Workers Welfare Board',
    sourceUrl: 'https://sanman.gujarat.gov.in/',
    effectiveDate: '2024-06-01',
    lastVerifiedAt: '2026-11-21',
    verificationStatus: RULE_VERIFICATION_STATUS.VERIFIED,
    caveats: [
      'Requires local Gujarat work-site verification and e-Nirman biometric/document check.',
    ],
  },
  {
    id: 'dest_social_security_residency_conflict',
    layer: ENTITLEMENT_LAYERS.DESTINATION_STATE,
    states: ['Maharashtra', 'Delhi', 'Karnataka', 'Gujarat', 'Telangana'],
    category: 'social_security',
    title: 'Destination-State Domicile Pensions & Migrant Social Security Portability',
    transferMode: TRANSFER_MODES.REQUIRES_HUMAN_VERIFICATION,
    requiresReRegistration: true,
    reRegistrationExplanation:
      'Destination-state social assistance schemes typically require multi-year state domicile proof. Conflicting administrative circulars exist on temporary migrant eligibility—verify directly with the District Social Welfare Officer before applying.',
    summary:
      'Conflicting residency duration rules across destination social welfare departments require human caseworker verification.',
    sourceName: 'State Social Welfare Departments & Interstate Migrant Guidelines',
    sourceUrl: 'https://labour.gov.in/',
    effectiveDate: '2024-08-01',
    lastVerifiedAt: '2026-11-20',
    verificationStatus: RULE_VERIFICATION_STATUS.CONFLICTING,
    conflictDetails:
      'Some municipal advisories accept self-declared migrant residence for emergency relief, whereas state pension rules require 3–15 years domicile and origin-pension closure certificates.',
    caveats: [
      'Conflicting rule: Do NOT assume eligibility for destination-state domicile pensions without written confirmation from the District Social Welfare Office.',
      'Central schemes (e-Shram, EPFO, ESIC, PM-JAY) remain available regardless of state domicile duration.',
    ],
  },
  {
    id: 'dest_worker_board_expired_mou_fixture',
    layer: ENTITLEMENT_LAYERS.DESTINATION_STATE,
    states: ['Telangana', 'Rajasthan', 'West Bengal'],
    category: 'worker_board',
    title: 'Bilateral Interstate BOCW Cess & Welfare Board Handover Circular',
    transferMode: TRANSFER_MODES.REQUIRES_HUMAN_VERIFICATION,
    requiresReRegistration: true,
    reRegistrationExplanation:
      'Reported interstate BOCW coordination guidelines are older than 90 days and require fresh confirmation at the destination State Labour Commissioner office; assume fresh re-registration is required until verified.',
    summary:
      'Bilateral interstate worker-board handover procedures are not uniformly active across all corridors.',
    sourceName: 'State Labour Department Circular Archive',
    sourceUrl: 'https://labour.gov.in/',
    effectiveDate: '2024-01-10',
    lastVerifiedAt: '2026-06-15',
    verificationStatus: RULE_VERIFICATION_STATUS.EXPIRED_SOURCE,
    caveats: [
      'Source last verified more than 90 days ago; confirm current circular validity with the destination Assistant Labour Commissioner.',
      'Pending origin-state claims should stay tracked in your origin board until formally closed.',
    ],
  },
]);

/**
 * Checklist for address, registration, and identity updates.
 */
export const UPDATE_CHECKLIST_ITEMS = Object.freeze([
  {
    id: 'chk_addr_eshram',
    group: 'address',
    title: 'Update current destination address on e-Shram portal',
    guidance:
      'Log in via official eshram.gov.in (never share OTP outside official portal) and update Current Address & Present Occupation.',
    officialPortalUrl: 'https://eshram.gov.in/',
    requiredFor: ['social_security'],
  },
  {
    id: 'chk_addr_esic_dispensary',
    group: 'address',
    title: 'Update destination residence & nearest dispensary for ESIC',
    guidance:
      'Ask your destination employer or ESIC Branch Office to update your current residence and dispensary tag so cashless treatment works locally.',
    officialPortalUrl: 'https://www.esic.gov.in/',
    requiredFor: ['social_security'],
  },
  {
    id: 'chk_addr_destination_proof',
    group: 'address',
    title: 'Arrange valid destination temporary residence proof',
    guidance:
      'Obtain a signed employer accommodation letter, rent receipt, municipal shelter certificate, or ward/gram residence letter for destination-state registrations.',
    officialPortalUrl: 'https://labour.gov.in/',
    requiredFor: ['worker_board', 'ration'],
  },
  {
    id: 'chk_reg_onorc_test',
    group: 'registration',
    title: 'Verify ONORC ration lifting at destination Fair Price Shop (without cancelling origin card)',
    guidance:
      'Confirm Aadhaar-seeded NFSA member status at a destination e-PoS shop. Do NOT surrender your home ration card for temporary work migration.',
    officialPortalUrl: 'https://nfsa.gov.in/',
    requiredFor: ['ration'],
  },
  {
    id: 'chk_reg_dest_bocw',
    group: 'registration',
    title: 'Check & complete fresh registration with Destination State BOCW / Labour Board',
    guidance:
      'Origin BOCW registration does not auto-transfer. Collect a 90-day work certificate in the destination state and verify dual-membership rules before applying.',
    officialPortalUrl: 'https://labour.gov.in/',
    requiredFor: ['worker_board'],
  },
  {
    id: 'chk_reg_epfo_link',
    group: 'registration',
    title: 'Provide existing EPFO UAN to destination employer (avoid duplicate UAN)',
    guidance:
      'Share only your existing UAN with the new employer and file online Form 13 transfer on unifiedportal-mem.epfindia.gov.in.',
    officialPortalUrl: 'https://www.epfindia.gov.in/',
    requiredFor: ['social_security'],
  },
  {
    id: 'chk_reg_handover_log',
    group: 'registration',
    title: 'Log pending origin-state claims & grievances in the Case Handover Tracker',
    guidance:
      'Record masked acknowledgement numbers and origin district office contacts so pending origin payouts are followed up rather than lost.',
    officialPortalUrl: 'https://pgportal.gov.in/',
    requiredFor: ['worker_board', 'social_security', 'ration'],
  },
  {
    id: 'chk_id_aadhaar_hygiene',
    group: 'identity',
    title: 'Verify Aadhaar mobile-link readiness at official UIDAI Seva Kendra only',
    guidance:
      'Only if biometrics or mobile OTP fails at e-PoS/e-Shram, visit an official UIDAI Aadhaar Seva Kendra. Never enter your 12-digit Aadhaar number into third-party apps.',
    officialPortalUrl: 'https://uidai.gov.in/',
    requiredFor: ['ration', 'social_security'],
  },
  {
    id: 'chk_id_voter_form8',
    group: 'identity',
    title: 'Evaluate Voter ID Form 8 shift ONLY if relocating permanently',
    guidance:
      'Keep your origin Voter ID if migrating seasonally. Apply via Form 8 on voters.eci.gov.in only for permanent shift of ordinary residence.',
    officialPortalUrl: 'https://voters.eci.gov.in/',
    requiredFor: ['identity'],
  },
  {
    id: 'chk_id_masked_packet',
    group: 'identity',
    title: 'Carry physical photocopies & masked reference sheet (never store bank/Aadhaar credentials digitally)',
    guidance:
      'Keep paper copies of origin BOCW receipt, ration card copy, and masked docket slips for in-person counter verification.',
    officialPortalUrl: 'https://www.digilocker.gov.in/',
    requiredFor: ['ration', 'social_security', 'worker_board'],
  },
]);

/**
 * Multilingual Document Checklist (en, hi, bn, ta).
 */
export const MULTILINGUAL_DOCUMENT_CHECKLIST = Object.freeze([
  {
    id: 'doc_ration_card_copy',
    category: 'ration',
    requiresReRegistration: false,
    officialPortalUrl: 'https://nfsa.gov.in/',
    translations: {
      en: {
        title: 'Origin Ration Card Copy / NFSA Family Reference (No Surrender)',
        note: 'Required to verify NFSA family quota under ONORC at destination Fair Price Shops. Keep original with family back home.',
      },
      hi: {
        title: 'मूल राशन कार्ड की प्रति / NFSA परिवार संदर्भ (कार्ड जमा न करें)',
        note: 'गंतव्य राशन दुकान पर ONORC द्वारा अनाज लेने के लिए उपयोगी। मूल कार्ड गृह राज्य में परिवार के पास रहने दें।',
      },
      bn: {
        title: 'উৎস রাজ্যের রেশন কার্ডের কপি / NFSA রেফারেন্স (কার্ড বাতিল করবেন না)',
        note: 'গন্তব্য রেশন দোকানে ONORC মাধ্যমে খাদ্যশস্য তোলার জন্য দরকার। মূল কার্ড গ্রামের বাড়িতে রাখুন।',
      },
      ta: {
        title: 'சொந்த மாநில குடும்ப அட்டை நகல் / NFSA விவரம் (ரத்து செய்ய வேண்டாம்)',
        note: 'சென்றடைந்த மாநில நியாயவிலைக் கடையில் ONORC மூலம் உணவுப் பொருட்கள் பெற பயன்படும்.',
      },
    },
  },
  {
    id: 'doc_eshram_uan_slip',
    category: 'social_security',
    requiresReRegistration: false,
    officialPortalUrl: 'https://eshram.gov.in/',
    translations: {
      en: {
        title: 'e-Shram UAN Card Printout (Update Destination Address Online)',
        note: 'Single lifetime UAN works across India; update current residence on eshram.gov.in rather than creating a new card.',
      },
      hi: {
        title: 'e-श्रम UAN कार्ड प्रिंटआउट (पोर्टल पर नया पता अपडेट करें)',
        note: 'आपका 12-अंक का UAN पूरे भारत में मान्य है; नया कार्ड न बनवाएं, केवल वर्तमान पता अपडेट करें।',
      },
      bn: {
        title: 'ই-শ্রম (e-Shram) UAN কার্ড প্রিন্টআউট (নতুন ঠিকানা আপডেট করুন)',
        note: 'একই UAN সারা ভারতে বৈধ; নতুন কার্ড না করে পোর্টালে বর্তমান ঠিকানা আপডেট করুন।',
      },
      ta: {
        title: 'e-Shram UAN அட்டை நகல் (புதிய முகவரியைப் புதுப்பிக்கவும்)',
        note: 'ஒரே UAN இந்தியா முழுவதும் செல்லும்; புதிய அட்டை எடுக்காமல் தற்போதைய முகவரியை மட்டும் மாற்றவும்.',
      },
    },
  },
  {
    id: 'doc_origin_bocw_receipt',
    category: 'worker_board',
    requiresReRegistration: true,
    officialPortalUrl: 'https://labour.gov.in/',
    translations: {
      en: {
        title: 'Origin-State BOCW Card & Pending Claim Acknowledgements',
        note: 'Proof of origin board registration and pending claims. State BOCW benefits do NOT auto-transfer; use this to track origin handover.',
      },
      hi: {
        title: 'मूल राज्य BOCW कार्ड और लंबित दावा रसीद',
        note: 'मूल राज्य बोर्ड के लाभ स्वतः दूसरे राज्य में स्थानांतरित नहीं होते; लंबित दावे ट्रैक करने हेतु रसीद संभालें।',
      },
      bn: {
        title: 'উৎস রাজ্যের BOCW কার্ড ও বকেয়া আবেদনের রসিদ',
        note: 'রাজ্য BOCW সুবিধা স্বয়ংক্রিয়ভাবে স্থানান্তর হয় না; বকেয়া দাবি ট্র্যাক করতে এই রসিদ রাখুন।',
      },
      ta: {
        title: 'சொந்த மாநில BOCW அட்டை மற்றும் நிலுவை விண்ணப்ப ரசீது',
        note: 'மாநில தொழிலாளர் நல வாரிய பலன்கள் தானாக மாறாது; நிலுவை விண்ணப்பங்களைத் தொடர ரசீதை வைத்திருக்கவும்.',
      },
    },
  },
  {
    id: 'doc_dest_90day_certificate',
    category: 'worker_board',
    requiresReRegistration: true,
    officialPortalUrl: 'https://labour.gov.in/',
    translations: {
      en: {
        title: 'Destination 90-Day Work Certificate (For Fresh State Board Re-Registration)',
        note: 'Issued by destination employer/contractor or authorised municipal/labour officer when re-registering with the destination State BOCW Board.',
      },
      hi: {
        title: 'गंतव्य राज्य में 90-दिन का कार्य प्रमाणपत्र (नए राज्य बोर्ड पंजीकरण हेतु)',
        note: 'गंतव्य राज्य के BOCW बोर्ड में नए सिरे से पंजीकरण के लिए नियोक्ता/ठेकेदार या अधिकृत अधिकारी द्वारा जारी प्रमाणपत्र।',
      },
      bn: {
        title: 'গন্তব্য রাজ্যে ৯০ দিনের কাজের শংসাপত্র (নতুন বোর্ড নিবন্ধনের জন্য)',
        note: 'গন্তব্য রাজ্যের BOCW বোর্ডে নতুনভাবে নিবন্ধনের জন্য নিয়োগকর্তা বা অনুমোদিত আধিকারিকের শংসাপত্র।',
      },
      ta: {
        title: 'சென்றடைந்த மாநில 90-நாள் பணிச் சான்றிதழ் (புதிய வாரியப் பதிவுக்கு)',
        note: 'சென்றடைந்த மாநில BOCW வாரியத்தில் புதிதாகப் பதிவு செய்ய 90-நாள் பணிச் சான்றிதழ் தேவைப்படும்.',
      },
    },
  },
  {
    id: 'doc_epfo_esic_details',
    category: 'social_security',
    requiresReRegistration: false,
    officialPortalUrl: 'https://www.epfindia.gov.in/',
    translations: {
      en: {
        title: 'EPFO UAN & ESIC Pehchan Card Reference (Portable Across Employers)',
        note: 'Provide existing UAN/IP number to the destination employer; update ESIC dispensary branch locally.',
      },
      hi: {
        title: 'EPFO UAN और ESIC पहचान कार्ड विवरण (नियोक्ता बदलने पर पोर्टेबल)',
        note: 'नए नियोक्ता को पुराना UAN/IP नंबर दें और स्थानीय ESIC डिस्पेंसरी अपडेट कराएं।',
      },
      bn: {
        title: 'EPFO UAN ও ESIC পরিচয়পত্রের তথ্য (চাকরি বদলেও বহনযোগ্য)',
        note: 'নতুন নিয়োগকর্তাকে আপনার বর্তমান UAN/IP নম্বর দিন এবং স্থানীয় ESIC ডিসপেনসারি আপডেট করুন।',
      },
      ta: {
        title: 'EPFO UAN மற்றும் ESIC அடையாள விவரம் (மாநிலம் தாண்டியும் செல்லும்)',
        note: 'புதிய நிறுவனத்திடம் உங்கள் பழைய UAN/IP எண்ணை வழங்கி உள்ளூர் ESIC மருத்துவமனையைப் புதுப்பிக்கவும்.',
      },
    },
  },
  {
    id: 'doc_dest_residence_letter',
    category: 'ration',
    requiresReRegistration: true,
    officialPortalUrl: 'https://uidai.gov.in/',
    translations: {
      en: {
        title: 'Destination Local Residence / Employer Shelter Confirmation Letter',
        note: 'Needed for fresh destination worker-board registration, ESIC dispensary update, or permanent ration card re-registration.',
      },
      hi: {
        title: 'गंतव्य स्थान का स्थानीय निवास / नियोक्ता आवास प्रमाण पत्र',
        note: 'गंतव्य राज्य में नए बोर्ड पंजीकरण, ESIC डिस्पेंसरी बदलाव या स्थायी राशन कार्ड हेतु आवश्यक।',
      },
      bn: {
        title: 'গন্তব্যের স্থানীয় ঠিকানা / নিয়োগকর্তার আবাসন সংক্রান্ত চিঠি',
        note: 'নতুন রাজ্য বোর্ড নিবন্ধন, ESIC ডিসপেনসারি বা স্থায়ী রেশন কার্ডের জন্য প্রয়োজনীয়।',
      },
      ta: {
        title: 'சென்றடைந்த இடத்தின் தற்காலிக முகவரி / பணி இடச் சான்று',
        note: 'புதிய மாநில நல வாரியப் பதிவு, ESIC மாற்றம் அல்லது நிரந்தர குடும்ப அட்டைக்குத் தேவை.',
      },
    },
  },
  {
    id: 'doc_grievance_docket_pack',
    category: 'worker_board',
    requiresReRegistration: false,
    officialPortalUrl: 'https://pgportal.gov.in/',
    translations: {
      en: {
        title: 'Masked Docket Numbers & Dated Grievance Correspondence Packet',
        note: 'Keep masked reference numbers (e.g. BOCW-****-14) only—never store Aadhaar, bank account, IFSC, or OTPs.',
      },
      hi: {
        title: 'मास्क्ड आवेदन संदर्भ संख्या और दिनांकित शिकायत प्रतियां',
        note: 'केवल आंशिक संदर्भ संख्या रखें—आधार, बैंक खाता, IFSC या OTP कभी दर्ज न करें।',
      },
      bn: {
        title: 'মাস্ক করা আবেদন নম্বর ও তারিখযুক্ত অভিযোগের নথিপত্র',
        note: 'শুধুমাত্র মাস্ক করা রেফারেন্স নম্বর রাখুন—আধার, ব্যাংক অ্যাকাউন্ট বা OTP কখনোই লিখবেন না।',
      },
      ta: {
        title: 'மறைக்கப்பட்ட விண்ணப்ப எண் மற்றும் தேதியிட்ட புகார் நகல்கள்',
        note: 'விண்ணப்பக் குறிப்பு எண்களை மட்டும் சேமிக்கவும்—ஆதார், வங்கி கணக்கு, IFSC அல்லது OTP-ஐப் பதிவு செய்யாதீர்கள்.',
      },
    },
  },
]);

/**
 * Sample fixtures covering standard interstate corridors, missing data, expired sources, and conflicting rules.
 */
export const SAMPLE_MIGRANT_FIXTURES = Object.freeze([
  {
    id: 'fixture_up_to_maharashtra',
    label: 'Fixture 1: Uttar Pradesh → Maharashtra (Construction & ONORC Worker)',
    description:
      'Models UP origin BOCW + NFSA ration card with Maharashtra MBOCWWB fresh re-registration and conflicting domicile pension flag.',
    originState: 'Uttar Pradesh',
    destinationState: 'Maharashtra',
    benefitCategory: 'ALL',
    referenceDate: DEFAULT_REFERENCE_DATE,
    handoverItems: [
      {
        id: 'ho_up_mh_1',
        type: 'benefit_claim_followup',
        category: 'worker_board',
        title: 'UPBOCW Child Education Assistance Claim',
        maskedReferenceId: 'UPBOCW-****-4821',
        originOffice: 'Assistant Labour Commissioner, Prayagraj (UPBOCW)',
        destinationOffice: 'MBOCWWB Worker Facilitation Centre, Pune',
        status: 'pending_origin',
        filedDate: '2026-10-14',
        nextAction: 'Track pending UPBOCW scrutiny before applying for overlapping education aid in Maharashtra.',
      },
      {
        id: 'ho_up_mh_2',
        type: 'board_reregistration',
        category: 'worker_board',
        title: 'Fresh MBOCWWB Registration in Maharashtra',
        maskedReferenceId: 'MBOCW-DRAFT-09',
        originOffice: 'UPBOCW (No Auto Transfer)',
        destinationOffice: 'Maharashtra MBOCWWB District WFC',
        status: 're_registration_started',
        filedDate: '2026-12-02',
        nextAction: 'Collect 90-day construction work certificate from Pune site contractor.',
      },
    ],
  },
  {
    id: 'fixture_bihar_to_delhi',
    label: 'Fixture 2: Bihar → Delhi (Migrant Worker ONORC + e-Shram + DBOCWWB)',
    description:
      'Models Bihar origin ration/social security with Delhi DBOCWWB re-registration and CPGRAMS grievance handover.',
    originState: 'Bihar',
    destinationState: 'Delhi',
    benefitCategory: 'ALL',
    referenceDate: DEFAULT_REFERENCE_DATE,
    handoverItems: [
      {
        id: 'ho_br_dl_1',
        type: 'active_grievance',
        category: 'ration',
        title: 'ONORC e-PoS Biometric Mismatch at Destination FPS',
        maskedReferenceId: 'DFSO-DL-****-773',
        originOffice: 'Bihar EPDS Block Supply Office, Gaya',
        destinationOffice: 'Delhi Food & Supplies Circle Office (FSO)',
        status: 'grievance_filed',
        filedDate: '2026-11-28',
        nextAction: 'Request manual override / Aadhaar biometric refresh at UIDAI Seva Kendra if mismatch persists.',
      },
    ],
  },
  {
    id: 'fixture_odisha_to_rajasthan_expired',
    label: 'Fixture 3: Odisha → Rajasthan (Expired Source Fixture)',
    description:
      'Demonstrates stale/expired bilateral circular (>90 days old) flagged for human verification.',
    originState: 'Odisha',
    destinationState: 'Rajasthan',
    benefitCategory: 'worker_board',
    referenceDate: DEFAULT_REFERENCE_DATE,
    handoverItems: [
      {
        id: 'ho_od_rj_1',
        type: 'pending_application',
        category: 'worker_board',
        title: 'OB&OCWWB Tool-Kit Grant Verification',
        maskedReferenceId: 'OBOCW-****-119',
        originOffice: 'District Labour Officer, Ganjam (Odisha)',
        destinationOffice: 'Divisional Labour Office, Jaipur (Rajasthan)',
        status: 'blocked_needs_verification',
        filedDate: '2026-09-10',
        nextAction: 'Confirm with Jaipur Labour Office whether fresh Rajasthan BOCW registration is required.',
      },
    ],
  },
  {
    id: 'fixture_missing_data_unmapped',
    label: 'Fixture 4: Missing / Unmapped State Data (Human Verification Required)',
    description:
      'Models an unmapped state pair or missing state selection so missing data is flagged honestly instead of guessed.',
    originState: 'Bihar',
    destinationState: 'Sikkim',
    benefitCategory: 'ALL',
    referenceDate: DEFAULT_REFERENCE_DATE,
    handoverItems: [],
  },
]);

export const MIGRANT_PORTABILITY_TRANSLATIONS = Object.freeze({
  en: {
    eyebrow: 'Interstate Migrant Welfare & Case Handover',
    title: 'Migrant Worker Welfare Entitlement Portability & Case Handover',
    plainTitle: 'Check What Welfare Benefits Move With You Across States',
    subtitle:
      'Compare origin-state, destination-state, and central entitlements for ration, social security, and worker boards using verified official sources, clear re-registration rules, multilingual checklists, and a pending case handover tracker.',
    originStateLabel: 'Origin State (Home State)',
    destinationStateLabel: 'Destination State (Relocated To)',
    benefitCategoryLabel: 'Benefit Category',
    languageLabel: 'Language',
    lowBandwidthLabel: 'Low-Bandwidth Mode',
    plainLanguageLabel: 'Plain-Language Mode',
    offlineBadge: 'Offline Mode (Verified Snapshot)',
    onlineBadge: 'Online',
    sampleFixtureLabel: 'Load Sample Corridor Fixture',
    tabComparison: '1. State Comparison & Rules',
    tabChecklists: '2. Address, Registration & Identity',
    tabDocuments: '3. Multilingual Documents & Print',
    tabHandover: '4. Case Handover Tracker',
    tabSourceReview: '5. Source Review Drafts',
    originDistrictLabel: 'Origin district (context only)',
    destinationDistrictLabel: 'Destination district (context only)',
    districtPlaceholder: 'Optional district name',
    districtHint: 'District names help organize your corridor. District-specific rules and receiving offices are not verified here.',
    sourceReviewTitle: 'Prepare a source correction or review note',
    sourceReviewIntro: 'Create a private draft about stale, missing, broken, or conflicting source information.',
    sourceReviewRuleLabel: 'Rule or source record',
    sourceReviewIssueLabel: 'Issue type',
    sourceReviewUrlLabel: 'Official source URL (optional)',
    sourceReviewNoteLabel: 'Short note (no personal or sensitive details)',
    sourceReviewAdd: 'Add local draft',
    sourceReviewSubmit: 'Submit this source report for human review',
    sourceReviewSubmitSuccess: 'Source report submitted to the human review queue. This did not contact an authority or change published guidance.',
    sourceReviewSubmitOffline: 'Connect to the internet to submit this report. The local draft is still available.',
    sourceReviewSubmitFailure: 'The report was not submitted. Your local draft is still available.',
    sourceReviewSubmitting: 'Submitting…',
    sourceReviewQueued: 'PENDING HUMAN REVIEW',
    sourceReviewExport: 'Download draft list',
    sourceReviewRemove: 'Remove draft',
    sourceReviewEmpty: 'No source review drafts added.',
    sourceReviewStatus: 'LOCAL DRAFT — NOT SUBMITTED',
    sourceReviewNotice: 'Drafts stay in this workspace until you explicitly submit one. Submitting sends only the rule, issue category, selected state/district context, optional official URL, and short note to Civic Help Setu moderators. Do not include personal details. Submission does not contact an authority or automatically change guidance.',
    sourceReviewIssueTypes: {
      stale_source: 'Stale source',
      broken_link: 'Broken or changed link',
      conflicting_rule: 'Conflicting official rule',
      missing_rule_metadata: 'Missing effective date or source detail',
      other: 'Other source concern',
    },
    layerCentral: 'Central Entitlements (Nationwide)',
    layerOrigin: 'Origin-State Entitlements',
    layerDestination: 'Destination-State Entitlements',
    humanVerificationHeading: 'Human Verification Required',
    printSummaryBtn: 'Print Case Summary',
    exportMarkdownBtn: 'Download Markdown Summary',
    exportJsonBtn: 'Download JSON Summary',
    consentHeading: 'Local Case Handover & Checklist Storage (Opt-In Only)',
  },
  hi: {
    eyebrow: 'अंतर-राज्य प्रवासी कल्याण एवं केस हैंडओवर',
    title: 'प्रवासी श्रमिक कल्याण हकदारी पोर्टेबिलिटी और अंतर-राज्य केस हैंडओवर',
    plainTitle: 'जानें दूसरे राज्य जाने पर कौन से सरकारी लाभ साथ चलते हैं',
    subtitle:
      'सत्यापित आधिकारिक स्रोतों से राशन, सामाजिक सुरक्षा और श्रमिक बोर्ड नियमों की तुलना करें, पुनः पंजीकरण आवश्यकताओं को समझें, बहुभाषी दस्तावेज़ सूची बनाएं और लंबित केस ट्रैक करें।',
    originStateLabel: 'मूल राज्य (गृह राज्य)',
    destinationStateLabel: 'गंतव्य राज्य (जहाँ स्थानांतरित हुए)',
    benefitCategoryLabel: 'लाभ श्रेणी',
    languageLabel: 'भाषा',
    lowBandwidthLabel: 'लो-बैंडविड्थ मोड',
    plainLanguageLabel: 'सरल भाषा मोड',
    offlineBadge: 'ऑफ़लाइन मोड (सत्यापित स्नैपशॉट)',
    onlineBadge: 'ऑनलाइन',
    sampleFixtureLabel: 'नमूना कॉरिडोर फ़िक्सचर लोड करें',
    tabComparison: '1. राज्य तुलना और नियम',
    tabChecklists: '2. पता, पंजीकरण और पहचान',
    tabDocuments: '3. बहुभाषी दस्तावेज़ व प्रिंट',
    tabHandover: '4. केस हैंडओवर ट्रैकर',
    tabSourceReview: '5. स्रोत समीक्षा मसौदे',
    originDistrictLabel: 'मूल ज़िला (केवल संदर्भ)',
    destinationDistrictLabel: 'गंतव्य ज़िला (केवल संदर्भ)',
    districtPlaceholder: 'वैकल्पिक ज़िले का नाम',
    districtHint: 'ज़िले के नाम कॉरिडोर व्यवस्थित करने में मदद करते हैं। ज़िला-विशिष्ट नियम और कार्यालय यहाँ सत्यापित नहीं हैं।',
    sourceReviewTitle: 'स्रोत सुधार या समीक्षा टिप्पणी तैयार करें',
    sourceReviewIntro: 'पुरानी, अनुपलब्ध, टूटी या विरोधी स्रोत जानकारी के बारे में निजी मसौदा बनाएँ।',
    sourceReviewRuleLabel: 'नियम या स्रोत रिकॉर्ड',
    sourceReviewIssueLabel: 'समस्या का प्रकार',
    sourceReviewUrlLabel: 'आधिकारिक स्रोत URL (वैकल्पिक)',
    sourceReviewNoteLabel: 'संक्षिप्त टिप्पणी (व्यक्तिगत या संवेदनशील विवरण नहीं)',
    sourceReviewAdd: 'स्थानीय मसौदा जोड़ें',
    sourceReviewSubmit: 'इस स्रोत रिपोर्ट को मानवीय समीक्षा के लिए भेजें',
    sourceReviewSubmitSuccess: 'स्रोत रिपोर्ट मानवीय समीक्षा कतार में भेजी गई। इससे किसी प्राधिकारी से संपर्क या प्रकाशित मार्गदर्शन में बदलाव नहीं हुआ।',
    sourceReviewSubmitOffline: 'रिपोर्ट भेजने के लिए इंटरनेट से जुड़ें। स्थानीय मसौदा उपलब्ध रहेगा।',
    sourceReviewSubmitFailure: 'रिपोर्ट नहीं भेजी गई। आपका स्थानीय मसौदा उपलब्ध रहेगा।',
    sourceReviewSubmitting: 'भेजा जा रहा है…',
    sourceReviewQueued: 'मानवीय समीक्षा लंबित',
    sourceReviewExport: 'मसौदा सूची डाउनलोड करें',
    sourceReviewRemove: 'मसौदा हटाएँ',
    sourceReviewEmpty: 'कोई स्रोत समीक्षा मसौदा नहीं है।',
    sourceReviewStatus: 'स्थानीय मसौदा — जमा नहीं किया गया',
    sourceReviewNotice: 'मसौदे इस कार्यक्षेत्र में तब तक रहते हैं जब तक आप उन्हें स्पष्ट रूप से नहीं भेजते। भेजने पर केवल नियम, समस्या की श्रेणी, चुना गया राज्य/ज़िला संदर्भ, वैकल्पिक आधिकारिक URL और छोटी टिप्पणी Civic Help Setu समीक्षकों को भेजी जाती है। निजी विवरण न जोड़ें। इससे किसी प्राधिकारी से संपर्क नहीं होता और प्रकाशित मार्गदर्शन अपने आप नहीं बदलता।',
    sourceReviewIssueTypes: {
      stale_source: 'पुराना स्रोत',
      broken_link: 'टूटा या बदला हुआ लिंक',
      conflicting_rule: 'विरोधी आधिकारिक नियम',
      missing_rule_metadata: 'प्रभावी तारीख या स्रोत विवरण अनुपलब्ध',
      other: 'अन्य स्रोत समस्या',
    },
    layerCentral: 'केंद्रीय हकदारी (अखिल भारतीय)',
    layerOrigin: 'मूल राज्य की हकदारी',
    layerDestination: 'गंतव्य राज्य की हकदारी',
    humanVerificationHeading: 'मानवीय सत्यापन आवश्यक',
    printSummaryBtn: 'केस सारांश प्रिंट करें',
    exportMarkdownBtn: 'मार्कडाउन सारांश डाउनलोड करें',
    exportJsonBtn: 'JSON सारांश डाउनलोड करें',
    consentHeading: 'स्थानीय केस हैंडओवर और चेकलिस्ट स्टोरेज (सहमति आधारित)',
  },
  bn: {
    eyebrow: 'আন্তঃরাজ্য পরিযায়ী কল্যাণ ও কেস হ্যান্ডওভার',
    title: 'পরিযায়ী শ্রমিক কল্যাণ সুবিধা পোর্টেবিলিটি ও কেস হ্যান্ডওভার',
    plainTitle: 'অন্য রাজ্যে গেলে কোন সরকারি সুবিধা সাথে থাকে জানুন',
    subtitle:
      'যাচাইকৃত সরকারি উৎস থেকে রেশন, সামাজিক সুরক্ষা ও শ্রমিক বোর্ডের নিয়ম তুলনা করুন, পুনরায় নিবন্ধনের নিয়ম দেখুন এবং বকেয়া কেস ট্র্যাক করুন।',
    originStateLabel: 'উৎস রাজ্য (নিজ রাজ্য)',
    destinationStateLabel: 'গন্তব্য রাজ্য',
    benefitCategoryLabel: 'সুবিধার ধরন',
    languageLabel: 'ভাষা',
    lowBandwidthLabel: 'লো-ব্যান্ডউইথ মোড',
    plainLanguageLabel: 'সহজ ভাষা মোড',
    offlineBadge: 'অফলাইন মোড (যাচাইকৃত তথ্য)',
    onlineBadge: 'অনলাইন',
    sampleFixtureLabel: 'নমুনা করিডোর ফিক্সচার লোড করুন',
    tabComparison: '1. রাজ্য তুলনা ও নিয়ম',
    tabChecklists: '2. ঠিকানা, নিবন্ধন ও পরিচয়',
    tabDocuments: '3. বহুভাষিক নথি ও প্রিন্ট',
    tabHandover: '4. কেস হ্যান্ডওভার ট্র্যাকার',
    tabSourceReview: '5. উৎস পর্যালোচনা খসড়া',
    originDistrictLabel: 'উৎস জেলা (শুধু প্রসঙ্গ)',
    destinationDistrictLabel: 'গন্তব্য জেলা (শুধু প্রসঙ্গ)',
    districtPlaceholder: 'ঐচ্ছিক জেলার নাম',
    districtHint: 'জেলার নাম করিডর সাজাতে সাহায্য করে। জেলা-নির্দিষ্ট নিয়ম ও অফিস এখানে যাচাই করা হয়নি।',
    sourceReviewTitle: 'উৎস সংশোধন বা পর্যালোচনা নোট তৈরি করুন',
    sourceReviewIntro: 'পুরনো, অনুপস্থিত, ভাঙা বা পরস্পরবিরোধী উৎসের তথ্য সম্পর্কে ব্যক্তিগত খসড়া তৈরি করুন।',
    sourceReviewRuleLabel: 'নিয়ম বা উৎস রেকর্ড',
    sourceReviewIssueLabel: 'সমস্যার ধরন',
    sourceReviewUrlLabel: 'সরকারি উৎস URL (ঐচ্ছিক)',
    sourceReviewNoteLabel: 'সংক্ষিপ্ত নোট (ব্যক্তিগত বা সংবেদনশীল তথ্য নয়)',
    sourceReviewAdd: 'স্থানীয় খসড়া যোগ করুন',
    sourceReviewSubmit: 'মানব পর্যালোচনার জন্য এই উৎস প্রতিবেদন পাঠান',
    sourceReviewSubmitSuccess: 'উৎস প্রতিবেদন মানব পর্যালোচনা সারিতে পাঠানো হয়েছে। এতে কোনও কর্তৃপক্ষের সঙ্গে যোগাযোগ বা প্রকাশিত নির্দেশিকার পরিবর্তন হয়নি।',
    sourceReviewSubmitOffline: 'প্রতিবেদন পাঠাতে ইন্টারনেটে সংযোগ করুন। স্থানীয় খসড়াটি থাকবে।',
    sourceReviewSubmitFailure: 'প্রতিবেদন পাঠানো হয়নি। স্থানীয় খসড়াটি থাকবে।',
    sourceReviewSubmitting: 'পাঠানো হচ্ছে…',
    sourceReviewQueued: 'মানব পর্যালোচনা অপেক্ষমাণ',
    sourceReviewExport: 'খসড়ার তালিকা ডাউনলোড করুন',
    sourceReviewRemove: 'খসড়া মুছুন',
    sourceReviewEmpty: 'কোনও উৎস পর্যালোচনার খসড়া নেই।',
    sourceReviewStatus: 'স্থানীয় খসড়া — জমা হয়নি',
    sourceReviewNotice: 'আপনি স্পষ্টভাবে না পাঠানো পর্যন্ত খসড়া এই কর্মক্ষেত্রে থাকে। পাঠালে শুধু নিয়ম, সমস্যার ধরন, নির্বাচিত রাজ্য/জেলা, ঐচ্ছিক সরকারি URL এবং ছোট নোট Civic Help Setu পর্যালোচকদের কাছে যায়। ব্যক্তিগত তথ্য দেবেন না। এতে কোনও কর্তৃপক্ষের সঙ্গে যোগাযোগ হয় না বা প্রকাশিত নির্দেশিকা স্বয়ংক্রিয়ভাবে বদলায় না।',
    sourceReviewIssueTypes: {
      stale_source: 'পুরনো উৎস',
      broken_link: 'ভাঙা বা বদলে যাওয়া লিংক',
      conflicting_rule: 'পরস্পরবিরোধী সরকারি নিয়ম',
      missing_rule_metadata: 'কার্যকর তারিখ বা উৎসের বিবরণ নেই',
      other: 'অন্যান্য উৎসের সমস্যা',
    },
    layerCentral: 'কেন্দ্রীয় সুবিধা (সর্বভারতীয়)',
    layerOrigin: 'উৎস রাজ্যের সুবিধা',
    layerDestination: 'গন্তব্য রাজ্যের সুবিধা',
    humanVerificationHeading: 'মানবিক যাচাইকরণ প্রয়োজন',
    printSummaryBtn: 'কেস সারসংক্ষেপ প্রিন্ট করুন',
    exportMarkdownBtn: 'মার্কডাউন সারসংক্ষেপ ডাউনলোড করুন',
    exportJsonBtn: 'JSON সারসংক্ষেপ ডাউনলোড করুন',
    consentHeading: 'স্থানীয় কেস হ্যান্ডওভার ও চেকলিস্ট সংরক্ষণ (সম্মতি সাপেক্ষ)',
  },
  ta: {
    eyebrow: 'மாநிலங்களுக்கு இடையேயான புலம்பெயர் தொழிலாளர் நலன்',
    title: 'புலம்பெயர் தொழிலாளர் நலன் உரிமை இடமாற்றம் மற்றும் வழக்கு ஒப்படைப்பு',
    plainTitle: 'வேறு மாநிலத்திற்குச் செல்லும்போது தொடரும் நலத்திட்டங்களை அறியுங்கள்',
    subtitle:
      'சரிபார்க்கப்பட்ட அரசு ஆதாரங்கள் மூலம் ரேஷன், சமூகப் பாதுகாப்பு மற்றும் தொழிலாளர் நல வாரிய விதிகளை ஒப்பிட்டு, மறுபதிவு விதிகளையும் நிலுவை வழக்குகளையும் கண்காணிக்கவும்.',
    originStateLabel: 'சொந்த மாநிலம்',
    destinationStateLabel: 'சென்றடைந்த மாநிலம்',
    benefitCategoryLabel: 'நலன் வகை',
    languageLabel: 'மொழி',
    lowBandwidthLabel: 'குறைந்த அலைவரிசை நிலை',
    plainLanguageLabel: 'எளிய மொழி நிலை',
    offlineBadge: 'ஆஃப்லைன் நிலை (சரிபார்க்கப்பட்ட தொகுப்பு)',
    onlineBadge: 'ஆன்லைன்',
    sampleFixtureLabel: 'மாதிரி தரவை ஏற்றுக',
    tabComparison: '1. மாநில ஒப்பீடு & விதிகள்',
    tabChecklists: '2. முகவரி, பதிவு & அடையாளம்',
    tabDocuments: '3. பன்மொழி ஆவணங்கள் & அச்சு',
    tabHandover: '4. வழக்கு ஒப்படைப்பு கண்காணிப்பு',
    tabSourceReview: '5. ஆதார ஆய்வு வரைவுகள்',
    originDistrictLabel: 'புறப்படும் மாவட்டம் (சூழல் மட்டும்)',
    destinationDistrictLabel: 'செல்லும் மாவட்டம் (சூழல் மட்டும்)',
    districtPlaceholder: 'விருப்ப மாவட்டப் பெயர்',
    districtHint: 'மாவட்டப் பெயர்கள் வழித்தடத்தை ஒழுங்குபடுத்த உதவும். மாவட்ட-சார்ந்த விதிகளும் அலுவலகங்களும் இங்கு சரிபார்க்கப்படவில்லை.',
    sourceReviewTitle: 'ஆதாரத் திருத்தம் அல்லது ஆய்வு குறிப்பைத் தயாரிக்கவும்',
    sourceReviewIntro: 'காலாவதியான, காணாமல் போன, செயலிழந்த அல்லது முரண்பட்ட ஆதாரத் தகவலுக்கான தனிப்பட்ட வரைவை உருவாக்கவும்.',
    sourceReviewRuleLabel: 'விதி அல்லது ஆதாரப் பதிவு',
    sourceReviewIssueLabel: 'சிக்கல் வகை',
    sourceReviewUrlLabel: 'அதிகாரப்பூர்வ ஆதார URL (விருப்பம்)',
    sourceReviewNoteLabel: 'சிறு குறிப்பு (தனிப்பட்ட அல்லது உணர்வுபூர்வ விவரங்கள் வேண்டாம்)',
    sourceReviewAdd: 'உள்ளூர் வரைவைக் கூட்டவும்',
    sourceReviewSubmit: 'இந்த ஆதார அறிக்கையை மனித ஆய்வுக்கு அனுப்பவும்',
    sourceReviewSubmitSuccess: 'ஆதார அறிக்கை மனித ஆய்வுப் பட்டியலில் அனுப்பப்பட்டது. இது அதிகாரியைத் தொடர்புகொள்ளவோ வெளியிடப்பட்ட வழிகாட்டியை மாற்றவோ இல்லை.',
    sourceReviewSubmitOffline: 'அறிக்கையை அனுப்ப இணையத்துடன் இணைக்கவும். உள்ளூர் வரைவு தொடர்ந்து இருக்கும்.',
    sourceReviewSubmitFailure: 'அறிக்கை அனுப்பப்படவில்லை. உங்கள் உள்ளூர் வரைவு தொடர்ந்து இருக்கும்.',
    sourceReviewSubmitting: 'அனுப்பப்படுகிறது…',
    sourceReviewQueued: 'மனித ஆய்வு நிலுவையில்',
    sourceReviewExport: 'வரைவுப் பட்டியலைப் பதிவிறக்கவும்',
    sourceReviewRemove: 'வரைவை அகற்றவும்',
    sourceReviewEmpty: 'ஆதார ஆய்வு வரைவுகள் இல்லை.',
    sourceReviewStatus: 'உள்ளூர் வரைவு — சமர்ப்பிக்கப்படவில்லை',
    sourceReviewNotice: 'நீங்கள் தெளிவாக அனுப்பும் வரை வரைவுகள் இந்தப் பணியிடத்தில் இருக்கும். அனுப்பினால் விதி, சிக்கல் வகை, தேர்ந்தெடுத்த மாநிலம்/மாவட்டச் சூழல், விருப்ப அதிகாரப்பூர்வ URL மற்றும் சிறு குறிப்பு மட்டுமே Civic Help Setu ஆய்வாளர்களுக்கு அனுப்பப்படும். தனிப்பட்ட விவரங்களைச் சேர்க்க வேண்டாம். இது அதிகாரியைத் தொடர்புகொள்ளாது; வெளியிடப்பட்ட வழிகாட்டியையும் தானாக மாற்றாது.',
    sourceReviewIssueTypes: {
      stale_source: 'காலாவதியான ஆதாரம்',
      broken_link: 'செயலிழந்த அல்லது மாறிய இணைப்பு',
      conflicting_rule: 'முரண்பட்ட அதிகாரப்பூர்வ விதி',
      missing_rule_metadata: 'அமல்தேதி அல்லது ஆதார விவரம் இல்லை',
      other: 'பிற ஆதாரச் சிக்கல்',
    },
    layerCentral: 'மத்திய நலன்கள் (இந்தியா முழுவதும்)',
    layerOrigin: 'சொந்த மாநில நலன்கள்',
    layerDestination: 'சென்றடைந்த மாநில நலன்கள்',
    humanVerificationHeading: 'மனித சரிபார்ப்பு தேவை',
    printSummaryBtn: 'வழக்கு சுருக்கத்தை அச்சிடு',
    exportMarkdownBtn: 'Markdown சுருக்கத்தைப் பதிவிறக்கு',
    exportJsonBtn: 'JSON சுருக்கத்தைப் பதிவிறக்கு',
    consentHeading: 'உள்ளூர் வழக்கு மற்றும் சரிபார்ப்புப் பட்டியல் சேமிப்பு (சம்மதம் மட்டும்)',
  },
});
