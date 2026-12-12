/**
 * issue2548PmSvanidhiService.js
 *
 * Issue #2548: PM SVANidhi working-capital loan and vending equipment guidance.
 *
 * Explains street-vendor eligibility, Certificate of Vending (CoV) / Letter of
 * Recommendation (LoR), staged repayable working-capital loans, digital
 * transaction incentives, lender workflow, and eligible vending equipment uses.
 *
 * Strictly informational: clearly states the loan is repayable (not a free cart
 * or grant) and never collects Aadhaar, OTPs, bank credentials, or original documents.
 */

export const PM_SVANIDHI_SOURCE = Object.freeze({
  schemeName: 'PM Street Vendor’s AtmaNirbhar Nidhi (PM SVANidhi)',
  implementingDepartment: 'Ministry of Housing and Urban Affairs (MoHUA), Government of India',
  geographicCoverage: 'Urban Local Bodies (ULBs) across India',
  benefitType: 'repayable_working_capital_loan',
  isFreeCartOrGrant: false,
  officialPortalUrl: 'https://pmsvanidhi.mohua.gov.in/',
  lastVerified: '2026-03-01',
  statusNote: 'Verify current tranche limits, interest subsidy terms, and active extension notifications on pmsvanidhi.mohua.gov.in.',
});

export const INFORMATIONAL_DISCLAIMER =
  'PM SVANidhi provides a repayable working-capital loan, not a free vending cart or grant. Final eligibility, sanction, and disbursement belong to the lending institution and MoHUA/ULB norms.';

export const SAFETY_AND_ANTI_FRAUD_NOTICE =
  'Beware of agents, unofficial forms, or upfront fees. Never share Aadhaar numbers, OTPs, bank credentials, or original documents with intermediaries.';

export const ELIGIBILITY_AND_EXCLUSIONS = Object.freeze({
  eligible: [
    'Street vendors vending in urban areas with a Certificate of Vending (CoV) / Identity Card issued by the Urban Local Body (ULB).',
    'Vendors identified in the ULB survey or holding a Letter of Recommendation (LoR) issued by the ULB / Town Vending Committee (TVC).',
    'Vendors from surrounding peri-urban/rural areas vending within ULB limits, subject to ULB/TVC LoR.',
  ],
  exclusions: [
    'Individuals not engaged in street vending or without ULB/TVC CoV or LoR.',
    'Applications submitted through unauthorized agents or without required lender KYC.',
  ],
});

export const REQUIRED_DOCUMENTS = Object.freeze([
  'Certificate of Vending (CoV) / Vendor ID Card, OR Letter of Recommendation (LoR) from ULB/TVC',
  'Identity & address proof as required by the lending institution (submitted only on official/bank channels)',
  'Active bank account details for direct disbursement and digital-transaction tracking (never share OTPs or PINs)',
]);

export const APPLICATION_STEPS = Object.freeze([
  'Check whether you hold a Certificate of Vending (CoV) or need a Letter of Recommendation (LoR) from your ULB/TVC.',
  'Apply online via pmsvanidhi.mohua.gov.in or through an authorized Common Service Centre (CSC) / ULB helpdesk.',
  'Select your preferred lending institution (Bank / NBFC / MFI) and submit the application.',
  'Complete lender KYC and verification; track application status on the official PM SVANidhi portal.',
  'Use sanctioned working capital for legitimate vending stock or eligible vending equipment/tools, and repay on schedule to qualify for subsequent tranches.',
]);

export const STAGED_LOANS_AND_EQUIPMENT = Object.freeze({
  loanNature: 'Repayable working-capital loan (not a free cart or grant).',
  stagedProgression:
    'Staged working-capital tranches are unlocked sequentially upon timely repayment of the previous tranche, subject to current MoHUA notification.',
  digitalIncentiveNote:
    'Eligible vendors may receive digital-transaction cashback incentives as per active MoHUA guidelines.',
  vendingEquipmentNote:
    'Working-capital funds may support day-to-day inventory and small vending equipment/tools, but the borrower remains responsible for full loan repayment.',
});

/**
 * Evaluates whether a source record is fresh or stale relative to a reference date.
 */
export function evaluateSourceFreshness(lastVerifiedIso, referenceDate = new Date(), maxAgeDays = 90) {
  if (!lastVerifiedIso || typeof lastVerifiedIso !== 'string') {
    return { isStale: true, ageDays: null, status: 'unverified' };
  }
  const verifiedMs = Date.parse(lastVerifiedIso);
  if (Number.isNaN(verifiedMs)) {
    return { isStale: true, ageDays: null, status: 'invalid-date' };
  }
  const refMs = referenceDate instanceof Date ? referenceDate.getTime() : Date.parse(referenceDate);
  if (Number.isNaN(refMs)) {
    return { isStale: true, ageDays: null, status: 'invalid-reference' };
  }
  const ageDays = Math.floor((refMs - verifiedMs) / (1000 * 60 * 60 * 24));
  const isStale = ageDays > maxAgeDays;
  return {
    isStale,
    ageDays,
    status: isStale ? 'stale' : 'fresh',
  };
}

/**
 * Returns the complete PM SVANidhi guidance payload with freshness metadata.
 */
export function getPmSvanidhiGuidance(referenceDate = new Date()) {
  return {
    ...PM_SVANIDHI_SOURCE,
    eligibilityAndExclusions: ELIGIBILITY_AND_EXCLUSIONS,
    requiredDocuments: REQUIRED_DOCUMENTS,
    applicationSteps: APPLICATION_STEPS,
    stagedLoansAndEquipment: STAGED_LOANS_AND_EQUIPMENT,
    freshness: evaluateSourceFreshness(PM_SVANIDHI_SOURCE.lastVerified, referenceDate),
    disclaimer: INFORMATIONAL_DISCLAIMER,
    safetyNotice: SAFETY_AND_ANTI_FRAUD_NOTICE,
  };
}

