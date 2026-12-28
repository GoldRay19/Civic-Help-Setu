/**
 * @file SchoolDirectoryTable.jsx
 * @description Renders versioned official source & authority records with separated
 * official requirements, explanatory tips, maintainer notes, staleness blocking,
 * unavailability cues, deterministic ranking reasons, and external-destination warnings.
 */

import { ExternalLink, AlertTriangle, Flag } from 'lucide-react';
import { safeHttpUrl } from '../../../utils/safeContent.js';

function badgeClassForFreshness(freshness) {
  if (freshness?.canPresentAsCurrentVerified) return 'gsbs-badge gsbs-badge--verified';
  if (freshness?.flags?.includes('UNAVAILABLE_SOURCE') || freshness?.flags?.includes('CONFLICTING_SOURCE')) {
    return 'gsbs-badge gsbs-badge--unavailable';
  }
  return 'gsbs-badge gsbs-badge--stale';
}

export default function SchoolDirectoryTable({
  sources = [],
  rankingExplanation = '',
  lowBandwidth = false,
  loading = false,
  error = null,
  onResetFilters,
  onRetry,
  onFlagCorrection,
}) {
  if (loading) {
    return (
      <div className="gsbs-panel" role="status" aria-live="polite">
        Loading school safety standards and jurisdiction authorities...
      </div>
    );
  }

  if (error) {
    return (
      <div className="gsbs-banner gsbs-banner--danger" role="alert">
        <div>
          <strong>Unable to refresh live directory records:</strong> {error}
        </div>
        {onRetry && (
          <button type="button" className="gsbs-btn" onClick={onRetry}>
            Retry loading
          </button>
        )}
      </div>
    );
  }

  if (!sources || sources.length === 0) {
    return (
      <div className="gsbs-panel" role="status">
        <p>No authoritative records matched your active search or filters.</p>
        {onResetFilters && (
          <button type="button" className="gsbs-btn gsbs-btn--primary" onClick={onResetFilters}>
            Reset filters (keep checklist draft)
          </button>
        )}
      </div>
    );
  }

  return (
    <div>
      {rankingExplanation && (
        <p className="gsbs-meta-list" aria-label="Deterministic ranking explanation">
          <span>
            <strong>Result ordering:</strong> {rankingExplanation}
          </span>
        </p>
      )}

      <div className="gsbs-table-wrap">
        <table className="gsbs-table">
          <thead>
            <tr>
              <th scope="col">Record &amp; Issuing Authority</th>
              <th scope="col">Jurisdiction &amp; Freshness</th>
              <th scope="col">Official Norm vs. Tips &amp; Notes</th>
              <th scope="col">Destination &amp; Review</th>
            </tr>
          </thead>
          <tbody>
            {sources.map((src) => {
              const safeUrl = safeHttpUrl(src.url);
              const freshness = src.freshness || {};
              const isCurrent = Boolean(freshness.canPresentAsCurrentVerified);
              const isUnavailable = src.availabilityState === 'unavailable' || !safeUrl;

              return (
                <tr key={src.id}>
                  <td>
                    <div className="gsbs-meta-list">
                      <code>{src.id}</code>
                      {src.rankExplanation?.reasons?.slice(0, 2).map((reason) => (
                        <span key={reason} className="gsbs-badge gsbs-badge--user">
                          {reason}
                        </span>
                      ))}
                    </div>
                    <strong>{src.title}</strong>
                    <div className="gsbs-meta-list">
                      <span>Issuing authority: {src.issuingAuthority || src.authorityName}</span>
                      {src.localAuthority && <span>Local authority: {src.localAuthority}</span>}
                    </div>
                  </td>

                  <td>
                    <div style={{ marginBottom: '0.35rem' }}>
                      <span className={badgeClassForFreshness(freshness)}>
                        {freshness.displayStatus || 'Unverified'}
                      </span>
                    </div>
                    <div className="gsbs-meta-list">
                      <span>Tier: {src.jurisdictionLevel || 'unspecified'}</span>
                      <span>Scope: {src.jurisdiction}</span>
                    </div>
                    <div className="gsbs-meta-list">
                      <span>Published: {src.publicationDate || 'Not stated on source'}</span>
                      <span>Last verified: {src.lastVerifiedDate || src.reviewedAt || 'Unknown'}</span>
                      {freshness.configuredIntervalDays && (
                        <span>Review cycle: {freshness.configuredIntervalDays}d</span>
                      )}
                    </div>
                    {!isCurrent && (
                      <p className="gsbs-banner gsbs-banner--warn" style={{ marginTop: '0.45rem', marginBottom: 0 }}>
                        <span>
                          <AlertTriangle size={14} aria-hidden="true" />{' '}
                          {isUnavailable
                            ? 'Source unavailable or not centrally indexed. Verify locally with the school or district office.'
                            : 'Stale or unverified status — do not treat these details as current verified facts without re-checking the official portal.'}
                        </span>
                      </p>
                    )}
                  </td>

                  <td>
                    <p style={{ marginTop: 0 }}>
                      <strong>Official requirement:</strong> {src.officialRequirements || 'Not stated.'}
                    </p>
                    {!lowBandwidth && src.explanatoryTips && (
                      <p style={{ marginBottom: '0.4rem' }}>
                        <strong>Explanatory tip (non-statutory):</strong> {src.explanatoryTips}
                      </p>
                    )}
                    {!lowBandwidth && src.maintainerNotes && (
                      <p style={{ marginBottom: 0, fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                        <strong>Maintainer note:</strong> {src.maintainerNotes}
                      </p>
                    )}
                  </td>

                  <td>
                    <div className="gsbs-actions" style={{ flexDirection: 'column', alignItems: 'flex-start' }}>
                      {safeUrl && !isUnavailable ? (
                        <a
                          href={safeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="gsbs-btn"
                        >
                          Open official destination <ExternalLink size={14} aria-hidden="true" />
                        </a>
                      ) : (
                        <span className="gsbs-badge gsbs-badge--unavailable">
                          External link unavailable
                        </span>
                      )}
                      {safeUrl && !isUnavailable && (
                        <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                          Leaves Civic Help Setu (external authority website).
                        </span>
                      )}
                      {onFlagCorrection && (
                        <button
                          type="button"
                          className="gsbs-btn"
                          onClick={() => onFlagCorrection(src.id)}
                        >
                          <Flag size={13} aria-hidden="true" /> Suggest correction
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
