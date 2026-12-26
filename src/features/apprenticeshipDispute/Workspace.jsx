import { useContext, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { LanguageContext } from '../../context/LanguageContext';
import { useOptionalAuth } from '../../context/AuthContext';
import {
  assessFreshness,
  correctionReasons,
  detectCatalogConflicts,
  formatCitation,
  indexRecords,
  jurisdictionRuleConfigs,
  jurisdictions,
  moderationActions,
  records,
  recordTypes,
  schemeTracks,
  searchCatalog,
} from './catalog';
import PreparationChecklist from './PreparationChecklist';
import './workspace.css';

const REVIEW_API_URL = '/api/apprenticeship-dispute-review';
const indexedCatalogue = indexRecords(records);
const conflictGroups = detectCatalogConflicts(indexedCatalogue);
const validReviewStates = ['approved', 'pending', 'revise', 'rejected', 'retired'];

function CorrectionControl({ row, entry, auth, onReload }) {
  const isAdmin = auth?.user?.role === 'admin' && typeof auth.getSessionToken === 'function';
  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const action = form.get('action') || 'report';
    const reason = form.get('reason');
    const headers = { 'Content-Type': 'application/json' };

    setSubmitting(true);
    setIsError(false);
    setMessage('Sending review request…');

    try {
      if (action !== 'report') {
        headers.Authorization = `Bearer ${await auth.getSessionToken()}`;
      }
      const response = await fetch(REVIEW_API_URL, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          id: row.id,
          revision: entry.revision,
          action,
          reason,
        }),
      });

      if (!response.ok) {
        setIsError(true);
        if (response.status === 429) {
          setMessage('Too many requests. Please wait before reporting again.');
        } else if (response.status === 409) {
          setMessage('This record changed or already has an active report. Refresh reviews.');
        } else {
          setMessage('Review request was not confirmed. Refresh and try again.');
        }
        return;
      }

      setMessage('Correction report recorded for maintainer review. No dispute was filed.');
      onReload();
    } catch {
      setIsError(true);
      setMessage('Network unavailable. Correction report was not confirmed.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <details className="appdis-correction">
      <summary>
        Report a source error or conflict{isAdmin ? ' / moderate' : ''}
      </summary>
      <p className="appdis-muted">
        Only the source ID, issue category, and revision are sent to maintainers. Do not include
        personal contract details or identity numbers.
      </p>

      {!entry ? (
        <p role="status" className="appdis-muted">
          Live review service unavailable. Confirm details directly with the official authority.
        </p>
      ) : (
        <>
          {entry.reason && (
            <p className="appdis-flag">Unverified report · {entry.reason}</p>
          )}
          {entry.state !== 'retired' && (
            <form onSubmit={handleSubmit} className="appdis-correction-form">
              {isAdmin ? (
                <>
                  <label className="appdis-field">
                    <span>Review decision</span>
                    <select name="action">
                      {Object.keys(moderationActions).map((act) => (
                        <option key={act} value={act}>
                          {act}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="appdis-field">
                    <span>Audit reason (no personal data)</span>
                    <input name="reason" required maxLength={240} />
                  </label>
                </>
              ) : (
                <label className="appdis-field">
                  <span>Source issue category</span>
                  <select name="reason">
                    {correctionReasons.map((reason) => (
                      <option key={reason} value={reason}>
                        {reason}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <button
                type="submit"
                className="appdis-btn appdis-btn-secondary"
                disabled={submitting || (!isAdmin && ['pending', 'revise'].includes(entry.state))}
              >
                {isAdmin ? 'Record decision' : 'Submit correction report'}
              </button>
            </form>
          )}
        </>
      )}

      {message && (
        <p role={isError ? 'alert' : 'status'} className={isError ? 'appdis-alert' : 'appdis-status-msg'}>
          {message}
        </p>
      )}
    </details>
  );
}

export default function ApprenticeshipDisputeWorkspace() {
  const auth = useOptionalAuth();
  return <WorkspaceInner key={auth?.user?.id || 'guest'} auth={auth} />;
}

function WorkspaceInner({ auth }) {
  const language = useContext(LanguageContext);
  const t = language?.t || ((_, fallback) => fallback);

  const [jurisdiction, setJurisdiction] = useState('');
  const [recordType, setRecordType] = useState('');
  const [schemeTrack, setSchemeTrack] = useState('');
  const [freshness, setFreshness] = useState('');
  const [query, setQuery] = useState('');
  const [adminQueueOnly, setAdminQueueOnly] = useState(false);

  const [reviews, setReviews] = useState({});
  const [loadState, setLoadState] = useState('loading'); // loading | ready | partial | error
  const [loadMessage, setLoadMessage] = useState('Loading official source review statuses…');
  const [refreshTick, setRefreshTick] = useState(0);

  const reloadReviews = () => {
    setLoadState('loading');
    setLoadMessage('Loading official source review statuses…');
    setRefreshTick((n) => n + 1);
  };

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    let active = true;

    async function fetchReviews() {
      try {
        const response = await fetch(REVIEW_API_URL, {
          signal: controller.signal,
          cache: 'no-store',
        });
        if (!response.ok) throw new Error('Review API returned an error.');

        const payload = await response.json();
        if (!active) return;

        const validEntries = Object.fromEntries(
          indexedCatalogue
            .filter((row) => {
              const entry = payload?.[row.id];
              return (
                entry &&
                Number.isSafeInteger(entry.revision) &&
                entry.revision >= 0 &&
                validReviewStates.includes(entry.state)
              );
            })
            .map((row) => [row.id, payload[row.id]]),
        );

        setReviews(validEntries);
        if (Object.keys(validEntries).length === indexedCatalogue.length) {
          setLoadState('ready');
          setLoadMessage('Live review statuses loaded.');
        } else {
          setLoadState('partial');
          setLoadMessage('Partial review data loaded. Confirm missing records directly with the authority.');
        }
      } catch {
        if (!active) return;
        setReviews((previous) =>
          Object.fromEntries(
            Object.entries(previous).filter(([, value]) =>
              ['retired', 'pending', 'revise'].includes(value.state),
            ),
          ),
        );
        setLoadState('error');
        setLoadMessage(
          typeof navigator !== 'undefined' && navigator.onLine === false
            ? 'Offline: live review status is unavailable. Showing bundled references only.'
            : 'Review service unavailable: could not load live review status. Showing bundled references only.',
        );
      } finally {
        clearTimeout(timer);
      }
    }

    fetchReviews();

    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [refreshTick]);

  const filteredRecords = searchCatalog(indexedCatalogue, {
    jurisdiction,
    recordType,
    schemeTrack,
    freshness,
    query,
    reviews,
  }).filter((row) => !adminQueueOnly || ['pending', 'revise'].includes(reviews[row.id]?.state));

  const activeRuleConfig =
    Object.hasOwn(jurisdictionRuleConfigs, jurisdiction)
      ? jurisdictionRuleConfigs[jurisdiction]
      : null;

  const isAdmin = auth?.user?.role === 'admin';

  function resetFilters() {
    setJurisdiction('');
    setRecordType('');
    setSchemeTrack('');
    setFreshness('');
    setQuery('');
    setAdminQueueOnly(false);
  }

  return (
    <section className="section appdis-workspace" aria-labelledby="appdis-title">
      <div className="container appdis-container">
        <header className="appdis-header">
          <Link to="/learn" className="appdis-back-link">
            {t('appdis.back', 'Back to all learning tools')}
          </Link>
          <h1 id="appdis-title">
            {t(
              'appdis.title',
              'State Public Apprenticeship Contract & Stipend Dispute Preparation Workspace',
            )}
          </h1>
          <p className="appdis-lead">
            Discover official sources, compare jurisdiction-specific rules, separate verified public
            disclosures from personal observations, and prepare a privacy-safe follow-up checklist.
          </p>
          <div className="appdis-notice-banner" role="note">
            <strong>Competent authority notice:</strong> Civic Help Setu does not adjudicate
            disputes, file grievances, calculate legal entitlement, or guarantee deadlines, fees, or
            outcomes. Always direct formal submissions and decisions to the competent Apprenticeship
            Adviser, RDSDE, Board (BOAT / BOPT), or official grievance portal.
          </div>
        </header>

        <section className="appdis-panel" aria-labelledby="filter-heading">
          <h2 id="filter-heading">Search &amp; filter public records</h2>
          <div className="appdis-grid">
            <label className="appdis-field">
              <span>{t('appdis.jurisdiction', 'Jurisdiction')}</span>
              <select
                value={jurisdiction}
                onChange={(e) => setJurisdiction(e.target.value)}
              >
                <option value="">All covered jurisdictions</option>
                {Object.entries(jurisdictions).map(([code, label]) => (
                  <option key={code} value={code}>
                    {label}
                  </option>
                ))}
                <option value="unavailable">Other state / UT (source unavailable)</option>
              </select>
            </label>

            <label className="appdis-field">
              <span>{t('appdis.recordType', 'Record category')}</span>
              <select
                value={recordType}
                onChange={(e) => setRecordType(e.target.value)}
              >
                <option value="">All categories</option>
                {recordTypes.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </label>

            <label className="appdis-field">
              <span>{t('appdis.schemeTrack', 'Scheme track')}</span>
              <select
                value={schemeTrack}
                onChange={(e) => setSchemeTrack(e.target.value)}
              >
                <option value="">All tracks</option>
                {schemeTracks.map((track) => (
                  <option key={track} value={track}>
                    {track}
                  </option>
                ))}
              </select>
            </label>

            <label className="appdis-field">
              <span>{t('appdis.freshness', 'Source status')}</span>
              <select
                value={freshness}
                onChange={(e) => setFreshness(e.target.value)}
              >
                <option value="">All statuses</option>
                <option value="checked">Source checked</option>
                <option value="conflicting">Conflict / overlap flagged</option>
                <option value="stale">Stale sources</option>
                <option value="needs-review">Pending / needs revision</option>
              </select>
            </label>

            <label className="appdis-field appdis-field-wide">
              <span>{t('appdis.search', 'Search official records and guidance')}</span>
              <input
                type="search"
                maxLength={100}
                value={query}
                placeholder="Example: NATS, stipend, DVET, CPGRAMS, attendance"
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
          </div>

          {isAdmin && (
            <label className="appdis-checkbox-row">
              <input
                type="checkbox"
                checked={adminQueueOnly}
                onChange={(e) => setAdminQueueOnly(e.target.checked)}
              />
              <span>Show only records in review queue (pending / revise)</span>
            </label>
          )}

          <div className="appdis-actions">
            <button type="button" className="appdis-btn appdis-btn-secondary" onClick={resetFilters}>
              Reset filters
            </button>
            <button
              type="button"
              className="appdis-btn appdis-btn-ghost"
              onClick={reloadReviews}
              disabled={loadState === 'loading'}
            >
              Refresh review statuses
            </button>
          </div>

          <div
            className="appdis-status-bar"
            role={loadState === 'error' ? 'alert' : 'status'}
            aria-live="polite"
            aria-busy={loadState === 'loading'}
          >
            <strong>
              {filteredRecords.length} {filteredRecords.length === 1 ? 'record' : 'records'}
            </strong>{' '}
            ·{' '}
            {jurisdiction === 'unavailable'
              ? 'Other state / UT (source unavailable)'
              : jurisdictions[jurisdiction] || 'All covered jurisdictions'}{' '}
            · {loadMessage}
          </div>
        </section>

        {jurisdiction === 'unavailable' && (
          <section className="appdis-panel appdis-panel-unavailable" role="status">
            <h2>Unavailable jurisdiction source</h2>
            <p>
              No state-specific source package is verified for this state or UT yet. Do not reuse
              another state&apos;s portal or rules. Use the National Baseline above
              (Apprenticeship India, NATS, DGT, or CPGRAMS) and confirm the competent state
              Apprenticeship Adviser or regional BOAT / BOPT office directly.
            </p>
          </section>
        )}

        {activeRuleConfig && (
          <section className="appdis-panel appdis-rule-panel" aria-labelledby="rule-config-heading">
            <div className="appdis-layer-badge appdis-badge-official">
              Jurisdiction rule configuration · v{activeRuleConfig.version}
            </div>
            <h2 id="rule-config-heading">{jurisdictions[jurisdiction]} guidance overview</h2>
            <dl className="appdis-meta-grid">
              <div>
                <dt>Applicable framework</dt>
                <dd>{activeRuleConfig.applicableFramework}</dd>
              </div>
              <div>
                <dt>Responsible authority role</dt>
                <dd>{activeRuleConfig.statutoryAuthorityRole}</dd>
              </div>
              <div>
                <dt>Portal scope</dt>
                <dd>{activeRuleConfig.portalScope}</dd>
              </div>
              <div>
                <dt>Effective / Last verified</dt>
                <dd>
                  Effective: {activeRuleConfig.effectiveDate || 'Date unavailable'} · Verified:{' '}
                  {activeRuleConfig.lastVerifiedDate}
                </dd>
              </div>
            </dl>
            <p>
              <strong>Preparation path: </strong>
              {activeRuleConfig.disputePathSummary}
            </p>
            <p className="appdis-flag">
              <strong>Conflict / routing alert: </strong>
              {activeRuleConfig.conflictNote}
            </p>
          </section>
        )}

        <section aria-labelledby="official-directory-heading">
          <h2 id="official-directory-heading">Official disclosures &amp; versioned guidance</h2>
          <p className="appdis-muted">
            Every entry separates read-only official disclosures from unofficial planning notes and
            displays publication/effective dates alongside last-verified dates.
          </p>

          {filteredRecords.length === 0 ? (
            <div className="appdis-panel appdis-empty-state" role="status">
              <h3>No matching records</h3>
              <p>
                {jurisdiction === 'unavailable'
                  ? 'Select a covered jurisdiction or clear the jurisdiction filter to inspect national baseline records.'
                  : 'Try fewer search terms or clear one of the active filters.'}
              </p>
              <button type="button" className="appdis-btn appdis-btn-secondary" onClick={resetFilters}>
                Clear all filters
              </button>
            </div>
          ) : (
            <div className="appdis-record-list">
              {filteredRecords.map((row) => {
                const entry = reviews[row.id];
                const assessment = assessFreshness(row, entry);
                const nextStage = row.nextStageId
                  ? indexedCatalogue.find((item) => item.id === row.nextStageId)
                  : null;
                const peerConflictCount = row.conflictGroup
                  ? (conflictGroups.get(row.conflictGroup) || []).length
                  : 0;

                return (
                  <article
                    key={row.id}
                    className={`appdis-panel appdis-layer-official${assessment.isRetired ? ' appdis-retired' : ''}`}
                    data-layer="official-disclosure"
                    data-source-id={row.id}
                  >
                    <div className="appdis-card-top">
                      <span className="appdis-layer-badge appdis-badge-official">
                        Official disclosure · {row.recordType}
                      </span>
                      <span className="appdis-chip">{jurisdictions[row.jurisdiction]}</span>
                      <span className="appdis-chip">v{row.version}</span>
                      <span className={`appdis-freshness appdis-freshness-${assessment.state}`}>
                        {assessment.label}
                      </span>
                    </div>

                    <h3>{row.title}</h3>
                    <p className="appdis-cite">
                      <strong>Authority:</strong> {row.authority} · <strong>Track:</strong>{' '}
                      {row.schemeTrack} · <strong>ID:</strong> {row.id}
                    </p>
                    <p className="appdis-cite">
                      <strong>Published:</strong> {row.publishedDate || 'Date unavailable'} ·{' '}
                      <strong>Effective:</strong> {row.effectiveDate || 'Date unavailable'} ·{' '}
                      <strong>Last verified:</strong> {row.lastVerifiedDate}
                    </p>
                    <p className="appdis-print-cite">{formatCitation(row, assessment)}</p>

                    {!assessment.isRetired && (
                      <>
                        <p>
                          <strong>Official disclosure: </strong>
                          {row.officialDisclosure}
                        </p>
                        <p className="appdis-tip">
                          <strong>Unofficial planning note: </strong>
                          {row.guidanceNote}
                        </p>
                        {row.conflictNote && (
                          <p className="appdis-flag">
                            <strong>
                              Conflict / overlap flagged
                              {peerConflictCount > 1 ? ` (${peerConflictCount} linked records)` : ''}:{' '}
                            </strong>
                            {row.conflictNote}
                          </p>
                        )}
                        <p className="appdis-link-row">
                          <a href={row.url} target="_blank" rel="noopener noreferrer">
                            Official source: {row.title} (opens external official site)
                          </a>
                        </p>
                        {nextStage && (
                          <p className="appdis-next-step">
                            <strong>Next stage:</strong> {nextStage.title} ({nextStage.recordType})
                          </p>
                        )}
                      </>
                    )}

                    <CorrectionControl
                      row={row}
                      entry={entry}
                      auth={auth}
                      onReload={reloadReviews}
                    />
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <PreparationChecklist
          rows={indexedCatalogue}
          reviews={reviews}
          jurisdiction={jurisdiction}
        />
      </div>
    </section>
  );
}
