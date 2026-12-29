/**
 * @file catalog.js
 * @description Official statutory & portal references, state-by-state tenancy
 * framework profiles, deduction categories, tenancy term review checklist,
 * evidence checklist, follow-up stages, escalation ladder, and transparent
 * edge-case examples for Issue #7312.
 *
 * Safeguard: No invented fees, deadlines, deposit caps, or legal guarantees.
 * Unverified numeric fees and timelines are explicitly marked for official-portal
 * verification.
 */

import { DEFAULT_REFERENCE_DATE } from './schema.js';

export const GUIDE_META = Object.freeze({
  id: 'rental-housing-deposit-dispute-guide',
  issueNumber: 7312,
  ruleVersion: '1.0.0',
  lastReviewedDate: DEFAULT_REFERENCE_DATE,
  staleThresholdDays: 180,
});

/**
 * Official statutory/portal records + explicitly labeled illustrative edge cases.
 * Every numeric rule, authority route, or caveat links to an entry here.
 */
export const OFFICIAL_SOURCES = Object.freeze([
  {
    id: 'src-mohua-mta',
    title: 'Model Tenancy Act, 2021 (Advisory Template)',
    authority: 'Ministry of Housing and Urban Affairs (MoHUA), Government of India',
    jurisdiction: 'All-India (Advisory Only)',
    url: 'https://mohua.gov.in/',
    scope: 'Model framework including Section 11 deposit-cap benchmark (2 months residential / 6 months non-residential). Advisory only unless enacted by the State/UT.',
    lastVerifiedDate: '2026-12-20',
    dataKind: 'official_reference',
    dataStatus: 'verified',
    notes: 'Land and tenancy are State subjects. Check your State/UT enacted statute before relying on any MTA provision.',
  },
  {
    id: 'src-indiacode',
    title: 'India Code — National Repository of Central & State Acts',
    authority: 'Legislative Department, Ministry of Law and Justice',
    jurisdiction: 'All-India / State Acts',
    url: 'https://www.indiacode.nic.in/',
    scope: 'Authentic statutory text for enacted Central and State rent, tenancy, and contract legislation.',
    lastVerifiedDate: '2026-12-20',
    dataKind: 'official_reference',
    dataStatus: 'verified',
    notes: 'Search by exact Act name and year to confirm amendments and commencement notifications.',
  },
  {
    id: 'src-nalsa',
    title: 'NALSA — Free Legal Aid, Mediation & Lok Adalat Portal',
    authority: 'National Legal Services Authority (NALSA)',
    jurisdiction: 'All-India (via SLSAs & DLSAs)',
    url: 'https://nalsa.gov.in/',
    scope: 'Free legal advice/representation for eligible categories, pre-litigation Lok Adalat, and DLSA/SLSA directory.',
    lastVerifiedDate: '2026-12-22',
    dataKind: 'official_reference',
    dataStatus: 'verified',
    notes: 'Income and category eligibility vary by state rules; verify locally at your District Legal Services Authority.',
  },
  {
    id: 'src-tn-tenancy',
    title: 'Tamil Nadu Tenancy Registration Portal (TNRRRLT Act, 2017)',
    authority: 'Housing & Urban Development Department, Government of Tamil Nadu',
    jurisdiction: 'Tamil Nadu',
    url: 'https://www.tenancy.tn.gov.in/',
    scope: 'Online tenancy agreement registration and Rent Authority framework under TNRRRLT Act, 2017.',
    lastVerifiedDate: '2026-12-18',
    dataKind: 'official_reference',
    dataStatus: 'verified',
    notes: 'Current filing fees, Rent Authority office addresses, and hearing timelines: Not verified — check official portal.',
  },
  {
    id: 'src-up-tenancy',
    title: 'Uttar Pradesh Official Portal (UP Urban Premises Tenancy Act, 2021)',
    authority: 'Government of Uttar Pradesh',
    jurisdiction: 'Uttar Pradesh',
    url: 'https://up.gov.in/',
    scope: 'State portal for Housing & Urban Planning notifications on UP Regulation of Urban Premises Tenancy Act, 2021.',
    lastVerifiedDate: '2026-12-15',
    dataKind: 'official_reference',
    dataStatus: 'verified',
    notes: 'District Rent Authority addresses, exact filing fees, and appeal timelines: Not verified — confirm with your District Collector/Rent Authority notice.',
  },
  {
    id: 'src-mh-igr',
    title: 'IGR Maharashtra — Leave & Licence e-Registration Portal',
    authority: 'Department of Registration and Stamps, Government of Maharashtra',
    jurisdiction: 'Maharashtra',
    url: 'https://www.igrmaharashtra.gov.in/',
    scope: 'Official e-registration portal for Leave and Licence agreements under Maharashtra Rent Control Act, 1999 (Section 55).',
    lastVerifiedDate: '2026-12-19',
    dataKind: 'official_reference',
    dataStatus: 'verified',
    notes: 'Stamp duty/registration fee formulas depend on location and term; verify on the official IGR calculator before payment.',
  },
  {
    id: 'src-mh-slsa',
    title: 'Maharashtra State Legal Services Authority (MSLSA)',
    authority: 'Maharashtra State Legal Services Authority',
    jurisdiction: 'Maharashtra',
    url: 'https://legalservices.maharashtra.gov.in/',
    scope: 'Free legal aid, mediation centres, and Lok Adalat guidance for Maharashtra districts.',
    lastVerifiedDate: '2026-12-19',
    dataKind: 'official_reference',
    dataStatus: 'verified',
    notes: 'Pre-litigation conciliation schedules are published district-wise.',
  },
  {
    id: 'src-dl-dslsa',
    title: 'Delhi State Legal Services Authority (DSLSA)',
    authority: 'Delhi State Legal Services Authority',
    jurisdiction: 'NCT of Delhi',
    url: 'https://dslsa.org/',
    scope: 'Legal aid, pre-litigation mediation, and Lok Adalat information across NCT of Delhi.',
    lastVerifiedDate: '2026-12-16',
    dataKind: 'official_reference',
    dataStatus: 'verified',
    notes: 'Check current Lok Adalat dates and district desk contacts directly on DSLSA.',
  },
  {
    id: 'src-ka-kslsa',
    title: 'Karnataka State Legal Services Authority (KSLSA)',
    authority: 'Karnataka State Legal Services Authority',
    jurisdiction: 'Karnataka',
    url: 'https://kslsa.kar.nic.in/',
    scope: 'State legal aid, mediation, and Lok Adalat directory across Karnataka districts.',
    lastVerifiedDate: '2026-12-17',
    dataKind: 'official_reference',
    dataStatus: 'verified',
    notes: 'Verify district Rent Controller vs Civil Court applicability based on rent threshold and location.',
  },
  {
    id: 'src-ecourts',
    title: 'eCourts India Services Portal',
    authority: 'eCommittee, Supreme Court of India / NIC',
    jurisdiction: 'All-India District Courts',
    url: 'https://services.ecourts.gov.in/',
    scope: 'Official portal to locate District Courts and view publicly available case status where already filed.',
    lastVerifiedDate: '2026-12-20',
    dataKind: 'official_reference',
    dataStatus: 'verified',
    notes: 'Civic Help Setu does not query eCourts or fetch live case status.',
  },
  {
    id: 'src-wb-stale',
    title: 'West Bengal Premises Tenancy Act Reference (Review Due)',
    authority: 'India Code / State Housing Reference',
    jurisdiction: 'West Bengal',
    url: 'https://www.indiacode.nic.in/',
    scope: 'Legacy West Bengal Premises Tenancy Act, 1997 reference awaiting fresh amendment verification.',
    lastVerifiedDate: '2026-04-12',
    dataKind: 'official_reference',
    dataStatus: 'verified',
    notes: 'Intentionally kept at an older verification date (>180 days) so the UI demonstrates stale-source warnings.',
  },
  {
    id: 'src-legacy-unavailable-example',
    title: 'Legacy District Rent Desk Link (Illustrative Unavailable Source)',
    authority: 'Illustrative Example — Not a Live Government Record',
    jurisdiction: 'Illustrative Only',
    url: '',
    scope: 'Demonstrates how Civic Help Setu discloses a missing or unreachable municipal rent-desk link instead of guessing a replacement URL.',
    lastVerifiedDate: '2025-10-01',
    dataKind: 'illustrative_edge_case',
    dataStatus: 'unavailable',
    notes: 'Placeholder edge-case record only. Do not cite as official legal authority.',
  },
  {
    id: 'src-conflicting-example',
    title: 'Conflicting Broker Flyer vs. State Statute (Illustrative Conflict)',
    authority: 'Illustrative Example — Not a Live Government Record',
    jurisdiction: 'Illustrative Only',
    url: 'https://mohua.gov.in/',
    scope: 'Demonstrates flagging when informal local guidance claims a 2-month MTA cap applies uniformly despite a legacy state Act not adopting that cap.',
    lastVerifiedDate: '2026-11-10',
    dataKind: 'illustrative_edge_case',
    dataStatus: 'conflicting',
    notes: 'Always verify against the enacted State Act on India Code and official State Gazette.',
  },
  {
    id: 'src-expired-circular-example',
    title: 'Temporary Pandemic Rent Circular (Illustrative Expired Rule)',
    authority: 'Illustrative Example — Not a Live Government Record',
    jurisdiction: 'Illustrative Only',
    url: 'https://mohua.gov.in/',
    scope: 'Demonstrates warning users when a temporary advisory circular has expired or been superseded by later rules.',
    lastVerifiedDate: '2025-05-01',
    dataKind: 'illustrative_edge_case',
    dataStatus: 'expired',
    notes: 'Expired advisories must not be relied upon for current deposit refund deadlines.',
  },
]);

