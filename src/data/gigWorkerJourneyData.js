/**
 * @file gigWorkerJourneyData.js
 * @description Grounded data model for Gig and Platform Worker Social Security Registration Journey (#3780).
 *
 * Strictly separates Central framework provisions from State-specific implementation,
 * defines distinct paths for Platform, Independent, and Mixed-Work arrangements,
 * includes dated official sources, version dates, state coverage gaps, and stale/draft fixtures.
 */

export const SCHEMA_VERSION = '1.1.0';
export const STALE_VERIFICATION_DAYS = 90;
export const EXPIRING_SOON_DAYS = 30;
export const DEFAULT_REFERENCE_DATE = new Date().toISOString().slice(0, 10);

export const NON_DETERMINATION_NOTICE =
  'Informational Guidance Only: This workspace helps you prepare evidence and understand official pathways. It does NOT decide legal eligibility, does NOT submit applications, and does NOT guarantee welfare board approval or benefit payouts. Final eligibility is decided solely by the registering authority or statutory Welfare Board.';

export const PRIVACY_GUARDRAIL_NOTICE =
  'Privacy Guardrail (Local-Only Drafts): Drafts remain in your browser only when you opt in. Never enter Aadhaar numbers, PAN, Voter ID, Passport, phone numbers, email addresses, bank account/IFSC numbers, OTPs, or passwords, and never upload identity files.';

export const FRAMEWORK_TIERS = Object.freeze({
  CENTRAL: 'CENTRAL_FRAMEWORK',
  STATE: 'STATE_IMPLEMENTATION',
});

export const SCHEME_LIFECYCLE_STATUS = Object.freeze({
  ACTIVE_NOTIFIED: 'ACTIVE_NOTIFIED',
  DRAFT_OR_PROPOSED: 'DRAFT_OR_PROPOSED',
  ANNOUNCED_ONLY: 'ANNOUNCED_ONLY',
  SUPERSEDED: 'SUPERSEDED',
  UNVERIFIED: 'UNVERIFIED',
});

export const LINK_HEALTH_STATUS = Object.freeze({
  OK: 'OK',
  STALE_LINK: 'STALE_LINK',
  UNVERIFIED: 'UNVERIFIED',
});

export const SOURCE_REVIEW_ISSUE_TYPES = Object.freeze({
  STALE_SOURCE: 'stale_source',
  BROKEN_LINK: 'broken_link',
  CONFLICTING_GUIDANCE: 'conflicting_guidance',
  MISSING_JURISDICTION: 'missing_jurisdiction',
  OTHER: 'other',
});

export const SOURCE_REVIEW_DRAFT_STATUS = 'LOCAL_DRAFT_NOT_SUBMITTED';

export const SOURCE_EVALUATION_STATUS = Object.freeze({
  VERIFIED_ACTIVE: 'VERIFIED_ACTIVE',
  STALE_SOURCE: 'STALE_SOURCE',
  STALE_LINK: 'STALE_LINK',
  UNDATED_OR_MISSING_SOURCE: 'UNDATED_OR_MISSING_SOURCE',
  DRAFT_OR_PROPOSED: 'DRAFT_OR_PROPOSED',
  SUPERSEDED: 'SUPERSEDED',
  CONFLICTING: 'CONFLICTING',
});

export const WORK_ARRANGEMENT_IDS = Object.freeze({
  PLATFORM: 'platform',
  INDEPENDENT: 'independent',
  MIXED: 'mixed',
});

export const JOURNEY_STAGE_IDS = Object.freeze([
  'registration',
  'correction',
  'renewal',
  'grievance',
]);

export const DOCUMENT_READINESS_STATUS = Object.freeze({
  READY: 'ready',
  NEEDS_CORRECTION: 'needs_correction',
  MISSING: 'missing',
  NOT_APPLICABLE: 'not_applicable',
});

export const TIMELINE_STATUS_OPTIONS = Object.freeze([
  { id: 'not_started', label: 'Not Started' },
  { id: 'drafting', label: 'Preparing Evidence' },
  { id: 'submitted', label: 'Submitted on Official Portal' },
  { id: 'under_review', label: 'Under Verification / Board Review' },
  { id: 'action_required', label: 'Correction / Deficiency Notice' },
  { id: 'resolved', label: 'Registered / Approved by Authority' },
  { id: 'rejected', label: 'Rejected (Check Written Reason)' },
  { id: 'appealed', label: 'Grievance / Appeal Filed' },
]);

export const INDIAN_STATES_AND_UTS = Object.freeze([
  'Rajasthan',
  'Karnataka',
  'Telangana',
  'Maharashtra',
  'Delhi',
  'Uttar Pradesh',
  'Tamil Nadu',
  'Gujarat',
  'West Bengal',
  'Kerala',
  'Bihar',
  'Assam',
  'Odisha',
  'Goa',
]);

