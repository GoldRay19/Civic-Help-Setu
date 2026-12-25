// Concessional Finance Directory Service
// Feature #3733 | Level 3 Implementation

import {
  ConcessionalFinanceScheme,
  defaultLocale,
} from '../models.js'

// Initial schema for concessional finance schemes
export const initialSchemes = [
  {
    id: 'fs-3733-001',
    title: 'Concessional Finance for Entrepreneurs with Disabilities',
    description:
      'Concessional finance scheme for persons with disabilities starting micro-enterprises.',
    schemeType: 'loan',
    issuingAuthority: 'Ministry of Social Justice and Empowerment',
    effectiveAt: '2024-04-01T00:00:00.000Z',
    jurisdiction: 'delhi',
    eligibleBusinessPurposes: [
      {
        category: 'Manufacturing',
        activities: ['food processing', 'handicrafts'],
        sectorRestriction: null,
        excludedActivities: [],
      },
    ],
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
    channelPartners: [
      {
        id: 'partner-001',
        name: 'State Bank of India',
        partnerType: 'bank',
        authority: 'Ministry of Finance',
        jurisdiction: 'delhi',
        isActive: true,
        lastVerifiedAt: new Date().toISOString(),
        sourceUrl: 'https://www.sbi.co.in',
        versionDate: new Date().toISOString(),
        history: [],
      },
    ],
    verificationStatus: 'verified',
    lastVerifiedAt: new Date().toISOString(),
    sourceUrl: 'https://www.msje.gov.in/schemes/disability-finance',
    versionDate: new Date().toISOString(),
    history: [],
    fraudWarning:
      'Be aware of agents asking for payment to secure this government scheme.',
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
  },
  {
    id: 'fs-3733-002',
    title: 'Capital Subsidy for Assistive Technology',
    description:
      'Capital subsidy for purchase of assistive technology for self-employment.',
    schemeType: 'subsidy',
    issuingAuthority: 'Ministry of Social Justice and Empowerment',
    effectiveAt: '2024-03-15T00:00:00.000Z',
    jurisdiction: 'maharashtra',
    eligibleBusinessPurposes: [
      {
        category: 'Assistive Technology',
        activities: ['screen readers', 'mobility devices'],
        sectorRestriction: null,
        excludedActivities: [],
      },
    ],
    loanTerms: null,
    beneficiaryContributionRequired: false,
    beneficiaryContributionPercentage: null,
    channelPartners: [],
    verificationStatus: 'verified',
    lastVerifiedAt: new Date().toISOString(),
    sourceUrl: 'https://www.msje.gov.in/schemes/at-subsidy',
    versionDate: new Date().toISOString(),
    history: [],
    fraudWarning:
      'Only purchase from authorized vendors listed on the official portal.',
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
  },
  {
    id: 'fs-3733-003',
    title: 'PM Vishwakarma Scheme for Disabled Artisans',
    description:
      'Concessional finance and toolkit support for disabled artisans.',
    schemeType: 'grant_mix',
    issuingAuthority: 'Ministry of MSME',
    effectiveAt: '2024-02-10T00:00:00.000Z',
    jurisdiction: 'kerala',
    eligibleBusinessPurposes: [
      {
        category: 'Traditional Crafts',
        activities: ['handloom weaving', 'pottery'],
        sectorRestriction: null,
        excludedActivities: [],
      },
    ],
    loanTerms: {
      interestRate: 3,
      interestType: 'fixed',
      moratoriumPeriod: 6,
      repaymentTenure: 48,
      hasGracePeriod: true,
      gracePeriod: 3,
      beneficiaryContribution: 5,
      maximumFinancing: 200000,
      requiresCollateral: false,
      collateralType: null,
      guarantorCoverage: 100000,
      requiresCoApplicant: true,
    },
    beneficiaryContributionRequired: true,
    beneficiaryContributionPercentage: 5,
    channelPartners: [],
    verificationStatus: 'verified',
    lastVerifiedAt: new Date().toISOString(),
    sourceUrl: 'https://www.msme.gov.in/vishwakarma-disabled',
    versionDate: new Date().toISOString(),
    history: [],
    fraudWarning:
      'PM Vishwakarma scheme is free to apply. Official channels only.',
    repaymentIllustration: {
      monthlyInstallment: 4200,
      totalPayable: 201600,
      illustrationPeriod: 48,
      isEstimate: true,
    },
    accessibility: {
      screenReaderCompatible: true,
      highContrastSupport: true,
      scalableText: true,
      mobileFriendly: true,
      keyboardNavigable: true,
    },
  },
  {
    id: 'fs-3733-004',
    title: 'Pre-2024 Disability Enterprise Scheme',
    description:
      'An older scheme that was active before 2024.',
    schemeType: 'loan',
    issuingAuthority: 'Former Department of Disability Affairs',
    effectiveAt: '2021-01-01T00:00:00.000Z',
    jurisdiction: 'unknown',
    eligibleBusinessPurposes: [],
    loanTerms: {
      interestRate: 6,
      interestType: 'fixed',
      moratoriumPeriod: 6,
      repaymentTenure: 36,
      hasGracePeriod: false,
      gracePeriod: null,
      beneficiaryContribution: 15,
      maximumFinancing: 200000,
      requiresCollateral: true,
      collateralType: 'fixed asset',
      guarantorCoverage: 50000,
      requiresCoApplicant: true,
    },
    beneficiaryContributionRequired: true,
    beneficiaryContributionPercentage: 15,
    channelPartners: [],
    verificationStatus: 'expired',
    lastVerifiedAt: '2021-06-01T00:00:00.000Z',
    sourceUrl: 'https://example.gov.in/pre-2024-scheme',
    versionDate: '2021-01-01T00:00:00.000Z',
    history: [],
    fraudWarning:
      'This scheme has expired. Do not apply.',
    repaymentIllustration: {
      monthlyInstallment: 5500,
      totalPayable: 198000,
      illustrationPeriod: 36,
      isEstimate: true,
    },
    accessibility: {
      screenReaderCompatible: true,
      highContrastSupport: true,
      scalableText: true,
      mobileFriendly: true,
      keyboardNavigable: true,
    },
  },
  {
    id: 'fs-3733-005',
    title: 'State-level Disability Startup Incubator',
    description:
      'State-supported incubator programme currently paused for revision.',
    schemeType: 'grant_mix',
    issuingAuthority: 'Department of Disability Welfare',
    effectiveAt: '2023-07-01T00:00:00.000Z',
    jurisdiction: 'punjab',
    eligibleBusinessPurposes: [
      {
        category: 'Startup Ventures',
        activities: ['tech startups', 'social enterprises'],
        sectorRestriction: null,
        excludedActivities: [],
      },
    ],
    loanTerms: null,
    beneficiaryContributionRequired: false,
    beneficiaryContributionPercentage: null,
    channelPartners: [],
    verificationStatus: 'paused',
    lastVerifiedAt: '2024-01-15T00:00:00.000Z',
    sourceUrl: 'https://www.punjab.gov.in/disability-incubator',
    versionDate: new Date().toISOString(),
    history: [],
    fraudWarning:
      'This scheme is currently paused for revision.',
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
  },
]

