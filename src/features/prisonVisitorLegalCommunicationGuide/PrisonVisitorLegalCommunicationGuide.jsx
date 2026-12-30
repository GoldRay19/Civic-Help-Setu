import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CATALOG_LAST_REVIEWED,
  EXCLUDED_ITEMS,
  GUIDE_RECORDS,
  JURISDICTIONS,
  LINK_MAX_AGE_DAYS,
  READINESS_CHECKLIST,
  STALE_AFTER_DAYS,
  TOPICS,
} from './catalog.js';
import {
  buildGuideSummaryText,
  evaluateConfirmationRequirement,
  evaluateFreshness,
  evaluateLinkStatus,
  filterGuideRecords,
  normalizeGuidePayload,
  resolveJurisdictionGuide,
  scanTextForSafetyIssues,
} from './engine.js';
import './workspace.css';

const DEFAULT_PAYLOAD = { records: GUIDE_RECORDS };

function defaultLoader() {
  return Promise.resolve(DEFAULT_PAYLOAD);
}

const TOPIC_LABELS = new Map(TOPICS.map((t) => [t.id, t.label]));
const JURISDICTION_META = new Map(JURISDICTIONS.map((j) => [j.id, j]));

function formatLinkBadgeLabel(link) {
  if (link.status === 'invalid-or-unofficial') return 'Unofficial / invalid link';
  if (link.status === 'outdated') return 'Outdated link — verify before use';
  if (link.status === 'redirected') return 'Redirected link — confirm URL';
  return 'Official link checked';
}