export const WORK_ARRANGEMENTS = Object.freeze({
  platform: {
    id: 'platform',
    label: 'Platform-Based Worker',
    shortLabel: 'Platform',
    summary:
      'Works through a digital app or aggregator (food delivery, ride-hailing, quick-commerce, logistics, or app-based home services) outside a traditional employer-employee contract.',
    plainSummary:
      'You get tasks or rides through a mobile app or website and are treated as a delivery/driver/service partner rather than a salaried employee.',
    registrationFocus:
      'Combine Central e-Shram UAN registration (using the relevant NCO occupation code) with a notified State Gig Workers Welfare Board where your state has an active portal.',
    boundaryNotes: [
      'Platform-provided group accident insurance is a commercial perk and usually stops if your app ID is deactivated.',
      'Statutory social security under Central/State laws is designed to stay portable across platforms once registered.',
    ],
    evidencePriority: ['aggregator_id', 'trip_payout_summary', 'aadhaar_mobile_kyc', 'bank_dbt_status'],
  },
  independent: {
    id: 'independent',
    label: 'Independent / Non-App Gig Worker',
    shortLabel: 'Independent',
    summary:
      'Performs short-term, task-based, or freelance work directly for clients or households without using a digital aggregator app and without a regular salaried employer.',
    plainSummary:
      'You take short jobs directly from customers (repair, driving, freelance, tailoring, domestic/task work) without an app company assigning your shifts.',
    registrationFocus:
      'Primary Central pathway is e-Shram (Unorganised Worker UAN) or applicable sector schemes (such as PM Vishwakarma or State Unorganised Workers Boards). State platform-specific gig acts may require aggregator onboarding.',
    boundaryNotes: [
      'Check state board rules carefully: some state gig laws cover only app-based platform workers, while broader unorganised boards cover non-app self-employed workers.',
      'Keep self-declared occupation details consistent with NCO codes on e-Shram.',
    ],
    evidencePriority: ['aadhaar_mobile_kyc', 'independent_work_proof', 'bank_dbt_status', 'residence_proof'],
  },
  mixed: {
    id: 'mixed',
    label: 'Mixed-Work Arrangement',
    shortLabel: 'Mixed-Work',
    summary:
      'Combines app-based platform shifts with independent non-app gigs, seasonal construction/agricultural wage work, or part-time employment across the year.',
    plainSummary:
      'You earn from more than one type of work—for example, riding/delivering on an app part of the week and taking independent or seasonal work on other days.',
    registrationFocus:
      'Check statutory overlap before applying: e-Shram excludes active ESIC/EPFO members, and construction workers registered under BOCW boards should check dual-benefit rules before claiming overlapping state schemes.',
    boundaryNotes: [
      'Record your primary and secondary occupations separately so portal corrections do not overwrite work history.',
      'Verify whether any part-time employer deducts EPFO/ESIC, as active EPFO/ESIC membership affects e-Shram eligibility rules.',
    ],
    evidencePriority: ['aggregator_id', 'independent_work_proof', 'epfo_esic_check', 'bank_dbt_status'],
  },
});