export const STATE_PROFILES = Object.freeze([
  {
    id: 'tamil_nadu',
    label: 'Tamil Nadu',
    frameworkType: 'mta_aligned',
    statuteName: 'Tamil Nadu Regulation of Rights and Responsibilities of Landlords and Tenants Act, 2017 (TNRRRLT)',
    authorityRoute: 'Jurisdictional Rent Authority -> Rent Court -> Rent Tribunal',
    mediationRoute: 'DLSA Pre-Litigation Conciliation / Lok Adalat (optional parallel/pre-filing route)',
    depositCapSummary:
      'MTA-aligned state framework; verify exact residential/non-residential cap clause applicable to your agreement date on the official Tamil Nadu Tenancy Act text.',
    mtaCapNote: 'Check enacted Section text before citing 2-month cap — transitional rules differ for pre-Act vs post-Act agreements.',
    capMonthsResidential: null,
    capMonthsCommercial: null,
    registrationNote: 'Written tenancy agreements are required to be registered with the Rent Authority via the Tamil Nadu tenancy portal.',
    feeAndTimelineNote: 'Not verified — check official portal for current filing fees, stamp duty, and Rent Authority response timelines.',
    sourceIds: ['src-tn-tenancy', 'src-indiacode', 'src-nalsa', 'src-mohua-mta'],
    caveat: 'Pre-Act tenancies without a written agreement may follow transitional provisions; confirm applicability before filing.',
  },
  {
    id: 'uttar_pradesh',
    label: 'Uttar Pradesh',
    frameworkType: 'mta_aligned',
    statuteName: 'Uttar Pradesh Regulation of Urban Premises Tenancy Act, 2021',
    authorityRoute: 'District Rent Authority -> Rent Tribunal (verify district notification)',
    mediationRoute: 'DLSA Pre-Litigation Lok Adalat / Mediation Centre',
    depositCapSummary:
      'State statute enacted along Model Tenancy Act principles. Verify whether your property falls under urban municipal limits covered by the Act and any exemptions.',
    mtaCapNote: 'Model Tenancy Act benchmarks 2 months (residential) / 6 months (commercial), but confirm the enacted UP Act text for exact exceptions.',
    capMonthsResidential: 2,
    capMonthsCommercial: 6,
    registrationNote: 'Urban tenancy agreements under the Act require intimation/registration to the Rent Authority.',
    feeAndTimelineNote: 'Not verified — confirm Rent Authority filing fees and statutory timelines with your District office or India Code text.',
    sourceIds: ['src-up-tenancy', 'src-mohua-mta', 'src-indiacode', 'src-nalsa'],
    caveat: 'Applies to covered urban premises; rural or excluded institutional/government premises follow different rules.',
  },
  {
    id: 'andhra_pradesh',
    label: 'Andhra Pradesh',
    frameworkType: 'mta_aligned',
    statuteName: 'Andhra Pradesh Residential and Non-Residential Premises Tenancy Act, 2017',
    authorityRoute: 'Designated Rent Authority -> Rent Court -> Rent Tribunal',
    mediationRoute: 'DLSA Pre-Litigation Conciliation / Lok Adalat',
    depositCapSummary:
      'Aligned with modern tenancy reform principles; confirm exact enacted deposit limit and refund clause in the official Act text on India Code.',
    mtaCapNote: 'Confirm agreement date and municipal coverage before applying statutory deposit benchmarks.',
    capMonthsResidential: null,
    capMonthsCommercial: null,
    registrationNote: 'Written agreement filing with the Rent Authority is mandated for covered tenancies.',
    feeAndTimelineNote: 'Not verified — check official State Gazette or Rent Authority office for current fees and timelines.',
    sourceIds: ['src-indiacode', 'src-mohua-mta', 'src-nalsa'],
    caveat: 'Dedicated state tenancy portal URL is not verified in this build; rely on India Code and local District Collector/Rent Authority notices.',
  },
  {
    id: 'assam',
    label: 'Assam',
    frameworkType: 'mta_aligned',
    statuteName: 'Assam Tenancy Act, 2021',
    authorityRoute: 'District Rent Authority -> Rent Court -> Rent Tribunal',
    mediationRoute: 'DLSA Mediation / Pre-Litigation Lok Adalat',
    depositCapSummary:
      'Enacted along Model Tenancy Act lines; check Section text on India Code for residential vs non-residential security deposit limits and exclusions.',
    mtaCapNote: 'MTA template uses 2 months (residential) / 6 months (commercial); verify enacted state amendments before asserting a cap.',
    capMonthsResidential: null,
    capMonthsCommercial: null,
    registrationNote: 'Check local urban local body / district Rent Authority instructions for agreement intimation.',
    feeAndTimelineNote: 'Not verified — verify current filing fees and hearing timelines from the official district notification.',
    sourceIds: ['src-indiacode', 'src-mohua-mta', 'src-nalsa'],
    caveat: 'Dedicated online Rent Authority portal link is not verified in this build.',
  },
  {
    id: 'maharashtra',
    label: 'Maharashtra',
    frameworkType: 'legacy_rent_or_licence',
    statuteName: 'Maharashtra Rent Control Act, 1999 (including Section 55 Leave & Licence)',
    authorityRoute: 'Competent Authority (registered Leave & Licence matters) or Small Causes / Civil Court for deposit recovery',
    mediationRoute: 'MSLSA / DLSA Pre-Litigation Mediation & Lok Adalat',
    depositCapSummary:
      'No uniform 2-month Model Tenancy Act cap applies automatically to standard market Leave & Licence deposits in Maharashtra. Deposit amount and refund terms depend primarily on the registered written agreement.',
    mtaCapNote: 'Do NOT assume the MoHUA 2-month residential cap overrides a Maharashtra Leave & Licence agreement.',
    capMonthsResidential: null,
    capMonthsCommercial: null,
    registrationNote: 'Under Section 55, Leave & Licence agreements must be in writing and registered (IGR Maharashtra provides e-registration).',
    feeAndTimelineNote: 'Not verified — check IGR Maharashtra for stamp duty/registration fees and competent forum rules.',
    sourceIds: ['src-mh-igr', 'src-mh-slsa', 'src-indiacode', 'src-ecourts'],
    caveat: 'Old protected tenancies vs modern Leave & Licence agreements use different forums; confirm your agreement type.',
  },
  {
    id: 'karnataka',
    label: 'Karnataka',
    frameworkType: 'legacy_rent_or_contract',
    statuteName: 'Karnataka Rent Act, 1999 (and general contract law where exempt)',
    authorityRoute: 'Rent Controller (if within Act threshold/exemptions) OR Competent Civil Court for contractual deposit recovery',
    mediationRoute: 'KSLSA / DLSA Pre-Litigation Mediation & Lok Adalat',
    depositCapSummary:
      'Standard modern residential leases above statutory rent/area thresholds are typically governed by contract terms rather than a 2-month MTA cap.',
    mtaCapNote: 'Confirm whether your premises fall under Karnataka Rent Act, 1999 or the Transfer of Property Act / Contract Act.',
    capMonthsResidential: null,
    capMonthsCommercial: null,
    registrationNote: 'Leases exceeding 11 months generally require registration under the Registration Act, 1908; verify locally.',
    feeAndTimelineNote: 'Not verified — check KSLSA / District Court filing rules for current fees and timelines.',
    sourceIds: ['src-ka-kslsa', 'src-indiacode', 'src-ecourts'],
    caveat: 'State-specific statutory deposit caps commonly cited informally are NOT verified here; check your written lease and current Karnataka legislation.',
  },
  {
    id: 'delhi',
    label: 'NCT of Delhi',
    frameworkType: 'legacy_rent_or_contract',
    statuteName: 'Delhi Rent Control Act, 1958 (and general contract law above statutory threshold)',
    authorityRoute: 'Rent Controller (only for tenancies covered by the Act) OR Civil Court for higher-rent contractual leases',
    mediationRoute: 'DSLSA Pre-Litigation Mediation & Lok Adalat',
    depositCapSummary:
      'Higher-rent residential leases outside the Delhi Rent Control Act threshold are primarily governed by written contract terms; no uniform 2-month MTA cap is verified as enacted across Delhi.',
    mtaCapNote: 'Always check whether your tenancy is covered by the 1958 Act or general civil/contract law.',
    capMonthsResidential: null,
    capMonthsCommercial: null,
    registrationNote: 'Confirm registration requirements based on lease tenure under the Registration Act, 1908.',
    feeAndTimelineNote: 'Not verified — confirm court fees and mediation schedules via DSLSA and eCourts.',
    sourceIds: ['src-dl-dslsa', 'src-indiacode', 'src-ecourts'],
    caveat: 'Private residential deposit disputes cannot be filed on central citizen-service portals meant only for government departments.',
  },
  {
    id: 'west_bengal',
    label: 'West Bengal',
    frameworkType: 'legacy_rent_or_contract',
    statuteName: 'West Bengal Premises Tenancy Act, 1997',
    authorityRoute: 'Rent Controller / Civil Court (verify latest state amendment and threshold)',
    mediationRoute: 'State/District Legal Services Authority Pre-Litigation Lok Adalat',
    depositCapSummary:
      'Legacy state Act reference is overdue for review (>180 days). Do not assume MTA 2-month cap applies; verify current West Bengal law and your written agreement.',
    mtaCapNote: 'Verify whether any state amendments have updated security-deposit provisions since last review.',
    capMonthsResidential: null,
    capMonthsCommercial: null,
    registrationNote: 'Verify registration requirements for your agreement duration and premises category.',
    feeAndTimelineNote: 'Not verified — source reference is flagged stale for re-verification.',
    sourceIds: ['src-wb-stale', 'src-nalsa', 'src-ecourts'],
    caveat: 'Reference last verified 2026-04-12 (>180 days ago) — confirm current rules on India Code before relying on statutory routes.',
  },
  {
    id: 'other_state_ut',
    label: 'Other State / Union Territory (Verify Locally)',
    frameworkType: 'unverified_generic',
    statuteName: 'State/UT-specific Rent Control, Tenancy Act, or General Contract Law',
    authorityRoute: 'Check State Gazette / District Rent Authority / Civil Court',
    mediationRoute: 'State or District Legal Services Authority (SLSA/DLSA) via NALSA directory',
    depositCapSummary:
      'No state-specific profile is loaded for this selection. Rules, caps, and refund timelines differ across every Indian State and UT — verify on India Code.',
    mtaCapNote: 'The central Model Tenancy Act, 2021 is only an advisory template until enacted by your State/UT.',
    capMonthsResidential: null,
    capMonthsCommercial: null,
    registrationNote: 'Verify whether your State/UT requires Rent Authority intimation or Sub-Registrar registration.',
    feeAndTimelineNote: 'Not verified — do not rely on estimates; confirm official fees and deadlines locally.',
    sourceIds: ['src-mohua-mta', 'src-indiacode', 'src-nalsa', 'src-ecourts'],
    caveat: 'Missing state-specific rule profile. Always consult your enacted State Act and local legal aid clinic.',
  },
]);

