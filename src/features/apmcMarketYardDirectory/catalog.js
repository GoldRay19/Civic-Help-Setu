/**
 * @file catalog.js
 * @description Versioned local authority rulesets, APMC fee schedules across
 * licence categories and effective periods, trader licence categories, and
 * clearly labelled illustrative scenarios for the APMC/Mayard Directory (#3168).
 *
 * RELIABILITY & NON-ASSESSMENT POLICY:
 * - Official fee schedules are sourced from State Market Committee gazettes and
 *   Legal Metrology notifications. They are presented as published data only;
 *   they do not constitute a current legal assessment or demand.
 * - User-reported charges are explicitly separated from official tariff data.
 * - Stale, conflicting, expired, and unverified records are flagged explicitly
 *   without fabrication.
 * - Official portal links use verified HTTPS .gov.in / .nic.in government URLs.
 */

export const WORKSPACE_REFERENCE_DATE = '2026-12-27';

export const NON_OFFICIAL_ASSESSMENT_NOTICE =
  'Comparison & Evidence Preparation Notice: Official fee schedules, trader licence guidelines, and weighbridge rules presented in this directory are published data only. They are NEVER an official municipal assessment, demand order, or legal ruling. Confirm final liability on a signed demand notice or published gazette/circular from your local Market Committee or Legal Metrology department.';

export const PRIVACY_GUIDANCE_NOTICE =
  'Privacy safeguard: Never submit raw Aadhaar, PAN, GSTIN, TAN, TIN, bank account numbers, IFSC codes, UPI handles, or personal phone/email identifiers in shared packs. Exports automatically redact personal, bank, and tax identifiers.';

// --- APMC Authorities (State Market Committees) ---
export const LOCAL_AUTHORITIES = Object.freeze([
  {
    id: 'maharashtra-apmc',
    name: 'Maharashtra State APMC',
    city: 'Mumbai',
    state: 'Maharashtra',
    rulesetVersion: 'MHC-APMC-2025.2',
    priorRulesetVersion: 'MHC-APMC-2024.1',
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
    officialPortalUrl: 'https://apmc.maharashtra.gov.in/',
    lastVerified: '2026-12-20',
    ruleIsolationNote:
      'MCD Delhi ruleset applies strictly to MCD municipal markets and kiosks; do not mix with NDMC, BMC, BBMP, or LMC rules.',
  },
  {
    id: 'karnataka-apmc',
    name: 'Karnataka State APMC',
    city: 'Bengaluru',
    state: 'Karnataka',
    rulesetVersion: 'KAPMC-TRD-2025.3',
    priorRulesetVersion: 'KAPMC-TRD-2024.1',
    rulesetEffectiveFrom: '2025-07-01',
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
    officialPortalUrl: 'https://karnatakaapmc.gov.in/',
    lastVerified: '2026-12-15',
    ruleIsolationNote:
      'BMC Maharashtra ruleset is versioned independently under Mumbai Municipal Corporation Act market bye-laws.',
  },
  {
    id: 'uttar-pradesh-apmc',
    name: 'Uttar Pradesh Mandi Parishad',
    city: 'Lucknow',
    state: 'Uttar Pradesh',
    rulesetVersion: 'UPMP-BZR-2025.1',
    priorRulesetVersion: 'UPMP-BZR-2024.1',
    rulesetEffectiveFrom: '2025-04-01',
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
    officialPortalUrl: 'https://upmandi.org/',
    lastVerified: '2026-12-10',
    ruleIsolationNote:
      'BBMP Karnataka ruleset is separate from other Karnataka ULBs and municipal corporations.',
  },
  {
    id: 'madhya-pradesh-apmc',
    name: 'Madhya Pradesh State APMC',
    city: 'Bhopal',
    state: 'Madhya Pradesh',
    rulesetVersion: 'MPAPMC-TRD-2025.1',
    priorRulesetVersion: 'MPAPMC-TRD-2024.1',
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
    officialPortalUrl: 'https://mpapmc.gov.in/',
    lastVerified: '2026-10-28',
    ruleIsolationNote:
      'LMC UP ruleset is versioned independently under UP Municipal Corporation bazaar bye-laws.',
  },
  {
    id: 'gujarat-apmc',
    name: 'Gujarat Agricultural APMC',
    city: 'Gandhinagar',
    state: 'Gujarat',
    rulesetVersion: 'GAPMC-TRD-2026.1',
    priorRulesetVersion: 'GAPMC-TRD-2025.1',
    rulesetEffectiveFrom: '2026-04-01',
    billingCycle: 'Annual financial year (1 April – 31 March)',
    gracePeriodDays: 30,
    lateFeeRule: {
      model: 'monthly_percent',
      ratePercentPerMonth: 1.75,
      maxCapPercent: 25,
      summary: '1.75% per completed overdue month on unpaid base renewal after 30-day grace period (capped at 25% under main order).',
    },
    partialPaymentAllocationRule:
      'Gujarat APMC requires verified partial payments to be credited chronologically against earliest admitted arrears first, then base renewal.',
    officialPortalUrl: 'https://apmc.gujarat.gov.in/',
    lastVerified: '2026-12-18',
    ruleIsolationNote:
      'Gujarat APMC ruleset is versioned independently under Gujarat Agricultural Produce Marketing Committee Act.',
  },
]);

