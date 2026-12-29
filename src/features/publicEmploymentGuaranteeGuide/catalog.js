/**
 * @file catalog.js
 * @description Separated authoritative source registry, statutory transition
 * notes (VB-G RAM G Act, 2025 vs repealed MGNREGA, 2005), state profiles,
 * workflow timelines, evidence/verification checklists, escalation channels,
 * glossary, and fictional demo scenarios for Issue #7299.
 *
 * IMPORTANT:
 * - Every sourceUrl belongs to ALLOWED_OFFICIAL_HOSTS (strict HTTPS .gov.in / .nic.in).
 * - Unverified state circulars and unavailable URLs remain null / flagged transparently.
 * - No live API or backend status lookup is claimed anywhere.
 */

import { DATA_KINDS } from './schema.js';

export const NON_OFFICIAL_DISCLAIMER =
  'Civic Help Setu is an independent informational platform. It is NOT affiliated with the Ministry of Rural Development (MoRD), any State Rural Development / Panchayati Raj Department, Social Audit Unit, or District Ombudsperson. It cannot file applications, check live Job Card or FTO status, or guarantee outcomes.';

export const PRIVACY_NOTICE =
  'Do not enter full Aadhaar numbers, bank account numbers, IFSC codes, UPI handles, phone numbers, email addresses, OTPs, full Job Card IDs, or personal household names. Notes are redacted and stored locally in your browser only — never transmitted to a server.';

export const STATUTORY_TRANSITION_NOTE = Object.freeze({
  id: 'transition-2026-07-01',
  effectiveDate: '2026-07-01',
  headline: 'Statutory Transition Notice: VB-G RAM G Act, 2025 (effective 1 July 2026)',
  summary:
    'Press Information Bureau (PIB) releases confirm that the Viksit Bharat – Guarantee for Rozgar and Ajeevika Mission (Gramin) (VB-G RAM G) Act, 2025 came into force on 1 July 2026, replacing MGNREGA, 2005. Key continuity reported by PIB includes validity of existing job cards, an enhanced 125-day annual household employment guarantee (up from 100 days), weekly / max 15-day wage disbursement from muster-roll closure, 0.05% per-day delay compensation beyond day 15, and unemployment allowance where work is not provided within 15 days. Confirm state-specific transition circulars and notified wage rates directly with your Gram Panchayat or Block Programme Officer.',
  activeSourceId: 'src-vbg-ramg-act-2025',
  supersededSourceId: 'src-mgnrega-2005',
});

