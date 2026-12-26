import { useContext, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { LanguageContext } from '../../context/LanguageContext.jsx';
import { useOptionalAuth } from '../../context/AuthContext.jsx';
import {
  AUTHORITIES,
  CATEGORIES,
  JURISDICTIONS,
  PROCESS_STAGES,
  PUBLISHED_STATUS_FILTERS,
  REVIEW_ACTIONS,
  REVIEW_REASONS,
  buildCitation,
  indexRecords,
  isStaleSource,
  records,
  searchRecords,
  sourceStatus,
  today,
} from './catalog.js';
import ChecklistPanel from './ChecklistPanel.jsx';
import './explorer.css';

const REVIEW_API_URL = '/api/road-safety-audit-review';
const CATALOGUE = indexRecords(records);

function SourceCorrectionForm({ row, entry, auth, onUpdated }) {
  const isAdmin = Boolean(auth?.user?.role === 'admin' && auth?.getSessionToken);
  const [message, setMessage] = useState({ type: 'info', text: '' });
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const action = form.get('action') || 'report';
    const reason = String(form.get('reason') || '').trim();
    const headers = { 'Content-Type': 'application/json' };

    setSubmitting(true);
    setMessage({ type: 'info', text: 'Sending source review request…' });
    try {
      if (action !== 'report') {
        headers.Authorization = 'Bearer ' + (await auth.getSessionToken());
      }
      const res = await fetch(REVIEW_API_URL, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          id: row.id,
          revision: entry.revision,
          action,
          reason,
        }),
      });
      if (!res.ok) {
        if (res.status === 429) {
          setMessage({ type: 'error', text: 'Too many requests. Try again later.' });
        } else if (res.status === 503) {
          setMessage({
            type: 'error',
            text: 'Correction service is currently unavailable. Verify directly with the official authority.',
          });
        } else if (res.status === 409) {
          setMessage({
            type: 'error',
            text: 'This source already has a newer review state. Refresh and try again.',
          });
        } else {
          setMessage({
            type: 'error',
            text: 'Review request was not confirmed. Check the form and try again.',
          });
        }
        return;
      }
      setMessage({
        type: 'info',
        text: isAdmin
          ? 'Review decision recorded in audit history.'
          : 'Correction report recorded. No enquiry or complaint was filed with the government.',
      });
      onUpdated();
    } catch {
      setMessage({
        type: 'error',
        text: 'Network unavailable. Correction report was not sent.',
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <details className="rsa-correction rsa-no-print">
      <summary>Report a source error{isAdmin ? ' or record review' : ''}</summary>
      <p>
        Only the source ID, issue category, and revision are sent to Civic Help Setu maintainers.
        Do not include personal details, case numbers, or confidential records.
      </p>
      {!entry ? (
        <p className="rsa-muted">
          Review service unavailable. Confirm details directly on the official authority portal.
        </p>
      ) : (
        <>
          {entry.reason && (
            <p className="rsa-warning-inline">
              Unverified correction report · {entry.reason}
            </p>
          )}
          {entry.state !== 'retired' && (
            <form onSubmit={handleSubmit}>
              {isAdmin ? (
                <>
                  <label htmlFor={`rsa-action-${row.id}`}>
                    Review decision
                    <select id={`rsa-action-${row.id}`} name="action" defaultValue="approve">
                      {Object.keys(REVIEW_ACTIONS).map((act) => (
                        <option key={act} value={act}>
                          {act}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label htmlFor={`rsa-reason-${row.id}`}>
                    Audit log reason (max 240 chars)
                    <input
                      id={`rsa-reason-${row.id}`}
                      name="reason"
                      required
                      maxLength={240}
                      placeholder="Short neutral verification note"
                    />
                  </label>
                </>
              ) : (
                <label htmlFor={`rsa-reason-${row.id}`}>
                  Source issue category
                  <select id={`rsa-reason-${row.id}`} name="reason" defaultValue={REVIEW_REASONS[0]}>
                    {REVIEW_REASONS.map((reason) => (
                      <option key={reason} value={reason}>
                        {reason}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <button
                type="submit"
                disabled={submitting || (!isAdmin && ['pending', 'revise'].includes(entry.state))}
              >
                {isAdmin ? 'Record decision' : 'Request correction'}
              </button>
            </form>
          )}
        </>
      )}
      {message.text && (
        <p
          className={message.type === 'error' ? 'rsa-alert' : 'rsa-status'}
          role={message.type === 'error' ? 'alert' : 'status'}
        >
          {message.text}
        </p>
      )}
    </details>
  );
}

export default function Explorer({ referenceDate } = {}) {
  const auth = useOptionalAuth();
  return (
    <ExplorerWorkspace
      key={auth?.user?.id || 'guest'}
      auth={auth}
      referenceDate={referenceDate || today()}
    />
  );
}

function ExplorerWorkspace({ auth, referenceDate }) {
  const language = useContext(LanguageContext);
  const t = language?.t || ((_, fallback) => fallback);

  const [jurisdiction, setJurisdiction] = useState('');
  const [authorityId, setAuthorityId] = useState('');
  const [category, setCategory] = useState('');
  const [publishedStatus, setPublishedStatus] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [query, setQuery] = useState('');
  const [queueOnly, setQueueOnly] = useState(false);

  const [reviews, setReviews] = useState({});
  const [sourceState, setSourceState] = useState('loading'); // loading | ready | unavailable | error
  const [statusMessage, setStatusMessage] = useState('Checking live source review status…');
  const [reloadTick, setReloadTick] = useState(0);

  const reload = () => setReloadTick((n) => n + 1);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    let active = true;

    async function loadReviewState() {
      setSourceState('loading');
      setStatusMessage('Checking live source review status…');
      try {
        const res = await fetch(REVIEW_API_URL, {
          signal: controller.signal,
          cache: 'no-store',
        });
        if (!active) return;

        if (res.status === 503) {
          setSourceState('unavailable');
          setStatusMessage(
            'Live review service unavailable. Showing verified catalog references with last-checked dates.',
          );
          return;
        }
        if (!res.ok) {
          setSourceState('error');
          setStatusMessage(
            'Could not load live source review status. Retry or confirm directly with the authority.',
          );
          return;
        }

        const data = await res.json();
        if (!active) return;
        const valid = Object.fromEntries(
          CATALOGUE.filter(
            (r) =>
              Number.isSafeInteger(data?.[r.id]?.revision) &&
              data[r.id].revision >= 0 &&
              ['approved', 'pending', 'revise', 'rejected', 'retired'].includes(data[r.id].state),
          ).map((r) => [r.id, data[r.id]]),
        );

        setReviews(valid);
        setSourceState('ready');
        setStatusMessage(
          Object.keys(valid).length === CATALOGUE.length
            ? 'Live source review status loaded.'
            : 'Partial review status loaded. Confirm missing statuses with the responsible authority.',
        );
      } catch {
        if (!active) return;
        const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
        setSourceState(offline ? 'unavailable' : 'error');
        setStatusMessage(
          offline
            ? 'Offline mode. Showing local catalog references only.'
            : 'Unable to reach source review service. Showing local catalog references only.',
        );
      } finally {
        clearTimeout(timer);
      }
    }

    loadReviewState();
    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [reloadTick]);

  const effectiveJurisdiction = jurisdiction === 'unavailable' ? '' : jurisdiction;
  const filteredRecords =
    jurisdiction === 'unavailable'
      ? []
      : searchRecords(
          CATALOGUE,
          {
            jurisdiction: effectiveJurisdiction,
            authorityId,
            category,
            publishedStatus,
            dateFrom,
            dateTo,
            query,
          },
          reviews,
          referenceDate,
        ).filter((r) => !queueOnly || ['pending', 'revise'].includes(reviews[r.id]?.state));

  const staleCount = filteredRecords.filter((r) => isStaleSource(r, referenceDate)).length;

  function resetFilters() {
    setJurisdiction('');
    setAuthorityId('');
    setCategory('');
    setPublishedStatus('');
    setDateFrom('');
    setDateTo('');
    setQuery('');
    setQueueOnly(false);
  }

  return (
    <section className="section rsa-explorer" aria-labelledby="rsa-explorer-title">
      <div className="container">
        <nav className="rsa-no-print" aria-label="Breadcrumb">
          <Link to="/learn">{t('roadSafetyAudit.back', 'All learning tools')}</Link>
          {' · '}
          <Link to="/road-safety">Road-safety blackspot dashboard</Link>
        </nav>

        <header className="rsa-header">
          <p className="rsa-eyebrow">Civic transparency &amp; process guidance · unofficial</p>
          <h1 id="rsa-explorer-title">
            {t(
              'roadSafetyAudit.title',
              'District Road Safety Audit Recommendation & Corrective Work Follow-up Explorer',
            )}
          </h1>
          <p>
            Find authoritative public portals for road-safety audits and corrective works, inspect
            process stages and document dependencies, prepare an enquiry checklist, and keep
            official records strictly separate from community observations and private notes.
          </p>
          <p className="rsa-disclaimer" role="note">
            <strong>Reliability &amp; privacy notice:</strong> Civic Help Setu does not file
            enquiries, certify road safety, or invent contacts, fees, deadlines, eligibility, or
            outcomes. Always verify directly with the responsible authority. Never enter passwords,
            OTPs, full identity numbers, vehicle plates, or crash-victim details.
          </p>
        </header>

        <section className="rsa-panel rsa-no-print" aria-labelledby="rsa-filters-heading">
          <h2 id="rsa-filters-heading">Filter official public sources</h2>
          <div className="rsa-grid">
            <label htmlFor="rsa-filter-jurisdiction">
              Jurisdiction
              <select
                id="rsa-filter-jurisdiction"
                value={jurisdiction}
                onChange={(e) => setJurisdiction(e.target.value)}
              >
                <option value="">All supported jurisdictions</option>
                {Object.entries(JURISDICTIONS).map(([code, label]) => (
                  <option key={code} value={code}>
                    {label}
                  </option>
                ))}
                <option value="unavailable">Other district / State</option>
              </select>
            </label>

            <label htmlFor="rsa-filter-authority">
              Responsible authority
              <select
                id="rsa-filter-authority"
                value={authorityId}
                onChange={(e) => setAuthorityId(e.target.value)}
              >
                <option value="">All authorities</option>
                {Object.entries(AUTHORITIES).map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
            </label>

            <label htmlFor="rsa-filter-category">
              Category
              <select
                id="rsa-filter-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                <option value="">All categories</option>
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </label>

            <label htmlFor="rsa-filter-status">
              Published review status
              <select
                id="rsa-filter-status"
                value={publishedStatus}
                onChange={(e) => setPublishedStatus(e.target.value)}
              >
                <option value="">All statuses</option>
                {Object.entries(PUBLISHED_STATUS_FILTERS).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </label>

            <label htmlFor="rsa-filter-from">
              Date from
              <input
                id="rsa-filter-from"
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
              />
            </label>

            <label htmlFor="rsa-filter-to">
              Date to
              <input
                id="rsa-filter-to"
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
              />
            </label>

            <label htmlFor="rsa-filter-search" className="rsa-span-all">
              Search titles, authorities, stages, dependencies, or keywords
              <input
                id="rsa-filter-search"
                type="search"
                maxLength={100}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="e.g. tender, RTI, blackspot, NHAI"
              />
            </label>
          </div>

          {auth?.user?.role === 'admin' && (
            <label className="rsa-check-row">
              <input
                type="checkbox"
                checked={queueOnly}
                onChange={(e) => setQueueOnly(e.target.checked)}
              />
              <span>Show review queue only (pending / correction required)</span>
            </label>
          )}

          <div className="rsa-button-row">
            <button type="button" className="rsa-btn-secondary" onClick={resetFilters}>
              Reset filters
            </button>
            <button type="button" onClick={reload} disabled={sourceState === 'loading'}>
              {sourceState === 'loading' ? 'Refreshing…' : 'Refresh review status'}
            </button>
          </div>
        </section>

        <div
          className={`rsa-state-banner rsa-state-${sourceState}`}
          role={sourceState === 'error' ? 'alert' : 'status'}
          aria-live="polite"
          aria-busy={sourceState === 'loading'}
        >
          <strong>
            {filteredRecords.length} {filteredRecords.length === 1 ? 'record' : 'records'}
          </strong>
          {' · '}
          {statusMessage}
          {staleCount > 0 && (
            <span className="rsa-warning-inline">
              {' '}
              · {staleCount} stale {staleCount === 1 ? 'source' : 'sources'} need re-checking.
            </span>
          )}
        </div>

        {sourceState === 'error' && (
          <div className="rsa-panel rsa-error-panel" role="alert">
            <h2>Live review status could not be loaded</h2>
            <p>
              You can continue browsing the catalog references below, or retry connecting to the
              source review service.
            </p>
            <button type="button" onClick={reload}>
              Retry review status
            </button>
          </div>
        )}

        {jurisdiction === 'unavailable' && (
          <div className="rsa-panel rsa-unavailable-panel" role="status">
            <h2>No jurisdiction-specific portal listed yet</h2>
            <p>
              We do not route enquiries to another state or authority when a district-specific
              source is unavailable. Confirm the responsible road-owning agency (NHAI, State PWD,
              District Road Safety Committee, or Municipal body) directly before submitting any
              enquiry.
            </p>
          </div>
        )}

        <section aria-labelledby="rsa-official-heading">
          <div className="rsa-section-tag rsa-tag-official">
            Channel 1 · Official public records &amp; authoritative portals
          </div>
          <h2 id="rsa-official-heading">Authoritative sources &amp; process stages</h2>

          {sourceState === 'loading' && (
            <p className="rsa-muted" aria-live="polite">
              Loading current review status for catalog records…
            </p>
          )}

          {jurisdiction !== 'unavailable' && filteredRecords.length === 0 && (
            <div className="rsa-panel rsa-empty-panel">
              <h3>No matching official records found</h3>
              <p>Try removing keywords, widening your date range, or resetting the filters.</p>
              <button type="button" onClick={resetFilters}>
                Reset all filters
              </button>
            </div>
          )}

          {filteredRecords.map((row) => {
            const entry = reviews[row.id];
            const stateLabel = sourceStatus(row, entry?.state, referenceDate);
            const stale = isStaleSource(row, referenceDate);
            const nextRow = row.nextStepId
              ? CATALOGUE.find((item) => item.id === row.nextStepId)
              : null;

            return (
              <article
                key={row.id}
                className="rsa-record-card"
                data-stale={stale}
                aria-labelledby={`rsa-rec-title-${row.id}`}
              >
                <div className="rsa-card-meta">
                  <span>{row.category}</span>
                  <span>{JURISDICTIONS[row.jurisdiction]}</span>
                  <span>{PROCESS_STAGES[row.processStage]}</span>
                </div>

                <h3 id={`rsa-rec-title-${row.id}`}>{row.title}</h3>

                <p className={stale ? 'rsa-status-badge rsa-status-stale' : 'rsa-status-badge'}>
                  {stateLabel}
                </p>

                {stale && (
                  <p className="rsa-stale-warning" role="note">
                    Stale source warning: last verified on {row.checked} (older than{' '}
                    {row.staleAfterDays} days). Re-check the official portal before relying on this
                    record.
                  </p>
                )}

                <dl className="rsa-source-meta">
                  <div>
                    <dt>Responsible authority</dt>
                    <dd>{AUTHORITIES[row.authorityId]}</dd>
                  </div>
                  <div>
                    <dt>Notice / source type</dt>
                    <dd>{row.noticeType}</dd>
                  </div>
                  <div>
                    <dt>Publication / effective date</dt>
                    <dd>
                      {row.publishedDate || 'Publication date unavailable'} ·{' '}
                      {row.effectiveDate ? `Effective ${row.effectiveDate}` : 'Effective date unavailable'}
                    </dd>
                  </div>
                  <div>
                    <dt>Last verified</dt>
                    <dd>{row.checked}</dd>
                  </div>
                </dl>

                <p className="rsa-print-only">{buildCitation(row, stateLabel)}</p>

                {entry?.state !== 'retired' ? (
                  <>
                    <p>
                      <strong>Published information: </strong>
                      {row.fact}
                    </p>
                    <p>
                      <strong>Enquiry guidance: </strong>
                      {row.tip}
                    </p>

                    <div className="rsa-deps">
                      <strong>Document dependencies to check first:</strong>
                      <ul>
                        {row.dependencies.map((dep) => (
                          <li key={dep}>{dep}</li>
                        ))}
                      </ul>
                    </div>

                    <p>
                      <a href={row.url} target="_blank" rel="noopener noreferrer">
                        Official portal · {row.title} (opens external site)
                      </a>
                    </p>

                    {nextRow && reviews[nextRow.id]?.state !== 'retired' && (
                      <p className="rsa-next-step">
                        <strong>Related next step:</strong> {nextRow.title} ({nextRow.category}) —{' '}
                        <a href={nextRow.url} target="_blank" rel="noopener noreferrer">
                          Open official portal (external)
                        </a>
                      </p>
                    )}
                  </>
                ) : (
                  <p className="rsa-muted">
                    This source entry has been retired. Confirm current procedures directly with the
                    responsible authority.
                  </p>
                )}

                <SourceCorrectionForm
                  row={row}
                  entry={entry}
                  auth={auth}
                  onUpdated={reload}
                />
              </article>
            );
          })}
        </section>

        <ChecklistPanel
          rows={CATALOGUE}
          reviews={reviews}
          jurisdiction={jurisdiction}
          referenceDate={referenceDate}
        />
      </div>
    </section>
  );
}