export const DISPUTE_TYPE_META = Object.freeze({
  deposit_withheld: {
    label: 'Security deposit withheld after moving out',
    plainHint: 'You vacated and returned keys, but the refund has not arrived or no written accounting was given.',
    priorityChecks: ['key_handover_proof', 'move_out_photos', 'deposit_payment_record', 'written_demand'],
  },
  excessive_deduction: {
    label: 'Disputed repair, painting, or wear-and-tear deduction',
    plainHint: 'Amounts deducted for normal ageing, repainting, or damage without dated move-in comparison or invoices.',
    priorityChecks: ['move_in_photos', 'move_out_photos', 'itemized_deduction_sheet', 'repair_invoices'],
  },
  utility_maintenance_hold: {
    label: 'Pending electricity, water, gas, or society dues hold',
    plainHint: 'Deposit is held back pending utility bills or association maintenance reconciliation.',
    priorityChecks: ['final_meter_readings', 'utility_clearance_receipts', 'society_no_dues'],
  },
  notice_period_dispute: {
    label: 'Notice period, lock-in, or early-exit deduction',
    plainHint: 'Disagreement over whether written notice satisfied the agreement clause or whether lock-in applies.',
    priorityChecks: ['signed_agreement', 'written_notice_sent', 'key_handover_proof'],
  },
  receipt_refusal: {
    label: 'Refusal of rent receipts or acknowledgement',
    plainHint: 'Landlord declines to issue receipts for rent paid or written acknowledgement of deposit/handover.',
    priorityChecks: ['deposit_payment_record', 'rent_payment_trail', 'written_demand'],
  },
  essential_services_or_lockout: {
    label: 'Essential supply cut-off or lock-out pressure (Urgent)',
    plainHint: 'Water, electricity, or access restricted during a tenancy or deposit disagreement.',
    priorityChecks: ['timestamped_incident_log', 'signed_agreement', 'written_demand'],
  },
});