export const AUTHORITATIVE_SOURCES = Object.freeze([
  {
    id: 'src-vbg-ramg-act-2025',
    title: 'VB-G RAM G Act, 2025 — Commencement & Key Guarantees (PIB Release)',
    authority: 'Press Information Bureau / Ministry of Rural Development, Government of India',
    authorityTier: 'central',
    jurisdiction: 'All India (rural areas)',
    ruleVersion: 'VB-G RAM G Act, 2025 (in force 2026-07-01)',
    dataKind: DATA_KINDS.OFFICIAL_REFERENCE,
    dataQuality: 'complete',
    sourceUrl: 'https://www.pib.gov.in/',
    publicationDate: '2026-07-01',
    effectiveDate: '2026-07-01',
    lastVerifiedDate: '2026-12-29',
    reviewCycleDays: 90,
    summary:
      'Reports nationwide enforcement from 1 July 2026, 125 days/FY statutory unskilled work guarantee, continuity of existing job cards, max 15-day wage disbursement, 0.05%/day delay compensation from day 16, and unemployment allowance framework.',
    caveat:
      'Verify exact section numbering and Gazette text on India Code or Ministry circulars once consolidated PDFs are updated.',
    supersededBy: null,
  },
  {
    id: 'src-mgnrega-2005',
    title: 'Mahatma Gandhi National Rural Employment Guarantee Act, 2005 (Repealed / Historical)',
    authority: 'Parliament of India / India Code',
    authorityTier: 'central',
    jurisdiction: 'All India (historical baseline)',
    ruleVersion: 'Act 42 of 2005 (repealed w.e.f. 2026-07-01)',
    dataKind: DATA_KINDS.OFFICIAL_REFERENCE,
    dataQuality: 'superseded',
    sourceUrl: 'https://www.indiacode.gov.in/',
    publicationDate: '2005-09-07',
    effectiveDate: '2006-02-02',
    lastVerifiedDate: '2026-12-29',
    reviewCycleDays: 365,
    summary:
      'Historical statutory basis for 100-day guarantee, free Job Card issuance, Section 7 unemployment allowance (≥25% first 30 days / ≥50% thereafter), Schedule II 5 km radius / +10% extra wage, and Para 29 0.05%/day wage delay compensation.',
    caveat:
      'Kept for transparency and pending legacy-year claims prior to 2026-07-01. Superseded prospectively by VB-G RAM G Act, 2025.',
    supersededBy: 'src-vbg-ramg-act-2025',
  },
  {
    id: 'src-nrega-dord-portal',
    title: 'National Rural Employment MIS Portal (nrega.dord.gov.in)',
    authority: 'Ministry of Rural Development (DoRD), Government of India',
    authorityTier: 'central',
    jurisdiction: 'All India',
    ruleVersion: 'Live MIS Portal (migrated from nrega.nic.in)',
    dataKind: DATA_KINDS.OFFICIAL_REFERENCE,
    dataQuality: 'complete',
    sourceUrl: 'https://nrega.dord.gov.in/',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedDate: '2026-12-29',
    reviewCycleDays: 60,
    summary:
      'Primary national portal for Job Card search, e-Muster Roll (e-MR) verification, Fund Transfer Order (FTO) stage checks, work progress, and ministry circulars.',
    caveat:
      'No live API integration exists in Civic Help Setu; open the official portal directly to inspect household records.',
    supersededBy: null,
  },
  {
    id: 'src-social-audit-mis',
    title: 'National Social Audit Reports MIS Module',
    authority: 'Ministry of Rural Development (DoRD), Government of India',
    authorityTier: 'central',
    jurisdiction: 'All India',
    ruleVersion: 'National Social Audit Reporting Module',
    dataKind: DATA_KINDS.OFFICIAL_REFERENCE,
    dataQuality: 'complete',
    sourceUrl: 'https://nrega.nic.in/netnrega/SocialAudit/SAreport.aspx',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedDate: '2026-12-29',
    reviewCycleDays: 90,
    summary:
      'Central directory of Gram Panchayat social audit calendars, Gram Sabha findings, financial deviations, and Action Taken Reports (ATRs).',
    caveat:
      'Legacy nrega.nic.in host may redirect to nrega.dord.gov.in; verify host certificate in browser before entering details.',
    supersededBy: null,
  },
  {
    id: 'src-ombudsperson-guidelines',
    title: 'District Ombudsperson & Appellate Authority Guidelines',
    authority: 'Ministry of Rural Development (DoRD), Government of India',
    authorityTier: 'central',
    jurisdiction: 'All India (District level)',
    ruleVersion: 'Updated Ombudsperson Circulars (2025–2026)',
    dataKind: DATA_KINDS.OFFICIAL_REFERENCE,
    dataQuality: 'outdated',
    sourceUrl: 'https://dord.gov.in/',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedDate: '2026-04-15',
    reviewCycleDays: 180,
    summary:
      'Establishes independent District Ombudsperson grievance redressal for job cards, work denial, delayed wages, muster-roll tampering, worksite facilities, and discrimination, plus monthly social-audit attendance and Appellate Authority review.',
    caveat:
      'Last verified before 2026-07-01 transition. Exact updated award-disposal SLA days and district contact directories must be re-verified on dord.gov.in / nrega.dord.gov.in.',
    supersededBy: null,
  },
  {
    id: 'src-annual-wage-rate-notification',
    title: 'State-wise Notified Unskilled Daily Wage Rates (FY Reference)',
    authority: 'Ministry of Rural Development, Government of India',
    authorityTier: 'central',
    jurisdiction: 'State-wise across India',
    ruleVersion: 'Prior FY Notification (Pending re-verification)',
    dataKind: DATA_KINDS.OFFICIAL_REFERENCE,
    dataQuality: 'expired',
    sourceUrl: 'https://nrega.dord.gov.in/',
    publicationDate: '2025-03-28',
    effectiveDate: '2025-04-01',
    lastVerifiedDate: '2025-04-10',
    reviewCycleDays: 180,
    summary:
      'Notified daily wage rates vary by State/UT and are revised annually. Do NOT hard-code rupee wage rates from older notifications when computing exact back-pay.',
    caveat:
      'EXPIRED for FY 2026–27 wage calculations. Civic Help Setu omits hard-coded daily wage numbers; enter the exact unpaid amount from your official wage list / FTO.',
    supersededBy: null,
  },
  {
    id: 'src-cpgrams',
    title: 'CPGRAMS Public Grievance Redressal Portal',
    authority: 'Department of Administrative Reforms and Public Grievances (DARPG)',
    authorityTier: 'central',
    jurisdiction: 'All India',
    ruleVersion: 'Centralized Public Grievance Portal',
    dataKind: DATA_KINDS.OFFICIAL_REFERENCE,
    dataQuality: 'complete',
    sourceUrl: 'https://pgportal.gov.in/',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedDate: '2026-12-29',
    reviewCycleDays: 120,
    summary:
      'Secondary escalation portal when Gram Panchayat, Block Programme Officer, or District grievance responses remain unresolved.',
    caveat:
      'Do not attach unnecessary sensitive identifiers in grievance narratives; mask references where possible.',
    supersededBy: null,
  },
  {
    id: 'src-rti-online',
    title: 'RTI Online Portal (Central / Selected Authorities)',
    authority: 'Department of Personnel and Training (DoPT)',
    authorityTier: 'central',
    jurisdiction: 'Central Ministries (State RTI portals vary)',
    ruleVersion: 'Right to Information Act, 2005',
    dataKind: DATA_KINDS.OFFICIAL_REFERENCE,
    dataQuality: 'complete',
    sourceUrl: 'https://rtionline.gov.in/',
    publicationDate: '2005-06-15',
    effectiveDate: '2005-10-12',
    lastVerifiedDate: '2026-12-29',
    reviewCycleDays: 180,
    summary:
      'Supports formal requests for copies of muster rolls, measurement books, work-demand registers, FTO dates, and social audit ATRs (note: state-level bodies usually require the state RTI portal or postal filing).',
    caveat:
      'Fee rules differ for BPL applicants (generally exempt with proof) vs general applicants; verify current fee on the applicable state/central RTI portal.',
    supersededBy: null,
  },
  {
    id: 'src-nalsa-legal-aid',
    title: 'NALSA / District Legal Services Authority (DLSA) Free Legal Aid',
    authority: 'National Legal Services Authority (NALSA)',
    authorityTier: 'central',
    jurisdiction: 'All India (District & Taluka level)',
    ruleVersion: 'Legal Services Authorities Act, 1987',
    dataKind: DATA_KINDS.OFFICIAL_REFERENCE,
    dataQuality: 'complete',
    sourceUrl: 'https://nalsa.gov.in/',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedDate: '2026-12-29',
    reviewCycleDays: 180,
    summary:
      'Free legal assistance for eligible workers (including SC/ST, women, PwD, and low-income categories) facing persistent non-payment, unlawful job-card withholding, or retaliation.',
    caveat: 'Verify eligibility documents directly at your nearest Taluka / District Legal Services Committee.',
    supersededBy: null,
  },
  {
    id: 'src-kerala-nregs',
    title: 'Kerala State Rural Employment Guarantee Portal (LSGD)',
    authority: 'Local Self Government Department, Government of Kerala',
    authorityTier: 'state',
    jurisdiction: 'Kerala',
    ruleVersion: 'State Implementation Portal',
    dataKind: DATA_KINDS.OFFICIAL_REFERENCE,
    dataQuality: 'complete',
    sourceUrl: 'https://nregs.kerala.gov.in/',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedDate: '2026-12-29',
    reviewCycleDays: 90,
    summary:
      'State portal providing Kerala Gram Panchayat operational updates, circulars, and employment guarantee guidance.',
    caveat: 'Confirm VB-G RAM G Act 2025 state transition orders separately with the LSGD circular archive.',
    supersededBy: null,
  },
  {
    id: 'src-kerala-sau',
    title: 'Mahatma Gandhi NREGA Social Audit Society Kerala (MGNSASK)',
    authority: 'Social Audit Society Kerala (LSGD)',
    authorityTier: 'state',
    jurisdiction: 'Kerala',
    ruleVersion: 'Independent State Social Audit Unit',
    dataKind: DATA_KINDS.OFFICIAL_REFERENCE,
    dataQuality: 'complete',
    sourceUrl: 'https://www.socialaudit.kerala.gov.in/',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedDate: '2026-12-29',
    reviewCycleDays: 90,
    summary:
      'Independent social audit society publishing Kerala audit schedules, village resource person guidance, and public hearing references.',
    caveat: 'Check live hearing dates locally with your Gram Panchayat notice board.',
    supersededBy: null,
  },
  {
    id: 'src-tamil-nadu-tnrd',
    title: 'Tamil Nadu Rural Development & Panchayat Raj Portal (TNRD)',
    authority: 'Rural Development and Panchayat Raj Department, Tamil Nadu',
    authorityTier: 'state',
    jurisdiction: 'Tamil Nadu',
    ruleVersion: 'State Department Portal (transition circular unverified)',
    dataKind: DATA_KINDS.OFFICIAL_REFERENCE,
    dataQuality: 'incomplete',
    sourceUrl: 'https://www.tnrd.tn.gov.in/',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedDate: null,
    reviewCycleDays: 90,
    summary:
      'Official Tamil Nadu department portal hosting rural development schemes, Panchayat notices, and scheme circulars.',
    caveat:
      'Incomplete metadata: Tamil Nadu-specific VB-G RAM G 2025 transition circular number and last-verified date are not yet recorded.',
    supersededBy: null,
  },
  {
    id: 'src-odisha-prdw',
    title: 'Odisha Panchayati Raj & Drinking Water Department Portal',
    authority: 'Panchayati Raj and Drinking Water Department, Government of Odisha',
    authorityTier: 'state',
    jurisdiction: 'Odisha',
    ruleVersion: 'State Department Portal (SAU circular unverified)',
    dataKind: DATA_KINDS.OFFICIAL_REFERENCE,
    dataQuality: 'incomplete',
    sourceUrl: 'https://pr.odisha.gov.in/',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedDate: null,
    reviewCycleDays: 90,
    summary:
      'Official Odisha department portal for Gram Panchayat notifications, convergence guidelines, and rural employment oversight.',
    caveat:
      'Incomplete metadata: Odisha SAU standalone URL and state-level 2026 transition order verification date are pending.',
    supersededBy: null,
  },
  {
    id: 'src-rajasthan-rdpr',
    title: 'Rajasthan Rural Development & Panchayati Raj Portal',
    authority: 'Department of Rural Development & Panchayati Raj, Rajasthan',
    authorityTier: 'state',
    jurisdiction: 'Rajasthan',
    ruleVersion: 'State Portal + Top-up Days Notice (Conflicting)',
    dataKind: DATA_KINDS.OFFICIAL_REFERENCE,
    dataQuality: 'conflicting',
    sourceUrl: 'https://rural.rajasthan.gov.in/',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedDate: null,
    reviewCycleDays: 60,
    summary:
      'State department portal for rural employment schemes and Panchayat administration in Rajasthan.',
    caveat:
      'CONFLICTING PRACTICE: Legacy state extra-day top-up schemes (beyond the old 100-day baseline) and their alignment with the new 125-day central VB-G RAM G guarantee show conflicting secondary summaries. Verify current entitlement with the Block Programme Officer.',
    supersededBy: null,
  },
  {
    id: 'src-maharashtra-egs',
    title: 'Maharashtra Employment Guarantee Scheme (EGS / Planning Dept.)',
    authority: 'Government of Maharashtra',
    authorityTier: 'state',
    jurisdiction: 'Maharashtra',
    ruleVersion: 'State Government Portal (dedicated host unallowlisted)',
    dataKind: DATA_KINDS.OFFICIAL_REFERENCE,
    dataQuality: 'incomplete',
    sourceUrl: 'https://www.maharashtra.gov.in/',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedDate: null,
    reviewCycleDays: 90,
    summary:
      'State-level entry point for Maharashtra governance; EGS operates alongside the central rural employment guarantee framework.',
    caveat:
      'Incomplete metadata: Maharashtra-specific EGS microsite is not on a .gov.in/.nic.in host in this strict allowlist, so only maharashtra.gov.in and nrega.dord.gov.in are linked here.',
    supersededBy: null,
  },
  {
    id: 'src-andhra-ssaat',
    title: 'Andhra Pradesh Social Audit (SSAAT) Dedicated State Portal',
    authority: 'Social Audit Directorate / SSAAT, Andhra Pradesh',
    authorityTier: 'state',
    jurisdiction: 'Andhra Pradesh',
    ruleVersion: 'State URL unavailable in verified allowlist',
    dataKind: DATA_KINDS.OFFICIAL_REFERENCE,
    dataQuality: 'unavailable',
    sourceUrl: null,
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedDate: null,
    reviewCycleDays: 60,
    summary:
      'Andhra Pradesh operates an independent Social Audit unit (SSAAT), historically a national pioneer for public hearings.',
    caveat:
      'UNAVAILABLE: No verified HTTPS .gov.in / .nic.in standalone SSAAT URL is currently recorded in this catalog. Use the National Social Audit MIS module to inspect Andhra Pradesh reports.',
    supersededBy: null,
  },
]);

