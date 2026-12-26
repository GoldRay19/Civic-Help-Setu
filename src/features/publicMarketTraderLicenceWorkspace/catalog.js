/**
 * @file catalog.js
 * @description Versioned local authority rulesets, official public market trader licence
 * fee schedules across licence categories and effective periods, missing-page and
 * conflicting-circular registries, fee-component distinctions, verified official
 * grievance/appeal channels, and clearly labelled illustrative scenarios (#5509).
 *
 * RELIABILITY & NON-ASSESSMENT POLICY:
 * - Estimated comparisons are NEVER treated as official assessments.
 * - Local authority rules and fee schedules remain strictly separate and versioned.
 * - Missing schedule pages and conflicting circulars are flagged explicitly without fabrication.
 * - Official portal links use verified HTTPS `.gov.in` / `.nic.in` government URLs.
 */

export const WORKSPACE_REFERENCE_DATE = '2026-12-26';

export const NON_OFFICIAL_ASSESSMENT_NOTICE =
  'Comparison & Evidence Preparation Notice: Estimated fee comparisons, pro-rata mid-year splits, and discrepancy flags generated in this workspace are for understanding and objection preparation ONLY. They are NEVER an official municipal assessment, demand order, or legal ruling. Confirm final liability on a signed demand notice or published gazette/circular from your local market authority.';

export const PRIVACY_GUIDANCE_NOTICE =
  'Privacy safeguard: Never submit raw Aadhaar, PAN, GSTIN, TAN, TIN, bank account numbers, IFSC codes, UPI handles, or personal phone/email identifiers in shared packs. Exports automatically redact personal, bank, and tax identifiers.';

export const LICENCE_CATEGORIES = Object.freeze([
  {
    id: 'retail_covered_stall',
    code: 'CAT-A',
    label: 'Covered Market Retail Stall (Dry Goods / Provisions)',
    typicalScope: 'Non-perishable groceries, textiles, hardware, stationery inside municipal sheds.',
  },
  {
    id: 'perishable_produce_stall',
    code: 'CAT-B',
    label: 'Perishable Produce / Fruit & Vegetable Bay',
    typicalScope: 'Daily agricultural produce, flowers, unpackaged greens in designated market bays.',
  },
  {
    id: 'refrigerated_food_meat_stall',
    code: 'CAT-C',
    label: 'Cold-Chain / Dairy / Meat & Fish Licensed Stall',
    typicalScope: 'Temperature-controlled food, dairy, poultry, fish, or meat booths requiring sanitation clearance.',
  },
  {
    id: 'wholesale_mandi_bay',
    code: 'CAT-D',
    label: 'Semi-Wholesale / Bulk Auction Bay',
    typicalScope: 'Bulk sack/crate storage and wholesale auction platforms with higher floor-area loading.',
  },
  {
    id: 'weekly_haat_seasonal_permit',
    code: 'CAT-E',
    label: 'Weekly Haat / Seasonal Platform Trader Permit',
    typicalScope: 'Designated weekly market days or seasonal festive platforms without permanent structure.',
  },
]);

export const FEE_COMPONENT_EXPLANATIONS = Object.freeze([
  {
    id: 'licence_renewal',
    title: 'Licence Renewal Fee',
    badge: 'Recurring Base Fee',
    meaning:
      'The periodic statutory fee published in the official fee schedule to extend an existing, unchanged market trader licence for the next valid billing period (annual or quarterly).',
    whenItApplies:
      'Applies when the trader continues the same trade category, same stall/bay class, and files within the permitted renewal window.',
    commonDispute:
      'Authorities occasionally apply a newly revised mid-year rate to the whole prior period or charge a fresh-grant fee instead of the lower renewal slab.',
    evidenceNeeded:
      'Prior valid licence certificate, published schedule for the effective date, and dated renewal application acknowledgement.',
  },
  {
    id: 'category_change',
    title: 'Category / Scope Change Fee',
    badge: 'Reclassification Differential',
    meaning:
      'A one-time processing charge and/or category-slab differential payable only when a trader officially changes commodity class (e.g., dry goods to cold-chain food) or stall area band.',
    whenItApplies:
      'Applies from the effective approval date of a verified category amendment or approved stall expansion — not retroactively without a specific written order.',
    commonDispute:
      'A routine renewal notice mistakenly reclassifies a produce bay into a higher cold-chain or wholesale slab, or bills a full new-category fee on top of full renewal.',
    evidenceNeeded:
      'Original trade licence category entry, inspection memo / market superintendent verification, and written objection requesting category restoration.',
  },
  {
    id: 'penalty',
    title: 'Late Renewal Penalty / Surcharge',
    badge: 'Time-Bound Surcharge',
    meaning:
      'An additional statutory penalty, compounding percentage, or flat surcharge charged strictly when renewal payment occurs after the published due date and grace period.',
    whenItApplies:
      'Calculated only on overdue days/months after the official grace period ends, using the penalty rate effective for that overdue window.',
    commonDispute:
      'Penalty imposed despite timely filing (portal outage or delayed demand generation), penalty computed on disputed category/arrears, or higher revised penalty rate applied before its effective date.',
    evidenceNeeded:
      'Published grace-period circular, dated filing/portal error screenshots, earlier payment challans, and conflicting circular references.',
  },
  {
    id: 'arrears',
    title: 'Prior-Period Arrears',
    badge: 'Historical Unpaid Balance',
    meaning:
      'Verified unpaid principal balance carried forward from earlier completed billing years — including remaining balances after partial payments.',
    whenItApplies:
      'Valid only where an official prior-period demand remained unpaid or partially paid and has not already been settled by a valid receipt.',
    commonDispute:
      'Uncredited partial payments omitted from the municipal ledger, settled prior years re-billed due to ledger migration, or unnotified retrospective revisions billed as "arrears".',
    evidenceNeeded:
      'Prior years’ paid receipts/challans, bank/treasury acknowledgement numbers (redacted in exports), and period-wise ledger statement request.',
  },
]);