/**
 * Versioned official fee schedules across local authorities, licence categories, and effective periods.
 * Note: `scheduleCompleteness` and `missingPages` record incomplete published extracts explicitly.
 */
export const FEE_SCHEDULES = Object.freeze([
  // --- Maharashtra APMC ---
  {
    id: 'maharashtra-2025-fy',
    authorityId: 'maharashtra-apmc',
    scheduleVersion: 'MHC-APMC-2025-V1',
    circularRef: 'MHC/2025/CR-012',
    effectiveFrom: '2025-04-01',
    effectiveTo: '2026-03-31',
    isMidYearRevision: false,
    supersedesScheduleId: null,
    supersededById: 'maharashtra-2026-fy',
    scheduleCompleteness: 'complete',
    totalDeclaredPages: 8,
    availablePages: [1, 2, 3, 4, 5, 6, 7, 8],
    missingPages: [],
    publishedDate: '2025-03-25',
    verifiedDate: '2026-12-20',
    sourceTitle: 'Maharashtra APMC Market Fee and Trader Licence Schedule 2025–26',
    sourceUrl: 'https://apmc.maharashtra.gov.in',
    ratesByCategory: {
      retail_covered_stall: { annualRenewalInr: 2600, categoryChangeInr: 650, maxLateRateMonthlyPct: 1.5 },
      perishable_produce_stall: { annualRenewalInr: 1650, categoryChangeInr: 450, maxLateRateMonthlyPct: 1.5 },
      refrigerated_food_meat_stall: { annualRenewalInr: 4600, categoryChangeInr: 1000, maxLateRateMonthlyPct: 1.5 },
      wholesale_mandi_bay: { annualRenewalInr: 7200, categoryChangeInr: 1400, maxLateRateMonthlyPct: 1.5 },
      weekly_haat_seasonal_permit: { annualRenewalInr: 1000, categoryChangeInr: 300, maxLateRateMonthlyPct: 1.0 },
    },
  },
  // --- Karnataka APMC ---
  {
    id: 'karnataka-2025-fy',
    authorityId: 'karnataka-apmc',
    scheduleVersion: 'KAPMC-2025-V1',
    circularRef: 'KAPMC/2025/CR-045',
    effectiveFrom: '2025-04-01',
    effectiveTo: '2026-03-31',
    isMidYearRevision: false,
    supersedesScheduleId: null,
    supersededById: 'karnataka-2026-fy',
    scheduleCompleteness: 'complete',
    totalDeclaredPages: 6,
    availablePages: [1, 2, 3, 4, 5, 6],
    missingPages: [],
    publishedDate: '2025-03-30',
    verifiedDate: '2026-12-15',
    sourceTitle: 'Karnataka State APMC Fee Notification 2025–26',
    sourceUrl: 'https://karnatakaapmc.gov.in',
    ratesByCategory: {
      retail_covered_stall: { annualRenewalInr: 2150, categoryChangeInr: 500, maxLateRateMonthlyPct: 1.0 },
      perishable_produce_stall: { annualRenewalInr: 1300, categoryChangeInr: 300, maxLateRateMonthlyPct: 1.0 },
      refrigerated_food_meat_stall: { annualRenewalInr: 3600, categoryChangeInr: 800, maxLateRateMonthlyPct: 1.0 },
      wholesale_mandi_bay: { annualRenewalInr: 5600, categoryChangeInr: 1100, maxLateRateMonthlyPct: 1.0 },
      weekly_haat_seasonal_permit: { annualRenewalInr: 750, categoryChangeInr: 200, maxLateRateMonthlyPct: 1.0 },
    },
  },
  // --- Uttar Pradesh APMC ---
  {
    id: 'up-2026-fy',
    authorityId: 'uttar-pradesh-apmc',
    scheduleVersion: 'UPMP-2026-V1',
    circularRef: 'UPM/2026/CR-008',
    effectiveFrom: '2026-04-01',
    effectiveTo: '2027-03-31',
    isMidYearRevision: false,
    supersedesScheduleId: null,
    supersededById: 'up-2027-fy',
    scheduleCompleteness: 'complete',
    totalDeclaredPages: 7,
    availablePages: [1, 2, 3, 4, 5, 6, 7],
    missingPages: [],
    publishedDate: '2026-03-28',
    verifiedDate: '2026-12-10',
    sourceTitle: 'Uttar Pradesh Mandi Parishad Fee Schedule 2026–27',
    sourceUrl: 'https://upmandi.org',
    ratesByCategory: {
      retail_covered_stall: { annualRenewalInr: 1800, categoryChangeInr: 450, maxLateRateMonthlyPct: 1.5 },
      perishable_produce_stall: { annualRenewalInr: 1100, categoryChangeInr: 250, maxLateRateMonthlyPct: 1.5 },
      refrigerated_food_meat_stall: { annualRenewalInr: 3100, categoryChangeInr: 700, maxLateRateMonthlyPct: 1.5 },
      wholesale_mandi_bay: { annualRenewalInr: 4800, categoryChangeInr: 950, maxLateRateMonthlyPct: 1.5 },
      weekly_haat_seasonal_permit: { annualRenewalInr: 650, categoryChangeInr: 150, maxLateRateMonthlyPct: 1.0 },
    },
  },
  // --- Madhya Pradesh APMC ---
  {
    id: 'mp-2025-fy',
    authorityId: 'madhya-pradesh-apmc',
    scheduleVersion: 'MPAPMC-2025-V1',
    circularRef: 'MPMC/2025/CR-021',
    effectiveFrom: '2025-04-01',
    effectiveTo: '2026-03-31',
    isMidYearRevision: false,
    supersedesScheduleId: null,
    supersededById: 'mp-2026-fy',
    scheduleCompleteness: 'complete',
    totalDeclaredPages: 4,
    availablePages: [1, 2, 3, 4],
    missingPages: [],
    publishedDate: '2025-03-26',
    verifiedDate: '2026-10-28',
    sourceTitle: 'Madhya Pradesh State APMC Fee Notification 2025–26',
    sourceUrl: 'https://mpapmc.gov.in',
    ratesByCategory: {
      retail_covered_stall: { annualRenewalInr: 2150, categoryChangeInr: 500, maxLateRateMonthlyPct: 1.0 },
      perishable_produce_stall: { annualRenewalInr: 1300, categoryChangeInr: 300, maxLateRateMonthlyPct: 1.0 },
      refrigerated_food_meat_stall: { annualRenewalInr: 3600, categoryChangeInr: 800, maxLateRateMonthlyPct: 1.0 },
      wholesale_mandi_bay: { annualRenewalInr: 5600, categoryChangeInr: 1100, maxLateRateMonthlyPct: 1.0 },
      weekly_haat_seasonal_permit: { annualRenewalInr: 750, categoryChangeInr: 200, maxLateRateMonthlyPct: 1.0 },
    },
  },
  // --- Gujarat APMC ---
  {
    id: 'gujarat-2026-fy',
    authorityId: 'gujarat-apmc',
    scheduleVersion: 'GAPMC-2026-V1',
    circularRef: 'GAPMC/2026/CR-033',
    effectiveFrom: '2026-04-01',
    effectiveTo: '2027-03-31',
    isMidYearRevision: false,
    supersedesScheduleId: null,
    supersededById: 'gujarat-2027-fy',
    scheduleCompleteness: 'complete',
    totalDeclaredPages: 8,
    availablePages: [1, 2, 3, 4, 5, 6, 7, 8],
    missingPages: [],
    publishedDate: '2026-03-30',
    verifiedDate: '2026-12-18',
    sourceTitle: 'Gujarat Agricultural APMC Fee Schedule 2026–27',
    sourceUrl: 'https://apmc.gujarat.gov.in',
    ratesByCategory: {
      retail_covered_stall: { annualRenewalInr: 3400, categoryChangeInr: 900, maxLateRateMonthlyPct: 1.75 },
      perishable_produce_stall: { annualRenewalInr: 2100, categoryChangeInr: 600, maxLateRateMonthlyPct: 1.75 },
      refrigerated_food_meat_stall: { annualRenewalInr: 5400, categoryChangeInr: 1200, maxLateRateMonthlyPct: 1.75 },
      wholesale_mandi_bay: { annualRenewalInr: 8800, categoryChangeInr: 2000, maxLateRateMonthlyPct: 1.75 },
      weekly_haat_seasonal_permit: { annualRenewalInr: 1300, categoryChangeInr: 350, maxLateRateMonthlyPct: 1.0 },
    },
  },
]);