export const AGREEMENT_STATUS_META = Object.freeze({
  registered_written: {
    label: 'Registered written tenancy / lease agreement',
    warning: '',
  },
  leave_and_licence: {
    label: 'Registered Leave & Licence agreement',
    warning: 'Check whether your State routes Leave & Licence matters to a Competent Authority or Civil Court.',
  },
  unregistered_written: {
    label: 'Unregistered written agreement (e.g., 11-month)',
    warning: 'Registration gaps can affect admissibility or statutory-forum access in some states; keep all supporting payment and handover records.',
  },
  oral_or_missing: {
    label: 'Oral arrangement or missing signed copy',
    warning: 'Without a signed copy, proving deposit amount, notice rules, and deduction clauses is harder — rely on bank/UPI payment trails, messages, and witness/handover records.',
  },
});

export const DEDUCTION_CATEGORY_META = Object.freeze({
  normal_wear_and_tear: {
    label: 'Normal wear and tear',
    reviewFlag: 'commonly_contested',
    explanation: 'Minor fading, nail holes, scuffed flooring, or ageing from ordinary residential use is commonly distinguished from tenant-caused damage; verify your agreement wording.',
  },
  painting_cleaning: {
    label: 'Repainting or standard deep cleaning',
    reviewFlag: 'check_clause',
    explanation: 'Deductions typically depend on explicit agreement terms and documented move-in condition rather than automatic flat charges.',
  },
  damage_with_proof: {
    label: 'Documented damage (with invoice & photos)',
    reviewFlag: 'verify_reasonableness',
    explanation: 'Even with a bill, compare the claimed cost against move-in condition photos, depreciation, and repair scope.',
  },
  damage_without_proof: {
    label: 'Alleged damage (no invoice / no baseline)',
    reviewFlag: 'commonly_contested',
    explanation: 'Ask for itemized written quotes/receipts and dated move-in comparison evidence before agreeing.',
  },
  unpaid_rent_or_notice: {
    label: 'Unpaid rent or notice-period shortfall',
    reviewFlag: 'check_clause',
    explanation: 'Cross-check exact move-out notice date, bank payment trail, and agreement notice/lock-in clauses.',
  },
  utility_or_society_dues: {
    label: 'Utility bills or society maintenance',
    reviewFlag: 'reconcile_bill',
    explanation: 'Reconcile strictly against actual final meter readings and official billed periods up to handover date.',
  },
  other_unexplained: {
    label: 'Other / unexplained deduction',
    reviewFlag: 'commonly_contested',
    explanation: 'Request a written, line-by-line breakdown tied to a specific tenancy clause or bill.',
  },
});