export const STATE_PROFILES = Object.freeze([
  {
    id: 'central_default',
    name: 'All India / Central Baseline',
    code: 'IN',
    implementingDept: 'Ministry of Rural Development (DoRD) & State RD/PR Departments',
    localAuthorityLabel: 'Gram Panchayat (GP) / Gram Rozgar Sahayak (GRS)',
    blockAuthorityLabel: 'Block / Taluka Programme Officer (PO / BDO)',
    districtAuthorityLabel: 'District Programme Coordinator (DPC / Collector)',
    sauName: 'State Social Audit Unit (SAU) — independent of implementing agency',
    statePortalSourceId: 'src-nrega-dord-portal',
    sauSourceId: 'src-social-audit-mis',
    transitionNote:
      'Verify state-specific rules adopted after 1 July 2026 commencement of VB-G RAM G Act, 2025.',
    dataQuality: 'complete',
  },
  {
    id: 'kerala',
    name: 'Kerala',
    code: 'KL',
    implementingDept: 'Local Self Government Department (LSGD), Kerala',
    localAuthorityLabel: 'Grama Panchayat Secretary / AE / Overseer',
    blockAuthorityLabel: 'Block Programme Officer (BDO)',
    districtAuthorityLabel: 'District Collector / DPC (Joint Programme Coordinator)',
    sauName: 'Mahatma Gandhi NREGA Social Audit Society Kerala (MGNSASK)',
    statePortalSourceId: 'src-kerala-nregs',
    sauSourceId: 'src-kerala-sau',
    transitionNote:
      'Strong ward-level Gram Sabha verification and independent MGNSASK social audits. Confirm updated 2026 circulars on nregs.kerala.gov.in.',
    dataQuality: 'complete',
  },
  {
    id: 'tamil_nadu',
    name: 'Tamil Nadu',
    code: 'TN',
    implementingDept: 'Rural Development and Panchayat Raj Department (TNRD)',
    localAuthorityLabel: 'Village Panchayat President / Secretary / Worksite Facilitator',
    blockAuthorityLabel: 'Block Development Officer (VP / BP)',
    districtAuthorityLabel: 'District Collector / Project Director (DRDA)',
    sauName: 'Social Audit Unit, Tamil Nadu (with Village Resource Persons)',
    statePortalSourceId: 'src-tamil-nadu-tnrd',
    sauSourceId: 'src-social-audit-mis',
    transitionNote:
      'State transition circular for VB-G RAM G Act, 2025 has not been verified yet; check TNRD notices directly.',
    dataQuality: 'incomplete',
  },
  {
    id: 'odisha',
    name: 'Odisha',
    code: 'OD',
    implementingDept: 'Panchayati Raj and Drinking Water Department, Odisha',
    localAuthorityLabel: 'Gram Panchayat / Gram Rozgar Sevak (GRS) / PEO',
    blockAuthorityLabel: 'Block Development Officer (BDO)',
    districtAuthorityLabel: 'Collector-cum-DPC / Project Director (DRDA)',
    sauName: 'Social Audit Unit (SAU), Odisha (Jan Sunwai public hearings)',
    statePortalSourceId: 'src-odisha-prdw',
    sauSourceId: 'src-social-audit-mis',
    transitionNote:
      'Standalone SAU portal URL and Odisha 2026 transition order verification date remain pending.',
    dataQuality: 'incomplete',
  },
  {
    id: 'rajasthan',
    name: 'Rajasthan',
    code: 'RJ',
    implementingDept: 'Department of Rural Development & Panchayati Raj, Rajasthan',
    localAuthorityLabel: 'Gram Panchayat / Village Development Officer (VDO) / Mate',
    blockAuthorityLabel: 'Vikas Adhikari (BDO / PO)',
    districtAuthorityLabel: 'District Collector / DPC',
    sauName: 'Social Audit Directorate, Rajasthan',
    statePortalSourceId: 'src-rajasthan-rdpr',
    sauSourceId: 'src-social-audit-mis',
    transitionNote:
      'CONFLICTING PRACTICE: Verify whether legacy state extra-day guarantees continue alongside the 125-day central VB-G RAM G framework.',
    dataQuality: 'conflicting',
  },
  {
    id: 'maharashtra',
    name: 'Maharashtra',
    code: 'MH',
    implementingDept: 'Planning Dept. (EGS) & Rural Development / PR Dept., Maharashtra',
    localAuthorityLabel: 'Gram Panchayat / Gram Sevak / Rozgar Sevak',
    blockAuthorityLabel: 'Tehsildar / Block Development Officer (Taluka PO)',
    districtAuthorityLabel: 'District Collector / DPC (EGS Cell)',
    sauName: 'Independent Social Audit Unit, Maharashtra',
    statePortalSourceId: 'src-maharashtra-egs',
    sauSourceId: 'src-social-audit-mis',
    transitionNote:
      'Maharashtra integrates state EGS structures; verify current job-card and wage-delay instructions with the Taluka/Tehsil office.',
    dataQuality: 'incomplete',
  },
  {
    id: 'andhra_pradesh',
    name: 'Andhra Pradesh',
    code: 'AP',
    implementingDept: 'Panchayat Raj & Rural Development Department, Andhra Pradesh',
    localAuthorityLabel: 'Gram Panchayat / Village Secretariat / Field Assistant',
    blockAuthorityLabel: 'Mandal Parishad Development Officer (MPDO / APO)',
    districtAuthorityLabel: 'District Collector / Project Director (DWMA)',
    sauName: 'Society for Social Audits, Accountability & Transparency (SSAAT)',
    statePortalSourceId: 'src-andhra-ssaat',
    sauSourceId: 'src-social-audit-mis',
    transitionNote:
      'UNAVAILABLE: Standalone SSAAT URL is not in the verified allowlist; check National Social Audit MIS and DWMA notices.',
    dataQuality: 'unavailable',
  },
  {
    id: 'other_ut',
    name: 'Other State / Union Territory (Fallback)',
    code: 'OT',
    implementingDept: 'State Rural Development / Panchayati Raj Department',
    localAuthorityLabel: 'Gram Panchayat Secretary / Rozgar Sahayak',
    blockAuthorityLabel: 'Block / Taluka Programme Officer (BDO)',
    districtAuthorityLabel: 'District Programme Coordinator (DPC / Collector)',
    sauName: 'State Social Audit Unit (check National Social Audit MIS)',
    statePortalSourceId: 'src-nrega-dord-portal',
    sauSourceId: 'src-social-audit-mis',
    transitionNote:
      'Fallback baseline using national statutory rules. Confirm state-specific circulars, extra work-day top-ups, and SAU contacts locally.',
    dataQuality: 'incomplete',
  },
]);

