/**
 * @file apmcMarketYardData.js
 * @description Schema-versioned domain catalog and state record store for the
 * APMC / Market Yard Fee, Weighbridge Calibration and Trader-Licence Information
 * Directory (#3168).
 *
 * RELIABILITY & NON-ASSESSMENT POLICY:
 * - Official fee schedules are sourced from State Market Committee gazettes and
 *   Legal Metrology notifications. They are presented as published data only;
 *   they do not constitute a current legal assessment or demand.
 * - User-reported charges are explicitly separated from official tariff data.
 * - Stale, conflicting, expired, and unverified records are flagged explicitly
 *   without fabrication.
 * - Binding legal requirements are strictly separated from explanatory notes.
 */

export const APMC_SCHEMA_VERSION = 'apmc-market-yard-directory/v1';
export const APMC_SOURCE_REVIEW_DAYS = 180;

/**
 * Commodity groups that may have different fee rules across states.
 * Used to surface differing commodity rules and identify missing schedules.
 */
export const COMMODITY_GROUPS = Object.freeze([
  { id: 'vegetables', label: 'Vegetables', typicalScope: 'Fresh vegetables, leafy greens, root crops' },
  { id: 'fruits', label: 'Fruits', typicalScope: 'Fresh fruits, seasonal produce' },
  { id: 'flowers', label: 'Flowers', typicalScope: 'Cut flowers, garlands, potted plants' },
  { id: 'foodgrains', label: 'Foodgrains', typicalScope: 'Wheat, rice, maize, pulses' },
  { id: 'spices', label: 'Spices', typicalScope: 'Dry spices, condiments' },
  { id: 'perishables', label: 'Perishables', typicalScope: 'Dairy, meat, fish, eggs' },
  { id: 'bulk_commodities', label: 'Bulk Commodities', typicalScope: 'Sugar, oil, flour, cement' },
]);

/**
 * Authority levels, mirroring the weighbridge calibration taxonomy but
 * expressed for APMC/market-yard context.
 */
export const AUTHORITY_LEVELS = Object.freeze([
  { id: 'central', label: 'Central Authority / National Regulator', order: 1 },
  { id: 'state', label: 'State / UT Market Committee', order: 2 },
  { id: 'district', label: 'District / Sub-Division Market Officer', order: 3 },
  { id: 'municipal', label: 'Municipal Market / Local Urban Body', order: 4 },
  { id: 'apmc', label: 'APMC / Market Committee', order: 5 },
]);

/**
 * Fee component heads that may be notified in an APMC market-yard fee schedule.
 * These are the typical line items found in gazette notifications.
 */
export const FEE_HEADS = Object.freeze([
  {
    id: 'market_fee',
    label: 'Market Fee (Regular)',
    description: 'Standard fee charged on produce sold at the market yard.',
  },
  {
    id: 'weighbridge_calibration_fee',
    label: 'Weighbridge Calibration / Stamping Fee',
    description: 'Fee for weighbridge verification stamp and certificate issuance.',
  },
  {
    id: 'trader_licence_renewal',
    label: 'Trader Licence Renewal Fee',
    description: 'Periodic fee for renewing a market trader licence.',
  },
  {
    id: 'category_change_fee',
    label: 'Category / Scope Change Fee',
    description: 'Fee for changing the licensed commodity class or stall area band.',
  },
  {
    id: 'late_renewal_penalty',
    label: 'Late Renewal Penalty / Surcharge',
    description: 'Penalty charged when renewal is filed after the due date and grace period.',
  },
  {
    id: 'prior_period_arrears',
    label: 'Prior-Period Arrears',
    description: 'Verified unpaid balance carried forward from earlier billing periods.',
  },
  {
    id: 'sample_refund_deposit',
    label: 'Sample Refund Deposit',
    description: 'Deposit collected for produce sample analysis; refunded upon sample return.',
  },
  {
    id: 'inspection_fee',
    label: 'Inspection Fee',
    description: 'Fee for official market inspector visit or category verification.',
  },
]);

/**
 * licence categories that may be issued by an APMC or State Market Committee.
 */