function RecordCard({ record, asOfDate }) {
  const freshness = evaluateFreshness(record, asOfDate, STALE_AFTER_DAYS);
  const link = evaluateLinkStatus(record, asOfDate, LINK_MAX_AGE_DAYS);
  const confirmation = evaluateConfirmationRequirement(record, asOfDate);
  const topicLabel = TOPIC_LABELS.get(record.topic) || record.topic;
  const flagged = link.flagged || freshness.status === 'stale';

  return (
    <article className={`pvlg-card${flagged ? ' pvlg-card-flagged' : ''}`}>
      <div className="pvlg-card-badges">
        <span className="pvlg-badge pvlg-badge-jurisdiction">{record.jurisdiction}</span>
        <span className="pvlg-badge pvlg-badge-topic">{topicLabel}</span>
        {confirmation.required ? (
          <span className="pvlg-badge pvlg-badge-warn">Direct confirmation required</span>
        ) : (
          <span className="pvlg-badge pvlg-badge-ok">General published rule</span>
        )}
        {link.flagged && (
          <span className="pvlg-badge pvlg-badge-danger">{formatLinkBadgeLabel(link)}</span>
        )}
        {freshness.status === 'stale' && (
          <span className="pvlg-badge pvlg-badge-warn">
            Stale ({freshness.ageDays}d &gt; {STALE_AFTER_DAYS}d)
          </span>
        )}
      </div>

      <h4>{record.title}</h4>
      <p>{record.summary}</p>

      <div className="pvlg-dates" aria-label="Source update dates">
        <span>
          <strong>Published:</strong> {record.publishedDate}
        </span>
        <span>
          <strong>Effective:</strong> {record.effectiveDate}
        </span>
        <span>
          <strong>Last verified:</strong> {record.lastVerifiedDate}
        </span>
        <span>
          <strong>Link checked:</strong> {record.lastLinkCheckedDate}
        </span>
      </div>

      {link.flagged && (
        <div className="pvlg-callout pvlg-callout-link" role="note">
          <strong>Outdated or flagged link:</strong> {link.reason}
        </div>
      )}

      {confirmation.required && (
        <div className="pvlg-callout pvlg-callout-confirm" role="note">
          <strong>Why direct confirmation is required:</strong> {confirmation.reason}
          <br />
          <strong>Confirm with:</strong> {confirmation.channel}
        </div>
      )}

      <div className="pvlg-card-footer">
        <span style={{ fontSize: '0.82rem', color: '#334e68' }}>
          {record.officialAuthority}
        </span>
        <a
          className="pvlg-link"
          href={record.sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
        >
          {link.flagged ? 'Open official source (verify URL)' : 'Open official source'}
        </a>
      </div>
    </article>
  );
}

export default function PrisonVisitorLegalCommunicationGuide({
  loadData = defaultLoader,
  asOfDate = CATALOG_LAST_REVIEWED,
}) {
  const [status, setStatus] = useState('loading');
  const [errorMessage, setErrorMessage] = useState('');
  const [catalog, setCatalog] = useState({
    records: [],
    rejectedCount: 0,
    staleCount: 0,
    outdatedLinkCount: 0,
    directConfirmationCount: 0,
  });

  const [jurisdiction, setJurisdiction] = useState('all');
  const [topic, setTopic] = useState('all');
  const [confirmationFilter, setConfirmationFilter] = useState('all');
  const [linkHealthFilter, setLinkHealthFilter] = useState('all');
  const [onlyStale, setOnlyStale] = useState(false);
  const [query, setQuery] = useState('');

  const [checkedIds, setCheckedIds] = useState([]);
  const [prepNote, setPrepNote] = useState('');
  const [actionMessage, setActionMessage] = useState('');

  const loadDataRef = useRef(loadData);

  useEffect(() => {
    loadDataRef.current = loadData;
  }, [loadData]);

  const fetchSources = useCallback(async () => {
    setStatus('loading');
    setErrorMessage('');
    try {
      const payload = await loadDataRef.current();
      const normalized = normalizeGuidePayload(payload, asOfDate);
      if (normalized.error) {
        setErrorMessage(normalized.error);
        setStatus('error');
        return;
      }
      setCatalog(normalized);
      setStatus('ready');
    } catch (err) {
      setErrorMessage(
        err instanceof Error && err.message
          ? err.message
          : 'Failed to retrieve verified official records.'
      );
      setStatus('error');
    }
  }, [asOfDate]);

  useEffect(() => {
    let active = true;
    Promise.resolve()
      .then(() => loadDataRef.current())
      .then((payload) => {
        if (!active) return;
        const normalized = normalizeGuidePayload(payload, asOfDate);
        if (normalized.error) {
          setErrorMessage(normalized.error);
          setStatus('error');
          return;
        }
        setCatalog(normalized);
        setStatus('ready');
      })
      .catch((err) => {
        if (!active) return;
        setErrorMessage(
          err instanceof Error && err.message
            ? err.message
            : 'Failed to retrieve verified official records.'
        );
        setStatus('error');
      });
    return () => {
      active = false;
    };
  }, [asOfDate]);

  const filteredRecords = useMemo(
    () =>
      filterGuideRecords(
        catalog.records,
        {
          jurisdiction,
          topic,
          confirmationFilter,
          linkHealthFilter,
          onlyStale,
          query,
        },
        asOfDate
      ),
    [catalog.records, jurisdiction, topic, confirmationFilter, linkHealthFilter, onlyStale, query, asOfDate]
  );

  const groupedGuide = useMemo(
    () => resolveJurisdictionGuide(filteredRecords, jurisdiction, asOfDate),
    [filteredRecords, jurisdiction, asOfDate]
  );

  const selectedJurisdictionMeta =
    JURISDICTION_META.get(jurisdiction) || JURISDICTIONS[0];

  const safetyFindings = useMemo(
    () => scanTextForSafetyIssues(prepNote),
    [prepNote]
  );

  const toggleChecklist = (id) => {
    setCheckedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const resetFilters = () => {
    setJurisdiction('all');
    setTopic('all');
    setConfirmationFilter('all');
    setLinkHealthFilter('all');
    setOnlyStale(false);
    setQuery('');
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
      setActionMessage('Opened print dialog for the reference summary.');
    }
  };

  const handleDownload = () => {
    const completedChecklistLabels = READINESS_CHECKLIST.filter((item) =>
      checkedIds.includes(item.id)
    ).map((item) => item.label);

    const summaryText = buildGuideSummaryText({
      asOfDate,
      jurisdictionLabel: selectedJurisdictionMeta.label,
      records: filteredRecords,
      completedChecklistLabels,
    });

    if (typeof Blob !== 'undefined' && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
      const blob = new Blob([summaryText], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `prison-visitor-legal-guide-${asOfDate}.txt`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setActionMessage('Downloaded plain-text reference summary (no personal notes included).');
    }
  };

  return (
    <div className="pvlg-page" lang="en">
      <div className="pvlg-container">
        <nav aria-label="Jump to section">
          <ul className="pvlg-skip-nav">
            <li><a href="#pvlg-notices">Important notices</a></li>
            <li><a href="#pvlg-directory">Official procedures &amp; routes</a></li>
            <li><a href="#pvlg-checklist">Readiness checklist</a></li>
            <li><a href="#pvlg-excluded">Excluded details</a></li>
          </ul>
        </nav>

        <header className="pvlg-hero">
          <span className="pvlg-kicker">
            Public Official Sources · Jurisdiction-Aware Reference Guide
          </span>
          <h1>Prison Visitor Procedure &amp; Legal Communication Guide</h1>
          <p>
            Official public guidance on prison visitor procedures, permitted identity
            documents, appointment channels, accessibility arrangements, and legal
            communication routes — with visible update dates, outdated-link checks, and
            direct-confirmation callouts.
          </p>
          <div className="pvlg-hero-meta">
            <span className="pvlg-meta-pill">Catalog last reviewed: {asOfDate}</span>
            <span className="pvlg-meta-pill">Freshness window: {STALE_AFTER_DAYS} days</span>
            <span className="pvlg-meta-pill">Informational only — not a booking portal</span>
          </div>
        </header>

        <section id="pvlg-notices" aria-label="Important safety and approval notices">
          <div className="pvlg-notice pvlg-notice-important" role="region" aria-label="Non-approval disclaimer">
            <h2>No Visit Request Approval &amp; No Restricted Facility Details</h2>
            <p>
              This guide does <strong>not</strong> accept, process, schedule, or imply approval
              of any prison visit request. Only the concerned prison authority can approve or
              deny a visit. Restricted facility details (such as barrack/cell locations, guard
              rosters, movement schedules, or security protocols) and individual prisoner data
              are never published here.
            </p>
          </div>

          <div className="pvlg-notice pvlg-notice-info">
            <h3>{selectedJurisdictionMeta.label}</h3>
            <p>{selectedJurisdictionMeta.stateSubjectNote}</p>
          </div>
        </section>

        <main id="pvlg-directory" className="pvlg-section">
          <h2>Official Procedures, ID Rules, Appointments, Accessibility &amp; Legal Routes</h2>
          <p className="pvlg-section-intro">
            State-specific records are shown separately from national baseline references.
            Links older than {LINK_MAX_AGE_DAYS} days or marked outdated are flagged automatically.
          </p>

          {status === 'loading' && (
            <p role="status">Loading verified public official records…</p>
          )}

          {status === 'error' && (
            <div className="pvlg-notice pvlg-notice-error" role="alert">
              <h3>Unable to load verified source records</h3>
              <p>{errorMessage || 'No unverified or cached fallback data is being displayed.'}</p>
              <div className="pvlg-actions">
                <button type="button" className="pvlg-btn" onClick={fetchSources}>
                  Retry loading sources
                </button>
              </div>
            </div>
          )}

          {status === 'ready' && (
            <>
              <div className="pvlg-stats" aria-label="Catalog summary metrics">
                <div className="pvlg-stat-card">
                  <span className="pvlg-stat-value">{filteredRecords.length}</span>
                  <span className="pvlg-stat-label">Matching records (of {catalog.records.length})</span>
                </div>
                <div className="pvlg-stat-card">
                  <span className="pvlg-stat-value">{catalog.directConfirmationCount}</span>
                  <span className="pvlg-stat-label">Direct confirmation needed</span>
                </div>
                <div className="pvlg-stat-card">
                  <span className="pvlg-stat-value">{catalog.outdatedLinkCount}</span>
                  <span className="pvlg-stat-label">Outdated or flagged links</span>
                </div>
                <div className="pvlg-stat-card">
                  <span className="pvlg-stat-value">{catalog.staleCount}</span>
                  <span className="pvlg-stat-label">Stale records (&gt;{STALE_AFTER_DAYS}d)</span>
                </div>
              </div>

              {catalog.rejectedCount > 0 && (
                <div className="pvlg-notice pvlg-notice-error" role="note">
                  <h3>Restricted or invalid records excluded</h3>
                  <p>
                    {catalog.rejectedCount} record{catalog.rejectedCount === 1 ? '' : 's'} failed
                    official-source, restricted-detail, or non-approval validation and were not shown.
                  </p>
                </div>
              )}

              <div className="pvlg-topic-tabs" role="group" aria-label="Filter by topic">
                {TOPICS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    className="pvlg-tab"
                    aria-pressed={topic === t.id}
                    onClick={() => setTopic(t.id)}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <div className="pvlg-controls">
                <div className="pvlg-field">
                  <label htmlFor="pvlg-jurisdiction">Jurisdiction</label>
                  <select
                    id="pvlg-jurisdiction"
                    value={jurisdiction}
                    onChange={(e) => setJurisdiction(e.target.value)}
                  >
                    {JURISDICTIONS.map((j) => (
                      <option key={j.id} value={j.id}>
                        {j.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="pvlg-field">
                  <label htmlFor="pvlg-confirmation">Confirmation requirement</label>
                  <select
                    id="pvlg-confirmation"
                    value={confirmationFilter}
                    onChange={(e) => setConfirmationFilter(e.target.value)}
                  >
                    <option value="all">All records</option>
                    <option value="required">Direct confirmation required</option>
                    <option value="general">General published rules</option>
                  </select>
                </div>

                <div className="pvlg-field">
                  <label htmlFor="pvlg-link-health">Link verification</label>
                  <select
                    id="pvlg-link-health"
                    value={linkHealthFilter}
                    onChange={(e) => setLinkHealthFilter(e.target.value)}
                  >
                    <option value="all">All links</option>
                    <option value="flagged">Outdated or flagged links only</option>
                  </select>
                </div>

                <div className="pvlg-field">
                  <label htmlFor="pvlg-search">Search guide</label>
                  <input
                    id="pvlg-search"
                    type="search"
                    value={query}
                    placeholder="e.g. accessibility, e-Mulakat, NALSA"
                    onChange={(e) => setQuery(e.target.value)}
                  />
                </div>
              </div>

              <div className="pvlg-toggles">
                <label className="pvlg-checkbox-inline">
                  <input
                    type="checkbox"
                    checked={onlyStale}
                    onChange={(e) => setOnlyStale(e.target.checked)}
                  />
                  Only stale records (&gt;{STALE_AFTER_DAYS} days since verification)
                </label>
                <button
                  type="button"
                  className="pvlg-btn pvlg-btn-secondary"
                  onClick={resetFilters}
                >
                  Reset filters
                </button>
              </div>

              <p role="status" style={{ fontSize: '0.9rem', color: '#334e68' }}>
                Showing {filteredRecords.length} of {catalog.records.length} official records
                {jurisdiction !== 'all' ? ` for ${selectedJurisdictionMeta.label}` : ''}.
              </p>

              {filteredRecords.length === 0 ? (
                <div className="pvlg-notice pvlg-notice-info">
                  <h3>No matching official records found</h3>
                  <p>Try widening the jurisdiction, topic, link verification, or search filter.</p>
                </div>
              ) : jurisdiction !== 'all' && jurisdiction !== 'IN-UNION' ? (
                <>
                  {groupedGuide.stateRuleCoverage === 'partial-direct-confirmation' && (
                    <div className="pvlg-notice pvlg-notice-important" role="note">
                      <h3>Partial state coverage — direct confirmation required</h3>
                      <p>
                        No verified state prison-department portal is bundled for{' '}
                        {selectedJurisdictionMeta.label}. Confirm visitor procedures, accepted IDs,
                        and accessibility arrangements directly with the official state prison authority.
                      </p>
                    </div>
                  )}

                  {groupedGuide.stateRuleCoverage === 'baseline-only' && (
                    <div className="pvlg-notice pvlg-notice-important" role="note">
                      <h3>No matching state-specific record for this filter</h3>
                      <p>
                        Showing national baseline references below. Because prisons are a State
                        subject, confirm state-specific rules directly with the official authority.
                      </p>
                    </div>
                  )}

                  {groupedGuide.stateSpecific.length > 0 && (
                    <section aria-label="State-specific rules">
                      <h3 className="pvlg-group-heading">
                        State-specific rules ({selectedJurisdictionMeta.label})
                      </h3>
                      <div className="pvlg-grid">
                        {groupedGuide.stateSpecific.map((record) => (
                          <RecordCard key={record.id} record={record} asOfDate={asOfDate} />
                        ))}
                      </div>
                    </section>
                  )}

                  {groupedGuide.nationalBaseline.length > 0 && (
                    <section aria-label="National baseline references">
                      <h3 className="pvlg-group-heading">
                        National baseline references (IN-UNION)
                      </h3>
                      <div className="pvlg-grid">
                        {groupedGuide.nationalBaseline.map((record) => (
                          <RecordCard key={record.id} record={record} asOfDate={asOfDate} />
                        ))}
                      </div>
                    </section>
                  )}
                </>
              ) : (
                <div className="pvlg-grid">
                  {filteredRecords.map((record) => (
                    <RecordCard key={record.id} record={record} asOfDate={asOfDate} />
                  ))}
                </div>
              )}

              <div className="pvlg-actions">
                <button type="button" className="pvlg-btn" onClick={handlePrint}>
                  Print guide summary
                </button>
                <button
                  type="button"
                  className="pvlg-btn pvlg-btn-secondary"
                  onClick={handleDownload}
                >
                  Download summary (.txt)
                </button>
              </div>
              {actionMessage && (
                <p role="status" style={{ fontSize: '0.88rem', color: '#166534', marginTop: '0.5rem' }}>
                  {actionMessage}
                </p>
              )}
            </>
          )}
        </main>

        <section id="pvlg-checklist" className="pvlg-section">
          <h2>Pre-Visit Readiness Checklist</h2>
          <p className="pvlg-section-intro">
            Use this non-identifying checklist before contacting an official authority. Do not
            record personal ID numbers, prisoner names, or case numbers here.
          </p>

          <ul className="pvlg-checklist">
            {READINESS_CHECKLIST.map((item) => (
              <li key={item.id}>
                <input
                  id={item.id}
                  type="checkbox"
                  checked={checkedIds.includes(item.id)}
                  onChange={() => toggleChecklist(item.id)}
                />
                <label htmlFor={item.id}>{item.label}</label>
              </li>
            ))}
          </ul>

          <div className="pvlg-scanner-box">
            <div className="pvlg-field">
              <label htmlFor="pvlg-prep-note">
                Local preparation check (never saved or exported — flags restricted details and approval claims)
              </label>
              <textarea
                id="pvlg-prep-note"
                className="pvlg-textarea"
                value={prepNote}
                onChange={(e) => setPrepNote(e.target.value)}
                placeholder="Draft general questions for the official enquiry desk without entering personal or facility-security details."
              />
            </div>

            {safetyFindings.length > 0 && (
              <div className="pvlg-notice pvlg-notice-error" role="alert" style={{ marginTop: '0.65rem' }}>
                <h3>Remove restricted details or approval claims</h3>
                <ul className="pvlg-scanner-findings">
                  {safetyFindings.map((finding) => (
                    <li key={finding}>{finding}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </section>

        <section id="pvlg-excluded" className="pvlg-section">
          <h2>What This Guide Intentionally Excludes</h2>
          <div className="pvlg-excluded-grid">
            {EXCLUDED_ITEMS.map((item) => (
              <div key={item.id} className="pvlg-excluded-card">
                <h3>{item.title}</h3>
                <p>{item.reason}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