export const TRACK_DETAILS = Object.freeze({
  job_card_correction: {
    title: 'Job Card Issuance, Member Update & Correction',
    plainSummary:
      'A Job Card is issued FREE of cost to every eligible rural household whose adult members volunteer for unskilled manual work. Under the 2026 transition notices, existing job cards remain valid. You can request addition of newly eligible adults, deletion of migrated/deceased names, spelling/bank-seeding corrections, or a duplicate card if lost or unlawfully withheld.',
    fee: '₹0 (free of statutory fee — report any demand for payment to the Block PO or District Ombudsperson)',
    statutoryTimeline: '15 days from verified application for Job Card issuance (baseline rule; verify updated state SLA)',
    sourceIds: ['src-vbg-ramg-act-2025', 'src-mgnrega-2005', 'src-nrega-dord-portal'],
    steps: [
      'Prepare proof of rural residence, adult age, and names of household members volunteering for unskilled manual work.',
      'Submit the written request to your Gram Panchayat (GP) or Block Programme Officer (PO) and INSIST on a dated acknowledgement receipt.',
      'If correcting bank account or Aadhaar/APBS seeding mismatches, verify the exact spelling at your bank branch AND with the Gram Rozgar Sahayak.',
      'Verify the updated entry on the official portal (nrega.dord.gov.in) after processing; never leave your original Job Card with middlemen.',
      'If withheld, refused, or stalled past 15 days, escalate in writing to the Block Programme Officer and then the District Ombudsperson.',
    ],
  },
  work_demand: {
    title: 'Work Demand & Unemployment Allowance',
    plainSummary:
      'Submitting a written work demand starts the legal clock. If employment is not allotted within 15 days of demand (or the requested start date), eligible applicants may claim unemployment allowance. Work should ordinarily be provided within a 5 km radius; if allotted beyond 5 km, historical Schedule II baseline rules require +10% extra wages for travel/expenses.',
    fee: '₹0 (no fee for demanding work or claiming unemployment allowance)',
    statutoryTimeline: 'Employment within 15 days of dated application; unemployment allowance triggered from day 16',
    sourceIds: ['src-vbg-ramg-act-2025', 'src-mgnrega-2005', 'src-nrega-dord-portal'],
    steps: [
      'Submit a dated written work demand (Form/slip listing household Job Card reference, adult names, and desired start window of at least 14 days).',
      'Always collect a signed, dated receipt — verbal requests do NOT start the 15-day statutory clock.',
      'Ask to inspect the work-demand register entry at the Gram Panchayat or check your MIS record on nrega.dord.gov.in.',
      'If allotted a worksite more than 5 km from your village/residence, verify whether +10% extra wage applies under current state rules.',
      'If no work is allotted by day 15, submit a written unemployment allowance claim to the Programme Officer (PO) and keep a copy.',
    ],
  },
  muster_roll: {
    title: 'Muster-Roll (e-MR) & Attendance Verification',
    plainSummary:
      'A Muster Roll (e-MR) is the official attendance and measurement record connecting days worked to your wage payment. Always cross-check that your name, actual working days, work code, and measurement book (MB) entries match before the muster roll closes and the Fund Transfer Order (FTO) is generated.',
    fee: '₹0 (public transparency record; certified copies via RTI carry standard nominal RTI rules if applicable)',
    statutoryTimeline: 'Verify attendance while worksite is open; cross-check e-MR & FTO Stage-I right after closure',
    sourceIds: ['src-nrega-dord-portal', 'src-social-audit-mis', 'src-rti-online'],
    steps: [
      'Note down the work name, work code, muster-roll number, and your exact dates of attendance each week.',
      'Request to inspect the worksite copy of the muster roll and confirm zero-day blanks or missing days are corrected immediately.',
      'Open nrega.dord.gov.in to compare recorded e-MR attendance and total days against your own personal log.',
      'Track whether the Fund Transfer Order (FTO) has progressed through Stage-I (state/measurement/signatory) and Stage-II (bank/PFMS processing).',
      'Report ghost entries, forged signatures, missing attendance, or wrong task measurements to the Programme Officer and Social Audit Unit.',
    ],
  },
  wage_delay: {
    title: 'Wage Delay & Compensation Complaint',
    plainSummary:
      'Wages must be disbursed weekly or at the latest within 15 days from the date of muster-roll closure. If unpaid beyond day 15, workers are entitled to delay compensation calculated at 0.05% of unpaid wages per day of delay from day 16 until actual credit. Rejected/bounced DBT payments (bank account or APBS mismatch) should be diagnosed separately from administrative delays.',
    fee: '₹0 (no fee to file a wage delay or compensation complaint)',
    statutoryTimeline: '15 days from muster-roll closure; 0.05%/day delay compensation from day 16',
    sourceIds: [
      'src-vbg-ramg-act-2025',
      'src-mgnrega-2005',
      'src-nrega-dord-portal',
      'src-ombudsperson-guidelines',
      'src-annual-wage-rate-notification',
    ],
    steps: [
      'Record the muster-roll closure date, number of days worked, and exact unpaid wage amount shown on the official wage list / FTO.',
      'Check whether payment is stuck at Stage-I (State/measurement/FTO sign), Stage-II (PFMS/bank), or marked Rejected/Returned.',
      'If Rejected due to bank/APBS/KYC mismatch, get the exact rejection reason code from the GP/PO and update bank seeding with receipt.',
      'Use the indicative estimator below to check days past day 15 and estimated 0.05%/day delay compensation (verify final calculation on official MIS).',
      'File a written complaint requesting BOTH unpaid wages and delay compensation with the Block PO, escalating to the DPC and District Ombudsperson if unresolved.',
    ],
  },
  social_audit: {
    title: 'Social Audit, Gram Sabha & Grievance Channels',
    plainSummary:
      'Independent State Social Audit Units (SAUs) verify rural employment records on the ground and present findings at public Gram Sabha hearings (Jan Sunwai). Findings on wage delays, ghost muster rolls, withheld job cards, or incomplete works must be recorded and tracked through Action Taken Reports (ATRs).',
    fee: '₹0 (participation in Gram Sabha / social audit hearings and Ombudsperson complaints is free)',
    statutoryTimeline: 'Periodic audits per state SAU calendar; verify exact next hearing date on GP notice board',
    sourceIds: [
      'src-social-audit-mis',
      'src-ombudsperson-guidelines',
      'src-cpgrams',
      'src-rti-online',
      'src-nalsa-legal-aid',
    ],
    steps: [
      'Check the National Social Audit MIS module or your Gram Panchayat notice board for the upcoming social audit schedule.',
      'Bring copies (never sole originals) of receipts, attendance logs, wage lists, and bank passbook update pages to the Gram Sabha hearing.',
      'Ensure your specific complaint and any witness details are minuted clearly in the Social Audit Report / Gram Sabha resolution.',
      'Follow up on the Action Taken Report (ATR) and recovery orders; use the companion Social Audit Follow-Up Register tool to organize notes.',
      'If ATR stalls or retaliation occurs, file with the District Ombudsperson, CPGRAMS, or seek free legal aid from DLSA.',
    ],
  },
});