export const CENTRAL_AND_STATE_SCHEMES = Object.freeze([
  {
    id: 'central_code_social_security_2020',
    tier: FRAMEWORK_TIERS.CENTRAL,
    state: 'ALL_INDIA',
    title: 'Code on Social Security, 2020 (Sections 2, 113 & 114)',
    authority: 'Ministry of Labour and Employment, Government of India',
    summary:
      'Defines gig worker, platform worker, and aggregator (s. 2); mandates registration of unorganised, gig, and platform workers (s. 113); and enables Central social security schemes & aggregator contributions (s. 114).',
    plainSummary:
      'National law creating the legal definitions and enabling Central registration and welfare schemes for gig and platform workers.',
    lifecycleStatus: SCHEME_LIFECYCLE_STATUS.ACTIVE_NOTIFIED,
    versionDate: '2025-11-21',
    effectiveDate: '2025-11-21',
    lastVerifiedAt: '2026-12-05',
    expiresAt: null,
    conflictsWith: [],
    appliesToArrangements: ['platform', 'independent', 'mixed'],
    officialSource: {
      citation: 'S.O. 5319(E) — Commencement Notification on India Code',
      publisher: 'Ministry of Law & Justice / India Code',
      url: 'https://indiacode.gov.in/',
      linkHealth: LINK_HEALTH_STATUS.OK,
    },
    caveat:
      'Enabling framework: specific cash, pension, or insurance benefits operate only when a corresponding Central scheme is notified.',
  },
  {
    id: 'central_eshram_nduw',
    tier: FRAMEWORK_TIERS.CENTRAL,
    state: 'ALL_INDIA',
    title: 'e-Shram National Database of Unorganised Workers (NDUW)',
    authority: 'Ministry of Labour and Employment, Government of India',
    summary:
      'Unified national portal issuing a 12-digit Universal Account Number (UAN) for unorganised, gig, and platform workers aged 16–59 who are not active EPFO/ESIC members.',
    plainSummary:
      'Free national registration portal where gig, platform, and independent workers get an e-Shram UAN card.',
    lifecycleStatus: SCHEME_LIFECYCLE_STATUS.ACTIVE_NOTIFIED,
    versionDate: '2026-11-15',
    effectiveDate: '2021-08-26',
    lastVerifiedAt: '2026-12-10',
    expiresAt: null,
    conflictsWith: [],
    appliesToArrangements: ['platform', 'independent', 'mixed'],
    officialSource: {
      citation: 'e-Shram Portal & Platform Aggregator Module Guidelines',
      publisher: 'Ministry of Labour & Employment',
      url: 'https://eshram.gov.in/',
      linkHealth: LINK_HEALTH_STATUS.OK,
    },
    caveat:
      'e-Shram registration is 100% free and does not by itself pay an automatic monthly cash allowance.',
  },
  {
    id: 'central_cpgrams_nalsa',
    tier: FRAMEWORK_TIERS.CENTRAL,
    state: 'ALL_INDIA',
    title: 'CPGRAMS & NALSA Grievance / Legal Aid Channels',
    authority: 'DARPG & National Legal Services Authority (NALSA)',
    summary:
      'Official public grievance portal (CPGRAMS) for Central ministry/portal delays, paired with NALSA/DLSA free legal aid (Helpline 15100) for rejected claims or statutory disputes.',
    plainSummary:
      'Official government complaint portal and free legal-aid helpline if your registration or benefit claim is stuck or rejected.',
    lifecycleStatus: SCHEME_LIFECYCLE_STATUS.ACTIVE_NOTIFIED,
    versionDate: '2026-11-01',
    effectiveDate: '2021-01-01',
    lastVerifiedAt: '2026-12-08',
    expiresAt: null,
    conflictsWith: [],
    appliesToArrangements: ['platform', 'independent', 'mixed'],
    officialSource: {
      citation: 'CPGRAMS Portal & NALSA Legal Services Guidelines',
      publisher: 'Government of India',
      url: 'https://pgportal.gov.in/',
      linkHealth: LINK_HEALTH_STATUS.OK,
    },
    caveat:
      'CPGRAMS handles public authority service grievances, not private commercial ratings or in-app customer disputes.',
  },
  {
    id: 'state_rj_gig_act_2023',
    tier: FRAMEWORK_TIERS.STATE,
    state: 'Rajasthan',
    title: 'Rajasthan Platform Based Gig Workers (Registration & Welfare) Act, 2023',
    authority: 'Rajasthan Platform Based Gig Workers Welfare Board',
    summary:
      'Statutory state welfare board framework providing unique cross-platform worker IDs, aggregator transaction cess tracking, and state social security schemes for platform workers in Rajasthan.',
    plainSummary:
      'Rajasthan law setting up a state welfare board and unique worker ID for app-based gig workers.',
    lifecycleStatus: SCHEME_LIFECYCLE_STATUS.ACTIVE_NOTIFIED,
    versionDate: '2026-10-15',
    effectiveDate: '2023-09-14',
    lastVerifiedAt: '2026-12-01',
    expiresAt: null,
    conflictsWith: [],
    appliesToArrangements: ['platform', 'mixed'],
    officialSource: {
      citation: 'Rajasthan Act No. 29 of 2023 — Labour Department Acts & Rules',
      publisher: 'Labour Department, Government of Rajasthan',
      url: 'https://labour.rajasthan.gov.in/ActsRules.aspx',
      linkHealth: LINK_HEALTH_STATUS.OK,
    },
    caveat:
      'Applies to platform-based gig workers onboarded with registered aggregators in Rajasthan; independent non-app workers use Central e-Shram or general state unorganised schemes.',
  },
  {
    id: 'state_ka_gig_welfare',
    tier: FRAMEWORK_TIERS.STATE,
    state: 'Karnataka',
    title: 'Karnataka Gig Workers Social Security & Accident Insurance Scheme',
    authority: 'Karnataka State Unorganised Workers Social Security Board',
    summary:
      'State-notified social security and accident/life cover scheme accessible via Seva Sindhu / Labour Department for active delivery and ride-hailing gig workers residing in Karnataka.',
    plainSummary:
      'Karnataka state scheme offering accident and hospitalisation cover for active app-based delivery and cab/auto workers.',
    lifecycleStatus: SCHEME_LIFECYCLE_STATUS.ACTIVE_NOTIFIED,
    versionDate: '2026-11-01',
    effectiveDate: '2024-06-01',
    lastVerifiedAt: '2026-12-03',
    expiresAt: null,
    conflictsWith: [],
    appliesToArrangements: ['platform', 'mixed'],
    officialSource: {
      citation: 'Karnataka Labour Dept Notification & Seva Sindhu Portal',
      publisher: 'Department of Labour, Government of Karnataka',
      url: 'https://sevasindhu.karnataka.gov.in/',
      linkHealth: LINK_HEALTH_STATUS.OK,
    },
    caveat:
      'Requires proof of Karnataka residence and recent active platform work within the state.',
  },
  {
    id: 'state_tg_gig_draft',
    tier: FRAMEWORK_TIERS.STATE,
    state: 'Telangana',
    title: 'Telangana Gig & Platform Workers Draft Welfare Framework',
    authority: 'Labour, Employment, Training & Factories Dept, Telangana',
    summary:
      'Proposed state framework undergoing consultation/rule-making. Not yet verified as an operational notified registration portal.',
    plainSummary:
      'Draft proposal in Telangana — do not rely on this as an active benefit portal until a dated Gazette notification is published.',
    lifecycleStatus: SCHEME_LIFECYCLE_STATUS.DRAFT_OR_PROPOSED,
    versionDate: null,
    effectiveDate: null,
    lastVerifiedAt: '2026-11-25',
    expiresAt: null,
    conflictsWith: [],
    appliesToArrangements: ['platform', 'mixed'],
    officialSource: {
      citation: 'Telangana Labour Department Draft Consultation Notice',
      publisher: 'Government of Telangana',
      url: 'https://labour.telangana.gov.in/',
      linkHealth: LINK_HEALTH_STATUS.OK,
    },
    caveat:
      'DRAFT / PROPOSED ONLY: Never claim active registration or payouts until final rules are notified in the Telangana Gazette.',
  },
  {
    id: 'state_mh_stale_circular',
    tier: FRAMEWORK_TIERS.STATE,
    state: 'Maharashtra',
    title: 'Maharashtra Unorganised & Gig Worker Advisory Circular (Verification Aged)',
    authority: 'Maharashtra Labour Department / Kamgar Kalyan',
    summary:
      'Historical state circular reference whose last verification date is older than 90 days and requires fresh verification against the state Gazette before treating as active.',
    plainSummary:
      'This Maharashtra reference has not been re-verified recently, so it is flagged as stale until checked on the official portal.',
    lifecycleStatus: SCHEME_LIFECYCLE_STATUS.ACTIVE_NOTIFIED,
    versionDate: '2025-07-10',
    effectiveDate: '2025-07-10',
    lastVerifiedAt: '2026-04-10',
    expiresAt: null,
    conflictsWith: [],
    appliesToArrangements: ['platform', 'independent', 'mixed'],
    officialSource: {
      citation: 'Maharashtra Labour Dept Circular (Needs Re-verification)',
      publisher: 'Government of Maharashtra',
      url: 'https://mahakamgar.maharashtra.gov.in/',
      linkHealth: LINK_HEALTH_STATUS.OK,
    },
    caveat:
      'Stale and conflicting verification status: confirm directly with Maharashtra Labour Department before filing.',
  },
  {
    id: 'state_mh_conflicting_notice',
    tier: FRAMEWORK_TIERS.STATE,
    state: 'Maharashtra',
    title: 'Maharashtra Draft Platform Worker Portal Notice (Conflicting Scope)',
    authority: 'Maharashtra Labour Department',
    summary:
      'Secondary notice describing draft board scope that conflicts with earlier circular registration procedure.',
    plainSummary:
      'Conflicting Maharashtra notice — ask the local Labour Office which rule is currently active.',
    lifecycleStatus: SCHEME_LIFECYCLE_STATUS.UNVERIFIED,
    versionDate: null,
    effectiveDate: null,
    lastVerifiedAt: '2026-05-01',
    expiresAt: null,
    conflictsWith: ['state_mh_legacy_portal_note'],
    appliesToArrangements: ['platform', 'mixed'],
    officialSource: {
      citation: 'Undated portal announcement',
      publisher: 'Maharashtra Labour Department',
      url: '',
      linkHealth: LINK_HEALTH_STATUS.UNVERIFIED,
    },
    caveat:
      'Missing dated official source URL and conflicting text; cannot be treated as active.',
  },
  {
    id: 'state_dl_broken_link_fixture',
    tier: FRAMEWORK_TIERS.STATE,
    state: 'Delhi',
    title: 'Delhi Gig & Unorganised Welfare Board Registration Notice',
    authority: 'Labour Department, Govt of NCT of Delhi',
    summary:
      'State board link health is currently marked STALE_LINK and missing a verified effective date for gig-specific registration.',
    plainSummary:
      'Delhi gig-specific registration link needs official re-verification; use Central e-Shram in the meantime.',
    lifecycleStatus: SCHEME_LIFECYCLE_STATUS.ACTIVE_NOTIFIED,
    versionDate: null,
    effectiveDate: null,
    lastVerifiedAt: '2026-11-10',
    expiresAt: null,
    conflictsWith: [],
    appliesToArrangements: ['platform', 'independent', 'mixed'],
    officialSource: {
      citation: 'Delhi Labour Portal Reference',
      publisher: 'Labour Department, GNCTD',
      url: 'https://labour.delhi.gov.in/',
      linkHealth: LINK_HEALTH_STATUS.STALE_LINK,
    },
    caveat:
      'Undated and stale portal link — cannot claim an active state gig scheme without verified dated rules.',
  },
]);

