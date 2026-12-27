import { useState } from 'react';
import { safeHttpUrl } from '../../../utils/safeContent.js';
import { detectSensitiveInput } from '../case.js';
import ProvenanceBadge from './ProvenanceBadge.jsx';
import SectionCard from './SectionCard.jsx';

export default function SourceDirectoryPanel({
  sources,
  flaggedIds,
  sourceReports,
  onToggleFlag,
  staleAfterDays,
  searchQuery,
}) {
  const [reportingId, setReportingId] = useState(null);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');

  const privacyWarning = reason ? detectSensitiveInput(reason, { strictNoDigits: false }) : { blocked: false, message: '' };

  function submitFlag(event, sourceId) {
    event.preventDefault();
    if (privacyWarning.blocked) {
      setError(privacyWarning.message);
      return;
    }
    try {
      onToggleFlag(sourceId, reason);
      setReportingId(null);
      setReason('');
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <SectionCard
      id="spd-sources-heading"
      kicker="02 · Official source metadata & verification"
      title="Official records & source freshness"
      badge={<ProvenanceBadge tone="official" text={`Stale alert > ${staleAfterDays} days`} />}
    >
      <p className="spd-muted">
        Always confirm rules, forms, and office contacts directly on the responsible government portal. Sources marked stale or unavailable hide guidance until verified.
      </p>

      {sources.length === 0 ? (
        <div className="spd-empty" role="status">
          {searchQuery?.trim() ? (
            <p>No official source record matches your current search.</p>
          ) : (
            <p>
              No official sources are preloaded for this jurisdiction. Check{' '}
              <a href={safeHttpUrl('https://services.india.gov.in/')} target="_blank" rel="noreferrer">
                services.india.gov.in
              </a>{' '}
              or configure a verified official source rule below.
            </p>
          )}
        </div>
      ) : (
        <ul className="spd-source-list">
          {sources.map((src) => {
            const safeUrl = safeHttpUrl(src.url);
            const isFlagged = flaggedIds.includes(src.id);
            const reportInfo = sourceReports?.[src.id];
            const isStale = src.status === 'stale';
            const isUnavailable = src.status === 'unavailable' || Boolean(src.warning && !isStale && isFlagged);
            const tone = isUnavailable ? 'unavailable' : isStale ? 'stale' : src.provenance === 'user_configured' ? 'user_configured' : 'verified';

            return (
              <li key={src.id} className={`spd-source-card ${src.warning ? 'has-warning' : ''}`}>
                <div className="spd-source-top">
                  <div className="spd-source-badges">
                    <ProvenanceBadge
                      tone={src.provenance === 'user_configured' ? 'user_configured' : 'official'}
                    />
                    <ProvenanceBadge tone={tone} />
                  </div>
                  <h3>{src.title}</h3>
                </div>

                <dl className="spd-meta-grid">
                  <div>
                    <dt>Issuing authority</dt>
                    <dd>{src.authority}</dd>
                  </div>
                  <div>
                    <dt>Jurisdiction</dt>
                    <dd>{src.scope}</dd>
                  </div>
                  <div>
                    <dt>Publication date</dt>
                    <dd>{src.published || 'Not stated on source'}</dd>
                  </div>
                  <div>
                    <dt>Effective date</dt>
                    <dd>{src.effective || 'Not stated on source'}</dd>
                  </div>
                  <div>
                    <dt>Last-verified date</dt>
                    <dd>{src.checked || 'Unknown'}</dd>
                  </div>
                  {src.updated && (
                    <div>
                      <dt>Page updated date</dt>
                      <dd>{src.updated}</dd>
                    </div>
                  )}
                </dl>

                {safeUrl ? (
                  <p className="spd-source-url">
                    <a href={safeUrl} target="_blank" rel="noreferrer">
                      Open official source ({safeUrl})
                    </a>
                  </p>
                ) : (
                  <p className="spd-alert spd-alert--warn" role="alert">
                    Source URL unavailable or failed safety validation. Verify directly with the pension office.
                  </p>
                )}

                {src.warning && (
                  <div className="spd-alert spd-alert--warn" role="alert">
                    <strong>Source warning:</strong> {src.warning}
                    {reportInfo?.reason ? ` Reason noted: ${reportInfo.reason}` : ''}
                  </div>
                )}

                {src.guidance && !src.warning && <p className="spd-guidance">{src.guidance}</p>}

                <div className="spd-inline-actions">
                  {isFlagged ? (
                    <button
                      type="button"
                      className="spd-btn-secondary"
                      onClick={() => onToggleFlag(src.id, '')}
                    >
                      Clear unavailability flag
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="spd-btn-secondary"
                      aria-expanded={reportingId === src.id}
                      onClick={() => {
                        setReportingId(reportingId === src.id ? null : src.id);
                        setError('');
                      }}
                    >
                      Flag unavailable or outdated
                    </button>
                  )}
                </div>

                {reportingId === src.id && !isFlagged && (
                  <form className="spd-mini-form" onSubmit={(e) => submitFlag(e, src.id)}>
                    <label>
                      Why should this source be re-checked? (non-sensitive summary)
                      <input
                        type="text"
                        maxLength={200}
                        value={reason}
                        onChange={(e) => {
                          setReason(e.target.value);
                          setError('');
                        }}
                        placeholder="e.g. Link returned error or circular superseded"
                      />
                    </label>
                    {(privacyWarning.blocked || error) && (
                      <p className="spd-alert spd-alert--error" role="alert">
                        {error || privacyWarning.message}
                      </p>
                    )}
                    <div className="spd-inline-actions">
                      <button type="submit" disabled={privacyWarning.blocked}>
                        Mark source flagged
                      </button>
                      <button
                        type="button"
                        className="spd-btn-secondary"
                        onClick={() => {
                          setReportingId(null);
                          setReason('');
                          setError('');
                        }}
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </SectionCard>
  );
}
