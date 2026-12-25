//
// Concessional Finance Comparison Page
// Feature #3733 | Level 3 Implementation
//
// Plain-language, mobile-first comparison of verified concessional finance and
// livelihood-credit programmes for entrepreneurs with disabilities.
//
// @see https://github.com/GoldRay19/Civic-Help-Setu/issues/3733
//

import React, { useState, useEffect } from 'react'
import {
  VerificationStatus,
  SchemeType,
  Jurisdiction,
  ConcessionalFinanceScheme,
  defaultLocale,
  LocaleStrings,
} from './models.js'

// ---------------------------------------------------------------------------
// Utility: format verification status as label
// ---------------------------------------------------------------------------

function verificationStatusLabel(status: VerificationStatus): string {
  const labels: Record<VerificationStatus, string> = {
    verified: defaultLocale.verificationStatusVerified,
    unverified: defaultLocale.verificationStatusUnverified,
    stale: defaultLocale.verificationStatusStale,
    expired: defaultLocale.verificationStatusExpired,
    paused: defaultLocale.verificationStatusPaused,
    unavailable: defaultLocale.verificationStatusUnavailable,
  }
  return labels[status]
}

// ---------------------------------------------------------------------------
// Utility: format scheme type label
// ---------------------------------------------------------------------------

function schemeTypeLabel(type: SchemeType): string {
  const labels: Record<SchemeType, string> = {
    loan: defaultLocale.schemeTypeLoan,
    subsidy: defaultLocale.schemeTypeSubsidy,
    grant_mix: defaultLocale.schemeTypeGrantMix,
  }
  return labels[type]
}

// ---------------------------------------------------------------------------
// Utility: format repayment illustration
// ---------------------------------------------------------------------------

function formatRepaymentIllustration(
  illustration: ConcessionalFinanceScheme['repaymentIllustration'],
  strings: LocaleStrings,
): string {
  if (!illustration.isEstimate) return strings.repaymentIllustrationLabel

  const parts: Array<string> = []
  parts.push(`${strings.estimateLabel}: ${strings.repaymentIllustrationLabel}`)

  if (illustration.monthlyInstallment !== null) {
    parts.push(
      `₹${illustration.monthlyInstallment.toLocaleString()} / month`,
    )
  }
  if (illustration.totalPayable !== null) {
    parts.push(`₹${illustration.totalPayable.toLocaleString()} total`)
  }
  if (illustration.illustrationPeriod !== null) {
    parts.push(`over ${illustration.illustrationPeriod} months`)
  }

  return parts.join(' · ')
}

// ---------------------------------------------------------------------------
// Utility: format loan terms
// ---------------------------------------------------------------------------

function formatLoanTerms(terms: LoanTerms | null, strings: LocaleStrings): string {
  if (!terms) return 'Not applicable (subsidy/grant)'

  const parts: Array<string> = []

  parts.push(`${strings.interestRateLabel}: ${terms.interestRate}% ${terms.interestType}`)
  if (terms.moratoriumPeriod > 0) {
    parts.push(
      `${strings.moratoriumPeriodLabel}: ${terms.moratoriumPeriod} months`,
    )
  }
  parts.push(
    `${strings.repaymentTenureLabel}: ${terms.repaymentTenure} months`,
  )
  parts.push(
    `${strings.beneficiaryContributionLabel}: ${terms.beneficiaryContribution}%`,
  )
  if (terms.maximumFinancing !== null) {
    parts.push(
      `${strings.maximumFinancingLabel}: ₹${terms.maximumFinancing.toLocaleString()}`,
    )
  }
  if (terms.requiresCollateral) {
    parts.push('Collateral required')
  }
  if (terms.requiresCoApplicant) {
    parts.push('Co-applicant required')
  }

  return parts.join(' · ')
}

// ---------------------------------------------------------------------------
// Utility: format channel partners
// ---------------------------------------------------------------------------

function formatChannelPartners(
  partners: ChannelPartner[],
  strings: LocaleStrings,
): string {
  if (partners.length === 0) return 'Not specified'

  return partners
    .filter((p) => p.isActive)
    .map((p) => {
      const jurisdictionLabel =
        p.jurisdiction === 'unknown'
          ? 'All India'
          : p.jurisdiction.split('_').join(' ')
      return `${p.name} (${jurisdictionLabel})`
    })
    .join(', ')
}

// ---------------------------------------------------------------------------
// ConcessionalFinanceComparisonPage component
// ---------------------------------------------------------------------------