export const EVIDENCE_DOCUMENTS = Object.freeze([
  {
    id: 'doc-dated-application',
    label: 'Dated copy of written application / work demand with acknowledgement receipt',
    tracks: ['job_card_correction', 'work_demand', 'wage_delay'],
    households: 'all',
    required: true,
    note: 'Photocopy or clear photo of the signed receipt — essential to establish the 15-day clock.',
  },
  {
    id: 'doc-job-card-copy',
    label: 'Copy of Job Card front page and relevant employment-entry pages (keep original safe)',
    tracks: ['job_card_correction', 'work_demand', 'muster_roll', 'wage_delay', 'social_audit'],
    households: 'all',
    required: true,
    note: 'Never hand over your original Job Card permanently to contractors, mates, or middlemen.',
  },
  {
    id: 'doc-residence-age-proof',
    label: 'Proof of rural residence & adult age (for new Job Card or adding adult member)',
    tracks: ['job_card_correction'],
    households: 'all',
    required: true,
    note: 'Accepts standard government identity/address documents; redact Aadhaar digits in any personal log.',
  },
  {
    id: 'doc-bank-passbook-copy',
    label: 'Updated bank / post-office passbook statement page showing missing or bounced credit',
    tracks: ['job_card_correction', 'wage_delay'],
    households: 'all',
    required: true,
    note: 'Needed to distinguish bank/APBS rejection from administrative non-payment.',
  },
  {
    id: 'doc-muster-roll-log',
    label: 'Personal attendance log + printout/reference of e-Muster Roll (e-MR) page',
    tracks: ['muster_roll', 'wage_delay', 'social_audit'],
    households: 'all',
    required: true,
    note: 'Record work code, exact dates worked, and supervisor name in your own diary.',
  },
  {
    id: 'doc-fto-wagelist',
    label: 'Official FTO / Wage-List status snapshot (Stage-I / Stage-II / Rejection code)',
    tracks: ['muster_roll', 'wage_delay'],
    households: 'all',
    required: false,
    note: 'Obtain from the GP/PO office or by viewing the official MIS portal directly.',
  },
  {
    id: 'doc-gram-sabha-minute',
    label: 'Gram Sabha / Social Audit public hearing minutes or finding summary',
    tracks: ['social_audit', 'muster_roll', 'wage_delay'],
    households: 'all',
    required: false,
    note: 'Helps track pending Action Taken Reports (ATRs) with the Block PO or DPC.',
  },
  {
    id: 'doc-distance-note',
    label: 'Note / distance record showing worksite lies beyond 5 km of village residence',
    tracks: ['work_demand', 'wage_delay'],
    households: 'all',
    required: false,
    note: 'Supports verification of extra +10% travel/wage entitlement where applicable.',
  },
  {
    id: 'doc-sc-st-cert',
    label: 'SC / ST certificate copy (only if claiming category-specific priority or free DLSA legal aid)',
    tracks: ['job_card_correction', 'work_demand', 'social_audit'],
    households: ['sc_st_household'],
    required: false,
    note: 'Optional — never required to demand standard unskilled work; supports legal aid eligibility.',
  },
  {
    id: 'doc-pwd-certificate',
    label: 'Disability certificate copy (for accessible/lighter work allocation & legal aid eligibility)',
    tracks: ['job_card_correction', 'work_demand', 'muster_roll'],
    households: ['pwd_elderly'],
    required: false,
    note: 'Workers with disabilities / older workers may request suitable assigned tasks per state norms.',
  },
  {
    id: 'doc-women-creche-log',
    label: 'Note of worksite facilities requested (shade, drinking water, first-aid, crèche for children)',
    tracks: ['work_demand', 'muster_roll', 'social_audit'],
    households: ['women_single_earner'],
    required: false,
    note: 'Document missing basic worksite facilities for social audit or Ombudsperson complaints.',
  },
  {
    id: 'doc-migrant-reentry',
    label: 'Self-declaration of return to rural household (if dormant/migrated Job Card entry needs reactivation)',
    tracks: ['job_card_correction', 'work_demand'],
    households: ['migrant_returning'],
    required: false,
    note: 'Request reactivation rather than duplicate Job Card issuance if household card already exists.',
  },
]);

