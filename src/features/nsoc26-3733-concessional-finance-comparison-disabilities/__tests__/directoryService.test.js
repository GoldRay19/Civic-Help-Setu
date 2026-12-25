import { describe, it, expect } from 'vitest'
import {
  getSchemes,
  getSchemeById,
  searchSchemes,
  getVerificationStatusCounts,
  getSchemeTypes,
  getJurisdictions,
  getSourceSummary,
  validateSchemeData,
  initialSchemes,
} from '../services/directoryService'
import { ConcessionalFinanceScheme, VerificationStatus, SchemeType, Jurisdiction } from '../models.js'

describe('Concessional Finance Directory Service', () => {
  describe('getSchemes', () => {
    it('should return all schemes by default', async () => {
      const schemes = await getSchemes()
      expect(schemes.length).toBe(5)
    })

    it('should filter by scheme type', async () => {
      const loanSchemes = await getSchemes({ schemeType: 'loan' })
      expect(loanSchemes.length).toBe(2)
      loanSchemes.forEach((s) => expect(s.schemeType).toBe('loan'))
    })

    it('should filter by jurisdiction', async () => {
      const delhiSchemes = await getSchemes({ jurisdiction: 'delhi' })
      expect(delhiSchemes.length).toBe(1)
      delhiSchemes.forEach((s) => expect(s.jurisdiction).toBe('delhi'))
    })

    it('should filter by verification status', async () => {
      const verifiedSchemes = await getSchemes({ verificationStatus: 'verified' })
      expect(verifiedSchemes.length).toBe(3)
      verifiedSchemes.forEach((s) => expect(s.verificationStatus).toBe('verified'))
    })

    it('should filter by issuing authority', async () => {
      const msjeSchemes = await getSchemes({ issuingAuthority: 'Ministry of Social Justice and Empowerment' })
      expect(msjeSchemes.length).toBe(2)
      msjeSchemes.forEach((s) => expect(s.issuingAuthority).toBe('Ministry of Social Justice and Empowerment'))
    })

    it('should exclude expired schemes when includeInactive is false', async () => {
      const activeSchemes = await getSchemes({ includeInactive: false })
      expect(activeSchemes.length).toBe(4)
      activeSchemes.forEach((s) => expect(s.verificationStatus).not.toBe('expired'))
    })

    it('should include only verified schemes when includeUnverified is false', async () => {
      const verifiedOnly = await getSchemes({ includeUnverified: false })
      expect(verifiedOnly.length).toBe(3)
      verifiedOnly.forEach((s) => expect(s.verificationStatus).toBe('verified'))
    })

    it('should search by keyword', async () => {
      const results = await searchSchemes('disability')
      expect(results.length).toBeGreaterThan(0)
      results.forEach((s) =>
        expect(
          s.title.toLowerCase() + s.description.toLowerCase(),
        ).toContain('disability'),
      )
    })
  })

  describe('getSchemeById', () => {
    it('should retrieve a scheme by ID', async () => {
      const scheme = await getSchemeById('fs-3733-001')
      expect(scheme).not.toBeNull()
      expect(scheme?.id).toBe('fs-3733-001')
      expect(scheme?.title).toBe('Concessional Finance for Entrepreneurs with Disabilities')
    })

    it('should return null for non-existent scheme', async () => {
      const scheme = await getSchemeById('fs-3733-nonexistent')
      expect(scheme).toBeNull()
    })
  })

  describe('getVerificationStatusCounts', () => {
    it('should return correct counts for all statuses', () => {
      const counts = getVerificationStatusCounts()
      expect(counts.verified).toBe(3)
      expect(counts.expired).toBe(1)
      expect(counts.paused).toBe(1)
      expect(counts.unverified).toBe(0)
      expect(counts.stale).toBe(0)
      expect(counts.unavailable).toBe(0)
    })
  })

  describe('getSchemeTypes', () => {
    it('should return all scheme types present in the dataset', () => {
      const types = getSchemeTypes()
      expect(types).toContain('loan')
      expect(types).toContain('subsidy')
      expect(types).toContain('grant_mix')
      expect(types.length).toBe(3)
    })
  })

  describe('getJurisdictions', () => {
    it('should return unique jurisdictions', () => {
      const jurisdictions = getJurisdictions()
      expect(jurisdictions).toContain('delhi')
      expect(jurisdictions).toContain('maharashtra')
      expect(jurisdictions).toContain('kerala')
      expect(jurisdictions).toContain('punjab')
      expect(jurisdictions).toContain('unknown')
    })
  })

  describe('getSourceSummary', () => {
    it('should return source summary with correct totals', () => {
      const summary = getSourceSummary()
      expect(summary.totalSchemes).toBe(5)
      expect(summary.verifiedSchemes).toBe(3)
      expect(typeof summary.lastVerifiedOverall).toBe('string')
    })

    it('should include source details for all schemes', () => {
      const summary = getSourceSummary()
      expect(Array.isArray(summary.sources)).toBe(true)
      expect(summary.sources.length).toBe(5)
    })
  })

  describe('validateSchemeData', () => {
    it('should validate a complete scheme as valid', () => {
      const completeScheme = {
        id: 'test-001',
        title: 'Test Scheme',
        description: 'A test scheme',
        schemeType: 'loan',
        issuingAuthority: 'Test Authority',
        effectiveAt: '2024-01-01T00:00:00.000Z',
        jurisdiction: 'delhi',
        eligibleBusinessPurposes: [],
        loanTerms: {
          interestRate: 5,
          interestType: 'fixed',
          moratoriumPeriod: 12,
          repaymentTenure: 60,
          hasGracePeriod: true,
          gracePeriod: 6,
          beneficiaryContribution: 10,
          maximumFinancing: 500000,
          requiresCollateral: false,
          collateralType: null,
          guarantorCoverage: null,
          requiresCoApplicant: false,
        },
        beneficiaryContributionRequired: true,
        beneficiaryContributionPercentage: 10,
        channelPartners: [],
        verificationStatus: 'verified',
        lastVerifiedAt: new Date().toISOString(),
        sourceUrl: 'https://example.gov.in/test',
        versionDate: new Date().toISOString(),
        history: [],
        fraudWarning: null,
        repaymentIllustration: {
          monthlyInstallment: 8500,
          totalPayable: 510000,
          illustrationPeriod: 60,
          isEstimate: true,
        },
        accessibility: {
          screenReaderCompatible: true,
          highContrastSupport: true,
          scalableText: true,
          mobileFriendly: true,
          keyboardNavigable: true,
        },
      }

      const result = validateSchemeData(completeScheme)
      expect(result.valid).toBe(true)
      expect(result.missingFields.length).toBe(0)
      expect(result.warnings.length).toBe(0)
    })

    it('should flag missing title', () => {
      const schemeWithoutTitle = {
        id: 'test-002',
        title: '',
        description: 'A test scheme',
        schemeType: 'loan',
        issuingAuthority: 'Test Authority',
        effectiveAt: '2024-01-01T00:00:00.000Z',
        jurisdiction: 'delhi',
        eligibleBusinessPurposes: [],
        loanTerms: {
          interestRate: 5,
          interestType: 'fixed',
          moratoriumPeriod: 12,
          repaymentTenure: 60,
          hasGracePeriod: true,
          gracePeriod: 6,
          beneficiaryContribution: 10,
          maximumFinancing: 500000,
          requiresCollateral: false,
          collateralType: null,
          guarantorCoverage: null,
          requiresCoApplicant: false,
        },
        beneficiaryContributionRequired: true,
        beneficiaryContributionPercentage: 10,
        channelPartners: [],
        verificationStatus: 'verified',
        lastVerifiedAt: new Date().toISOString(),
        sourceUrl: 'https://example.gov.in/test',
        versionDate: new Date().toISOString(),
        history: [],
        fraudWarning: null,
        repaymentIllustration: {
          monthlyInstallment: 8500,
          totalPayable: 510000,
          illustrationPeriod: 60,
          isEstimate: true,
        },
        accessibility: {
          screenReaderCompatible: true,
          highContrastSupport: true,
          scalableText: true,
          mobileFriendly: true,
          keyboardNavigable: true,
        },
      }

      const result = validateSchemeData(schemeWithoutTitle)
      expect(result.valid).toBe(false)
      expect(result.missingFields).toContain('title')
      expect(result.warnings).toContain('Scheme title is missing')
    })

    it('should flag missing source URL', () => {
      const schemeWithoutSource = {
        id: 'test-003',
        title: 'Test Scheme',
        description: 'A test scheme',
        schemeType: 'loan',
        issuingAuthority: 'Test Authority',
        effectiveAt: '2024-01-01T00:00:00.000Z',
        jurisdiction: 'delhi',
        eligibleBusinessPurposes: [],
        loanTerms: {
          interestRate: 5,
          interestType: 'fixed',
          moratoriumPeriod: 12,
          repaymentTenure: 60,
          hasGracePeriod: true,
          gracePeriod: 6,
          beneficiaryContribution: 10,
          maximumFinancing: 500000,
          requiresCollateral: false,
          collateralType: null,
          guarantorCoverage: null,
          requiresCoApplicant: false,
        },
        beneficiaryContributionRequired: true,
        beneficiaryContributionPercentage: 10,
        channelPartners: [],
        verificationStatus: 'verified',
        lastVerifiedAt: new Date().toISOString(),
        sourceUrl: '',
        versionDate: new Date().toISOString(),
        history: [],
        fraudWarning: null,
        repaymentIllustration: {
          monthlyInstallment: 8500,
          totalPayable: 510000,
          illustrationPeriod: 60,
          isEstimate: true,
        },
        accessibility: {
          screenReaderCompatible: true,
          highContrastSupport: true,
          scalableText: true,
          mobileFriendly: true,
          keyboardNavigable: true,
        },
      }

      const result = validateSchemeData(schemeWithoutSource)
      expect(result.valid).toBe(false)
      expect(result.missingFields).toContain('sourceUrl')
      expect(result.warnings).toContain('Source URL is missing')
    })

    it('should flag loan terms missing for loan-type scheme', () => {
      const schemeWithoutLoanTerms = {
        id: 'test-004',
        title: 'Test Scheme',
        description: 'A test scheme',
        schemeType: 'loan',
        issuingAuthority: 'Test Authority',
        effectiveAt: '2024-01-01T00:00:00.000Z',
        jurisdiction: 'delhi',
        eligibleBusinessPurposes: [],
        loanTerms: null,
        beneficiaryContributionRequired: true,
        beneficiaryContributionPercentage: 10,
        channelPartners: [],
        verificationStatus: 'verified',
        lastVerifiedAt: new Date().toISOString(),
        sourceUrl: 'https://example.gov.in/test',
        versionDate: new Date().toISOString(),
        history: [],
        fraudWarning: null,
        repaymentIllustration: {
          monthlyInstallment: 8500,
          totalPayable: 510000,
          illustrationPeriod: 60,
          isEstimate: true,
        },
        accessibility: {
          screenReaderCompatible: true,
          highContrastSupport: true,
          scalableText: true,
          mobileFriendly: true,
          keyboardNavigable: true,
        },
      }

      const result = validateSchemeData(schemeWithoutLoanTerms)
      expect(result.valid).toBe(false)
      expect(result.missingFields).toContain('loanTerms')
      expect(result.warnings).toContain('Loan terms are missing for a loan-type scheme')
    })

    it('should flag non-verified scheme without fraud warning', () => {
      const unverifiedScheme = {
        id: 'test-005',
        title: 'Test Scheme',
        description: 'A test scheme',
        schemeType: 'subsidy',
        issuingAuthority: 'Test Authority',
        effectiveAt: '2024-01-01T00:00:00.000Z',
        jurisdiction: 'delhi',
        eligibleBusinessPurposes: [],
        loanTerms: null,
        beneficiaryContributionRequired: false,
        beneficiaryContributionPercentage: null,
        channelPartners: [],
        verificationStatus: 'unverified',
        lastVerifiedAt: new Date().toISOString(),
        sourceUrl: 'https://example.gov.in/test',
        versionDate: new Date().toISOString(),
        history: [],
        fraudWarning: null,
        repaymentIllustration: {
          monthlyInstallment: null,
          totalPayable: null,
          illustrationPeriod: null,
          isEstimate: true,
        },
        accessibility: {
          screenReaderCompatible: true,
          highContrastSupport: true,
          scalableText: true,
          mobileFriendly: true,
          keyboardNavigable: true,
        },
      }

      const result = validateSchemeData(unverifiedScheme)
      expect(result.valid).toBe(false)
      expect(result.warnings).toContain(
        'Non-verified scheme without fraud warning — add transparency',
      )
    })

    it('should warn loan terms present for subsidy-type scheme', () => {
      const schemeWithLoanTerms = {
        id: 'test-006',
        title: 'Test Scheme',
        description: 'A test scheme',
        schemeType: 'subsidy',
        issuingAuthority: 'Test Authority',
        effectiveAt: '2024-01-01T00:00:00.000Z',
        jurisdiction: 'delhi',
        eligibleBusinessPurposes: [],
        loanTerms: {
          interestRate: 5,
          interestType: 'fixed',
          moratoriumPeriod: 12,
          repaymentTenure: 60,
          hasGracePeriod: true,
          gracePeriod: 6,
          beneficiaryContribution: 10,
          maximumFinancing: 500000,
          requiresCollateral: false,
          collateralType: null,
          guarantorCoverage: null,
          requiresCoApplicant: false,
        },
        beneficiaryContributionRequired: false,
        beneficiaryContributionPercentage: null,
        channelPartners: [],
        verificationStatus: 'verified',
        lastVerifiedAt: new Date().toISOString(),
        sourceUrl: 'https://example.gov.in/test',
        versionDate: new Date().toISOString(),
        history: [],
        fraudWarning: null,
        repaymentIllustration: {
          monthlyInstallment: null,
          totalPayable: null,
          illustrationPeriod: null,
          isEstimate: true,
        },
        accessibility: {
          screenReaderCompatible: true,
          highContrastSupport: true,
          scalableText: true,
          mobileFriendly: true,
          keyboardNavigable: true,
        },
      }

      const result = validateSchemeData(schemeWithLoanTerms)
      expect(result.valid).toBe(true)
      expect(result.warnings).toContain('Loan terms present for a subsidy-type scheme')
    })
  })
})