export const DOCUMENT_TYPES = Object.freeze([
  { id: 'renewal_notice', label: 'Renewal / Demand Notice' },
  { id: 'prior_licence', label: 'Prior Market Trader Licence / Permit' },
  { id: 'fee_schedule_extract', label: 'Published Fee Schedule / Gazette Extract' },
  { id: 'conflicting_circular', label: 'Circular / Corrigendum / Office Order' },
  { id: 'payment_receipt', label: 'Fee / Partial Payment Receipt or Challan' },
  { id: 'objection_letter', label: 'Written Fee / Category Objection Letter' },
  { id: 'authority_reply', label: 'Authority Acknowledgement / Hearing / Reply' },
  { id: 'inspection_memo', label: 'Stall Inspection / Category Verification Memo' },
]);

export const CORRESPONDENCE_TYPES = Object.freeze([
  { id: 'objection_filed', label: 'Objection Submitted' },
  { id: 'acknowledgement', label: 'Receipt / Diary Acknowledgement' },
  { id: 'clarification_request', label: 'Missing Schedule / Ledger Clarification Request' },
  { id: 'hearing_notice', label: 'Hearing / Personal Appearance Notice' },
  { id: 'authority_reply', label: 'Authority Written Reply' },
  { id: 'appeal_submitted', label: 'Appellate / Higher Authority Escalation' },
]);

export const LOCAL_AUTHORITIES = Object.freeze([
  {
    id: 'mcd_markets',
    name: 'Municipal Corporation of Delhi (MCD) — Licensing & Markets',
    city: 'New Delhi',
    state: 'Delhi',
    rulesetVersion: 'MCD-MKT-2025.2',
    priorRulesetVersion: 'MCD-MKT-2024.1',
    rulesetEffectiveFrom: '2025-10-01',
    billingCycle: 'Annual financial year (1 April – 31 March)',
    gracePeriodDays: 30,
    lateFeeRule: {
      model: 'monthly_percent',
      ratePercentPerMonth: 1.5,
      maxCapPercent: 25,
      summary: '1.5% per completed overdue month on unpaid base renewal after 30-day grace period (capped at 25% under main order).',
    },
    partialPaymentAllocationRule:
      'MCD Market Accounts Circular requires verified partial payments to be credited chronologically against earliest admitted arrears first, then base renewal.',
    officialPortalUrl: 'https://mcdonline.nic.in/',
    lastVerified: '2026-11-18',
    ruleIsolationNote:
      'MCD Delhi ruleset applies strictly to MCD municipal markets and kiosks; do not mix with NDMC, BMC, BBMP, or LMC rules.',
  },
  {
    id: 'bmc_markets',
    name: 'Brihanmumbai Municipal Corporation (BMC) — Licence & Market Dept',
    city: 'Mumbai',
    state: 'Maharashtra',
    rulesetVersion: 'BMC-LIC-2025.1',
    priorRulesetVersion: 'BMC-LIC-2024.2',
    rulesetEffectiveFrom: '2025-04-01',
    billingCycle: 'Annual municipal year (1 April – 31 March)',
    gracePeriodDays: 30,
    lateFeeRule: {
      model: 'slab_percent',
      ratePercentPerMonth: 2.0,
      maxCapPercent: 30,
      summary: '2% simple surcharge per overdue month after 30-day grace period; category change requires Market Inspector endorsement.',
    },
    partialPaymentAllocationRule:
      'BMC receipt adjustments require matching ward challan ID; unallocated part-payments remain in suspense until reconciled by the Assistant Commissioner (Markets).',
    officialPortalUrl: 'https://portal.mcgm.gov.in/',
    lastVerified: '2026-11-12',
    ruleIsolationNote:
      'BMC Maharashtra ruleset is versioned independently under Mumbai Municipal Corporation Act market bye-laws.',
  },
  {
    id: 'bbmp_markets',
    name: 'Bruhat Bengaluru Mahanagara Palike (BBMP) — Markets & Trade Cell',
    city: 'Bengaluru',
    state: 'Karnataka',
    rulesetVersion: 'BBMP-TRD-2025.3',
    priorRulesetVersion: 'BBMP-TRD-2024.1',
    rulesetEffectiveFrom: '2025-07-01',
    billingCycle: 'Annual with quarterly option for municipal market bays',
    gracePeriodDays: 45,
    lateFeeRule: {
      model: 'flat_plus_monthly',
      flatFeeInr: 150,
      ratePercentPerMonth: 1.5,
      maxCapPercent: 20,
      summary: 'INR 150 administrative late filing fee plus 1.5%/month after 45-day grace window (subject to conflicting zone addendum check).',
    },
    partialPaymentAllocationRule:
      'BBMP allocates part-payments to principal renewal unless an explicit arrears demand order specifies prior-year adjustment.',
    officialPortalUrl: 'https://bbmp.gov.in/',
    lastVerified: '2026-11-05',
    ruleIsolationNote:
      'BBMP Karnataka ruleset is separate from other Karnataka ULBs and municipal corporations.',
  },
  {
    id: 'lmc_markets',
    name: 'Lucknow Municipal Corporation (LMC) — Bazaar & Tahbazari Cell',
    city: 'Lucknow',
    state: 'Uttar Pradesh',
    rulesetVersion: 'LMC-BZR-2025.1',
    priorRulesetVersion: 'LMC-BZR-2024.1',
    rulesetEffectiveFrom: '2025-04-01',
    billingCycle: 'Annual / half-yearly municipal bazaar cycle',
    gracePeriodDays: 15,
    lateFeeRule: {
      model: 'monthly_percent',
      ratePercentPerMonth: 1.0,
      maxCapPercent: 18,
      summary: '1% per month simple penalty after 15-day grace window; daily/weekly haat permits incur flat per-cycle fee only.',
    },
    partialPaymentAllocationRule:
      'LMC bazaar bye-laws require part-payments paid via e-NagarSewa or treasury challan to reduce principal arrears from the receipt date.',
    officialPortalUrl: 'https://lmc.up.nic.in/',
    lastVerified: '2026-10-28',
    ruleIsolationNote:
      'LMC UP ruleset is versioned independently under UP Municipal Corporation bazaar bye-laws.',
  },
]);

