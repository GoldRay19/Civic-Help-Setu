/**
 * @file packagedGoodsFixtures.js
 * @description Synthetic-only fixtures for unit and integration tests of the Legal Metrology
 * Packaged Goods Overcharge and Short-Weight Evidence Guide (#6123).
 *
 * ZERO real personal data, real phone numbers, real emails, real Aadhaar/PAN numbers,
 * or real credentials appear in this file.
 */

export const SYNTHETIC_REFERENCE_DATE = '2026-12-26';

export const SYNTHETIC_OVERCHARGE_INPUT = Object.freeze({
  productName: 'Synthetic Demo Biscuits 200g',
  sellerName: 'Example Corner Store (Synthetic)',
  channel: 'retail_physical',
  stateCode: 'MH',
  purchaseDate: '2026-12-20',
  printedMrp: 40,
  quantityPurchased: 2,
  billedAmount: 90,
  extraTaxOrFeeAdded: 0,
  netQuantityValue: 200,
  netQuantityUnit: 'g',
  printedUnitSalePrice: 0.2,
  notes: 'Charged Rs 90 for two packs each showing printed MRP Rs 40.',
});

export const SYNTHETIC_SHORT_WEIGHT_INPUT = Object.freeze({
  productName: 'Synthetic Demo Flour Pack 1kg',
  sellerName: 'Sample Retail Mart (Synthetic)',
  channel: 'retail_physical',
  stateCode: 'DL',
  purchaseDate: '2026-12-21',
  printedMrp: 60,
  quantityPurchased: 1,
  billedAmount: 60,
  netQuantityValue: 1000,
  netQuantityUnit: 'g',
  observedNetQuantity: 920,
  hasWhenPackedLegend: false,
  notes: 'Observed lower reading on household scale. Sealed backup pack kept intact.',
});

export const SYNTHETIC_ECOMMERCE_INPUT = Object.freeze({
  productName: 'Synthetic Imported Tea Tin',
  sellerName: 'Example Online Marketplace (Synthetic)',
  channel: 'ecommerce_listing',
  stateCode: 'KL',
  purchaseDate: '2026-12-22',
  isImported: true,
  printedMrp: 250,
  netQuantityValue: 250,
  netQuantityUnit: 'g',
  ecommerceListingMissingFields: ['country_of_origin', 'unit_sale_price'],
  notes: 'Listing omitted country of origin and unit sale price before checkout.',
});

export const SYNTHETIC_DPCO_MEDICINE_INPUT = Object.freeze({
  productName: 'Synthetic Demo Tablet Strip',
  sellerName: 'Sample Pharmacy (Synthetic)',
  channel: 'retail_physical',
  stateCode: 'MH',
  isDpcoMedicine: true,
  printedMrp: 100,
  billedAmount: 120,
  netQuantityValue: 10,
  netQuantityUnit: 'unit',
});

export const SYNTHETIC_VALID_SOURCE_RECORD = Object.freeze({
  id: 'src-state-tn-labour',
  title: 'Tamil Nadu Legal Metrology Wing (Labour Department)',
  issuingAuthority: 'Controller of Legal Metrology, Government of Tamil Nadu',
  jurisdictionLevel: 'state',
  jurisdiction: 'Tamil Nadu',
  sourceUrl: 'https://labour.tn.gov.in',
  publicationDate: '2026-01-10',
  effectiveDate: '2026-02-01',
  lastVerified: '2026-12-18',
  verificationStatus: 'verified',
  bindingNature: 'binding_requirement',
  officialWordingNote: 'Official state portal for Legal Metrology wing notices.',
  plainLanguageSummary: 'State portal for Tamil Nadu packaged-goods weights-and-measures notices.',
});

export const SYNTHETIC_DUPLICATE_SOURCE_RECORD = Object.freeze({
  id: 'src-nat-nch-dup',
  title: 'National Consumer Helpline (NCH / INGRAM)',
  issuingAuthority: 'Department of Consumer Affairs, Govt. of India',
  jurisdictionLevel: 'national',
  jurisdiction: 'All India',
  sourceUrl: 'https://consumerhelpline.gov.in/?ref=tracking-id&utm_source=demo',
  lastVerified: '2026-12-18',
  verificationStatus: 'verified',
});

export const SYNTHETIC_INVALID_SOURCE_RECORD = Object.freeze({
  id: 'bad',
  title: '',
  issuingAuthority: '',
  jurisdictionLevel: 'planet',
  jurisdiction: '',
  sourceUrl: 'http://fake.example.com/metrology',
  publicationDate: '2026-02-30',
  lastVerified: 'not-a-date',
  verificationStatus: 'unknown_status',
});

export const SYNTHETIC_SENSITIVE_TEXT =
  'Call 9876500001 or mail synthetic.user@example.invalid password=DemoPass123 otp: 482910 aadhaar 0000 1111 2222 pan ABCDE0000F upi demo@okicici account 12345678901234';

export const SYNTHETIC_ADMIN_ACTOR = Object.freeze({
  id: 'syn-admin-01',
  role: 'admin',
  username: 'Synthetic Reviewer',
});

export const SYNTHETIC_CITIZEN_ACTOR = Object.freeze({
  id: 'syn-citizen-01',
  role: 'citizen',
  username: 'Synthetic Resident',
});