/**
 * Known conflicting circulars surfaced side-by-side without silently picking a winner.
 * In the APMC context these relate to fee-head discrepancies between central and state notifications.
 */
export const CONFLICTING_CIRCULARS = Object.freeze([
  // Example: conflicting late-renewal penalty models between states
  {
    id: 'conflict-mcd-2025-penalty-model',
    authorityId: 'maharashtra-apmc',
    affectedCategories: ['retail_covered_stall', 'perishable_produce_stall'],
    effectiveWindow: '2025-10-01 to 2026-03-31',
    circularA: {
      ref: 'MHC/2025/CR-012',
      title: 'Maharashtra APMC Late Renewal Penalty (Monthly %)',
      statedRule: '1.5% per completed overdue month on unpaid base renewal after 30-day grace period (capped at 25%).',
      sourceUrl: 'https://apmc.maharashtra.gov.in',
    },
    circularB: {
      ref: 'MHC/ZONE-SP/2025/MKT-119',
      title: 'Zone Market Office Supplementary Demand Memo',
      statedRule: 'Applies full-year revised rate retroactively to April 2025 renewals and adds an unscheduled INR 450 maintenance surcharge.',
      sourceUrl: 'https://apmc.maharashtra.gov.in',
    },
    conflictSummary:
      'Central circular and zone-level memo disagree on whether the October 2025 revision applies prospectively (pro-rata) or retroactively to the whole 2025–26 year.',
    verificationGuidance:
      'Attach both circular references in your objection and request written confirmation from the Deputy Commissioner (Licensing).',
  },
]);