/**
 * Versioned official fee schedules across local authorities, licence categories, and effective periods.
 * Note: `scheduleCompleteness` and `missingPages` record incomplete published extracts explicitly.
 */
export const FEE_SCHEDULES = Object.freeze([
  // --- MCD Delhi (includes historical 2024-25, H1 2025-26, mid-year revised H2 2025-26, and 2026-27) ---
  {
    id: 'mcd-2024-fy',
    authorityId: 'mcd_markets',
    scheduleVersion: 'MCD-2024-V1',
    circularRef: 'MCD/MKT/LIC/2024/018',
    effectiveFrom: '2024-04-01',
    effectiveTo: '2025-03-31',
    isMidYearRevision: false,
    supersedesScheduleId: null,
    supersededById: 'mcd-2025-h1',
    scheduleCompleteness: 'complete',
    totalDeclaredPages: 6,
    availablePages: [1, 2, 3, 4, 5, 6],
    missingPages: [],
    publishedDate: '2024-03-20',
    verifiedDate: '2026-11-18',
    sourceTitle: 'MCD Municipal Market Stall & Trade Licence Fee Schedule 2024–25',
    sourceUrl: 'https://mcdonline.nic.in/',
    ratesByCategory: {
      retail_covered_stall: { annualRenewalInr: 2400, categoryChangeInr: 600, maxLateRateMonthlyPct: 1.5 },
      perishable_produce_stall: { annualRenewalInr: 1500, categoryChangeInr: 400, maxLateRateMonthlyPct: 1.5 },
      refrigerated_food_meat_stall: { annualRenewalInr: 4200, categoryChangeInr: 900, maxLateRateMonthlyPct: 1.5 },
      wholesale_mandi_bay: { annualRenewalInr: 6500, categoryChangeInr: 1200, maxLateRateMonthlyPct: 1.5 },
      weekly_haat_seasonal_permit: { annualRenewalInr: 900, categoryChangeInr: 250, maxLateRateMonthlyPct: 1.0 },
    },
  },
  {
    id: 'mcd-2025-h1',
    authorityId: 'mcd_markets',
    scheduleVersion: 'MCD-2025-V1 (Pre-Revision H1)',
    circularRef: 'MCD/MKT/LIC/2025/004',
    effectiveFrom: '2025-04-01',
    effectiveTo: '2025-09-30',
    isMidYearRevision: false,
    supersedesScheduleId: 'mcd-2024-fy',
    supersededById: 'mcd-2025-h2-rev',
    scheduleCompleteness: 'complete',
    totalDeclaredPages: 6,
    availablePages: [1, 2, 3, 4, 5, 6],
    missingPages: [],
    publishedDate: '2025-03-25',
    verifiedDate: '2026-11-18',
    sourceTitle: 'MCD Market Licence Tariff Circular (April–September 2025)',
    sourceUrl: 'https://mcdonline.nic.in/',
    ratesByCategory: {
      retail_covered_stall: { annualRenewalInr: 2600, categoryChangeInr: 650, maxLateRateMonthlyPct: 1.5 },
      perishable_produce_stall: { annualRenewalInr: 1650, categoryChangeInr: 450, maxLateRateMonthlyPct: 1.5 },
      refrigerated_food_meat_stall: { annualRenewalInr: 4600, categoryChangeInr: 1000, maxLateRateMonthlyPct: 1.5 },
      wholesale_mandi_bay: { annualRenewalInr: 7200, categoryChangeInr: 1400, maxLateRateMonthlyPct: 1.5 },
      weekly_haat_seasonal_permit: { annualRenewalInr: 1000, categoryChangeInr: 300, maxLateRateMonthlyPct: 1.0 },
    },
  },
  {
    id: 'mcd-2025-h2-rev',
    authorityId: 'mcd_markets',
    scheduleVersion: 'MCD-2025-REV2 (Mid-Year Revised)',
    circularRef: 'MCD/MKT/LIC/2025/071-REV',
    effectiveFrom: '2025-10-01',
    effectiveTo: '2026-03-31',
    isMidYearRevision: true,
    supersedesScheduleId: 'mcd-2025-h1',
    supersededById: 'mcd-2026-fy',
    scheduleCompleteness: 'complete',
    totalDeclaredPages: 7,
    availablePages: [1, 2, 3, 4, 5, 6, 7],
    missingPages: [],
    publishedDate: '2025-09-22',
    verifiedDate: '2026-11-18',
    sourceTitle: 'MCD Mid-Year Revised Market Trader Licence Fee Schedule (Oct 2025 – Mar 2026)',
    sourceUrl: 'https://mcdonline.nic.in/',
    ratesByCategory: {
      retail_covered_stall: { annualRenewalInr: 3200, categoryChangeInr: 800, maxLateRateMonthlyPct: 1.5 },
      perishable_produce_stall: { annualRenewalInr: 1950, categoryChangeInr: 500, maxLateRateMonthlyPct: 1.5 },
      refrigerated_food_meat_stall: { annualRenewalInr: 5400, categoryChangeInr: 1150, maxLateRateMonthlyPct: 1.5 },
      wholesale_mandi_bay: { annualRenewalInr: 8400, categoryChangeInr: 1600, maxLateRateMonthlyPct: 1.5 },
      weekly_haat_seasonal_permit: { annualRenewalInr: 1200, categoryChangeInr: 350, maxLateRateMonthlyPct: 1.0 },
    },
  },
  {
    id: 'mcd-2026-fy',
    authorityId: 'mcd_markets',
    scheduleVersion: 'MCD-2026-V1',
    circularRef: 'MCD/MKT/LIC/2026/011',
    effectiveFrom: '2026-04-01',
    effectiveTo: '2027-03-31',
    isMidYearRevision: false,
    supersedesScheduleId: 'mcd-2025-h2-rev',
    supersededById: null,
    scheduleCompleteness: 'complete',
    totalDeclaredPages: 7,
    availablePages: [1, 2, 3, 4, 5, 6, 7],
    missingPages: [],
    publishedDate: '2026-03-27',
    verifiedDate: '2026-11-18',
    sourceTitle: 'MCD Market Trader Licence Fee Schedule 2026–27',
    sourceUrl: 'https://mcdonline.nic.in/',
    ratesByCategory: {
      retail_covered_stall: { annualRenewalInr: 3350, categoryChangeInr: 800, maxLateRateMonthlyPct: 1.5 },
      perishable_produce_stall: { annualRenewalInr: 2050, categoryChangeInr: 500, maxLateRateMonthlyPct: 1.5 },
      refrigerated_food_meat_stall: { annualRenewalInr: 5600, categoryChangeInr: 1200, maxLateRateMonthlyPct: 1.5 },
      wholesale_mandi_bay: { annualRenewalInr: 8800, categoryChangeInr: 1600, maxLateRateMonthlyPct: 1.5 },
      weekly_haat_seasonal_permit: { annualRenewalInr: 1250, categoryChangeInr: 350, maxLateRateMonthlyPct: 1.0 },
    },
  },

  // --- BMC Mumbai (includes partial schedule with explicit missing pages) ---
  {
    id: 'bmc-2024-fy',
    authorityId: 'bmc_markets',
    scheduleVersion: 'BMC-2024-V1',
    circularRef: 'BMC/MKT/2024/112',
    effectiveFrom: '2024-04-01',
    effectiveTo: '2025-03-31',
    isMidYearRevision: false,
    supersedesScheduleId: null,
    supersededById: 'bmc-2025-fy',
    scheduleCompleteness: 'complete',
    totalDeclaredPages: 8,
    availablePages: [1, 2, 3, 4, 5, 6, 7, 8],
    missingPages: [],
    publishedDate: '2024-03-28',
    verifiedDate: '2026-11-12',
    sourceTitle: 'BMC Municipal Market Stall Licence Renewal Schedule 2024–25',
    sourceUrl: 'https://portal.mcgm.gov.in/',
    ratesByCategory: {
      retail_covered_stall: { annualRenewalInr: 2900, categoryChangeInr: 750, maxLateRateMonthlyPct: 2.0 },
      perishable_produce_stall: { annualRenewalInr: 1800, categoryChangeInr: 500, maxLateRateMonthlyPct: 2.0 },
      refrigerated_food_meat_stall: { annualRenewalInr: 5100, categoryChangeInr: 1200, maxLateRateMonthlyPct: 2.0 },
      wholesale_mandi_bay: { annualRenewalInr: 8200, categoryChangeInr: 1800, maxLateRateMonthlyPct: 2.0 },
      weekly_haat_seasonal_permit: { annualRenewalInr: 1100, categoryChangeInr: 300, maxLateRateMonthlyPct: 1.5 },
    },
  },
  {
    id: 'bmc-2025-fy',
    authorityId: 'bmc_markets',
    scheduleVersion: 'BMC-2025-V2 (Partial Public Extract)',
    circularRef: 'BMC/MKT/2025/049',
    effectiveFrom: '2025-04-01',
    effectiveTo: '2027-03-31',
    isMidYearRevision: false,
    supersedesScheduleId: 'bmc-2024-fy',
    supersededById: null,
    scheduleCompleteness: 'partial',
    totalDeclaredPages: 8,
    availablePages: [1, 2, 3, 5, 6, 8],
    missingPages: [
      'Page 4 (Annex B: Cold-chain / meat stall refrigeration & waste-disposal sub-slabs)',
      'Page 7 (Late-renewal compounding ceiling & ward exemption notes)',
    ],
    publishedDate: '2025-03-30',
    verifiedDate: '2026-11-12',
    sourceTitle: 'BMC Revised Market Licence Schedule 2025–27 (Published Extract — Pages 4 & 7 Missing)',
    sourceUrl: 'https://portal.mcgm.gov.in/',
    ratesByCategory: {
      retail_covered_stall: { annualRenewalInr: 3400, categoryChangeInr: 900, maxLateRateMonthlyPct: 2.0 },
      perishable_produce_stall: { annualRenewalInr: 2100, categoryChangeInr: 600, maxLateRateMonthlyPct: 2.0 },
      refrigerated_food_meat_stall: { annualRenewalInr: null, categoryChangeInr: null, maxLateRateMonthlyPct: null, missingPageRef: 'Page 4 (Annex B missing)' },
      wholesale_mandi_bay: { annualRenewalInr: 9400, categoryChangeInr: 2000, maxLateRateMonthlyPct: 2.0 },
      weekly_haat_seasonal_permit: { annualRenewalInr: 1300, categoryChangeInr: 350, maxLateRateMonthlyPct: 1.5 },
    },
  },

  // --- BBMP Bengaluru (includes mid-year revision + conflicting circular) ---
  {
    id: 'bbmp-2024-fy',
    authorityId: 'bbmp_markets',
    scheduleVersion: 'BBMP-2024-V1',
    circularRef: 'BBMP/MKT/2024/19',
    effectiveFrom: '2024-04-01',
    effectiveTo: '2025-06-30',
    isMidYearRevision: false,
    supersedesScheduleId: null,
    supersededById: 'bbmp-2025-midyear',
    scheduleCompleteness: 'complete',
    totalDeclaredPages: 5,
    availablePages: [1, 2, 3, 4, 5],
    missingPages: [],
    publishedDate: '2024-03-22',
    verifiedDate: '2026-11-05',
    sourceTitle: 'BBMP Municipal Market Stall Fee Schedule 2024–Q1 2025',
    sourceUrl: 'https://bbmp.gov.in/',
    ratesByCategory: {
      retail_covered_stall: { annualRenewalInr: 2200, categoryChangeInr: 500, maxLateRateMonthlyPct: 1.5 },
      perishable_produce_stall: { annualRenewalInr: 1400, categoryChangeInr: 350, maxLateRateMonthlyPct: 1.5 },
      refrigerated_food_meat_stall: { annualRenewalInr: 3900, categoryChangeInr: 850, maxLateRateMonthlyPct: 1.5 },
      wholesale_mandi_bay: { annualRenewalInr: 6000, categoryChangeInr: 1200, maxLateRateMonthlyPct: 1.5 },
      weekly_haat_seasonal_permit: { annualRenewalInr: 850, categoryChangeInr: 200, maxLateRateMonthlyPct: 1.0 },
    },
  },
  {
    id: 'bbmp-2025-midyear',
    authorityId: 'bbmp_markets',
    scheduleVersion: 'BBMP-2025-REV3 (Mid-Year Revision)',
    circularRef: 'BBMP/MKT/2025/44',
    effectiveFrom: '2025-07-01',
    effectiveTo: '2027-03-31',
    isMidYearRevision: true,
    supersedesScheduleId: 'bbmp-2024-fy',
    supersededById: null,
    scheduleCompleteness: 'complete',
    totalDeclaredPages: 5,
    availablePages: [1, 2, 3, 4, 5],
    missingPages: [],
    publishedDate: '2025-06-24',
    verifiedDate: '2026-11-05',
    sourceTitle: 'BBMP Revised Market Stall Licence Fee Schedule (from 1 July 2025)',
    sourceUrl: 'https://bbmp.gov.in/',
    ratesByCategory: {
      retail_covered_stall: { annualRenewalInr: 2800, categoryChangeInr: 650, maxLateRateMonthlyPct: 1.5 },
      perishable_produce_stall: { annualRenewalInr: 1750, categoryChangeInr: 450, maxLateRateMonthlyPct: 1.5 },
      refrigerated_food_meat_stall: { annualRenewalInr: 4700, categoryChangeInr: 1000, maxLateRateMonthlyPct: 1.5 },
      wholesale_mandi_bay: { annualRenewalInr: 7200, categoryChangeInr: 1400, maxLateRateMonthlyPct: 1.5 },
      weekly_haat_seasonal_permit: { annualRenewalInr: 1050, categoryChangeInr: 250, maxLateRateMonthlyPct: 1.0 },
    },
  },

  // --- LMC Lucknow ---
  {
    id: 'lmc-2024-fy',
    authorityId: 'lmc_markets',
    scheduleVersion: 'LMC-2024-V1',
    circularRef: 'LMC/BZR/2024/09',
    effectiveFrom: '2024-04-01',
    effectiveTo: '2025-03-31',
    isMidYearRevision: false,
    supersedesScheduleId: null,
    supersededById: 'lmc-2025-fy',
    scheduleCompleteness: 'complete',
    totalDeclaredPages: 4,
    availablePages: [1, 2, 3, 4],
    missingPages: [],
    publishedDate: '2024-03-29',
    verifiedDate: '2026-10-28',
    sourceTitle: 'LMC Bazaar & Market Stall Licence Schedule 2024–25',
    sourceUrl: 'https://lmc.up.nic.in/',
    ratesByCategory: {
      retail_covered_stall: { annualRenewalInr: 1800, categoryChangeInr: 400, maxLateRateMonthlyPct: 1.0 },
      perishable_produce_stall: { annualRenewalInr: 1100, categoryChangeInr: 250, maxLateRateMonthlyPct: 1.0 },
      refrigerated_food_meat_stall: { annualRenewalInr: 3100, categoryChangeInr: 700, maxLateRateMonthlyPct: 1.0 },
      wholesale_mandi_bay: { annualRenewalInr: 4800, categoryChangeInr: 950, maxLateRateMonthlyPct: 1.0 },
      weekly_haat_seasonal_permit: { annualRenewalInr: 650, categoryChangeInr: 150, maxLateRateMonthlyPct: 1.0 },
    },
  },
  {
    id: 'lmc-2025-fy',
    authorityId: 'lmc_markets',
    scheduleVersion: 'LMC-2025-V1',
    circularRef: 'LMC/BZR/2025/21',
    effectiveFrom: '2025-04-01',
    effectiveTo: '2027-03-31',
    isMidYearRevision: false,
    supersedesScheduleId: 'lmc-2024-fy',
    supersededById: null,
    scheduleCompleteness: 'complete',
    totalDeclaredPages: 4,
    availablePages: [1, 2, 3, 4],
    missingPages: [],
    publishedDate: '2025-03-26',
    verifiedDate: '2026-10-28',
    sourceTitle: 'LMC Bazaar & Market Stall Licence Fee Schedule 2025–27',
    sourceUrl: 'https://lmc.up.nic.in/',
    ratesByCategory: {
      retail_covered_stall: { annualRenewalInr: 2150, categoryChangeInr: 500, maxLateRateMonthlyPct: 1.0 },
      perishable_produce_stall: { annualRenewalInr: 1300, categoryChangeInr: 300, maxLateRateMonthlyPct: 1.0 },
      refrigerated_food_meat_stall: { annualRenewalInr: 3600, categoryChangeInr: 800, maxLateRateMonthlyPct: 1.0 },
      wholesale_mandi_bay: { annualRenewalInr: 5600, categoryChangeInr: 1100, maxLateRateMonthlyPct: 1.0 },
      weekly_haat_seasonal_permit: { annualRenewalInr: 750, categoryChangeInr: 200, maxLateRateMonthlyPct: 1.0 },
    },
  },
]);