export const STATE_COVERAGE_CATALOG = Object.freeze({
  Rajasthan: {
    coverageType: 'STATE_BOARD_NOTIFIED',
    summary: 'Notified state Act (2023) for platform-based gig workers; independent non-app workers rely on Central e-Shram.',
    labourDeptUrl: 'https://labour.rajasthan.gov.in/',
  },
  Karnataka: {
    coverageType: 'STATE_SCHEME_NOTIFIED',
    summary: 'Notified state accident/life insurance scheme for active platform gig workers via Seva Sindhu.',
    labourDeptUrl: 'https://labour.karnataka.gov.in/',
  },
  Telangana: {
    coverageType: 'DRAFT_ONLY_COVERAGE_GAP',
    summary: 'Draft/proposed framework only — no verified active state gig board portal yet; rely on Central e-Shram.',
    labourDeptUrl: 'https://labour.telangana.gov.in/',
  },
  Maharashtra: {
    coverageType: 'STALE_OR_CONFLICTING_COVERAGE_GAP',
    summary: 'Recorded state circulars are stale/conflicting and require manual verification with the Labour Department.',
    labourDeptUrl: 'https://mahakamgar.maharashtra.gov.in/',
  },
  Delhi: {
    coverageType: 'UNVERIFIED_LINK_COVERAGE_GAP',
    summary: 'State-specific gig portal link is stale/undated; do not assume an active state gig board without Gazette verification.',
    labourDeptUrl: 'https://labour.delhi.gov.in/',
  },
});

export const DEFAULT_STATE_COVERAGE_GAP = Object.freeze({
  coverageType: 'NO_VERIFIED_STATE_BOARD',
  summary:
    'No verified, dated state-specific gig/platform worker welfare board is recorded for this state/UT in our catalog. Follow the Central Code on Social Security & e-Shram pathway and verify locally with the State Labour Department.',
  labourDeptUrl: 'https://clc.gov.in/state-labour-departments/',
});

export const GOVERNMENT_VS_PLATFORM_COMPARISON = Object.freeze([
  {
    dimension: 'Legal Basis',
    governmentStatutory: 'Enacted statute or Gazette notification (Code on Social Security 2020; State Gig Acts).',
    privatePlatformPerk: 'Private commercial group insurance contract arranged by an aggregator app.',
  },
  {
    dimension: 'Portability Across Apps',
    governmentStatutory: 'Portable across all aggregators and states via UAN / State Worker ID.',
    privatePlatformPerk: 'Tied to one app; coverage usually stops immediately upon deactivation or inactivity.',
  },
  {
    dimension: 'Funding Source',
    governmentStatutory: 'Statutory welfare cess / aggregator turnover contribution & government budget.',
    privatePlatformPerk: 'Voluntary operational spend or worker-deducted micro-premium.',
  },
  {
    dimension: 'Dispute & Grievance Channel',
    governmentStatutory: 'Welfare Board officer, State Labour Commissioner, CPGRAMS, or DLSA legal aid.',
    privatePlatformPerk: 'In-app ticket desk or private insurer ombudsman.',
  },
]);