export const TENANCY_TERM_QUESTIONS = Object.freeze([
  {
    id: 'written_deposit_amount',
    label: 'Does the agreement clearly state the refundable deposit amount and refund timing?',
    riskIfNo: 'Missing refund timelines or amount clauses weaken clarity during negotiation or mediation.',
    clauseHint: 'Security Deposit & Refund clause',
  },
  {
    id: 'deduction_conditions',
    label: 'Are permitted deduction categories listed explicitly (and distinguished from normal wear and tear)?',
    riskIfNo: 'Vague phrases like "deduct as deemed fit" invite disputes over repainting or ordinary ageing.',
    clauseHint: 'Maintenance, Repair & Deductions clause',
  },
  {
    id: 'move_in_inventory',
    label: 'Was a signed move-in condition inventory / fixture list attached?',
    riskIfNo: 'Without baseline photos or a signed checklist, distinguishing pre-existing issues from new damage is difficult.',
    clauseHint: 'Schedule / Fixture Inventory Annexure',
  },
  {
    id: 'notice_lockin_clause',
    label: 'Are the notice period, mode of notice (email/post), and any lock-in clause stated clearly?',
    riskIfNo: 'Disputes often arise when oral notice is rejected or notice-period rent is withheld.',
    clauseHint: 'Termination, Notice & Lock-In clause',
  },
  {
    id: 'registration_done',
    label: 'Was the agreement registered or intimated to the Rent Authority where required by state law?',
    riskIfNo: 'Some states require registration/intimation to access the statutory Rent Authority forum directly.',
    clauseHint: 'Registration / Stamp Duty compliance',
  },
  {
    id: 'utility_handover_rule',
    label: 'Does the agreement state who pays utilities, society maintenance, and how final meter readings are split?',
    riskIfNo: 'Unallocated society or water/power dues are a frequent cause of delayed deposit settlements.',
    clauseHint: 'Utilities & Outgoings clause',
  },
]);

