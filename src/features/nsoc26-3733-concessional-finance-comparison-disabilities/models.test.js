import { describe, it, expect } from 'vitest'
import {
  VerificationStatus,
  Jurisdiction,
  SchemeType,
  defaultLocale,
} from './models.js'

describe('VerificationStatus object', () => {
  it('should have all expected values', () => {
    const statuses = Object.values(VerificationStatus)
    expect(statuses).toContain('verified')
    expect(statuses).toContain('unverified')
    expect(statuses).toContain('stale')
    expect(statuses).toContain('expired')
    expect(statuses).toContain('paused')
    expect(statuses).toContain('unavailable')
  })
})

describe('Jurisdiction object', () => {
  const validJurisdictions = [
    'andhra_pradesh', 'arunachal_pradesh', 'assam', 'bihar', 'chhattisgarh',
    'goa', 'gujarat', 'haryana', 'himachal_pradesh', 'jharkhand',
    'karnataka', 'kerala', 'madya_pradesh', 'maharashtra', 'manipur',
    'meghalaya', 'mizoram', 'nagaland', 'odisha', 'punjab', 'rajasthan',
    'sikkim', 'tamil_nadu', 'telangana', 'tripura', 'uttar_pradesh',
    'uttarakhand', 'west_bengal', 'delhi', 'chandigarh', 'puducherry', 'unknown',
  ]

  it('should contain all valid jurisdictions', () => {
    const allJs = Object.values(Jurisdiction)
    validJurisdictions.forEach((j) => {
      expect(allJs).toContain(j)
    })
  })

  it('should have UNKNOWN as fallback', () => {
    expect(Jurisdiction.UNKNOWN).toBe('unknown')
  })
})

describe('SchemeType object', () => {
  it('should have all expected values', () => {
    const types = Object.values(SchemeType)
    expect(types).toContain('loan')
    expect(types).toContain('subsidy')
    expect(types).toContain('grant_mix')
  })
})

describe('defaultLocale', () => {
  it('should have all expected default locale keys', () => {
    const expectedKeys = [
      'emptyStateNoSchemes', 'emptyStateNoSchemesMatch', 'errorStateFailed',
      'warningStateStaleData', 'warningStateExpired', 'warningStatePaused',
      'warningStateUnverified', 'infoStateSourceVersion',
      'verificationStatusVerified', 'verificationStatusUnverified',
      'verificationStatusStale', 'verificationStatusExpired',
      'verificationStatusPaused', 'verificationStatusUnavailable',
      'schemeTypeLoan', 'schemeTypeSubsidy', 'schemeTypeGrantMix',
      'interestRateLabel', 'moratoriumPeriodLabel', 'repaymentTenureLabel',
      'beneficiaryContributionLabel', 'maximumFinancingLabel',
      'loanTermsLabel', 'channelPartnerLabel', 'lastVerifiedLabel',
      'sourceUrlLabel', 'fraudWarningLabel', 'repaymentIllustrationLabel',
      'estimateLabel', 'emptyStateExpired', 'emptyStatePaused',
      'emptyStateUnavailable', 'emptyStateUnverified',
    ]

    expectedKeys.forEach((key) => {
      expect(defaultLocale[key]).toBeDefined()
      expect(typeof defaultLocale[key]).toBe('string')
    })
  })
})
