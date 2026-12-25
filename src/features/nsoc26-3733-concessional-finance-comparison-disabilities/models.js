//
// Concessional Self-Employment Finance Comparison for Entrepreneurs with Disabilities
// Feature #3733 | Level 3 Implementation
//
// Data models for verified concessional finance and livelihood-credit programmes
// available through national/state disability finance bodies.
//
// Strict Non-Inference Rule:
// - Missing fees, deadlines, financial guarantees, or eligibility conclusions
//   remain null and must be surfaced as unavailable/unconfirmed — never inferred.
// - Unknown or stale information is flagged instead of silently displayed as current.
//
// @see https://github.com/GoldRay19/Civic-Help-Setu/issues/3733
//

/**
 * VerificationStatus object for tracking verification state of all records.
 * @enum {string}
 */
const VerificationStatus = {
  VERIFIED: 'verified',
  UNVERIFIED: 'unverified',
  STALE: 'stale',
  EXPIRED: 'expired',
  PAUSED: 'paused',
  UNAVAILABLE: 'unavailable',
}

/**
 * Jurisdiction object representing Indian states and union territories.
 * @enum {string}
 */
const Jurisdiction = {
  ANDHRA_PRADESH: 'andhra_pradesh',
  ARUNACHAL_PRADESH: 'arunachal_pradesh',
  ASSAM: 'assam',
  BIHAR: 'bihar',
  CHHATTISGARH: 'chhattisgarh',
  GOA: 'goa',
  GUJARAT: 'gujarat',
  HARYANA: 'haryana',
  HIMACHAL_PRADESH: 'himachal_pradesh',
  JHARKHAND: 'jharkhand',
  KARNATAKA: 'karnataka',
  KERALA: 'kerala',
  MADHYA_PRADESH: 'madya_pradesh',
  MAHARASHTRA: 'maharashtra',
  MANIPUR: 'manipur',
  MEGHALAYA: 'meghalaya',
  MIZORAM: 'mizoram',
  NAGALAND: 'nagaland',
  ODISHA: 'odisha',
  PUNJAB: 'punjab',
  RAJASTHAN: 'rajasthan',
  SIKKIM: 'sikkim',
  TAMIL_NADU: 'tamil_nadu',
  TELANGANA: 'telangana',
  TRIPURA: 'tripura',
  UTTER_PRADESH: 'uttar_pradesh',
  UTTERAKHAND: 'uttarakhand',
  WEST_BENGAL: 'west_bengal',
  DELHI: 'delhi',
  CHANDIGARH: 'chandigarh',
  PUDUCHERRY: 'puducherry',
  UNKNOWN: 'unknown',
}

/**
 * SchemeType object representing the type of financial support.
 * @enum {string}
 */
const SchemeType = {
  LOAN: 'loan',
  SUBSIDY: 'subsidy',
  GRANT_MIX: 'grant_mix',
}

/**
 * Get jurisdiction value from string, defaulting to UNKNOWN.
 * @param {string} value
 * @returns {string}
 */
function getJurisdiction(value) {
  const valid = Object.values(Jurisdiction)
  return valid.includes(value) ? value : Jurisdiction.UNKNOWN
}

/**
 * Locale strings for localization support.
 * @type {object}
 */