export const EVIDENCE_CHECKLIST = Object.freeze([
  {
    id: 'signed_agreement',
    label: 'Written tenancy / Leave & Licence agreement (note key clause numbers)',
    required: true,
    tip: 'Keep a private copy offline; do not upload scans containing Aadhaar/PAN to this guide.',
  },
  {
    id: 'deposit_payment_record',
    label: 'Deposit & rent payment trail (date, amount, mode — no full bank numbers here)',
    required: true,
    tip: 'Bank/UPI transfer dates and amounts help prove deposit receipt even if the landlord withheld receipts.',
  },
  {
    id: 'move_in_photos',
    label: 'Dated move-in photos/video and fixture inventory',
    required: false,
    tip: 'Establishes baseline wall, appliance, plumbing, and lock conditions before occupancy.',
  },
  {
    id: 'move_out_photos',
    label: 'Dated move-out walk-through photos/video on handover day',
    required: true,
    tip: 'Capture every room, meter dial, and clean handover state right before returning keys.',
  },
  {
    id: 'key_handover_proof',
    label: 'Key handover & vacant-possession acknowledgement (signed note or message)',
    required: true,
    tip: 'Fixes the exact date occupancy ended for rent/notice/utility cut-off calculations.',
  },
  {
    id: 'final_meter_readings',
    label: 'Final electricity, water, and gas meter readings',
    required: false,
    tip: 'Helps calculate exact dues up to the handover date instead of arbitrary estimates.',
  },
  {
    id: 'utility_clearance_receipts',
    label: 'Paid utility bills & society no-dues confirmation (if applicable)',
    required: false,
    tip: 'Directly answers claims of unpaid recurring charges.',
  },
  {
    id: 'itemized_deduction_sheet',
    label: 'Landlord’s itemized deduction statement & repair quotes/invoices',
    required: false,
    tip: 'If withheld verbally, request an itemized written list before negotiating or escalating.',
  },
  {
    id: 'written_notice_sent',
    label: 'Copy of written move-out notice & acknowledgement',
    required: true,
    tip: 'Track delivery date via email/registered post receipt so notice-period calculations are clear.',
  },
  {
    id: 'written_demand',
    label: 'Dated written deposit-refund request / demand notice & landlord reply',
    required: true,
    tip: 'Polite factual records often help in DLSA pre-litigation mediation and Rent Authority proceedings.',
  },
  {
    id: 'timestamped_incident_log',
    label: 'Timestamped log of any lock-out or essential supply cut-off (if urgent)',
    required: false,
    tip: 'Record date, time, what service stopped, and who was contacted — stay factual and calm.',
  },
  {
    id: 'society_no_dues',
    label: 'Housing society / RWA move-out clearance note (if applicable)',
    required: false,
    tip: 'Confirms no pending lift/move-out/parking fines tied to your unit.',
  },
]);