export const JOURNEY_STAGES = Object.freeze([
  {
    id: 'registration',
    stepNumber: 1,
    title: 'Registration',
    plainTitle: 'Sign up on the official portal',
    purpose:
      'Establish your official worker record under Central e-Shram (UAN) and, where officially notified in your state, your State Gig Workers Welfare Board.',
    arrangementNotes: {
      platform:
        'Ensure your aggregator Partner ID, active mobile number, and NCO delivery/transport occupation code align before registering.',
      independent:
        'Use the unorganised/self-employed occupation categories on e-Shram; check whether your trade also has an existing state unorganised board.',
      mixed:
        'Confirm you are not currently active in EPFO/ESIC, then list your primary work stream and preserve proof of secondary work separately.',
    },
    actions: [
      'Verify on an official .gov.in portal that registration is free (avoid paid intermediaries).',
      'Check Aadhaar-linked mobile OTP availability on your own device (never enter OTP here).',
      'Save your masked UAN / State Board receipt number and submission date in the Timeline tab.',
    ],
    officialSourceUrl: 'https://eshram.gov.in/',
    officialSourceLabel: 'e-Shram Official Portal',
  },
  {
    id: 'correction',
    stepNumber: 2,
    title: 'Correction & Profile Update',
    plainTitle: 'Fix mistakes in your profile or bank link',
    purpose:
      'Resolve mismatches in name, occupation (NCO code), state/current address after migration, aggregator mapping, or bank NPCI DBT seeding.',
    arrangementNotes: {
      platform:
        'Update your occupation code if you switched from cab driving to delivery, or add/remove an aggregator linkage when switching apps.',
      independent:
        'Update your primary skill/trade category and current residence address so state-level unorganised schemes route correctly.',
      mixed:
        'Keep your primary occupation accurate and record any change in EPFO/ESIC contribution status immediately.',
    },
    actions: [
      'Use "Already Registered -> Update Profile" on e-Shram or your notified State Board edit window.',
      'Confirm bank account Aadhaar-seeding (NPCI mapper) at your bank branch if DBT transfers fail.',
      'Log correction request reference numbers and screenshots of old vs requested fields in your local timeline.',
    ],
    officialSourceUrl: 'https://eshram.gov.in/',
    officialSourceLabel: 'e-Shram Profile Update Flow',
  },
  {
    id: 'renewal',
    stepNumber: 3,
    title: 'Renewal & Periodic Attestation',
    plainTitle: 'Keep your active worker status up to date',
    purpose:
      'Maintain active eligibility records where state boards or insurance schemes require periodic activity confirmation (for example, 90-day trip/delivery logs) or annual renewal.',
    arrangementNotes: {
      platform:
        'Download monthly trip/payout summaries from your aggregator app before logging off or changing phones.',
      independent:
        'Maintain dated invoices, client receipts, or local trade association confirmations covering active work periods.',
      mixed:
        'Keep separate monthly logs for app work and independent tasks so you can demonstrate continuity if one stream pauses.',
    },
    actions: [
      'Check whether your State Board requires annual renewal or quarterly active-shift proof (no universal central renewal fee exists on e-Shram).',
      'Review nominee and bank details once a year so claim payouts are not delayed.',
      'Record renewal due dates and renewal acknowledgement references manually in your status timeline.',
    ],
    officialSourceUrl: 'https://clc.gov.in/state-labour-departments/',
    officialSourceLabel: 'State Labour Departments Directory',
  },
  {
    id: 'grievance',
    stepNumber: 4,
    title: 'Grievance & Appeal',
    plainTitle: 'Complain or appeal if something goes wrong',
    purpose:
      'Escalate delayed registrations, rejected welfare claims, missing cess credits, or abrupt account deactivation through statutory channels.',
    arrangementNotes: {
      platform:
        'Distinguish private app deactivation appeals (in-app grievance officer) from statutory Welfare Board / Labour Commissioner complaints.',
      independent:
        'Escalate e-Shram portal errors via e-Shram grievance/CPGRAMS, and state board rejections via the notified appellate officer.',
      mixed:
        'Attach a chronological timeline showing which platform or work period each disputed claim relates to.',
    },
    actions: [
      'Always request any rejection or deactivation reason in writing and record the date.',
      'File public-authority service grievances on CPGRAMS (pgportal.gov.in) or with your State Labour Commissioner.',
      'Contact your District Legal Services Authority (NALSA Helpline 15100) for free legal assistance on contested claims.',
    ],
    officialSourceUrl: 'https://pgportal.gov.in/',
    officialSourceLabel: 'CPGRAMS Official Portal',
  },
]);

export const ELIGIBILITY_EVIDENCE_ITEMS = Object.freeze([
  {
    id: 'ev_age_identity',
    title: 'Age & Identity Proof Alignment (kept offline)',
    arrangements: ['platform', 'independent', 'mixed'],
    scope: 'CENTRAL_AND_STATE',
    whyNeeded: 'Central e-Shram covers ages 16–59; several state gig boards cover ages 18–60. Name and DOB must match across identity and bank records.',
    officialCaveat: 'Having matching identity proof does not itself confer eligibility; the portal verifies age and exclusion rules.',
  },
  {
    id: 'ev_epfo_esic_exclusion',
    title: 'Non-EPFO / Non-ESIC Status Check',
    arrangements: ['platform', 'independent', 'mixed'],
    scope: 'CENTRAL_FRAMEWORK',
    whyNeeded: 'e-Shram registration rules exclude workers who are active members of EPFO or ESIC.',
    officialCaveat: 'Mixed-work workers with part-time salaried shifts must verify on the EPFO/ESIC member portal before applying.',
  },
  {
    id: 'ev_aggregator_onboarding',
    title: 'Aggregator Onboarding Letter / Partner Profile Summary',
    arrangements: ['platform', 'mixed'],
    scope: 'STATE_IMPLEMENTATION',
    whyNeeded: 'State gig boards (e.g., Rajasthan, Karnataka) require evidence of active onboarding with a digital aggregator operating in the state.',
    officialCaveat: 'Only needed for platform-worker provisions; independent non-app workers are not required to produce aggregator IDs.',
  },
  {
    id: 'ev_recent_activity_logs',
    title: 'Recent 90-Day Trip / Delivery / Payout Summaries',
    arrangements: ['platform', 'mixed'],
    scope: 'STATE_IMPLEMENTATION',
    whyNeeded: 'Some state schemes (such as Karnataka accident cover) ask for proof of active platform deliveries or trips in the past 90 days.',
    officialCaveat: 'Threshold days vary by state notification and must be verified on the state portal.',
  },
  {
    id: 'ev_independent_work_proof',
    title: 'Independent Work / Trade Proof (Invoices, Skill Cert, or Self-Declaration)',
    arrangements: ['independent', 'mixed'],
    scope: 'CENTRAL_AND_STATE',
    whyNeeded: 'Demonstrates active unorganised/gig self-employment outside an employer-employee contract.',
    officialCaveat: 'Accepted proof formats depend on the specific Central or State unorganised worker scheme.',
  },
  {
    id: 'ev_bank_npci_dbt',
    title: 'Bank Account DBT / NPCI Seeding Confirmation',
    arrangements: ['platform', 'independent', 'mixed'],
    scope: 'CENTRAL_AND_STATE',
    whyNeeded: 'Statutory welfare grants and insurance disbursements use Direct Benefit Transfer (DBT).',
    officialCaveat: 'Never enter your bank account number or IFSC into this civic guide; confirm seeding directly with your bank.',
  },
  {
    id: 'ev_state_residence',
    title: 'State Residence / Local Work-Zone Proof',
    arrangements: ['platform', 'independent', 'mixed'],
    scope: 'STATE_IMPLEMENTATION',
    whyNeeded: 'State-funded welfare boards generally restrict benefits to residents or workers operating within the state.',
    officialCaveat: 'Inter-state migrant workers can carry Central e-Shram UAN across states while checking state domicile conditions separately.',
  },
]);