/**
 * Known conflicting circulars surfaced side-by-side without silently picking a winner.
 */
export const CONFLICTING_CIRCULARS = Object.freeze([
  {
    id: 'conflict-mcd-2025-zone-surcharge',
    authorityId: 'mcd_markets',
    affectedCategories: ['retail_covered_stall', 'wholesale_mandi_bay'],
    effectiveWindow: '2025-10-01 to 2026-03-31',
    circularA: {
      ref: 'MCD/MKT/LIC/2025/071-REV',
      title: 'Central Licensing Mid-Year Revised Fee Schedule',
      statedRule: 'Retail Covered Stall annual renewal INR 3,200; pro-rata adjustment applies only to new or post-Oct renewals.',
      sourceUrl: 'https://mcdonline.nic.in/',
    },
    circularB: {
      ref: 'MCD/ZONE-SP/2025/MKT-119',
      title: 'Zone Market Office Supplementary Demand Memo',
      statedRule: 'Applies full-year revised rate INR 3,200 retroactively to April 2025 renewals and adds an unscheduled INR 450 maintenance surcharge.',
      sourceUrl: 'https://mcdonline.nic.in/',
    },
    conflictSummary:
      'Central circular and zone-level memo disagree on whether the October 2025 revision applies prospectively (pro-rata) or retroactively to the whole 2025–26 year.',
    verificationGuidance:
      'Attach both circular references in your objection and request written confirmation from the Deputy Commissioner (Licensing).',
  },
  {
    id: 'conflict-bbmp-2025-late-penalty',
    authorityId: 'bbmp_markets',
    affectedCategories: ['retail_covered_stall', 'perishable_produce_stall', 'refrigerated_food_meat_stall'],
    effectiveWindow: '2025-07-01 to 2026-06-30',
    circularA: {
      ref: 'BBMP/MKT/2025/44',
      title: 'BBMP Central Markets Notification',
      statedRule: 'Grace period 45 days; late penalty 1.5%/month simple interest after INR 150 filing fee.',
      sourceUrl: 'https://bbmp.gov.in/',
    },
    circularB: {
      ref: 'BBMP/ZREV/2025/89',
      title: 'Zonal Revenue Trade Cell Addendum',
      statedRule: 'Grace period 15 days; late penalty 3.0%/month compounded from expiry date.',
      sourceUrl: 'https://bbmp.gov.in/',
    },
    conflictSummary:
      'Published Central Markets circular and Zonal Revenue addendum conflict on grace window (45 vs 15 days) and late penalty rate (1.5% simple vs 3.0% compounded).',
    verificationGuidance:
      'Cite both circulars when objecting to late-renewal penalty calculations and escalate through BBMP Markets Cell / iPGRS Karnataka.',
  },
]);