export const VERIFICATION_CHECKPOINTS = Object.freeze([
  {
    id: 'chk-receipt-dated',
    label: 'My application or work demand receipt includes a legible date, stamp, and signature.',
    tracks: ['job_card_correction', 'work_demand'],
  },
  {
    id: 'chk-name-matches-bank',
    label: 'Spelling of my name on the Job Card matches my bank/post-office account & APBS seeding.',
    tracks: ['job_card_correction', 'wage_delay'],
  },
  {
    id: 'chk-card-in-hand',
    label: 'My original Job Card stays in my household’s possession (not held by mate/contractor).',
    tracks: ['job_card_correction', 'muster_roll', 'social_audit'],
  },
  {
    id: 'chk-emr-days-match',
    label: 'Days recorded in e-Muster Roll match the actual days I worked at the site.',
    tracks: ['muster_roll', 'wage_delay'],
  },
  {
    id: 'chk-fto-stage-checked',
    label: 'I checked whether the wage payment is stuck at Stage-I (State), Stage-II (Bank/PFMS), or Rejected.',
    tracks: ['muster_roll', 'wage_delay'],
  },
  {
    id: 'chk-delay-comp-flagged',
    label: 'If unpaid past 15 days of muster-roll closure, my complaint explicitly asks for 0.05%/day delay compensation.',
    tracks: ['wage_delay'],
  },
  {
    id: 'chk-sau-minute-logged',
    label: 'Issue is formally logged in the Gram Sabha / Social Audit register for ATR tracking.',
    tracks: ['social_audit', 'muster_roll'],
  },
  {
    id: 'chk-no-fee-paid',
    label: 'No unofficial fee or commission was paid for job-card entry, work allocation, or wage release.',
    tracks: ['job_card_correction', 'work_demand', 'wage_delay', 'social_audit'],
  },
]);