export const DOCUMENT_READINESS_TEMPLATES = Object.freeze([
  {
    id: 'doc_aadhaar_mobile',
    label: 'Aadhaar-Linked Mobile Phone (for OTP on official portal)',
    stage: 'registration',
    arrangements: ['platform', 'independent', 'mixed'],
    privacyReminder: 'Keep physically with you. Never enter Aadhaar or OTP here.',
  },
  {
    id: 'doc_bank_dbt',
    label: 'Bank Passbook & NPCI DBT Seeding Check',
    stage: 'registration',
    arrangements: ['platform', 'independent', 'mixed'],
    privacyReminder: 'Confirm DBT status with your bank; never type account numbers or IFSC here.',
  },
  {
    id: 'doc_aggregator_proof',
    label: 'Aggregator App Profile / Onboarding Screenshot (Offline)',
    stage: 'registration',
    arrangements: ['platform', 'mixed'],
    privacyReminder: 'Save screenshot on your own device; do not upload files here.',
  },
  {
    id: 'doc_work_history',
    label: '90-Day Trip/Payout Summary or Independent Work Receipts',
    stage: 'renewal',
    arrangements: ['platform', 'independent', 'mixed'],
    privacyReminder: 'Record only summary date ranges here, not customer personal data.',
  },
  {
    id: 'doc_nominee_details',
    label: 'Nominee Name & Relationship Note (Kept Offline)',
    stage: 'correction',
    arrangements: ['platform', 'independent', 'mixed'],
    privacyReminder: 'Keep nominee personal IDs offline until filling the official portal.',
  },
  {
    id: 'doc_grievance_packet',
    label: 'Written Rejection / Deactivation Notice & Docket Reference',
    stage: 'grievance',
    arrangements: ['platform', 'independent', 'mixed'],
    privacyReminder: 'Log masked reference IDs and dates only.',
  },
]);

export const GIG_JOURNEY_GLOSSARY = Object.freeze([
  {
    term: 'Gig Worker',
    plainMeaning: 'A person who earns from short jobs or tasks outside a traditional salaried employer-employee relationship.',
  },
  {
    term: 'Platform Worker',
    plainMeaning: 'A worker who uses an online app or website (delivery, ride-hailing, home services) to find paid tasks.',
  },
  {
    term: 'Mixed-Work Arrangement',
    plainMeaning: 'Combining app-based platform work with independent self-employment, seasonal work, or part-time jobs.',
  },
  {
    term: 'Central vs State Separation',
    plainMeaning: 'Central law (Code on Social Security & e-Shram) applies across India, while State Welfare Boards operate only where a state has formally notified its own rules.',
  },
  {
    term: 'Aggregator Cess',
    plainMeaning: 'A statutory fee collected from digital platforms to fund worker social security schemes.',
  },
  {
    term: 'e-Shram UAN',
    plainMeaning: 'A free 12-digit Universal Account Number issued on eshram.gov.in for unorganised, gig, and platform workers.',
  },
  {
    term: 'Draft vs Notified Scheme',
    plainMeaning: 'A draft or proposed bill is NOT yet an active benefit scheme; a scheme becomes operational only after official Gazette notification with an effective date.',
  },
  {
    term: 'Arbitrary Deactivation',
    plainMeaning: 'Sudden blocking of a worker app ID without prior written notice or fair hearing.',
  },
]);

export const SUPPORTED_LANGUAGES = Object.freeze([
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी (Hindi)' },
  { code: 'bn', label: 'বাংলা (Bengali)' },
  { code: 'ta', label: 'தமிழ் (Tamil)' },
]);