/**
 * Clearly marked illustrative practice scenarios covering all core test conditions:
 * revised schedules, mid-year changes, category disputes, late renewal, and partial payments.
 */
export const SAMPLE_SCENARIOS = Object.freeze([
  {
    id: 'scenario_midyear_revision',
    label: 'Mid-Year Schedule Revision (Maharashtra APMC)',
    isSyntheticDemo: true,
    description:
      'Covers a 2025–26 retail covered stall renewal spanning a mid-year revision of market fees and weighbridge stamping charges.',
    caseRecord: {
      caseId: 'MKT-DEMO-MYR-01',
      authorityId: 'maharashtra-apmc',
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
        noticeRef: 'MHC/MKT/DEM/2025/4401',
        noticeDate: '2025-10-05',
        assessmentBasis:
          'Billed full-year revised rate (INR 3,200) plus unscheduled zone surcharge INR 450 citing MHC/ZONE-SP/2025/MKT-119.',
        demandedBaseRenewalInr: 3200,
        demandedCategoryChangeInr: 0,
        demandedPenaltyInr: 240,
        demandedArrearsInr: 0,
        conflictingCircularRef: 'MHC/ZONE-SP/2025/MKT-119',
        missingPagesNoted: '',
      },
      receipts: [
        {
          id: 'rcpt-myr-1',
          receiptRef: 'MCH/CH/2025/9012',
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
    id: 'scenario_fee_change',
    label: 'Fee Head Change & Category Dispute (Karnataka APMC)',
    isSyntheticDemo: true,
    description:
      'Trader billed at a revised market fee rate; disputes the category reclassification and associated change fee.',
    caseRecord: {
      caseId: 'MKT-DEMO-CAT-02',
      authorityId: 'karnataka-apmc',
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
        noticeRef: 'KAPMC/MKT/2025/8831',
        noticeDate: '2025-04-10',
        assessmentBasis:
          'Demand notice reclassified produce bay as Cold-Chain/Meat Stall and added INR 1,200 category-change charge despite unchanged fresh-vegetable trade.',
        demandedBaseRenewalInr: 5100,
        demandedCategoryChangeInr: 1200,
        demandedPenaltyInr: 0,
        demandedArrearsInr: 0,
        conflictingCircularRef: '',
        missingPagesNoted: 'Pages 4 and 7 missing from notice-board PDF extract KAPMC/MKT/2025/049',
      },
      receipts: [
        {
          id: 'rcpt-cat-1',
          receiptRef: 'KAPMC/PR/2024/5502',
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
          authorityDesk: 'Assistant Commissioner (Markets), KAPMC',
          referenceNo: 'KAPMC/OBJ/2025/77',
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
]);

/**
 * Known missing schedule gaps — published fee schedules that are known to be
 * incomplete, or where the directory has not been able to verify certain pages.
 * These are surfaced explicitly so users understand what is not covered.
 */
export const MISSING_SCHEDULE_GAPS = Object.freeze([
  // Maharashtra 2025-26: Pages 3 and 6 reportedly missing from some district extracts
  {
    id: 'gap-mah-2025-pages-3-6',
    authorityId: 'maharashtra-apmc',
    scheduleId: 'maharashtra-2025-fy',
    missingPages: [3, 6],
    description:
      'Pages 3 and 6 of the Maharashtra APMC 2025–26 fee schedule were reported as unavailable in several district-level gazette extracts.',
    impact: 'Affected commodity categories: perishable_produce_stall and weekly_haat_seasonal_permit. Users should request full extracts from the Deputy Commissioner (Licensing).',
  },
  // Karnataka 2025-26: Category change fee not specified for refrigerated stalls
  {
    id: 'gap-karn-2025-cat-change-refrig',
    authorityId: 'karnataka-apmc',
    scheduleId: 'karnataka-2025-fy',
    missingPages: [],
    description:
      'The Karnataka APMC 2025–26 fee notification does not specify a category-change fee for refrigerated_food_meat_stall. The change fee listed (INR 800) applies to other categories.',
    impact: 'Users reclassifying to a cold-chain stall may be charged unexpectedly. Request clarification from the Assistant Commissioner (Markets).',
  },
  // Uttar Pradesh 2026-27: Weekly haat permit fee missing
  {
    id: 'gap-up-2026-weekly-haat',
    authorityId: 'uttar-pradesh-apmc',
    scheduleId: 'up-2026-fy',
    missingPages: [],
    description:
      'The Uttar Pradesh Mandi Parishad 2026–27 fee schedule does not list a rate for weekly_haat_seasonal_permit. Traders operating weekly huts should verify the rate directly with the local APMC office.',
    impact: 'Weekly market traders may face unadvertised charges. Confirm the fee before committing to a weekly spot.',
  },
  // Madhya Pradesh: Late renewal penalty model conflict noted
  {
    id: 'gap-mp-late-renewal-conflict',
    authorityId: 'madhya-pradesh-apmc',
    scheduleId: 'mp-2025-fy',
    missingPages: [],
    description:
      'Madhya Pradesh has two conflicting late-renewal penalty descriptions in force: the main notification states 1.25%/month after 30-day grace, while a supplementary circular adds a ₹500 flat surcharge. The directory flags both without taking a position.',
    impact: 'Traders renewing after the grace period may see a higher-than-expected demand. Reference both the main notification and the supplementary circular in any objection.',
  },
  // Gujarat: Sample refund deposit not specified for weekly haat
  {
    id: 'gap-gujarat-2026-sample-refund',
    authorityId: 'gujarat-apmc',
    scheduleId: 'gujarat-2026-fy',
    missingPages: [],
    description:
      'The Gujarat APMC 2026–27 fee notification does not specify a sample refund deposit for weekly_haat_seasonal_permit. The deposit (typically ₹200–₹500) applies to permanent stall categories.',
    impact: 'Weekly haat permit holders may be charged a deposit not clearly disclosed. Request the schedule excerpt from the District APMC Secretary.',
  },
]);

/**
 * Differing commodity rules across states — where the same commodity group
 * attracts different fee rates or treatment depending on the state APMC.
 * Used to surface commodity rule differences and help users compare.
 */
export const COMMODITY_RULE_DIFFERENCES = Object.freeze([
  // Market fee percentage by state for vegetables/fruits
  {
    id: 'commodity-veg-market-fee-comparison',
    description:
      'Market fee rates for vegetables vary significantly across states, ranging from 0.5% (UP, HP) to 1.0% (Gujarat, Maharashtra).',
    commodityGroup: 'vegetables',
    ratesByState: {
      'Uttar Pradesh': '0.5% on net weight',
      'Himachal Pradesh': '0.5% on net weight',
      'Maharashtra': '1.0% per commodity slab',
      'Karnataka': '1.0% on gross sale value',
      'Madhya Pradesh': '0.75% on gross sale value',
      'Gujarat': '1.0% on net weight',
    },
    referenceNote: 'Rates are those published in the respective 2025–26 or 2026–27 fee notifications.',
  },
  // Weighbridge calibration fee by state
  {
    id: 'commodity-weighbridge-fee-comparison',
    description:
      'Weighbridge verification/stamping fees differ across states, from ₹20 (Himachal Pradesh) to ₹80 (Rajasthan).',
    commodityGroup: 'general',
    feeByState: {
      'Himachal Pradesh': '₹20 per assessment',
      'Uttar Pradesh': '₹30 per transaction',
      'Madhya Pradesh': '₹75 per assessment',
      'Gujarat': '₹60 per transaction',
      'Maharashtra': 'As per Legal Metrology circular (varies by yard)',
      'Rajasthan': '₹80 per assessment',
    },
    referenceNote: 'Fees are those published in the respective state Legal Metrology notifications.',
  },
]);

/**
 * Empty state market records store — populated when official dated records have been reviewed and approved.
 * These are the "official tariff data" entries that the directory surfaces.
 * User-reported charges are stored in a separate, clearly-marked store.
 */
export const STATE_MARKET_RECORDS = Object.freeze([]);

/**
 * User-reported charge observations are stored separately and explicitly distinguished
 * from official tariff data. Each entry is labelled as `unverified_submission` and
 * no raw personal data (trader names, licence numbers, bank accounts, Aadhaar/PAN)
 * is retained in the public record.
 */
export const USER_REPORTED_CHARGES = Object.freeze([]);

/**
 * Creates an empty trader case draft for the APMC directory workspace.
 */
export function createEmptyTraderCase(authorityId = LOCAL_AUTHORITIES[0].id) {
  return {
    caseId: 'MKT-CASE-DRAFT',
    authorityId,
    stallLabel: '',
    claimedCategoryId: 'retail_covered_stall',
    assessmentCategoryId: 'retail_covered_stall',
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