export const ESCALATION_LADDER = Object.freeze([
  {
    step: 1,
    level: 'Gram Panchayat / Gram Rozgar Sahayak',
    role: 'First point for Job Card applications, corrections, written work demand receipts, and worksite muster-roll inspection.',
    expectedAction: 'Issue dated receipt; process Job Card update / work allocation; rectify attendance errors before MR closure.',
    sourceId: 'src-nrega-dord-portal',
  },
  {
    step: 2,
    level: 'Block / Taluka Programme Officer (PO / BDO)',
    role: 'Mandatory escalation for denied receipts, unallotted work past 15 days, unemployment allowance, withheld cards, and unpaid wages.',
    expectedAction: 'Acknowledge written grievance; trigger unemployment allowance check or Stage-I wage/compensation inquiry.',
    sourceId: 'src-vbg-ramg-act-2025',
  },
  {
    step: 3,
    level: 'District Programme Coordinator (DPC / Collector)',
    role: 'District oversight when Block PO fails to respond, multiple households are affected, or funds/FTOs stall systematically.',
    expectedAction: 'Direct corrective action, recover delay compensation from erring functionaries where applicable, and monitor ATRs.',
    sourceId: 'src-vbg-ramg-act-2025',
  },
  {
    step: 4,
    level: 'District Ombudsperson',
    role: 'Independent grievance redressal authority for job cards, wage delay compensation, ghost muster rolls, worksite facilities, and discrimination.',
    expectedAction: 'Register complaint, conduct field verification/hearing, and issue binding award (appeal goes to Appellate Authority).',
    sourceId: 'src-ombudsperson-guidelines',
  },
  {
    step: 5,
    level: 'State Social Audit Unit (SAU) & Appellate Authority',
    role: 'Independent public audit body (Gram Sabha / Jan Sunwai) and formal appeal channel against Ombudsperson awards.',
    expectedAction: 'Record systemic findings, issue recovery recommendations, and review appealed Ombudsperson orders.',
    sourceId: 'src-social-audit-mis',
  },
  {
    step: 6,
    level: 'CPGRAMS, RTI & Free Legal Aid (DLSA)',
    role: 'Parallel transparency and legal-support channels for persistent delays, missing records, or retaliation.',
    expectedAction: 'Use RTI for copies of muster rolls / measurement books / ATRs; CPGRAMS for escalated tracking; DLSA for free legal representation.',
    sourceId: 'src-cpgrams',
  },
]);