type Props = {
  schemes: ConcessionalFinanceScheme[]
  onSchemeSelect?: (scheme: ConcessionalFinanceScheme) => void
  locale?: Partial<LocaleStrings>
}

type State = {
  loading: boolean
  error: string | null
  selectedScheme: ConcessionalFinanceScheme | null
  filterSchemeType: SchemeType | null
  filterJurisdiction: Jurisdiction | null
  filterVerification: VerificationStatus | null
}

const ConcessionalFinanceComparisonPage: React.FC<Props> = ({
  schemes = [],
  onSchemeSelect,
  locale = {},
}) => {
  const [state, setState] = useState<State>({
    loading: true,
    error: null,
    selectedScheme: null,
    filterSchemeType: null,
    filterJurisdiction: null,
    filterVerification: null,
  })

  const strings: LocaleStrings = {
    ...defaultLocale,
    ...locale,
  }

  // Apply filters
  const filteredSchemes = useMemo(() => {
    let result = [...schemes]

    if (state.filterSchemeType) {
      result = result.filter(
        (s) => s.schemeType === state.filterSchemeType,
      )
    }
    if (state.filterJurisdiction) {
      result = result.filter(
        (s) => s.jurisdiction === state.filterJurisdiction,
      )
    }
    if (state.filterVerification) {
      result = result.filter(
        (s) => s.verificationStatus === state.filterVerification,
      )
    }

    return result
  }, [schemes, state.filterSchemeType, state.filterJurisdiction, state.filterVerification])

  // Handle scheme selection
  const handleSelectScheme = (scheme: ConcessionalFinanceScheme) => {
    setState((prev) => ({
      ...prev,
      selectedScheme: prev.selectedScheme === scheme ? null : scheme,
    }))
    onSchemeSelect?.(scheme)
  }

  // Render empty state
  const renderEmptyState = (): JSX.Element => {
    if (state.loading) {
      return (
        <div
          aria-busy={true}
          aria-label={strings.emptyStateNoSchemes}
          className="empty-state"
        >
          <p>Loading concessional finance schemes…</p>
        </div>
      )
    }

    if (filteredSchemes.length === 0) {
      // Determine which empty state to show
      if (state.filterVerification && state.filterVerification !== 'verified') {
        const statusLabels: Record<VerificationStatus, string> = {
          expired: strings.warningStateExpired,
          paused: strings.warningStatePaused,
          unverified: strings.warningStateUnverified,
          stale: strings.warningStateStaleData,
        }
        return (
          <div
            aria-label={statusLabels[state.filterVerification] || strings.emptyStateNoSchemesMatch}
            className="empty-state"
          >
            <p>
              {statusLabels[state.filterVerification] ||
                strings.emptyStateNoSchemesMatch}
            </p>
          </div>
        )
      }

      // Check if all schemes are expired/paused/unverified/unavailable
      const statuses = filteredSchemes.map((s) => s.verificationStatus)
      const allExpired = statuses.every((s) => s === 'expired')
      const allPaused = statuses.every((s) => s === 'paused')
      const allUnverified = statuses.every((s) => s === 'unverified')
      const allUnavailable = statuses.every((s) => s === 'unavailable')

      if (allExpired) {
        return (
          <div
            aria-label={strings.emptyStateExpired}
            className="empty-state"
          >
            <p>{strings.emptyStateExpired}</p>
          </div>
        )
      }
      if (allPaused) {
        return (
          <div
            aria-label={strings.emptyStatePaused}
            className="empty-state"
          >
            <p>{strings.emptyStatePaused}</p>
          </div>
        )
      }
      if (allUnverified) {
        return (
          <div
            aria-label={strings.emptyStateUnverified}
            className="empty-state"
          >
            <p>{strings.emptyStateUnverified}</p>
          </div>
        )
      }
      if (allUnavailable) {
        return (
          <div
            aria-label={strings.emptyStateUnavailable}
            className="empty-state"
          >
            <p>{strings.emptyStateUnavailable}</p>
          </div>
        )
      }

      return (
        <div
          aria-label={strings.emptyStateNoSchemesMatch}
          className="empty-state"
        >
          <p>{strings.emptyStateNoSchemesMatch}</p>
        </div>
      )
    }

    return null
  }

  // Render verification status badge
  const renderVerificationBadge = (scheme: ConcessionalFinanceScheme): JSX.Element => {
    const statusLabel = verificationStatusLabel(scheme.verificationStatus)
    const isStaleOrWorse =
      scheme.verificationStatus === 'stale' ||
      scheme.verificationStatus === 'expired' ||
      scheme.verificationStatus === 'paused' ||
      scheme.verificationStatus === 'unverified' ||
      scheme.verificationStatus === 'unavailable'

    return (
      <span
        role="status"
        aria-live="polite"
        aria-label={statusLabel}
        className="verification-badge"
        style={{
          display: 'inline-block',
          padding: '2px 6px',
          fontSize: '0.75rem',
          fontWeight: 'bold',
          color: scheme.verificationStatus === 'verified' ? '#155724' : '#dc3545',
          backgroundColor:
            scheme.verificationStatus === 'verified'
              ? '#d4edda'
              : scheme.verificationStatus === 'expired'
                ? '#f8d7da'
                : scheme.verificationStatus === 'paused'
                  ? '#fff3cd'
                  : '#ffeeba',
          borderRadius: '3px',
        }}
      >
        {statusLabel}
      </span>
    )
  }

  // Render scheme card
  const renderSchemeCard = (
    scheme: ConcessionalFinanceScheme,
    index: number,
  ): JSX.Element => {
    const isSelected = state.selectedScheme?.id === scheme.id

    return (
      <section
        key={scheme.id}
        role="button"
        tabIndex={0}
        onClick={() => handleSelectScheme(scheme)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            handleSelectScheme(scheme)
          }
        }}
        aria-selected={!!isSelected}
        aria-label={`Scheme: ${scheme.title}. ${scheme.description}. ${strings.lastVerifiedLabel} ${new Date(
          scheme.lastVerifiedAt,
        ).toLocaleDateString()}. ${strings.sourceUrlLabel} ${scheme.sourceUrl}.`}
        className="scheme-card"
        style={{
          borderLeft: isSelected ? '4px solid #1976d2' : '4px solid transparent',
          transition: 'border-left-color 0.2s',
        }}
      >
        <header className="scheme-header">
          <h3 className="scheme-title" style={{ fontSize: '1.1rem', fontWeight: '600' }}>
            {scheme.title}
          </h3>
          {renderVerificationBadge(scheme)}
        </header>

        <dl className="scheme-details">
          <dt>Type:</dt>
          <dd>
            {schemeTypeLabel(scheme.schemeType)}&nbsp;
            {scheme.verificationStatus !== 'verified' && (
              <span
                style={{
                  color: '#dc3545',
                  fontWeight: 'bold',
                  fontSize: '0.85rem',
                }}
              >
                ({verificationStatusLabel(scheme.verificationStatus)})
              </span>
            )}
          </dd>

          <dt>Jurisdiction:</dt>
          <dd>
            {scheme.jurisdiction === 'unknown'
              ? 'All India'
              : scheme.jurisdiction.split('_').join(' ')}
          </dd>

          <dt>Issuing Authority:</dt>
          <dd>
            {scheme.issuingAuthority}
          </dd>

          <dt>Effective Date:</dt>
          <dd>
            {new Date(scheme.effectiveAt).toLocaleDateString()}
          </dd>

          <dt>Last Verified:</dt>
          <dd>
            {new Date(scheme.lastVerifiedAt).toLocaleDateString()}
          </dd>

          <dt>Eligible Business Purposes:</dt>
          <dd>
            {scheme.eligibleBusinessPurposes
              .map(
                (purpose) =>
                  `${purpose.category}: ${purpose.activities.join(', ')}`,
              )
              .join('; ')}&nbsp;{(scheme.eligibleBusinessPurposes.length > 0
              ? ''
              : 'None specified')}
          </dd>

          {scheme.loanTerms && scheme.schemeType !== 'subsidy' && scheme.schemeType !== 'grant_mix' && (
            <dt>Loan Terms:</dt>
            <dd>
              {formatLoanTerms(scheme.loanTerms, strings)}
            </dd>
          )}

          {scheme.fraudWarning && (
            <dt>⚠️ Fraud Warning:</dt>
            <dd>
              {scheme.fraudWarning}
            </dd>
          )}

          {scheme.repaymentIllustration && (
            <dt>{strings.repaymentIllustrationLabel}:</dt>
            <dd>
              {formatRepaymentIllustration(
                scheme.repaymentIllustration,
                strings,
              )}
            </dd>
          )}

          <dt>Channel Partners:</dt>
          <dd>
            {formatChannelPartners(scheme.channelPartners, strings) || 'Not specified'}
          </dd>
        </dl>
      </section>
    )
  }

  // Render loading or content
  if (state.loading) {
    return (
      <div
        aria-busy={true}
        aria-label={strings.emptyStateNoSchemes}
        className="page-loading"
      >
        <p>Loading concessional finance schemes…</p>
      </div>
    )
  }

  // Render main content
  return (
    <section
      aria-label="Concessional finance comparison for entrepreneurs with disabilities"
      className="comparison-page"
    >
      <header className="page-header">
        <h1 className="page-title" style={{ fontSize: '1.5rem', fontWeight: '700' }}>
          Concessional Finance Comparison
        </h1>
        <p className="page-subtitle" style={{ fontSize: '0.9rem', color: '#666' }}>
          Compare verified concessional finance and livelihood-credit programmes
          for entrepreneurs with disabilities. Every claim traceable to an official
          source.
        </p>
      </header>

      <section className="filters-section" style={{ marginBottom: '1.5rem' }}>
        <div style={{ display: 'grid', gap: '0.5rem', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))' }}>
          <label style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
            <span style={{ fontWeight: '500', fontSize: '0.85rem' }}>Scheme Type:</span>
            <select
              style={{
                padding: '0.25rem 0.5rem',
                fontSize: '0.85rem',
                borderRadius: '4px',
                border: '1px solid #ccc',
              }}
              value={state.filterSchemeType || ''}
              onChange={(e) =>
                setState((prev) => ({
                  ...prev,
                  filterSchemeType:
                    e.target.value === ''
                      ? null
                      : e.target.value as SchemeType,
                })),
              }
            >
              <option value="" disabled>
                All types
              </option>
              <option value="loan">{schemeTypeLabel('loan')}</option>
              <option value="subsidy">{schemeTypeLabel('subsidy')}</option>
              <option value="grant_mix">{schemeTypeLabel('grant_mix')}</option>
            </select>
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
            <span style={{ fontWeight: '500', fontSize: '0.85rem' }}>Jurisdiction:</span>
            <select
              style={{
                padding: '0.25rem 0.5rem',
                fontSize: '0.85rem',
                borderRadius: '4px',
                border: '1px solid #ccc',
              }}
              value={state.filterJurisdiction || ''}
              onChange={(e) => {
                setState((prev) => ({
                  ...prev,
                  filterJurisdiction:
                    e.target.value === ''
                      ? null
                      : e.target.value as Jurisdiction,
                }))
              }}
            >
              <option value="" disabled>
                All jurisdictions
              </option>
              {/* Jurisdiction options would be populated dynamically */}
              <option value="delhi">Delhi</option>
              <option value="maharashtra">Maharashtra</option>
              <option value="kerala">Kerala</option>
            </select>
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
            <span style={{ fontWeight: '500', fontSize: '0.85rem' }}>Verification:</span>
            <select
              style={{
                padding: '0.25rem 0.5rem',
                fontSize: '0.85rem',
                borderRadius: '4px',
                border: '1px solid #ccc',
              }}
              value={state.filterVerification || ''}
              onChange={(e) => {
                setState((prev) => ({
                  ...prev,
                  filterVerification:
                    e.target.value === ''
                      ? null
                      : e.target.value as VerificationStatus,
                }))
              }}
            >
              <option value="" disabled>
                All statuses
              </option>
              <option value="verified">{strings.verificationStatusVerified}</option>
              <option value="unverified">{strings.verificationStatusUnverified}</option>
              <option value="stale">{strings.verificationStatusStale}</option>
              <option value="expired">{strings.verificationStatusExpired}</option>
              <option value="paused">{strings.verificationStatusPaused}</option>
              <option value="unavailable">{strings.verificationStatusUnavailable}</option>
            </select>
          </label>
        </div>
      </section>

      <section className="schemes-grid">
        {state.loading ? (
          <p>Loading concessional finance schemes…</p>
        ) : filteredSchemes.length === 0 ? (
          <div
            aria-label={strings.emptyStateNoSchemesMatch || strings.emptyStateNoSchemes}
            className="empty-state"
          >
            <p>
              {strings.emptyStateNoSchemesMatch || strings.emptyStateNoSchemes}
            </p>
          </div>
        ) : (
          <>
            {filteredSchemes.map((scheme, index) => (
              <div key={scheme.id} style={{ marginBottom: '1.5rem' }}>
                {renderSchemeCard(scheme, index)}
              </div>
            ))}
          </>
        )}
      </section>

      {state.selectedScheme && (
        <div
          aria-label="Selected scheme details"
          className="selected-scheme-detail"
          style={{
            marginTop: '2rem',
            padding: '1.5rem',
            border: '1px solid #e0e0e0',
            borderRadius: '8px',
            backgroundColor: '#fafafa',
          }}
        >
          <h2 className="selected-scheme-title" style={{ fontSize: '1.2rem', fontWeight: '600', marginBottom: '1rem' }}>
            {state.selectedScheme.title}
          </h2>

          <p className="selected-scheme-description" style={{ marginBottom: '1.5rem', fontSize: '0.9rem' }}>
            {state.selectedScheme.description}
          </p>

          <dl className="selected-scheme-details">
            <dt>Scheme Type:</dt>
            <dd>{schemeTypeLabel(state.selectedScheme.schemeType)}</dd>

            <dt>Jurisdiction:</dt>
            <dd>
              {state.selectedScheme.jurisdiction === 'unknown'
                ? 'All India'
                : state.selectedScheme.jurisdiction.split('_').join(' ')}
            </dd>

            <dt>Issuing Authority:</dt>
            <dd>{state.selectedScheme.issuingAuthority}</dd>

            <dt>Effective Date:</dt>
            <dd>{new Date(
              state.selectedScheme.effectiveAt,
            ).toLocaleDateString()}</dd>

            <dt>Last Verified:</dt>
            <dd>{new Date(
              state.selectedScheme.lastVerifiedAt,
            ).toLocaleDateString()}</dd>

            <dt>Source:</dt>
            <dd>
              <a
                href={state.selectedScheme.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  color: '#1976d2',
                  textDecoration: 'underline',
                }}
              >
                {state.selectedScheme.sourceUrl}
              </a>
            </dd>

            {state.selectedScheme.fraudWarning && (
              <dt>⚠️ Fraud Warning:</dt>
              <dd style={{ color: '#dc3545', marginBottom: '1rem' }}>
                {state.selectedScheme.fraudWarning}
              </dd>
            )}

            {state.selectedScheme.repaymentIllustration && (
              <dt>{strings.repaymentIllustrationLabel}:</dt>
              <dd>
                {formatRepaymentIllustration(
                  state.selectedScheme.repaymentIllustration,
                  strings,
                )}
                <p className="estimate-note" style={{
                  fontSize: '0.75rem',
                  color: '#666',
                  marginTop: '0.25rem',
                }}>
                  {strings.estimateLabel}
                </p>
              </dd>
            )}

            {state.selectedScheme.loanTerms && state.selectedScheme.schemeType !== 'subsidy' && state.selectedScheme.schemeType !== 'grant_mix' && (
              <dt>Loan Terms:</dt>
              <dd>{formatLoanTerms(
                state.selectedScheme.loanTerms,
                strings,
              )}</dd>
            )}

            <dt>Eligible Business Purposes:</dt>
            <dd>
              {state.selectedScheme.eligibleBusinessPurposes
                .map(
                  (purpose) =>
                    `${purpose.category}: ${purpose.activities.join(', ')}`,
                )
                .join('; ')}&nbsp;{(state.selectedScheme.eligibleBusinessPurposes.length > 0
                ? ''
                : 'None specified')}
            </dd>

            <dt>Beneficiary Contribution:</dt>
            <dd>
              {state.selectedScheme.beneficiaryContributionRequired
                ? `${state.selectedScheme.beneficiaryContributionPercentage}%`
                : 'Not required'}
            </dd>

            <dt>Channel Partners:</dt>
            <dd>
              {formatChannelPartners(
                state.selectedScheme.channelPartners,
                strings,
              ) || 'Not specified'}
            </dd>
          </dl>

          <hr style={{ margin: '1.5rem 0', borderColor: '#e0e0e0' }} />

          <p className="source-attribution" style={{
            fontSize: '0.75rem',
            color: '#666',
            marginTop: '1rem',
          }}>
            Source version: {state.selectedScheme.versionDate ?
              new Date(state.selectedScheme.versionDate).toLocaleDateString() : 'Unknown'}
            • Last verified: {new Date(
              state.selectedScheme.lastVerifiedAt,
            ).toLocaleDateString()}
          </p>
        </div>
      )}
    </section>
  )
}

// Export utility functions for use in tests and other modules
export {
  verificationStatusLabel,
  schemeTypeLabel,
  formatRepaymentIllustration,
  formatLoanTerms,
  formatChannelPartners,
}

// Default export
export default ConcessionalFinanceComparisonPage