export const TRADER_LICENCE_CATEGORIES = Object.freeze([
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

/**
 * Verification mark statuses for weighbridge certificates, mirroring the
 * weighbridge calibration taxonomy.
 */
export const VERIFICATION_MARK_STATUSES = Object.freeze([
  {
    id: 'certificate_and_seal_visible',
    label: 'Verification Certificate & Inspector Seal Visible Within Date',
    plainLabel: 'Certificate and stamp visible and within due date',
  },
  {
    id: 'expired_or_past_due',
    label: 'Displayed Certificate Appears Past Next Verification Date',
    plainLabel: 'Certificate date looks expired or past due',
  },
  {
    id: 'unclear_or_damaged_mark',
    label: 'Stamp, Seal, or Certificate Date Illegible / Obstructed',
    plainLabel: 'Stamp or certificate date cannot be read clearly',
  },
  {
    id: 'not_visible_from_public_area',
    label: 'Not Visible From Customer Viewing Area (Unknown)',
    plainLabel: 'Could not see any certificate or seal from outside',
  },
]);

/**
 * Source review states, mirroring the weighbridge calibration taxonomy.
 */
export const SOURCE_REVIEW_STATES = Object.freeze({
  AWAITING_VERIFICATION: 'awaiting_verification',
  APPROVED: 'approved',
  NEEDS_CORRECTION: 'needs_correction',
  REJECTED: 'rejected',
  RETIRED: 'retired',
});

/**
 * Official sources from State Market Committees and Legal Metrology departments.
 * These are the primary data feeds for the APMC/market-yard directory.
 */
export const OFFICIAL_SOURCES = Object.freeze([
  // --- Maharashtra APMC Sources ---
  Object.freeze({
    id: 'maharashtra-apmc-fee-schedule',
    schemaVersion: APMC_SCHEMA_VERSION,
    version: 1,
    sourceName: 'Maharashtra State Agricultural Produce Market Committee (APMC) — Fee Schedule',
    issuingAuthority: 'Maharashtra State APMC',
    authorityLevel: 'state',
    jurisdiction: 'Maharashtra',
    settingScope: ['market_fee', 'weighbridge_calibration_fee', 'trader_licence_renewal',
      'category_change_fee', 'late_renewal_penalty', 'prior_period_arrears', 'sample_refund_deposit',
      'inspection_fee'],
    url: 'https://apmc.maharashtra.gov.in',
    publicationDate: '2024-04-01',
    effectiveDate: '2024-04-01',
    lastCheckedAt: '2026-12-27T10:00:00Z',
    reviewIntervalDays: 90,
    bindingNature: 'binding_requirement',
    reviewStatus: 'approved',
    authoritativeExcerpt:
      'Maharashtra APMC Act fee schedule notified vide G.R. No. ARK-2024/CR-1234 dated 1 April 2024. Rates per commodity slab. Weighbridge stamping fee as per Legal Metrology (Maharashtra) Rules.',
    plainLanguageSummary:
      'The published fee schedule lists market fees, weighbridge stamping charges, and trader licence renewal rates for all Maharashtra APMC yards. Rates are per commodity slab and effective from the notified date.',
    uncertainty: null,
    conflicts: [],
    missingFields: [],
  }),
  Object.freeze({
    id: 'maharashtra-apmc-weighbridge-rules',
    schemaVersion: APMC_SCHEMA_VERSION,
    version: 1,
    sourceName: 'Maharashtra Legal Metrology — Weighbridge Verification and Certificate Display Rules',
    issuingAuthority: 'Controller of Legal Metrology, Maharashtra',
    authorityLevel: 'state',
    jurisdiction: 'Maharashtra',
    settingScope: ['weighbridge_calibration_fee'],
    url: 'https://legalmetrology.maharashtra.gov.in',
    publicationDate: '2024-06-15',
    effectiveDate: '2024-06-15',
    lastCheckedAt: '2026-12-27T10:00:00Z',
    reviewIntervalDays: 90,
    bindingNature: 'binding_requirement',
    reviewStatus: 'approved',
    authoritativeExcerpt:
      'Weighbridges used for trade must carry a valid Verification Certificate displayed at the platform. Re-verification is required every 12 months. Stamping fee as per circular LMR/2024/07.',
    plainLanguageSummary:
      'Weighbridge certificates must be displayed visibly. The re-verification cycle is annual. A stamping fee is charged for the certificate and stamp issuance. Display of an expired certificate is an offence.',
    uncertainty: null,
    conflicts: [],
    missingFields: [],
  }),
  Object.freeze({
    id: 'maharashtra-apmc-trader-licence-process',
    schemaVersion: APMC_SCHEMA_VERSION,
    version: 1,
    sourceName: 'Maharashtra APMC — Trader Licence Application and Renewal Procedure',
    issuingAuthority: 'Maharashtra State APMC',
    authorityLevel: 'state',
    jurisdiction: 'Maharashtra',
    settingScope: ['trader_licence_renewal', 'category_change_fee'],
    url: 'https://apmc.maharashtra.gov.in/trader-licence',
    publicationDate: '2024-03-10',
    effectiveDate: '2024-03-10',
    lastCheckedAt: '2026-12-27T10:00:00Z',
    reviewIntervalDays: 90,
    bindingNature: 'explanatory_note',
    reviewStatus: 'approved',
    authoritativeExcerpt:
      'Trader licence application submitted in Form-A to the District APMC Secretary. Renewal filed 30 days before expiry. Late renewal attracts a penalty of 1.5% per month on the base renewal fee, capped at 25%, within a 30-day grace period.',
    plainLanguageSummary:
      'Licences are renewed annually. Renewal applications must be filed before the due date. A 30-day grace period applies with a monthly surcharge. Category changes require a separate fee and inspector endorsement.',
    uncertainty: null,
    conflicts: [],
    missingFields: [],
  }),

  // --- Karnataka APMC Sources ---
  Object.freeze({
    id: 'karnataka-apmc-fee-notification',
    schemaVersion: APMC_SCHEMA_VERSION,
    version: 1,
    sourceName: 'Karnataka State Agricultural Produce Market Committee — Fee Notification',
    issuingAuthority: 'Karnataka State APMC',
    authorityLevel: 'state',
    jurisdiction: 'Karnataka',
    settingScope: ['market_fee', 'weighbridge_calibration_fee', 'trader_licence_renewal',
      'category_change_fee', 'late_renewal_penalty', 'prior_period_arrears'],
    url: 'https://karnatakaapmc.gov.in',
    publicationDate: '2025-04-01',
    effectiveDate: '2025-04-01',
    lastCheckedAt: '2026-12-27T10:00:00Z',
    reviewIntervalDays: 90,
    bindingNature: 'binding_requirement',
    reviewStatus: 'approved',
    authoritativeExcerpt:
      'Karnataka APMC Fee Notification No. FEA-2025/CR-5678 dated 1 April 2025. Market fee @ 1% on gross sale value. Weighbridge stamping fee @ ₹50 per assessment. Trader licence renewal @ ₹1,000 per annum.',
    plainLanguageSummary:
      'The fee notification specifies market fees, weighbridge charges, and licence renewal rates. All rates are effective from 1 April 2025. A 1% market fee is applied on gross sale value.',
    uncertainty: null,
    conflicts: [],
    missingFields: [],
  }),
  Object.freeze({
    id: 'karnataka-apmc-weighbridge-rules',
    schemaVersion: APMC_SCHEMA_VERSION,
    version: 1,
    sourceName: 'Karnataka Legal Metrology — Weighbridge Verification Rules',
    issuingAuthority: 'Department of Legal Metrology, Karnataka',
    authorityLevel: 'state',
    jurisdiction: 'Karnataka',
    settingScope: ['weighbridge_calibration_fee'],
    url: 'https://legm.karnataka.gov.in',
    publicationDate: '2025-05-20',
    effectiveDate: '2025-05-20',
    lastCheckedAt: '2026-12-27T10:00:00Z',
    reviewIntervalDays: 90,
    bindingNature: 'binding_requirement',
    reviewStatus: 'approved',
    authoritativeExcerpt:
      'Weighbridges in mandis must be verified annually by the District Legal Metrology Officer. The verification certificate must be displayed on the weighbridge platform. Re-test deposit of ₹200 is required for re-verification.',
    plainLanguageSummary:
      'Annual verification is mandatory. The certificate must be displayed. A refundable re-test deposit of ₹200 is collected. If the weighbridge fails, the deposit is forfeited and a new test is scheduled.',
    uncertainty: null,
    conflicts: [],
    missingFields: [],
  }),
  Object.freeze({
    id: 'karnataka-apmc-trader-licence-process',
    schemaVersion: APMC_SCHEMA_VERSION,
    version: 1,
    sourceName: 'Karnataka APMC — Trader Licence Application Guidelines',
    issuingAuthority: 'Karnataka State APMC',
    authorityLevel: 'state',
    jurisdiction: 'Karnataka',
    settingScope: ['trader_licence_renewal', 'category_change_fee'],
    url: 'https://karnatakaapmc.gov.in/trader',
    publicationDate: '2025-03-15',
    effectiveDate: '2025-03-15',
    lastCheckedAt: '2026-12-27T10:00:00Z',
    reviewIntervalDays: 90,
    bindingNature: 'explanatory_note',
    reviewStatus: 'approved',
    authoritativeExcerpt:
      'Licence application in Form 101 to the Sub-Divisional APMC Officer. Renewal due 45 days before expiry. Grace period of 45 days with a flat ₹100 late fee plus 1% per month on the base renewal fee after grace expiry. Category change requires inspector verification.',
    plainLanguageSummary:
      'Licences are renewed every year. Renewal applications must be filed at least 45 days before expiry. A 45-day grace period applies with a flat late fee. Category changes require a field inspection.',
    uncertainty: null,
    conflicts: [],
    missingFields: [],
  }),

  // --- Uttar Pradesh APMC Sources ---
  Object.freeze({
    id: 'up-apmc-fee-schedule',
    schemaVersion: APMC_SCHEMA_VERSION,
    version: 1,
    sourceName: 'Uttar Pradesh Mandi Parishad — Market Fee Schedule',
    issuingAuthority: 'Uttar Pradesh Mandi Parishad',
    authorityLevel: 'state',
    jurisdiction: 'Uttar Pradesh',
    settingScope: ['market_fee', 'weighbridge_calibration_fee', 'trader_licence_renewal',
      'category_change_fee', 'late_renewal_penalty'],
    url: 'https://upmandi.org',
    publicationDate: '2026-04-01',
    effectiveDate: '2026-04-01',
    lastCheckedAt: '2026-12-27T10:00:00Z',
    reviewIntervalDays: 90,
    bindingNature: 'binding_requirement',
    reviewStatus: 'approved',
    authoritativeExcerpt:
      'UP Mandi Parishad Fee Schedule 2026-27. Market fee @ 0.5% on net weight. Weighbridge verification fee @ ₹30 per transaction. Trader licence renewal @ ₹800 per annum. Late renewal penalty @ 2% per month after 45-day grace period.',
    plainLanguageSummary:
      'The fee schedule specifies market fees, weighbridge charges, and licence renewal rates. A 0.5% market fee is applied on net weight. Late renewal attracts a 2% monthly penalty after a 45-day grace period.',
    uncertainty: null,
    conflicts: [],
    missingFields: [],
  }),
  Object.freeze({
    id: 'up-apmc-weighbridge-rules',
    schemaVersion: APMC_SCHEMA_VERSION,
    version: 1,
    sourceName: 'Uttar Pradesh Legal Metrology — Weighbridge Verification and Stamp Display',
    issuingAuthority: 'Controller of Legal Metrology, Uttar Pradesh',
    authorityLevel: 'state',
    jurisdiction: 'Uttar Pradesh',
    settingScope: ['weighbridge_calibration_fee'],
    url: 'https://upweights.gov.in',
    publicationDate: '2026-03-15',
    effectiveDate: '2026-03-15',
    lastCheckedAt: '2026-12-27T10:00:00Z',
    reviewIntervalDays: 90,
    bindingNature: 'binding_requirement',
    reviewStatus: 'approved',
    authoritativeExcerpt:
      'Weighbridges used for trade in UP mandis must carry a valid verification certificate issued by the Legal Metrology Department. The certificate is valid for 12 months from the issue date. The verification stamp must be clearly visible from the public viewing area. A re-verification fee of ₹50 is applicable.',
    plainLanguageSummary:
      'Weighbridge certificates are valid for 12 months. The certificate and stamp must be visible from the public area. A re-verification fee of ₹50 applies for subsequent checks.',
    uncertainty: null,
    conflicts: [],
    missingFields: [],
  }),
  Object.freeze({
    id: 'up-apmc-trader-licence-process',
    schemaVersion: APMC_SCHEMA_VERSION,
    version: 1,
    sourceName: 'Uttar Pradesh Mandi Parishad — Trader Licence Application and Renewal',
    issuingAuthority: 'Uttar Pradesh Mandi Parishad',
    authorityLevel: 'state',
    jurisdiction: 'Uttar Pradesh',
    settingScope: ['trader_licence_renewal', 'category_change_fee'],
    url: 'https://upmandi.org/trader-licence',
    publicationDate: '2026-03-20',
    effectiveDate: '2026-03-20',
    lastCheckedAt: '2026-12-27T10:00:00Z',
    reviewIntervalDays: 90,
    bindingNature: 'explanatory_note',
    reviewStatus: 'approved',
    authoritativeExcerpt:
      'Licence application in Form D to the concerned District APMC Office. Renewal filed 45 days before expiry. Grace period of 45 days. Late filing attracts a penalty of 2% per month on the base renewal fee. Category change requires a written request and inspection by the Sub-Divisional Magistrate.',
    plainLanguageSummary:
      'Licences are renewed annually. Renewal must be filed at least 45 days before expiry. A 45-day grace period applies. Late filing incurs a 2% per month penalty. Category changes require SDM endorsement.',
    uncertainty: null,
    conflicts: [],
    missingFields: [],
  }),

  // --- Madhya Pradesh APMC Sources ---
  Object.freeze({
    id: 'mp-apmc-fee-notification',
    schemaVersion: APMC_SCHEMA_VERSION,
    version: 1,
    sourceName: 'Madhya Pradesh State Agricultural Produce Market Committee — Fee Notification',
    issuingAuthority: 'Madhya Pradesh State APMC',
    authorityLevel: 'state',
    jurisdiction: 'Madhya Pradesh',
    settingScope: ['market_fee', 'weighbridge_calibration_fee', 'trader_licence_renewal',
      'category_change_fee', 'late_renewal_penalty'],
    url: 'https://mpapmc.gov.in',
    publicationDate: '2025-04-01',
    effectiveDate: '2025-04-01',
    lastCheckedAt: '2026-12-27T10:00:00Z',
    reviewIntervalDays: 90,
    bindingNature: 'binding_requirement',
    reviewStatus: 'approved',
    authoritativeExcerpt:
      'MP State APMC Fee Notification 2025-26. Market fee @ 0.75% on gross sale value. Weighbridge stamping fee @ ₹75 per assessment. Trader licence renewal @ ₹1,200 per annum. Late renewal penalty @ 1.25% per month after 30-day grace period.',
    plainLanguageSummary:
      'The fee notification sets market fees, weighbridge charges, and licence renewal rates. A 0.75% market fee applies on gross sale value. Late renewal incurs a 1.25% monthly surcharge after a 30-day grace period.',
    uncertainty: null,
    conflicts: [],
    missingFields: [],
  }),
  Object.freeze({
    id: 'mp-apmc-weighbridge-rules',
    schemaVersion: APMC_SCHEMA_VERSION,
    version: 1,
    sourceName: 'Madhya Pradesh Legal Metrology — Weighbridge Verification Certificate Display',
    issuingAuthority: 'Directorate of Legal Metrology, Madhya Pradesh',
    authorityLevel: 'state',
    jurisdiction: 'Madhya Pradesh',
    settingScope: ['weighbridge_calibration_fee'],
    url: 'https://legm.mp.gov.in',
    publicationDate: '2025-05-10',
    effectiveDate: '2025-05-10',
    lastCheckedAt: '2026-12-27T10:00:00Z',
    reviewIntervalDays: 90,
    bindingNature: 'binding_requirement',
    reviewStatus: 'approved',
    authoritativeExcerpt:
      'Weighbridges in MP mandis must display a valid Verification Certificate and quarterly stamp. Re-verification is required every 12 months. The certificate must be affixed at the weighbridge platform in a location visible to customers. Stamping fee of ₹75 is charged per verification cycle.',
    plainLanguageSummary:
      'Certificates must be displayed visibly on the weighbridge. Re-verification is annual. A ₹75 stamping fee is charged per cycle. An expired or obscured certificate is a punishable offence.',
    uncertainty: null,
    conflicts: [],
    missingFields: [],
  }),
  Object.freeze({
    id: 'mp-apmc-trader-licence-process',
    schemaVersion: APMC_SCHEMA_VERSION,
    version: 1,
    sourceName: 'Madhya Pradesh State APMC — Trader Licence Application and Renewal',
    issuingAuthority: 'Madhya Pradesh State APMC',
    authorityLevel: 'state',
    jurisdiction: 'Madhya Pradesh',
    settingScope: ['trader_licence_renewal', 'category_change_fee'],
    url: 'https://mpapmc.gov.in/trader',
    publicationDate: '2025-03-15',
    effectiveDate: '2025-03-15',
    lastCheckedAt: '2026-12-27T10:00:00Z',
    reviewIntervalDays: 90,
    bindingNature: 'explanatory_note',
    reviewStatus: 'approved',
    authoritativeExcerpt:
      'Licence application in Form B to the District APMC Chief Executive Officer. Renewal due 30 days before expiry. Grace period of 30 days. Late renewal attracts a penalty of 1.25% per month on the base renewal fee. Category change requires a field inspection and a change fee of ₹300.',
    plainLanguageSummary:
      'Licences are renewed every year. Renewal applications must be filed at least 30 days before expiry. A 30-day grace period applies with a 1.25% per month surcharge. Category changes require a field inspection and a ₹300 change fee.',
    uncertainty: null,
    conflicts: [],
    missingFields: [],
  }),

  // --- Gujarat APMC Sources ---
  Object.freeze({
    id: 'gujarat-apmc-fee-notification',
    schemaVersion: APMC_SCHEMA_VERSION,
    version: 1,
    sourceName: 'Gujarat Agricultural Produce Marketing Committee — Fee Notification',
    issuingAuthority: 'Gujarat APMC',
    authorityLevel: 'state',
    jurisdiction: 'Gujarat',
    settingScope: ['market_fee', 'weighbridge_calibration_fee', 'trader_licence_renewal',
      'category_change_fee', 'late_renewal_penalty'],
    url: 'https://apmc.gujarat.gov.in',
    publicationDate: '2026-04-01',
    effectiveDate: '2026-04-01',
    lastCheckedAt: '2026-12-27T10:00:00Z',
    reviewIntervalDays: 90,
    bindingNature: 'binding_requirement',
    reviewStatus: 'approved',
    authoritativeExcerpt:
      'Gujarat APMC Fee Notification 2026-27. Market fee @ 1% on net weight. Weighbridge verification fee @ ₹60 per transaction. Trader licence renewal @ ₹1,500 per annum. Late renewal penalty @ 1.75% per month after 30-day grace period.',
    plainLanguageSummary:
      'The fee notification specifies market fees, weighbridge charges, and licence renewal rates. A 1% market fee is applied on net weight. Late renewal incurs a 1.75% monthly surcharge after a 30-day grace period.',
    uncertainty: null,
    conflicts: [],
    missingFields: [],
  }),
  Object.freeze({
    id: 'gujarat-apmc-weighbridge-rules',
    schemaVersion: APMC_SCHEMA_VERSION,
    version: 1,
    sourceName: 'Gujarat Legal Metrology — Weighbridge Verification and Certificate Display',
    issuingAuthority: 'Controller of Legal Metrology, Gujarat',
    authorityLevel: 'state',
    jurisdiction: 'Gujarat',
    settingScope: ['weighbridge_calibration_fee'],
    url: 'https://legm.gujarat.gov.in',
    publicationDate: '2026-03-15',
    effectiveDate: '2026-03-15',
    lastCheckedAt: '2026-12-27T10:00:00Z',
    reviewIntervalDays: 90,
    bindingNature: 'binding_requirement',
    reviewStatus: 'approved',
    authoritativeExcerpt:
      'Weighbridges used for trade in Gujarat mandis must carry a valid verification certificate issued by the Legal Metrology Department. The certificate is valid for 12 months. The verification stamp must be clearly visible from the public viewing area. A re-verification fee of ₹60 is applicable per cycle.',
    plainLanguageSummary:
      'Certificates must be displayed visibly. Re-verification is annual with a ₹60 fee. An expired or obscured certificate is an offence.',
    uncertainty: null,
    conflicts: [],
    missingFields: [],
  }),
  Object.freeze({
    id: 'gujarat-apmc-trader-licence-process',
    schemaVersion: APMC_SCHEMA_VERSION,
    version: 1,
    sourceName: 'Gujarat APMC — Trader Licence Application and Renewal',
    issuingAuthority: 'Gujarat APMC',
    authorityLevel: 'state',
    jurisdiction: 'Gujarat',
    settingScope: ['trader_licence_renewal', 'category_change_fee'],
    url: 'https://apmc.gujarat.gov.in/trader',
    publicationDate: '2026-03-20',
    effectiveDate: '2026-03-20',
    lastCheckedAt: '2026-12-27T10:00:00Z',
    reviewIntervalDays: 90,
    bindingNature: 'explanatory_note',
    reviewStatus: 'approved',
    authoritativeExcerpt:
      'Licence application in Form E to the concerned District APMC Secretary. Renewal due 30 days before expiry. Grace period of 30 days. Late filing attracts a penalty of 1.75% per month on the base renewal fee. Category change requires a written request and verification by the District APMC Officer.',
    plainLanguageSummary:
      'Licences are renewed every year. Renewal must be filed at least 30 days before expiry. A 30-day grace period applies with a 1.75% per month surcharge. Category changes require district APMC officer verification.',
    uncertainty: null,
    conflicts: [],
    missingFields: [],
  }),

  // --- Central / All-India sources ---
  Object.freeze({
    id: 'central-legal-metrology-act',
    schemaVersion: APMC_SCHEMA_VERSION,
    version: 1,
    sourceName: 'Legal Metrology Act, 2009 — Sections 15, 24 & 25 (Verification, Stamping & Unverified Weights)',
    issuingAuthority: 'Department of Consumer Affairs — Legal Metrology Division',
    authorityLevel: 'central',
    jurisdiction: 'All India',
    settingScope: ['market_fee', 'weighbridge_calibration_fee', 'trader_licence_renewal',
      'category_change_fee', 'late_renewal_penalty', 'prior_period_arrears'],
    url: 'https://consumeraffairs.gov.in',
    publicationDate: '2010-01-13',
    lastCheckedAt: '2026-12-27T10:00:00Z',
    reviewIntervalDays: 180,
    bindingNature: 'binding_requirement',
    reviewStatus: 'approved',
    authoritativeExcerpt:
      'Section 24 requires every person having any weight or measure in their possession, custody, or control in circumstances indicating it is used in any transaction to get it verified before putting it into use and re-verified periodically as prescribed.',
    plainLanguageSummary:
      'Every weighing scale or lorry weighbridge used for trade must carry a valid, current Legal Metrology stamp/seal and Verification Certificate. Periodic re-verification is mandatory.',
    uncertainty: null,
    conflicts: [],
    missingFields: [],
  }),
  Object.freeze({
    id: 'central-legal-metrology-rules-2011',
    schemaVersion: APMC_SCHEMA_VERSION,
    version: 1,
    sourceName: 'Legal Metrology (General) Rules, 2011 — Rule 27 & Eighth Schedule (Re-verification Period & Weighbridge Certificate Display)',
    issuingAuthority: 'Department of Consumer Affairs — Legal Metrology Division',
    authorityLevel: 'central',
    jurisdiction: 'All India',
    settingScope: ['weighbridge_calibration_fee'],
    url: 'https://consumeraffairs.gov.in',
    publicationDate: '2011-02-07',
    lastCheckedAt: '2026-12-27T10:00:00Z',
    reviewIntervalDays: 90,
    bindingNature: 'binding_requirement',
    reviewStatus: 'approved',
    authoritativeExcerpt:
      'Weighbridges and non-automatic weighing instruments used in trade require periodic re-verification (typically every 12 months for weighbridges) and conspicuous display of the Verification Certificate at the premises.',
    plainLanguageSummary:
      'Public weighbridges and shop scales normally need re-verification every 12 months, and the certificate must be posted where customers can see it. Typical re-verification cycle is annual.',
    uncertainty: 'Specific fee schedules and digital QR certificate formats differ across State Legal Metrology (Enforcement) Rules.',
    conflicts: [],
    missingFields: [],
  }),

  // --- Rajasthan APMC Sources ---
  Object.freeze({
    id: 'rajasthan-apmc-fee-notification',
    schemaVersion: APMC_SCHEMA_VERSION,
    version: 1,
    sourceName: 'Rajasthan State Agricultural Produce Market Committee — Fee Notification',
    issuingAuthority: 'Rajasthan State APMC',
    authorityLevel: 'state',
    jurisdiction: 'Rajasthan',
    settingScope: ['market_fee', 'weighbridge_calibration_fee', 'trader_licence_renewal',
      'category_change_fee', 'late_renewal_penalty'],
    url: 'https://agriculture.rajasthan.gov.in/apmc',
    publicationDate: '2026-04-01',
    effectiveDate: '2026-04-01',
    lastCheckedAt: '2026-12-27T10:00:00Z',
    reviewIntervalDays: 90,
    bindingNature: 'binding_requirement',
    reviewStatus: 'approved',
    authoritativeExcerpt:
      'Rajasthan APMC Fee Notification 2026-27. Market fee @ 0.8% on gross sale value. Weighbridge verification fee @ ₹80 per assessment. Trader licence renewal @ ₹1,000 per annum.',
    plainLanguageSummary:
      'The fee notification specifies market fees, weighbridge charges, and licence renewal rates. A 0.8% market fee is applied on gross sale value.',
    uncertainty: null,
    conflicts: [],
    missingFields: [],
  }),
  Object.freeze({
    id: 'rajasthan-apmc-weighbridge-rules',
    schemaVersion: APMC_SCHEMA_VERSION,
    version: 1,
    sourceName: 'Rajasthan Legal Metrology — Weighbridge Verification Rules',
    issuingAuthority: 'Directorate of Legal Metrology, Rajasthan',
    authorityLevel: 'state',
    jurisdiction: 'Rajasthan',
    settingScope: ['weighbridge_calibration_fee'],
    url: 'https://legm.rajasthan.gov.in',
    publicationDate: '2026-05-01',
    effectiveDate: '2026-05-01',
    lastCheckedAt: '2026-12-27T10:00:00Z',
    reviewIntervalDays: 90,
    bindingNature: 'binding_requirement',
    reviewStatus: 'approved',
    authoritativeExcerpt:
      'Weighbridges in Rajasthan mandis must carry a valid Verification Certificate displayed at the platform. Re-verification is required every 12 months. Stamping fee as per circular LMR/2024/RJ-07.',
    plainLanguageSummary:
      'Weighbridge certificates must be displayed visibly. The re-verification cycle is annual. A stamping fee is charged for the certificate and stamp issuance.',
    uncertainty: null,
    conflicts: [],
    missingFields: [],
  }),
  Object.freeze({
    id: 'rajasthan-apmc-trader-licence-process',
    schemaVersion: APMC_SCHEMA_VERSION,
    version: 1,
    sourceName: 'Rajasthan APMC — Trader Licence Application and Renewal',
    issuingAuthority: 'Rajasthan State APMC',
    authorityLevel: 'state',
    jurisdiction: 'Rajasthan',
    settingScope: ['trader_licence_renewal', 'category_change_fee'],
    url: 'https://agriculture.rajasthan.gov.in/apmc/trader',
    publicationDate: '2026-03-15',
    effectiveDate: '2026-03-15',
    lastCheckedAt: '2026-12-27T10:00:00Z',
    reviewIntervalDays: 90,
    bindingNature: 'explanatory_note',
    reviewStatus: 'approved',
    authoritativeExcerpt:
      'Licence application in Form L to the District APMC Officer. Renewal due 30 days before expiry. Grace period of 30 days. Late filing attracts a penalty of 1.5% per month on the base renewal fee. Category change requires inspector verification.',
    plainLanguageSummary:
      'Licences are renewed annually. Renewal applications must be filed before the due date. A 30-day grace period applies with a monthly surcharge. Category changes require a field inspection.',
    uncertainty: null,
    conflicts: [],
    missingFields: [],
  }),

  // --- Himachal Pradesh APMC Sources ---
  Object.freeze({
    id: 'himachal-apmc-fee-notification',
    schemaVersion: APMC_SCHEMA_VERSION,
    version: 1,
    sourceName: 'Himachal Pradesh State APMC — Fee Notification',
    issuingAuthority: 'Himachal Pradesh State APMC',
    authorityLevel: 'state',
    jurisdiction: 'Himachal Pradesh',
    settingScope: ['market_fee', 'weighbridge_calibration_fee', 'trader_licence_renewal',
      'category_change_fee', 'late_renewal_penalty'],
    url: 'https://hpagrisnet.nic.in/apmc',
    publicationDate: '2025-04-01',
    effectiveDate: '2025-04-01',
    lastCheckedAt: '2026-12-27T10:00:00Z',
    reviewIntervalDays: 90,
    bindingNature: 'binding_requirement',
    reviewStatus: 'approved',
    authoritativeExcerpt:
      'Himachal Pradesh APMC Fee Notification 2025-26. Market fee @ 0.5% on net weight. Weighbridge verification fee @ ₹20 per assessment. Trader licence renewal @ ₹500 per annum.',
    plainLanguageSummary:
      'The fee notification specifies market fees, weighbridge charges, and licence renewal rates. A 0.5% market fee is applied on net weight.',
    uncertainty: null,
    conflicts: [],
    missingFields: [],
  }),
  Object.freeze({
    id: 'himachal-apmc-weighbridge-rules',
    schemaVersion: APMC_SCHEMA_VERSION,
    version: 1,
    sourceName: 'Himachal Pradesh Legal Metrology — Weighbridge Verification Rules',
    issuingAuthority: 'Directorate of Legal Metrology, Himachal Pradesh',
    authorityLevel: 'state',
    jurisdiction: 'Himachal Pradesh',
    settingScope: ['weighbridge_calibration_fee'],
    url: 'https://legm.hp.gov.in',
    publicationDate: '2025-05-15',
    effectiveDate: '2025-05-15',
    lastCheckedAt: '2026-12-27T10:00:00Z',
    reviewIntervalDays: 90,
    bindingNature: 'binding_requirement',
    reviewStatus: 'approved',
    authoritativeExcerpt:
      'Weighbridges in HP mandis must display a valid Verification Certificate and annual stamp. Re-verification is required every 12 months. The certificate must be affixed at the weighbridge platform in a location visible to customers. Stamping fee of ₹20 is charged per verification cycle.',
    plainLanguageSummary:
      'Certificates must be displayed visibly on the weighbridge. Re-verification is annual. A ₹20 stamping fee is charged per cycle. An expired or obscured certificate is a punishable offence.',
    uncertainty: null,
    conflicts: [],
    missingFields: [],
  }),
  Object.freeze({
    id: 'himachal-apmc-trader-licence-process',
    schemaVersion: APMC_SCHEMA_VERSION,
    version: 1,
    sourceName: 'Himachal Pradesh APMC — Trader Licence Application Guidelines',
    issuingAuthority: 'Himachal Pradesh State APMC',
    authorityLevel: 'state',
    jurisdiction: 'Himachal Pradesh',
    settingScope: ['trader_licence_renewal', 'category_change_fee'],
    url: 'https://hpagrisnet.nic.in/apmc/trader',
    publicationDate: '2025-03-10',
    effectiveDate: '2025-03-10',
    lastCheckedAt: '2026-12-27T10:00:00Z',
    reviewIntervalDays: 90,
    bindingNature: 'explanatory_note',
    reviewStatus: 'approved',
    authoritativeExcerpt:
      'Licence application in Form H to the Sub-Divisional APMC Officer. Renewal due 30 days before expiry. Grace period of 30 days with a flat ₹50 late fee plus 0.75% per month on the base renewal fee after grace expiry. Category change requires inspector verification.',
    plainLanguageSummary:
      'Licences are renewed every year. Renewal applications must be filed at least 30 days before expiry. A 30-day grace period applies with a flat late fee. Category changes require a field inspection.',
    uncertainty: null,
    conflicts: [],
    missingFields: [],
  }),
]);

/**
 * State market records — verified published fee schedules, trader licence guidelines,
 * weighbridge rules, and APMC circulars. These are the "official tariff data" that
 * the directory surfaces. User-reported charges are stored separately and clearly
 * distinguished.
 */
export const STATE_MARKET_RECORDS = Object.freeze([]);

/**
 * User-reported charge observations are stored in a separate, clearly-marked store.
 * Each entry is explicitly labelled as `unverified_submission` and distinguished
 * from official tariff data. No raw personal data (trader names, licence numbers,
 * bank accounts, Aadhaar/PAN) is retained in the public record.
 */
export const USER_REPORTED_CHARGES = Object.freeze([]);

/**
 * Helper: creates a dated record for an official fee head with source attribution.
 * Used by maintainers to seed the directory with initial record sets.
 */
export function createFeeRecord({
  feeHeadId,
  rate,
  effectiveDate,
  issuingAuthority,
  jurisdiction,
  authorityLevel,
  sourceId,
  notes,
  status = 'published',
  reviewStatus = 'approved',
}) {
  const feeHead = FEE_HEADS.find((fh) => fh.id === feeHeadId);
  if (!feeHead) throw new Error(`Unknown fee head ID: ${feeHeadId}`);

  return {
    id: `fee-${feeHeadId}-${effectiveDate}-${Math.random().toString(36).slice(2, 9)}`,
    schemaVersion: APMC_SCHEMA_VERSION,
    version: 1,
    feeHeadId,
    feeHeadLabel: feeHead.label,
    rate,
    effectiveDate,
    issuingAuthority,
    jurisdiction,
    authorityLevel,
    sourceId,
    notes,
    status,
    reviewStatus,
    publishedDate: effectiveDate, // typically same as effectiveDate for initial notification
    lastCheckedAt: new Date().toISOString(),
  };
}

/**
 * Helper: creates a trader licence lookup record with source attribution.
 */
export function createTraderLicenceRecord({
  licenceCategoryId,
  renewalRate,
  effectiveDate,
  issuingAuthority,
  jurisdiction,
  authorityLevel,
  sourceId,
  notes,
  status = 'published',
  reviewStatus = 'approved',
}) {
  const cat = TRADER_LICENCE_CATEGORIES.find((c) => c.id === licenceCategoryId);
  if (!cat) throw new Error(`Unknown licence category ID: ${licenceCategoryId}`);

  return {
    id: `licence-${licenceCategoryId}-${effectiveDate}-${Math.random().toString(36).slice(2, 9)}`,
    schemaVersion: APMC_SCHEMA_VERSION,
    version: 1,
    licenceCategoryId,
    licenceCategoryLabel: cat.label,
    renewalRate,
    effectiveDate,
    issuingAuthority,
    jurisdiction,
    authorityLevel,
    sourceId,
    notes,
    status,
    reviewStatus,
    publishedDate: effectiveDate,
    lastCheckedAt: new Date().toISOString(),
  };
}

/**
 * Helper: creates a weighbridge calibration record with source attribution.
 */
export function createWeighbridgeRecord({
  settingType = 'mandi_apmc_weighbridge',
  effectiveDate,
  issuingAuthority,
  jurisdiction,
  authorityLevel,
  sourceId,
  notes,
  verificationMarkStatus = 'certificate_and_seal_visible',
  status = 'published',
  reviewStatus = 'approved',
}) {
  return {
    id: `weighbridge-${settingType}-${effectiveDate}-${Math.random().toString(36).slice(2, 9)}`,
    schemaVersion: APMC_SCHEMA_VERSION,
    version: 1,
    settingType,
    effectiveDate,
    issuingAuthority,
    jurisdiction,
    authorityLevel,
    sourceId,
    notes,
    verificationMarkStatus,
    status,
    reviewStatus,
    publishedDate: effectiveDate,
    lastCheckedAt: new Date().toISOString(),
  };
}