export const GLOSSARY_TERMS = Object.freeze([
  {
    term: 'Job Card',
    definition:
      'Free household document listing registered adult members volunteering for unskilled manual work, with photos and work/payment records.',
  },
  {
    term: 'e-Muster Roll (e-MR)',
    definition:
      'Digitized attendance and work-measurement sheet generated for each approved work and period; basis for calculating payable wages.',
  },
  {
    term: 'Fund Transfer Order (FTO)',
    definition:
      'Electronic payment instruction prepared after muster-roll closure. Stage-I is state-level measurement & signing; Stage-II is bank/PFMS processing.',
  },
  {
    term: 'Delay Compensation (0.05%/day)',
    definition:
      'Statutory compensation for wage payments delayed beyond 15 days after muster-roll closure, calculated at 0.05% of unpaid wages per day from day 16.',
  },
  {
    term: 'Unemployment Allowance',
    definition:
      'Cash allowance owed to eligible applicants if employment is not provided within 15 days of a valid dated written work demand.',
  },
  {
    term: 'Social Audit Unit (SAU)',
    definition:
      'Independent state-level body that verifies employment guarantee works and records with villagers and presents findings to the Gram Sabha.',
  },
  {
    term: 'Action Taken Report (ATR)',
    definition:
      'Official written response documenting how implementing authorities fixed or recovered amounts flagged in a Social Audit report.',
  },
  {
    term: 'ABPS / DBT Rejection',
    definition:
      'Payment bounce caused by Aadhaar/bank account mismatch, inactive KYC, or incorrect seeding — requires checking the exact rejection reason code.',
  },
]);

export const DEMO_SCENARIOS = Object.freeze([
  {
    id: 'demo-wage-delay-kl',
    label: 'Example A: Wage delayed 28 days after MR closure (Kerala)',
    fictional: true,
    stateId: 'kerala',
    localBodyType: 'gram_panchayat',
    track: 'wage_delay',
    householdCategory: 'women_single_earner',
    issueReason: 'wage_unpaid_past_15_days',
    mrClosureDate: '2026-11-20',
    paymentDate: '',
    unpaidAmount: '4200',
    applicationDate: '',
  },
  {
    id: 'demo-work-demand-od',
    label: 'Example B: No work allotted 20 days after demand (Odisha)',
    fictional: true,
    stateId: 'odisha',
    localBodyType: 'scheduled_area_pesa',
    track: 'work_demand',
    householdCategory: 'sc_st_household',
    issueReason: 'work_not_given_15_days',
    applicationDate: '2026-12-05',
    mrClosureDate: '',
    paymentDate: '',
    unpaidAmount: '',
  },
  {
    id: 'demo-conflict-rj',
    label: 'Example C: Conflicting state top-up days note (Rajasthan)',
    fictional: true,
    stateId: 'rajasthan',
    localBodyType: 'block_panchayat',
    track: 'social_audit',
    householdCategory: 'general_rural',
    issueReason: 'social_audit_no_atr',
    applicationDate: '',
    mrClosureDate: '',
    paymentDate: '',
    unpaidAmount: '',
  },
  {
    id: 'demo-unavailable-ap',
    label: 'Example D: Unavailable state SAU portal + bank rejection (AP)',
    fictional: true,
    stateId: 'andhra_pradesh',
    localBodyType: 'gram_panchayat',
    track: 'job_card_correction',
    householdCategory: 'migrant_returning',
    issueReason: 'bank_or_abps_rejection',
    applicationDate: '',
    mrClosureDate: '',
    paymentDate: '',
    unpaidAmount: '',
  },
]);