// getSchemes - returns all schemes or filtered by params
export function getSchemes(params) {
  let result = initialSchemes
  if (params) {
    if (params.schemeType) {
      result = result.filter((s) => s.schemeType === params.schemeType)
    }
    if (params.jurisdiction) {
      result = result.filter((s) => s.jurisdiction === params.jurisdiction)
    }
    if (params.verificationStatus) {
      result = result.filter((s) => s.verificationStatus === params.verificationStatus)
    }
    if (params.issuingAuthority) {
      result = result.filter((s) => s.issuingAuthority === params.issuingAuthority)
    }
    if (params.includeInactive === false) {
      result = result.filter((s) => s.verificationStatus !== 'expired')
    }
    if (params.includeUnverified === false) {
      result = result.filter((s) => s.verificationStatus === 'verified')
    }
  }
  return result
}

// getSchemeById - returns a single scheme by ID
export function getSchemeById(id) {
  return initialSchemes.find((s) => s.id === id) || null
}

// searchSchemes - searches by keyword in title or description
export function searchSchemes(keyword) {
  const lowerKeyword = keyword.toLowerCase()
  return initialSchemes.filter(
    (s) =>
      s.title.toLowerCase().includes(lowerKeyword) ||
      s.description.toLowerCase().includes(lowerKeyword) ||
      s.issuingAuthority.toLowerCase().includes(lowerKeyword)
  )
}