/**
 * Verified official grievance and appeal channels per local authority.
 * Only verified HTTPS government channels are listed as clickable official links.
 */
export const VERIFIED_GRIEVANCE_APPEAL_CHANNELS = Object.freeze([
  {
    id: 'mcd-licensing-desk',
    authorityId: 'mcd_markets',
    channelRole: 'Primary Objection & Assessment Desk',
    officeName: 'MCD Licensing & Market Department — Zonal Assessment Objection Counter',
    portalUrl: 'https://mcdonline.nic.in/',
    appealLevel: 'First-Level Objection (Market Superintendent / Assistant Commissioner)',
    verified: true,
    lastVerified: '2026-11-18',
    submissionGuidance:
      'File written objection citing renewal notice number, circular version, and redacted challan copies; obtain stamped diary number.',
  },
  {
    id: 'mcd-delhi-pgms',
    authorityId: 'mcd_markets',
    channelRole: 'Official State Grievance & Appellate Portal',
    officeName: 'Delhi Public Grievance Monitoring System (PGMS) — MCD Appellate Escalation',
    portalUrl: 'https://pgms.delhi.gov.in/',
    appealLevel: 'Appellate / Escalation Channel (if unanswered beyond local notice timeline)',
    verified: true,
    lastVerified: '2026-11-18',
    submissionGuidance:
      'Escalate unresolved objections with prior diary reference, schedule version citations, and redacted receipt index.',
  },
  {
    id: 'bmc-market-desk',
    authorityId: 'bmc_markets',
    channelRole: 'Primary Objection & Assessment Desk',
    officeName: 'BMC Market Department — Assistant Commissioner (Markets) Objection Cell',
    portalUrl: 'https://portal.mcgm.gov.in/',
    appealLevel: 'First-Level Objection & Missing-Schedule Clarification Desk',
    verified: true,
    lastVerified: '2026-11-12',
    submissionGuidance:
      'Request complete certified pages of any partial schedule circular and submit category verification proof.',
  },
  {
    id: 'bmc-aaple-sarkar',
    authorityId: 'bmc_markets',
    channelRole: 'Official State Grievance & Appeal Portal',
    officeName: 'Aaple Sarkar Grievance Redressal Portal (Maharashtra)',
    portalUrl: 'https://grievances.maharashtra.gov.in/',
    appealLevel: 'Appellate Escalation / Supervisory Review',
    verified: true,
    lastVerified: '2026-11-12',
    submissionGuidance:
      'Attach ward objection acknowledgement and cite BMC circular reference without uploading unredacted personal/bank records.',
  },
  {
    id: 'bbmp-markets-desk',
    authorityId: 'bbmp_markets',
    channelRole: 'Primary Objection & Assessment Desk',
    officeName: 'BBMP Markets & Trade Licensing — Joint Commissioner (Markets) Desk',
    portalUrl: 'https://bbmp.gov.in/',
    appealLevel: 'First-Level Fee & Penalty Objection Desk',
    verified: true,
    lastVerified: '2026-11-05',
    submissionGuidance:
      'Reference conflicting central vs zonal circulars explicitly when seeking late-penalty recalculation.',
  },
  {
    id: 'bbmp-ipgrs',
    authorityId: 'bbmp_markets',
    channelRole: 'Official State Grievance & Appeal Portal',
    officeName: 'Karnataka Integrated Public Grievance Redressal System (iPGRS Janaspandana)',
    portalUrl: 'https://ipgrs.karnataka.gov.in/',
    appealLevel: 'Appellate Escalation & Departmental Tracking',
    verified: true,
    lastVerified: '2026-11-05',
    submissionGuidance:
      'Log the BBMP docket number and attach the redacted document index and chronology.',
  },
  {
    id: 'lmc-bazaar-desk',
    authorityId: 'lmc_markets',
    channelRole: 'Primary Objection & Partial-Payment Reconciliation Desk',
    officeName: 'Lucknow Municipal Corporation — Bazaar & Tahbazari Assessment Officer',
    portalUrl: 'https://lmc.up.nic.in/',
    appealLevel: 'First-Level Assessment & Receipt Reconciliation Desk',
    verified: true,
    lastVerified: '2026-10-28',
    submissionGuidance:
      'Submit masked challan numbers and request period-wise ledger adjustment statement before paying disputed arrears.',
  },
  {
    id: 'lmc-jansunwai',
    authorityId: 'lmc_markets',
    channelRole: 'Official State Grievance & Appeal Portal',
    officeName: 'UP Jansunwai / Samadhan Integrated Grievance Portal',
    portalUrl: 'https://jansunwai.up.nic.in/',
    appealLevel: 'Appellate / Supervisory Escalation',
    verified: true,
    lastVerified: '2026-10-28',
    submissionGuidance:
      'Upload the objection acknowledgement and redacted payment chronology if local ledger reconciliation stalls.',
  },
]);