export const JOURNEY_TRANSLATIONS = Object.freeze({
  en: {
    eyebrow: 'Social Security Navigation',
    title: 'Gig & Platform Worker Social Security Registration Journey',
    subtitle:
      'Separate Central frameworks from State implementation, review dated official sources and coverage gaps, prepare eligibility evidence without legal promises, and track your registration, correction, renewal, and grievance milestones locally.',
    offlineBadge: 'Offline Mode (Bundled Sources)',
    onlineBadge: 'Online',
    lowBandwidthLabel: 'Low-Bandwidth Mode',
    plainLanguageLabel: 'Plain-Language Mode',
    languageLabel: 'Language',
    stateLabel: 'State or Union Territory',
    arrangementLabel: 'Work Arrangement',
    tabFrameworks: 'Frameworks & State Gaps',
    tabStagesEvidence: '4 Stages & Evidence Checklist',
    tabReadinessTimeline: 'Document Readiness & Timeline',
    tabSummaryGlossary: 'Printable Summary & Glossary',
    tabSourceReview: 'Source Review Drafts',
    districtLabel: 'District (context only)',
    districtPlaceholder: 'Enter district name',
    districtHint: 'District is user-provided context. No district-specific route is verified here.',
    sourceReviewTitle: 'Prepare a Source Correction or Review Note',
    sourceReviewIntro: 'Record a source issue for your own follow-up. This local draft is not sent to an authority or reviewer.',
    sourceReviewType: 'Issue type',
    sourceReviewUrl: 'Affected official source URL (optional)',
    sourceReviewNote: 'Short note (do not enter personal or sensitive details)',
    sourceReviewIssueLabels: {
      stale_source: 'Stale source',
      broken_link: 'Broken or changed link',
      conflicting_guidance: 'Conflicting official guidance',
      missing_jurisdiction: 'Missing jurisdiction detail',
      other: 'Other source concern',
    },
    sourceReviewSave: 'Add local draft',
    sourceReviewExport: 'Download draft list',
    sourceReviewRemove: 'Remove draft',
    sourceReviewEmpty: 'No source review drafts added.',
    sourceReviewLocalOnly: 'Drafts stay in this page unless you separately opt in to local storage. Downloading is user-controlled; nothing is submitted.',
    sourceReviewNotSubmitted: 'LOCAL DRAFT — NOT SUBMITTED',
    sourceReviewScheme: 'Scheme or source record',
  },
  hi: {
    eyebrow: 'सामाजिक सुरक्षा मार्गदर्शन',
    title: 'गिग और प्लेटफ़ॉर्म कामगार सामाजिक सुरक्षा पंजीकरण यात्रा',
    subtitle:
      'केंद्रीय ढांचे और राज्य योजनाओं को अलग समझें, दिनांकित आधिकारिक स्रोत व राज्य अंतर देखें, बिना कानूनी निर्णय के दस्तावेज़ साक्ष्य तैयार करें, और अपनी स्थिति मैन्युअल रूप से ट्रैक करें।',
    offlineBadge: 'ऑफ़लाइन मोड',
    onlineBadge: 'ऑनलाइन',
    lowBandwidthLabel: 'लो-बैंडविड्थ मोड',
    plainLanguageLabel: 'सरल भाषा मोड',
    languageLabel: 'भाषा',
    stateLabel: 'राज्य या केंद्र शासित प्रदेश',
    arrangementLabel: 'कार्य व्यवस्था',
    tabFrameworks: 'केंद्रीय बनाम राज्य व अंतर',
    tabStagesEvidence: '4 चरण और साक्ष्य सूची',
    tabReadinessTimeline: 'दस्तावेज़ तैयारी और समयरेखा',
    tabSummaryGlossary: 'प्रिंट सारांश और शब्दावली',
    tabSourceReview: 'स्रोत समीक्षा मसौदे',
    districtLabel: 'ज़िला (केवल संदर्भ)',
    districtPlaceholder: 'ज़िले का नाम लिखें',
    districtHint: 'ज़िला उपयोगकर्ता द्वारा दिया गया संदर्भ है। यहाँ ज़िले-विशिष्ट मार्ग सत्यापित नहीं है।',
    sourceReviewTitle: 'स्रोत सुधार या समीक्षा टिप्पणी तैयार करें',
    sourceReviewIntro: 'अपने अनुवर्ती कार्य के लिए स्रोत समस्या दर्ज करें। यह स्थानीय मसौदा किसी प्राधिकारी या समीक्षक को नहीं भेजा जाता।',
    sourceReviewType: 'समस्या का प्रकार',
    sourceReviewUrl: 'प्रभावित आधिकारिक स्रोत URL (वैकल्पिक)',
    sourceReviewNote: 'संक्षिप्त टिप्पणी (व्यक्तिगत या संवेदनशील विवरण न लिखें)',
    sourceReviewIssueLabels: {
      stale_source: 'पुराना स्रोत',
      broken_link: 'टूटा या बदला हुआ लिंक',
      conflicting_guidance: 'विरोधी आधिकारिक मार्गदर्शन',
      missing_jurisdiction: 'क्षेत्राधिकार का विवरण अनुपलब्ध',
      other: 'अन्य स्रोत समस्या',
    },
    sourceReviewSave: 'स्थानीय मसौदा जोड़ें',
    sourceReviewExport: 'मसौदा सूची डाउनलोड करें',
    sourceReviewRemove: 'मसौदा हटाएँ',
    sourceReviewEmpty: 'कोई स्रोत समीक्षा मसौदा नहीं है।',
    sourceReviewLocalOnly: 'मसौदे इसी पृष्ठ पर रहते हैं, जब तक आप स्थानीय संग्रहण की अलग सहमति न दें। डाउनलोड आपके नियंत्रण में है; कुछ भी जमा नहीं होता।',
    sourceReviewNotSubmitted: 'स्थानीय मसौदा — जमा नहीं किया गया',
    sourceReviewScheme: 'योजना या स्रोत रिकॉर्ड',
  },
  bn: {
    eyebrow: 'সামাজিক সুরক্ষা সহায়িকা',
    title: 'গিগ ও প্ল্যাটফর্ম কর্মী সামাজিক সুরক্ষা নিবন্ধন যাত্রা',
    subtitle:
      'কেন্দ্রীয় কাঠামো ও রাজ্য বাস্তবায়ন আলাদাভাবে দেখুন, তারিখযুক্ত সরকারি উৎস ও রাজ্যের ঘাটতি যাচাই করুন এবং স্থানীয়ভাবে নথি ও ধাপ ট্র্যাক করুন।',
    offlineBadge: 'অফলাইন মোড',
    onlineBadge: 'অনলাইন',
    lowBandwidthLabel: 'লো-ব্যান্ডউইথ মোড',
    plainLanguageLabel: 'সহজ ভাষা মোড',
    languageLabel: 'ভাষা',
    stateLabel: 'রাজ্য বা কেন্দ্রশাসিত অঞ্চল',
    arrangementLabel: 'কাজের ধরন',
    tabFrameworks: 'কেন্দ্রীয় বনাম রাজ্য',
    tabStagesEvidence: '৪টি ধাপ ও প্রমাণ তালিকা',
    tabReadinessTimeline: 'নথি প্রস্তুতি ও টাইমলাইন',
    tabSummaryGlossary: 'প্রিন্ট সারাংশ ও শব্দকোষ',
    tabSourceReview: 'উৎস পর্যালোচনা খসড়া',
    districtLabel: 'জেলা (শুধু প্রসঙ্গ)',
    districtPlaceholder: 'জেলার নাম লিখুন',
    districtHint: 'জেলা ব্যবহারকারীর দেওয়া প্রসঙ্গ। এখানে জেলা-নির্দিষ্ট পথ যাচাই করা হয়নি।',
    sourceReviewTitle: 'উৎস সংশোধন বা পর্যালোচনা নোট তৈরি করুন',
    sourceReviewIntro: 'নিজের অনুসরণের জন্য উৎসের সমস্যা লিখুন। এই স্থানীয় খসড়া কোনও কর্তৃপক্ষ বা পর্যালোচকের কাছে পাঠানো হয় না।',
    sourceReviewType: 'সমস্যার ধরন',
    sourceReviewUrl: 'প্রভাবিত সরকারি উৎসের URL (ঐচ্ছিক)',
    sourceReviewNote: 'সংক্ষিপ্ত নোট (ব্যক্তিগত বা সংবেদনশীল তথ্য লিখবেন না)',
    sourceReviewIssueLabels: {
      stale_source: 'পুরনো উৎস',
      broken_link: 'ভাঙা বা বদলে যাওয়া লিংক',
      conflicting_guidance: 'পরস্পরবিরোধী সরকারি নির্দেশনা',
      missing_jurisdiction: 'এলাকার তথ্য অনুপস্থিত',
      other: 'অন্যান্য উৎসের সমস্যা',
    },
    sourceReviewSave: 'স্থানীয় খসড়া যোগ করুন',
    sourceReviewExport: 'খসড়ার তালিকা ডাউনলোড করুন',
    sourceReviewRemove: 'খসড়া মুছুন',
    sourceReviewEmpty: 'কোনও উৎস পর্যালোচনার খসড়া নেই।',
    sourceReviewLocalOnly: 'আলাদা করে স্থানীয় সংরক্ষণের সম্মতি না দিলে খসড়া এই পাতাতেই থাকে। ডাউনলোড আপনার নিয়ন্ত্রণে; কিছু জমা হয় না।',
    sourceReviewNotSubmitted: 'স্থানীয় খসড়া — জমা হয়নি',
    sourceReviewScheme: 'স্কিম বা উৎস রেকর্ড',
  },
  ta: {
    eyebrow: 'சமூகப் பாதுகாப்பு வழிகாட்டி',
    title: 'கிக் மற்றும் பிளாட்ஃபார்ம் தொழிலாளர் சமூகப் பாதுகாப்பு பதிவு பயணம்',
    subtitle:
      'மத்திய மற்றும் மாநில திட்டங்களை தனித்தனியாகப் பார்க்கவும், தேதியிடப்பட்ட அதிகாரப்பூர்வ ஆதாரங்களைச் சரிபார்க்கவும், ஆவணத் தயார்நிலையை உள்ளூரில் கண்காணிக்கவும்.',
    offlineBadge: 'ஆஃப்லைன் நிலை',
    onlineBadge: 'ஆன்லைன்',
    lowBandwidthLabel: 'குறைந்த அலைவரிசை நிலை',
    plainLanguageLabel: 'எளிய மொழி நிலை',
    languageLabel: 'மொழி',
    stateLabel: 'மாநிலம் அல்லது யூனியன் பிரதேசம்',
    arrangementLabel: 'வேலை அமைப்பு',
    tabFrameworks: 'மத்திய vs மாநில திட்டங்கள்',
    tabStagesEvidence: '4 நிலைகள் & சான்று பட்டியல்',
    tabReadinessTimeline: 'ஆவணத் தயார்நிலை & காலவரிசை',
    tabSummaryGlossary: 'அச்சுச் சுருக்கம் & சொற்களஞ்சியம்',
    tabSourceReview: 'ஆதார ஆய்வு வரைவு',
    districtLabel: 'மாவட்டம் (சூழல் மட்டும்)',
    districtPlaceholder: 'மாவட்டப் பெயரை உள்ளிடவும்',
    districtHint: 'மாவட்டம் பயனர் வழங்கும் சூழல் மட்டுமே. இங்கு மாவட்ட-சார்ந்த வழி சரிபார்க்கப்படவில்லை.',
    sourceReviewTitle: 'ஆதாரத் திருத்தம் அல்லது ஆய்வு குறிப்பைத் தயாரிக்கவும்',
    sourceReviewIntro: 'உங்கள் தொடர்நடவடிக்கைக்காக ஆதாரச் சிக்கலைப் பதிவு செய்யவும். இந்த உள்ளூர் வரைவு அதிகாரிக்கோ ஆய்வாளருக்கோ அனுப்பப்படாது.',
    sourceReviewType: 'சிக்கல் வகை',
    sourceReviewUrl: 'பாதிக்கப்பட்ட அதிகாரப்பூர்வ ஆதார URL (விருப்பம்)',
    sourceReviewNote: 'சிறு குறிப்பு (தனிப்பட்ட அல்லது உணர்வுபூர்வ விவரங்களை உள்ளிட வேண்டாம்)',
    sourceReviewIssueLabels: {
      stale_source: 'காலாவதியான ஆதாரம்',
      broken_link: 'செயலிழந்த அல்லது மாறிய இணைப்பு',
      conflicting_guidance: 'முரண்பட்ட அதிகாரப்பூர்வ வழிகாட்டல்',
      missing_jurisdiction: 'அதிகார வரம்பு விவரம் இல்லை',
      other: 'பிற ஆதாரச் சிக்கல்',
    },
    sourceReviewSave: 'உள்ளூர் வரைவைக் கூட்டவும்',
    sourceReviewExport: 'வரைவுப் பட்டியலைப் பதிவிறக்கவும்',
    sourceReviewRemove: 'வரைவை அகற்றவும்',
    sourceReviewEmpty: 'ஆதார ஆய்வு வரைவுகள் இல்லை.',
    sourceReviewLocalOnly: 'உள்ளூர் சேமிப்பிற்கு தனி ஒப்புதல் அளிக்காவிட்டால் வரைவுகள் இந்தப் பக்கத்தில் மட்டுமே இருக்கும். பதிவிறக்கம் பயனர் கட்டுப்பாட்டில் உள்ளது; எதுவும் சமர்ப்பிக்கப்படாது.',
    sourceReviewNotSubmitted: 'உள்ளூர் வரைவு — சமர்ப்பிக்கப்படவில்லை',
    sourceReviewScheme: 'திட்டம் அல்லது ஆதாரப் பதிவு',
  },
});