const defaultLocale = {
  emptyStateNoSchemes: 'No verified concessional finance schemes available',
  emptyStateNoSchemesMatch: 'No schemes match the selected filters',
  errorStateFailed: 'Failed to load directory data',
  warningStateStaleData: 'Stale data - some entries may be outdated',
  warningStateExpired: 'Some schemes have expired',
  warningStatePaused: 'Some schemes are currently paused',
  warningStateUnverified: 'Some schemes are unverified',
  infoStateSourceVersion: 'Source version {version} - last verified {date}',
  verificationStatusVerified: 'Verified',
  verificationStatusUnverified: 'Unverified',
  verificationStatusStale: 'Stale',
  verificationStatusExpired: 'Expired',
  verificationStatusPaused: 'Paused',
  verificationStatusUnavailable: 'Unavailable',
  schemeTypeLoan: 'Loan',
  schemeTypeSubsidy: 'Subsidy',
  schemeTypeGrantMix: 'Grant-mix',
  interestRateLabel: 'Interest Rate',
  moratoriumPeriodLabel: 'Moratorium Period',
  repaymentTenureLabel: 'Repayment Tenure',
  beneficiaryContributionLabel: 'Beneficiary Contribution',
  maximumFinancingLabel: 'Maximum Financing',
  loanTermsLabel: 'Loan Terms',
  channelPartnerLabel: 'Channel Partner',
  lastVerifiedLabel: 'Last Verified',
  sourceUrlLabel: 'Source URL',
  fraudWarningLabel: 'Fraud Warning',
  repaymentIllustrationLabel: 'Repayment Illustration',
  estimateLabel: 'Estimate',
  emptyStateExpired: 'No active schemes available (all schemes have expired)',
  emptyStatePaused: 'No active schemes available (all schemes are paused)',
  emptyStateUnavailable: 'No active schemes available (unavailable)',
  emptyStateUnverified: 'No active schemes available (all schemes unverified)',
}

// Export all defined values and types
export {
  VerificationStatus,
  Jurisdiction,
  getJurisdiction,
  SchemeType,
  defaultLocale,
}

/**
 * @typedef {object} LoanTerms
 * @property {number} interestRate
 * @property {string} interestType
 * @property {number} moratoriumPeriod
 * @property {number} repaymentTenure
 * @property {boolean} hasGracePeriod
 * @property {number} gracePeriod
 * @property {number} beneficiaryContribution
 * @property {number} maximumFinancing
 * @property {boolean} requiresCollateral
 * @property {string} collateralType
 * @property {number} guarantorCoverage
 * @property {boolean} requiresCoApplicant
 */

/**
 * @typedef {object} EligibleBusinessPurpose
 * @property {string} category
 * @property {Array<string>} activities
 * @property {string} sectorRestriction
 * @property {Array<string>} excludedActivities
 */

/**
 * @typedef {object} ChannelPartner
 * @property {string} id
 * @property {string} name
 * @property {string} partnerType
 * @property {string} authority
 * @property {string} jurisdiction
 * @property {boolean} isActive
 * @property {string} lastVerifiedAt
 * @property {string} sourceUrl
 * @property {string} versionDate
 * @property {Array} history
 */

/**
 * @typedef {object} ConcessionalFinanceScheme
 * @property {string} id
 * @property {string} title
 * @property {string} description
 * @property {string} schemeType
 * @property {string} issuingAuthority
 * @property {string} effectiveAt
 * @property {string} jurisdiction
 * @property {Array} eligibleBusinessPurposes
 * @property {LoanTerms} loanTerms
 * @property {boolean} beneficiaryContributionRequired
 * @property {number} beneficiaryContributionPercentage
 * @property {Array} channelPartners
 * @property {string} verificationStatus
 * @property {string} lastVerifiedAt
 * @property {string} sourceUrl
 * @property {string} versionDate
 * @property {Array} history
 * @property {string} fraudWarning
 * @property {object} repaymentIllustration
 * @property {number} repaymentIllustration.monthlyInstallment
 * @property {number} repaymentIllustration.totalPayable
 * @property {number} repaymentIllustration.illustrationPeriod
 * @property {boolean} repaymentIllustration.isEstimate
 * @property {object} accessibility
 * @property {boolean} accessibility.screenReaderCompatible
 * @property {boolean} accessibility.highContrastSupport
 * @property {boolean} accessibility.scalableText
 * @property {boolean} accessibility.mobileFriendly
 * @property {boolean} accessibility.keyboardNavigable
 */

/**
 * @typedef {object} SourceProvenance
 * @property {string} issuingAuthority
 * @property {string} effectiveAt
 * @property {string} publishedAt
 * @property {string} url
 * @property {string} verifiedAt
 * @property {string} documentRef
 * @property {Array} supersessionHistory
 * @property {number} stalenessThresholdDays
 */

/**
 * @typedef {object} LocaleStrings
 * @property {string} [key: string]
 */