/**
 * Clearly marked illustrative practice scenarios covering all core test conditions:
 * revised schedules, mid-year changes, category disputes, late renewal, and partial payments.
 */
export const SAMPLE_SCENARIOS = Object.freeze([
  {
    id: 'scenario_midyear_revision',
    label: 'Mid-Year Schedule Revision & Conflicting Circular (MCD Delhi)',
    isSyntheticDemo: true,
    description:
      'Covers a 2025–26 retail covered stall renewal spanning the 2025-10-01 mid-year revision and conflicting zonal memo.',
    caseRecord: {
      caseId: 'MKT-DEMO-MYR-01',
      authorityId: 'mcd_markets',
      stallLabel: 'Shed B, Stall 14 (Illustrative Sample)',
      claimedCategoryId: 'retail_covered_stall',
      assessmentCategoryId: 'retail_covered_stall',
      periodStart: '2025-04-01',
      periodEnd: '2026-03-31',
      renewalDueDate: '2025-04-30',
      renewalFilingDate: '2025-10-12',
      traderName: 'Ramesh Verma (Sample)',
      personalTaxNote: 'GSTIN 07ABCDE1234F1Z5 / PAN ABCDE1234F / A/c 123456789012',
      renewalNotice: {
        noticeRef: 'MCD/MKT/DEM/2025/4401',
        noticeDate: '2025-10-05',
        assessmentBasis:
          'Billed full-year revised rate (INR 3,200) plus unscheduled zone surcharge INR 450 citing MCD/ZONE-SP/2025/MKT-119.',
        demandedBaseRenewalInr: 3200,
        demandedCategoryChangeInr: 0,
        demandedPenaltyInr: 240,
        demandedArrearsInr: 0,
        conflictingCircularRef: 'MCD/ZONE-SP/2025/MKT-119',
        missingPagesNoted: '',
      },
      receipts: [
        {
          id: 'rcpt-myr-1',
          receiptRef: 'MCD/CH/2025/9012',
          paymentDate: '2025-04-28',
          amountInr: 2600,
          paymentMode: 'Municipal Treasury Challan',
          appliedComponent: 'licence_renewal',
          isPartialPayment: true,
          creditedInDemand: true,
          notes: 'Paid pre-revision H1 annual rate on time before mid-year revision circular.',
        },
      ],
      correspondence: [
        {
          id: 'corr-myr-1',
          date: '2025-10-18',
          type: 'objection_filed',
          authorityDesk: 'MCD Licensing Counter, City-SP Zone',
          referenceNo: 'OBJ/SP/2025/192',
          summary:
            'Objected to retroactive full-year revised demand and unscheduled zone surcharge; requested pro-rata review.',
          responseDueDate: '2025-11-18',
          status: 'Submitted — awaiting written reconciliation',
        },
      ],
      extraDocuments: [],
    },
  },
  {
    id: 'scenario_category_dispute',
    label: 'Category Dispute & Missing Schedule Pages (BMC Mumbai)',
    isSyntheticDemo: true,
    description:
      'Produce bay trader billed as cold-chain/meat stall under a partial BMC schedule with missing Pages 4 and 7.',
    caseRecord: {
      caseId: 'MKT-DEMO-CAT-02',
      authorityId: 'bmc_markets',
      stallLabel: 'Produce Bay 9 (Illustrative Sample)',
      claimedCategoryId: 'perishable_produce_stall',
      assessmentCategoryId: 'refrigerated_food_meat_stall',
      periodStart: '2025-04-01',
      periodEnd: '2026-03-31',
      renewalDueDate: '2025-04-30',
      renewalFilingDate: '2025-04-22',
      traderName: 'Sunita Kamble (Sample)',
      personalTaxNote: 'Phone 9820012345 / IFSC SBIN0000300',
      renewalNotice: {
        noticeRef: 'BMC/MKT/2025/8831',
        noticeDate: '2025-04-10',
        assessmentBasis:
          'Demand notice reclassified produce bay as Cold-Chain/Meat Stall and added INR 1,200 category-change charge despite unchanged fresh-vegetable trade.',
        demandedBaseRenewalInr: 5100,
        demandedCategoryChangeInr: 1200,
        demandedPenaltyInr: 0,
        demandedArrearsInr: 0,
        conflictingCircularRef: '',
        missingPagesNoted: 'Pages 4 and 7 missing from notice-board PDF extract BMC/MKT/2025/049',
      },
      receipts: [
        {
          id: 'rcpt-cat-1',
          receiptRef: 'BMC/PR/2024/5502',
          paymentDate: '2024-04-19',
          amountInr: 1800,
          paymentMode: 'Online Municipal Receipt',
          appliedComponent: 'licence_renewal',
          isPartialPayment: false,
          creditedInDemand: true,
          notes: 'Prior year receipt explicitly states Category CAT-B Perishable Produce.',
        },
      ],
      correspondence: [
        {
          id: 'corr-cat-1',
          date: '2025-04-25',
          type: 'clarification_request',
          authorityDesk: 'Assistant Commissioner (Markets), BMC',
          referenceNo: 'BMC/OBJ/2025/77',
          summary:
            'Requested physical spot inspection for category restoration to Perishable Produce and certified copies of missing Pages 4 and 7.',
          responseDueDate: '2025-05-25',
          status: 'Inspection scheduled',
        },
      ],
      extraDocuments: [
        {
          id: 'doc-cat-extra-1',
          docType: 'inspection_memo',
          title: 'Request for Market Inspector Commodity Verification',
          referenceNo: 'INSP/REQ/2025/19',
          issueDate: '2025-04-25',
          pagesPresent: '1',
          pagesMissing: '',
          notes: 'Confirms no freezer/cold-storage equipment installed in Bay 9.',
        },
      ],
    },
  },
  {
    id: 'scenario_late_renewal',
    label: 'Late Renewal Penalty & Circular Conflict (BBMP Bengaluru)',
    isSyntheticDemo: true,
    description:
      'Late renewal filed after grace period where zonal addendum demands double monthly penalty vs central markets circular.',
    caseRecord: {
      caseId: 'MKT-DEMO-LATE-03',
      authorityId: 'bbmp_markets',
      stallLabel: 'Block C Stall 22 (Illustrative Sample)',
      claimedCategoryId: 'retail_covered_stall',
      assessmentCategoryId: 'retail_covered_stall',
      periodStart: '2025-04-01',
      periodEnd: '2026-03-31',
      renewalDueDate: '2025-04-30',
      renewalFilingDate: '2025-09-20',
      traderName: 'Mahesh Gowda (Sample)',
      personalTaxNote: 'UPI mahesh@okicici / Email mahesh.sample@example.in',
      renewalNotice: {
        noticeRef: 'BBMP/REV/2025/3109',
        noticeDate: '2025-09-10',
        assessmentBasis:
          'Assessed 5 months late penalty at 3%/month compounded under BBMP/ZREV/2025/89 plus INR 150 filing fee.',
        demandedBaseRenewalInr: 2800,
        demandedCategoryChangeInr: 0,
        demandedPenaltyInr: 620,
        demandedArrearsInr: 0,
        conflictingCircularRef: 'BBMP/ZREV/2025/89',
        missingPagesNoted: '',
      },
      receipts: [],
      correspondence: [
        {
          id: 'corr-late-1',
          date: '2025-09-22',
          type: 'objection_filed',
          authorityDesk: 'BBMP Joint Commissioner (Markets)',
          referenceNo: 'BBMP/GRV/2025/512',
          summary:
            'Requested penalty recalculation under central circular BBMP/MKT/2025/44 (45-day grace, 1.5% simple) rather than conflicting zonal addendum.',
          responseDueDate: '2025-10-22',
          status: 'Under review',
        },
      ],
      extraDocuments: [],
    },
  },
  {
    id: 'scenario_partial_payments',
    label: 'Partial Payments & Uncredited Challan Arrears Dispute (LMC Lucknow)',
    isSyntheticDemo: true,
    description:
      'Two partial payments made toward prior arrears and current renewal, where one challan was omitted from the demand notice.',
    caseRecord: {
      caseId: 'MKT-DEMO-PART-04',
      authorityId: 'lmc_markets',
      stallLabel: 'Bazaar Platform 5 (Illustrative Sample)',
      claimedCategoryId: 'perishable_produce_stall',
      assessmentCategoryId: 'perishable_produce_stall',
      periodStart: '2025-04-01',
      periodEnd: '2026-03-31',
      renewalDueDate: '2025-04-30',
      renewalFilingDate: '2025-05-10',
      traderName: 'Asha Tiwari (Sample)',
      personalTaxNote: 'PAN ABCDE9876K / Bank 998877665544',
      renewalNotice: {
        noticeRef: 'LMC/BZR/2025/1904',
        noticeDate: '2025-06-02',
        assessmentBasis:
          'Claims full INR 1,300 current renewal plus INR 1,100 prior-year arrears without crediting February 2025 partial challan of INR 700.',
        demandedBaseRenewalInr: 1300,
        demandedCategoryChangeInr: 0,
        demandedPenaltyInr: 120,
        demandedArrearsInr: 1100,
        conflictingCircularRef: '',
        missingPagesNoted: '',
      },
      receipts: [
        {
          id: 'rcpt-part-1',
          receiptRef: 'LMC/CH/2025/0411',
          paymentDate: '2025-02-14',
          amountInr: 700,
          paymentMode: 'Treasury Bank Challan',
          appliedComponent: 'arrears',
          isPartialPayment: true,
          creditedInDemand: false,
          notes: 'Partial arrears payment made before fiscal close; omitted from June notice.',
        },
        {
          id: 'rcpt-part-2',
          receiptRef: 'LMC/ONL/2025/1208',
          paymentDate: '2025-05-10',
          amountInr: 900,
          paymentMode: 'e-NagarSewa Online Part-Payment',
          appliedComponent: 'licence_renewal',
          isPartialPayment: true,
          creditedInDemand: true,
          notes: 'Partial payment towards 2025–26 renewal.',
        },
      ],
      correspondence: [
        {
          id: 'corr-part-1',
          date: '2025-06-08',
          type: 'objection_filed',
          authorityDesk: 'LMC Bazaar & Tahbazari Officer',
          referenceNo: 'LMC/ADJ/2025/88',
          summary:
            'Submitted masked copies of both partial payment receipts requesting ledger reconciliation before penalty or arrears collection.',
          responseDueDate: '2025-07-08',
          status: 'Ledger verification pending',
        },
      ],
      extraDocuments: [],
    },
  },
]);

export function createEmptyTraderCase(authorityId = LOCAL_AUTHORITIES[0].id) {
  return {
    caseId: 'MKT-CASE-DRAFT',
    authorityId,
    stallLabel: '',
    claimedCategoryId: LICENCE_CATEGORIES[0].id,
    assessmentCategoryId: LICENCE_CATEGORIES[0].id,
    periodStart: '2025-04-01',
    periodEnd: '2026-03-31',
    renewalDueDate: '2025-04-30',
    renewalFilingDate: '2025-04-20',
    traderName: '',
    personalTaxNote: '',
    renewalNotice: {
      noticeRef: '',
      noticeDate: '',
      assessmentBasis: '',
      demandedBaseRenewalInr: 0,
      demandedCategoryChangeInr: 0,
      demandedPenaltyInr: 0,
      demandedArrearsInr: 0,
      conflictingCircularRef: '',
      missingPagesNoted: '',
    },
    receipts: [],
    correspondence: [],
    extraDocuments: [],
  };
}