// getVerificationStatusCounts - returns counts by status
export function getVerificationStatusCounts() {
  const counts = {
    verified: 0,
    unverified: 0,
    stale: 0,
    expired: 0,
    paused: 0,
    unavailable: 0,
  }
  initialSchemes.forEach((s) => {
    if (counts.hasOwnProperty(s.verificationStatus)) {
      counts[s.verificationStatus]++
    }
  })
  return counts
}

// getSchemeTypes - returns unique scheme types
export function getSchemeTypes() {
  const types = new Set()
  initialSchemes.forEach((s) => types.add(s.schemeType))
  return Array.from(types)
}

// getJurisdictions - returns unique jurisdictions
export function getJurisdictions() {
  const jurisdictions = new Set()
  initialSchemes.forEach((s) => jurisdictions.add(s.jurisdiction))
  return Array.from(jurisdictions)
}

// getSourceSummary - returns summary of source provenance
export function getSourceSummary() {
  const verifiedSchemes = initialSchemes.filter(
    (s) => s.verificationStatus === 'verified',
  )
  let lastVerifiedOverall = null
  if (verifiedSchemes.length > 0) {
    const dates = verifiedSchemes.map((s) => new Date(s.lastVerifiedAt))
    const latest = new Date(Math.max(...dates.map((d) => d.getTime())))
    lastVerifiedOverall = latest.toISOString()
  }
  const sources = initialSchemes.map((s) => ({
    url: s.sourceUrl,
    verifiedAt: s.lastVerifiedAt,
    jurisdiction: s.jurisdiction,
  }))
  return {
    totalSchemes: initialSchemes.length,
    verifiedSchemes: verifiedSchemes.length,
    lastVerifiedOverall,
    sources,
  }
}

// validateSchemeData - validates required provenance fields
export function validateSchemeData(scheme) {
  const missingFields = []
  const warnings = []
  let valid = true

  if (!scheme.title || scheme.title.trim() === '') {
    missingFields.push('title')
    warnings.push('Scheme title is missing')
    valid = false
  }
  if (!scheme.issuingAuthority || scheme.issuingAuthority.trim() === '') {
    missingFields.push('issuingAuthority')
    warnings.push('Issuing authority is missing')
    valid = false
  }
  if (!scheme.effectiveAt) {
    missingFields.push('effectiveAt')
    warnings.push('Effective date is missing')
    valid = false
  }
  if (!scheme.jurisdiction || scheme.jurisdiction === 'unknown') {
    missingFields.push('jurisdiction')
    warnings.push('Jurisdiction is missing or unknown')
    valid = false
  }
  if (!scheme.sourceUrl) {
    missingFields.push('sourceUrl')
    warnings.push('Source URL is missing')
    valid = false
  }
  if (!scheme.lastVerifiedAt) {
    missingFields.push('lastVerifiedAt')
    warnings.push('Last verified date is missing')
    valid = false
  }

  // Scheme-type-specific checks
  if (scheme.schemeType === 'loan' && !scheme.loanTerms) {
    missingFields.push('loanTerms')
    warnings.push('Loan terms are missing for a loan-type scheme')
    valid = false
  }
  if (scheme.schemeType === 'subsidy' && scheme.loanTerms) {
    warnings.push('Loan terms present for a subsidy-type scheme')
  }
  if (scheme.schemeType === 'grant_mix' && !scheme.loanTerms) {
    warnings.push('Loan terms absent for a grant-mix scheme')
  }

  // Fraud warning check for non-verified schemes
  if (
    scheme.verificationStatus !== 'verified' &&
    !scheme.fraudWarning
  ) {
    warnings.push(
      'Non-verified scheme without fraud warning — add transparency',
    )
    valid = false
  }

  return {
    valid,
    missingFields,
    warnings,
  }
}