export const FOLLOW_UP_STAGE_META = Object.freeze({
  evidence_gathered: { label: 'Evidence gathered' },
  written_demand_sent: { label: 'Written refund request / demand sent' },
  reply_received: { label: 'Landlord reply received' },
  mediation_dlsa_requested: { label: 'Mediation / DLSA Lok Adalat requested' },
  rent_authority_filed: { label: 'Formal Rent Authority / Court filing submitted' },
  hearing_or_settlement_pending: { label: 'Hearing / settlement date pending' },
  resolved_or_closed: { label: 'Resolved or closed' },
});

export const ESCALATION_LADDER = Object.freeze([
  {
    step: 1,
    title: 'Organize evidence & request itemized accounting in writing',
    summary:
      'Compare move-in/move-out condition records, final meter readings, and your agreement clauses. Ask politely in writing for a line-by-line deduction list backed by bills.',
    note: 'Avoid threats or public accusations. Keep communications factual and dated.',
    sourceId: 'src-mohua-mta',
  },
  {
    step: 2,
    title: 'Send a formal, privacy-safe written demand notice',
    summary:
      'State the deposit paid, handover date, undisputed items, disputed deductions, and a reasonable reply window. Send via a trackable channel (email or registered post) outside this tool.',
    note: 'No fixed nationwide notice-days rule is verified across all states — confirm your lease clause or legal advice.',
    sourceId: 'src-indiacode',
  },
  {
    step: 3,
    title: 'Pre-litigation mediation / DLSA Lok Adalat',
    summary:
      'Before spending on full litigation, check whether your District Legal Services Authority (DLSA) offers pre-litigation conciliation, mediation, or Lok Adalat referral — often faster and lower-cost.',
    note: 'Eligibility for free legal representation depends on statutory categories and state income ceilings.',
    sourceId: 'src-nalsa',
  },
  {
    step: 4,
    title: 'Statutory Rent Authority / Rent Controller / Competent Forum',
    summary:
      'If your state has an active Tenancy Act or Rent Control Act covering your tenancy, approach the designated Rent Authority, Rent Controller, or Competent Authority. Otherwise, civil recovery may apply.',
    note: 'Do NOT assume one state’s forum applies in another. Fees and limitation periods: Not verified — check official portal/registry.',
    sourceId: 'src-ecourts',
  },
  {
    step: 5,
    title: 'Independent legal consultation before appeal or execution',
    summary:
      'If orders are ignored, appealed, or involve lock-outs / large sums, consult a qualified advocate or your local DLSA legal-aid panel with your compiled evidence timeline.',
    note: 'Civic Help Setu never guarantees legal outcomes or acts as your representative.',
    sourceId: 'src-nalsa',
  },
]);

export function getSourceById(sourceId) {
  return OFFICIAL_SOURCES.find((src) => src.id === sourceId) || null;
}

export function getStateProfileById(stateId) {
  return (
    STATE_PROFILES.find((state) => state.id === stateId) ||
    STATE_PROFILES.find((state) => state.id === 'other_state_ut')
  );
}
