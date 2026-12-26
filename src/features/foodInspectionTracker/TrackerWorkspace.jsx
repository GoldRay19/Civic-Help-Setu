import { useState, useEffect, useMemo, useCallback } from 'react';
import {
  records,
  JURISDICTIONS,
  CORRECTION_REASONS,
  getFilterOptions,
  filterAndSortRecords,
  getFreshnessStatus,
  todayUtc,
} from './catalog.js';
import {
  STORAGE_KEY,
  OBSERVATION_CATEGORIES,
  createEmptyTrackerState,
  addCommunityObservation,
} from './trackerModel.js';
import ComplianceChecklist from './ComplianceChecklist.jsx';
import './tracker.css';

const REVIEW_ENDPOINT = '/api/food-safety-inspection-tracker';
const TABS = [
  { id: 'sources', label: 'Official Notices & Sources' },
  { id: 'checklist', label: 'Enquiry & Compliance Checklist' },
  { id: 'observations', label: 'Community Observations (Unverified)' },
  { id: 'corrections', label: 'Correction & Review Status' },
];

function loadInitialTrackerState() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return createEmptyTrackerState(records[0]?.id);
    }
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createEmptyTrackerState(records[0]?.id);
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || parsed.schemaVersion !== 1) {
      return createEmptyTrackerState(records[0]?.id);
    }
    return {
      ...createEmptyTrackerState(records[0]?.id),
      ...parsed,
      documentChecklist:
        parsed.documentChecklist && typeof parsed.documentChecklist === 'object'
          ? parsed.documentChecklist
          : {},
      completedMilestones: Array.isArray(parsed.completedMilestones)
        ? parsed.completedMilestones
        : [],
      followUpActions: Array.isArray(parsed.followUpActions) ? parsed.followUpActions : [],
      statusHistory:
        Array.isArray(parsed.statusHistory) && parsed.statusHistory.length > 0
          ? parsed.statusHistory
          : createEmptyTrackerState(records[0]?.id).statusHistory,
      communityObservations: Array.isArray(parsed.communityObservations)
        ? parsed.communityObservations.map((obs) => ({
            ...obs,
            verified: false,
            officialFinding: false,
          }))
        : [],
    };
  } catch {
    return createEmptyTrackerState(records[0]?.id);
  }
}

export default function TrackerWorkspace({ asOfDate = todayUtc(), apiUrl = REVIEW_ENDPOINT }) {
  const [activeTab, setActiveTab] = useState('sources');
  const [trackerState, setTrackerState] = useState(loadInitialTrackerState);

  // Filters
  const [query, setQuery] = useState('');
  const [jurisdiction, setJurisdiction] = useState('');
  const [authority, setAuthority] = useState('');
  const [category, setCategory] = useState('');
  const [publishedStatus, setPublishedStatus] = useState('');
  const [onlyStale, setOnlyStale] = useState(false);
  const [sortBy, setSortBy] = useState('jurisdiction');

  // Remote source review state: loading | ready | error | unavailable
  const [reviewLoadState, setReviewLoadState] = useState('loading');
  const [reviewStatuses, setReviewStatuses] = useState({});
  const [reviewErrorMsg, setReviewErrorMsg] = useState('');

  // Inline correction reporting
  const [reportingId, setReportingId] = useState(null);
  const [reportReason, setReportReason] = useState(CORRECTION_REASONS[0]);
  const [reportFeedback, setReportFeedback] = useState(null);
  const [isSubmittingReport, setIsSubmittingReport] = useState(false);

  // Community observation form (unverified, stored locally)
  const [obsCategory, setObsCategory] = useState(OBSERVATION_CATEGORIES[0]);
  const [obsJurisdiction, setObsJurisdiction] = useState('IN');
  const [obsDate, setObsDate] = useState('');
  const [obsSummary, setObsSummary] = useState('');
  const [obsFeedback, setObsFeedback] = useState(null);

  const filterOptions = useMemo(() => getFilterOptions(records), []);

  const filteredRecords = useMemo(
    () =>
      filterAndSortRecords(records, {
        query,
        jurisdiction,
        authority,
        category,
        status: publishedStatus,
        onlyStale,
        sortBy,
        asOfDate,
      }),
    [query, jurisdiction, authority, category, publishedStatus, onlyStale, sortBy, asOfDate],
  );

  const selectedSource = useMemo(
    () => records.find((r) => r.id === trackerState.selectedSourceId) || records[0],
    [trackerState.selectedSourceId],
  );

  const staleCount = useMemo(
    () => records.filter((r) => getFreshnessStatus(r, asOfDate).isStale).length,
    [asOfDate],
  );

  useEffect(() => {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(trackerState));
      }
    } catch {
      // Ignore storage quota errors in restricted browsing modes
    }
  }, [trackerState]);

  const fetchReviewStatuses = useCallback(async () => {
    setReviewLoadState('loading');
    setReviewErrorMsg('');
    try {
      if (typeof fetch !== 'function') {
        setReviewLoadState('unavailable');
        setReviewErrorMsg('Live source-review status is unavailable in this environment.');
        return;
      }
      const response = await fetch(apiUrl, { headers: { Accept: 'application/json' } });
      if (response.status === 503 || response.status === 404) {
        setReviewLoadState('unavailable');
        setReviewErrorMsg(
          'Live correction review store is currently unavailable. Official catalog entries and your private local checklist remain usable.',
        );
        return;
      }
      if (!response.ok) {
        setReviewLoadState('error');
        setReviewErrorMsg(`Could not load source review statuses (HTTP ${response.status}).`);
        return;
      }
      const data = await response.json();
      if (!data || typeof data !== 'object' || Array.isArray(data)) {
        setReviewLoadState('error');
        setReviewErrorMsg('Received an unexpected format from the source review service.');
        return;
      }
      setReviewStatuses(data);
      setReviewLoadState('ready');
    } catch {
      setReviewLoadState('unavailable');
      setReviewErrorMsg(
        'Unable to reach the live source-review service (offline or blocked). Showing bundled official catalog entries.',
      );
    }
  }, [apiUrl]);

  useEffect(() => {
    fetchReviewStatuses();
  }, [fetchReviewStatuses]);

  const handleResetFilters = () => {
    setQuery('');
    setJurisdiction('');
    setAuthority('');
    setCategory('');
    setPublishedStatus('');
    setOnlyStale(false);
    setSortBy('jurisdiction');
  };

  const handleStartChecklistFor = (sourceRecord) => {
    setTrackerState((prev) => ({
      ...prev,
      selectedSourceId: sourceRecord.id,
      jurisdiction: sourceRecord.jurisdiction,
    }));
    setActiveTab('checklist');
  };

  const handleTabKeyDown = (event, index) => {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      const next = (index + 1) % TABS.length;
      setActiveTab(TABS[next].id);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      const prev = (index - 1 + TABS.length) % TABS.length;
      setActiveTab(TABS[prev].id);
    } else if (event.key === 'Home') {
      event.preventDefault();
      setActiveTab(TABS[0].id);
    } else if (event.key === 'End') {
      event.preventDefault();
      setActiveTab(TABS[TABS.length - 1].id);
    }
  };

  const handleSubmitCorrection = async (event, sourceRecord) => {
    event.preventDefault();
    setIsSubmittingReport(true);
    setReportFeedback(null);
    const currentReview = reviewStatuses[sourceRecord.id] || { state: 'approved', revision: 0 };
    try {
      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: sourceRecord.id,
          action: 'report',
          reason: reportReason,
          revision: currentReview.revision ?? 0,
        }),
      });
      if (response.ok) {
        setReportFeedback({
          type: 'success',
          message: `Correction flag submitted for "${sourceRecord.title}". Reports remain unverified until maintainer review.`,
        });
        setReportingId(null);
        await fetchReviewStatuses();
      } else if (response.status === 409) {
        setReportFeedback({
          type: 'unavailable',
          message: 'This source already has an open review or its revision changed. Refreshing status.',
        });
        await fetchReviewStatuses();
      } else if (response.status === 429) {
        setReportFeedback({
          type: 'error',
          message: 'Too many correction reports sent recently. Please wait and try again.',
        });
      } else if (response.status === 503) {
        setReportFeedback({
          type: 'unavailable',
          message: 'Correction reporting store is currently unavailable. No report was submitted.',
        });
      } else {
        setReportFeedback({
          type: 'error',
          message: `Could not submit correction report (HTTP ${response.status}).`,
        });
      }
    } catch {
      setReportFeedback({
        type: 'unavailable',
        message: 'Network unavailable — correction report was not submitted.',
      });
    } finally {
      setIsSubmittingReport(false);
    }
  };

  const handleAddObservation = (event) => {
    event.preventDefault();
    try {
      const updated = addCommunityObservation(trackerState, {
        category: obsCategory,
        jurisdiction: obsJurisdiction,
        observedDate: obsDate,
        summary: obsSummary,
      });
      setTrackerState(updated);
      setObsSummary('');
      setObsDate('');
      setObsFeedback({
        type: 'success',
        message: 'Saved locally as an unverified community observation — NOT an official finding.',
      });
    } catch (err) {
      setObsFeedback({ type: 'error', message: err.message });
    }
  };

  const handleResetLocalDraft = () => {
    setTrackerState(createEmptyTrackerState(records[0]?.id));
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      // Ignore storage removal errors
    }
  };

  const reviewQueueRows = records.map((rec) => {
    const rev = reviewStatuses[rec.id] || {
      state: reviewLoadState === 'ready' ? 'approved' : 'unverified',
      revision: 0,
      reason: null,
    };
    return { rec, rev };
  });

  return (
    <main className="fsit-root">
      <header className="fsit-header">
        <p className="fsit-eyebrow">Civic Transparency &amp; Process Guidance</p>
        <h1>Public Food Safety Inspection Notice &amp; Compliance Response Tracker</h1>
        <p className="fsit-subtitle">
          Browse verified official food safety portals by jurisdiction, authority, category, date, and published
          status. Understand process stages, prepare a private enquiry checklist, and track official responses
          without sharing sensitive personal information.
        </p>

        <div className="fsit-tier-legend" aria-label="Information source distinctions">
          <span className="fsit-badge fsit-badge-official">Official Public Record</span>
          <span className="fsit-badge fsit-badge-community">Community Observation (Unverified)</span>
          <span className="fsit-badge fsit-badge-private">Private User Notes (Local Only)</span>
          {staleCount > 0 && (
            <span className="fsit-badge fsit-badge-stale">
              {staleCount} stale {staleCount === 1 ? 'source' : 'sources'}
            </span>
          )}
        </div>

        <div className="fsit-disclaimer" role="note">
          <strong>Reliability &amp; Privacy Notice:</strong> This tracker does not submit complaints automatically,
          does not invent contacts, fees, deadlines, eligibility, or outcomes, and never presents unverified
          community observations or allegations as official findings. Do not enter passwords, OTPs, full identity
          numbers (Aadhaar/PAN), or sensitive documents.
        </div>
      </header>

      <div className="fsit-tablist fsit-no-print" role="tablist" aria-label="Food safety tracker sections">
        {TABS.map((tab, idx) => (
          <button
            key={tab.id}
            id={`fsit-tab-${tab.id}`}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            aria-controls={`fsit-panel-${tab.id}`}
            tabIndex={activeTab === tab.id ? 0 : -1}
            className="fsit-tab"
            onClick={() => setActiveTab(tab.id)}
            onKeyDown={(e) => handleTabKeyDown(e, idx)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {reviewLoadState === 'loading' && (
        <div className="fsit-banner fsit-banner-loading fsit-no-print" role="status" aria-live="polite">
          <span>Loading live source-review verification status…</span>
        </div>
      )}

      {reviewLoadState === 'error' && (
        <div className="fsit-banner fsit-banner-error fsit-no-print" role="alert">
          <span>{reviewErrorMsg}</span>
          <button type="button" className="fsit-btn" onClick={fetchReviewStatuses}>
            Retry
          </button>
        </div>
      )}

      {reviewLoadState === 'unavailable' && (
        <div className="fsit-banner fsit-banner-unavailable fsit-no-print" role="status" aria-live="polite">
          <span>{reviewErrorMsg}</span>
          <button type="button" className="fsit-btn" onClick={fetchReviewStatuses}>
            Retry Connection
          </button>
        </div>
      )}

      {reportFeedback && (
        <div
          className={`fsit-banner fsit-no-print ${
            reportFeedback.type === 'error'
              ? 'fsit-banner-error'
              : reportFeedback.type === 'unavailable'
                ? 'fsit-banner-unavailable'
                : 'fsit-banner-success'
          }`}
          role={reportFeedback.type === 'error' ? 'alert' : 'status'}
          aria-live="polite"
        >
          <span>{reportFeedback.message}</span>
          <button type="button" className="fsit-btn" onClick={() => setReportFeedback(null)}>
            Dismiss
          </button>
        </div>
      )}

      {activeTab === 'sources' && (
        <section
          id="fsit-panel-sources"
          role="tabpanel"
          aria-labelledby="fsit-tab-sources"
          className="fsit-panel"
        >
          <h2 style={{ marginTop: 0, fontSize: '1.2rem' }}>Authoritative Public Sources &amp; Notice Routes</h2>

          <div className="fsit-filters fsit-no-print">
            <div className="fsit-field fsit-field-wide">
              <label htmlFor="fsit-search">Search sources, authorities, or categories</label>
              <input
                id="fsit-search"
                type="search"
                value={query}
                placeholder="Search e.g., hygiene, recall, grievance, Maharashtra, FoSCoS…"
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>

            <div className="fsit-field">
              <label htmlFor="fsit-filter-jurisdiction">Jurisdiction</label>
              <select
                id="fsit-filter-jurisdiction"
                value={jurisdiction}
                onChange={(e) => setJurisdiction(e.target.value)}
              >
                <option value="">All jurisdictions</option>
                {filterOptions.jurisdictions.map((code) => (
                  <option key={code} value={code}>
                    {JURISDICTIONS[code] || code}
                  </option>
                ))}
              </select>
            </div>

            <div className="fsit-field">
              <label htmlFor="fsit-filter-authority">Responsible authority</label>
              <select
                id="fsit-filter-authority"
                value={authority}
                onChange={(e) => setAuthority(e.target.value)}
              >
                <option value="">All authorities</option>
                {filterOptions.authorities.map((auth) => (
                  <option key={auth} value={auth}>
                    {auth}
                  </option>
                ))}
              </select>
            </div>

            <div className="fsit-field">
              <label htmlFor="fsit-filter-category">Category</label>
              <select
                id="fsit-filter-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                <option value="">All categories</option>
                {filterOptions.categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="fsit-field">
              <label htmlFor="fsit-filter-status">Published status</label>
              <select
                id="fsit-filter-status"
                value={publishedStatus}
                onChange={(e) => setPublishedStatus(e.target.value)}
              >
                <option value="">All statuses</option>
                {filterOptions.statuses.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div className="fsit-field">
              <label htmlFor="fsit-sort-by">Sort order</label>
              <select id="fsit-sort-by" value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
                <option value="jurisdiction">Jurisdiction (A–Z)</option>
                <option value="title">Source title (A–Z)</option>
                <option value="verified_desc">Last verified (newest first)</option>
                <option value="verified_asc">Last verified (oldest first)</option>
                <option value="status">Published status</option>
              </select>
            </div>
          </div>

          <div className="fsit-filter-actions fsit-no-print">
            <label className="fsit-checkbox-label">
              <input
                type="checkbox"
                checked={onlyStale}
                onChange={(e) => setOnlyStale(e.target.checked)}
              />
              <span>Show stale sources only</span>
            </label>
            <button type="button" className="fsit-btn" onClick={handleResetFilters}>
              Reset Filters
            </button>
          </div>

          <p className="fsit-count" aria-live="polite">
            Showing {filteredRecords.length} of {records.length} official public{' '}
            {records.length === 1 ? 'record' : 'records'}.
          </p>

          {filteredRecords.length === 0 ? (
            <div className="fsit-empty">
              <h3 style={{ marginTop: 0 }}>No matching official sources found</h3>
              <p className="fsit-muted">
                No public food safety records match your current search or filters. Clear filters to view all
                verified sources.
              </p>
              <button type="button" className="fsit-btn fsit-btn-primary" onClick={handleResetFilters}>
                Clear Search &amp; Filters
              </button>
            </div>
          ) : (
            <div className="fsit-grid">
              {filteredRecords.map((rec) => {
                const freshness = getFreshnessStatus(rec, asOfDate);
                const review = reviewStatuses[rec.id];
                const reviewLabel =
                  reviewLoadState === 'ready'
                    ? review?.state || 'approved'
                    : reviewLoadState === 'loading'
                      ? 'checking'
                      : 'unverified';
                const isFlagged = review?.state === 'pending' || review?.state === 'revise';
                const isRetired = review?.state === 'retired';

                return (
                  <article
                    key={rec.id}
                    className={`fsit-card ${freshness.isStale ? 'fsit-card-stale' : ''}`}
                    aria-labelledby={`fsit-source-${rec.id}`}
                  >
                    <div className="fsit-card-badges">
                      <span className="fsit-badge fsit-badge-official">Official Public Record</span>
                      <span className="fsit-badge fsit-badge-status">{rec.publishedStatus}</span>
                      {freshness.isStale ? (
                        <span className="fsit-badge fsit-badge-stale" role="note">
                          Stale-source warning
                        </span>
                      ) : (
                        <span className="fsit-badge fsit-badge-fresh">Within freshness window</span>
                      )}
                      {isFlagged && (
                        <span className="fsit-badge fsit-badge-review-pending">
                          Correction under review ({review.state})
                        </span>
                      )}
                      {isRetired && (
                        <span className="fsit-badge fsit-badge-review-retired">Source retired</span>
                      )}
                    </div>

                    <h3 id={`fsit-source-${rec.id}`}>{rec.title}</h3>
                    <p>{rec.summary}</p>

                    <dl className="fsit-meta">
                      <dt>Jurisdiction</dt>
                      <dd>{JURISDICTIONS[rec.jurisdiction] || rec.jurisdiction}</dd>
                      <dt>Authority</dt>
                      <dd>{rec.responsibleAuthority}</dd>
                      <dt>Category</dt>
                      <dd>{rec.category}</dd>
                      <dt>Publication / Effective Date</dt>
                      <dd>
                        {rec.publishedDate || 'Not published / verify on source'}
                        {rec.effectiveDate ? ` (effective ${rec.effectiveDate})` : ''}
                      </dd>
                      <dt>Last Verified</dt>
                      <dd>
                        {rec.lastVerifiedDate || 'Unknown'} — {freshness.label}
                      </dd>
                      <dt>Review Status</dt>
                      <dd>{reviewLabel}</dd>
                      <dt>Official URL</dt>
                      <dd>
                        <a href={rec.officialUrl} target="_blank" rel="noopener noreferrer">
                          {rec.officialUrl}
                        </a>
                      </dd>
                    </dl>

                    {freshness.isStale && (
                      <div className="fsit-banner fsit-banner-error" role="note" style={{ marginBottom: 0 }}>
                        <strong>Stale-source warning:</strong> Verify current URL, notice dates, and status
                        directly on the official authority portal before acting.
                      </div>
                    )}

                    <p className="fsit-muted">
                      <strong>Guidance note:</strong> {rec.guidanceNote}
                    </p>

                    <details className="fsit-details">
                      <summary>Document dependencies, stages &amp; status history</summary>
                      <p style={{ marginTop: '0.5rem', fontWeight: 700 }}>Document dependencies:</p>
                      <ul className="fsit-list">
                        {rec.documentDependencies.map((d) => (
                          <li key={d.id}>
                            <strong>{d.label}</strong> — {d.note}
                          </li>
                        ))}
                      </ul>
                      <p style={{ marginTop: '0.5rem', fontWeight: 700 }}>Follow-up actions:</p>
                      <ul className="fsit-list">
                        {rec.followUpActions.map((f) => (
                          <li key={f.id}>
                            {f.label} ({f.channelNote})
                          </li>
                        ))}
                      </ul>
                      <p style={{ marginTop: '0.5rem', fontWeight: 700 }}>Published source status history:</p>
                      <ul className="fsit-list">
                        {rec.statusHistory.map((h, i) => (
                          <li key={`${rec.id}-hist-${i}`}>
                            <strong>{h.date}</strong> · {h.status} — {h.note}
                          </li>
                        ))}
                      </ul>
                    </details>

                    <div className="fsit-card-actions fsit-no-print">
                      <button
                        type="button"
                        className="fsit-btn fsit-btn-primary"
                        onClick={() => handleStartChecklistFor(rec)}
                      >
                        Prepare Private Checklist
                      </button>
                      <button
                        type="button"
                        className="fsit-btn fsit-btn-warning"
                        disabled={isRetired || isFlagged}
                        onClick={() => {
                          setReportingId(reportingId === rec.id ? null : rec.id);
                          setReportReason(CORRECTION_REASONS[0]);
                        }}
                      >
                        Report Correction
                      </button>
                    </div>

                    {reportingId === rec.id && (
                      <form
                        className="fsit-report-box fsit-no-print"
                        onSubmit={(e) => handleSubmitCorrection(e, rec)}
                      >
                        <div className="fsit-field">
                          <label htmlFor={`fsit-reason-${rec.id}`}>
                            Correction reason (fixed category, no personal details)
                          </label>
                          <select
                            id={`fsit-reason-${rec.id}`}
                            value={reportReason}
                            onChange={(e) => setReportReason(e.target.value)}
                          >
                            {CORRECTION_REASONS.map((r) => (
                              <option key={r} value={r}>
                                {r}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="fsit-toolbar">
                          <button
                            type="submit"
                            className="fsit-btn fsit-btn-primary"
                            disabled={isSubmittingReport}
                          >
                            {isSubmittingReport ? 'Submitting…' : 'Submit Unverified Flag'}
                          </button>
                          <button
                            type="button"
                            className="fsit-btn"
                            onClick={() => setReportingId(null)}
                          >
                            Cancel
                          </button>
                        </div>
                      </form>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {activeTab === 'checklist' && (
        <section
          id="fsit-panel-checklist"
          role="tabpanel"
          aria-labelledby="fsit-tab-checklist"
        >
          <ComplianceChecklist
            state={trackerState}
            onChange={setTrackerState}
            onReset={handleResetLocalDraft}
            records={records}
            selectedSource={selectedSource}
          />
        </section>
      )}

      {activeTab === 'observations' && (
        <section
          id="fsit-panel-observations"
          role="tabpanel"
          aria-labelledby="fsit-tab-observations"
          className="fsit-panel"
        >
          <span className="fsit-badge fsit-badge-community">
            Community Observation — Unverified &amp; NOT an Official Finding
          </span>
          <h2 style={{ margin: '0.45rem 0 0.25rem', fontSize: '1.2rem' }}>
            Local Unverified Observations Log
          </h2>
          <p className="fsit-muted">
            Record factual observations separately from official public records. Entries stay strictly in your
            local browser, remain marked <strong>Unverified</strong>, and must never contain personal identity
            numbers, phone numbers, emails, OTPs, passwords, or defamatory allegations presented as official
            findings.
          </p>

          {obsFeedback && (
            <div
              className={`fsit-banner ${obsFeedback.type === 'error' ? 'fsit-banner-error' : 'fsit-banner-success'}`}
              role={obsFeedback.type === 'error' ? 'alert' : 'status'}
              aria-live="polite"
            >
              <span>{obsFeedback.message}</span>
            </div>
          )}

          <form className="fsit-subcard fsit-no-print" onSubmit={handleAddObservation} style={{ marginBottom: '1rem' }}>
            <div className="fsit-filters" style={{ marginBottom: '0.4rem' }}>
              <div className="fsit-field">
                <label htmlFor="fsit-obs-category">Observation category</label>
                <select
                  id="fsit-obs-category"
                  value={obsCategory}
                  onChange={(e) => setObsCategory(e.target.value)}
                >
                  {OBSERVATION_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div className="fsit-field">
                <label htmlFor="fsit-obs-jurisdiction">Jurisdiction</label>
                <select
                  id="fsit-obs-jurisdiction"
                  value={obsJurisdiction}
                  onChange={(e) => setObsJurisdiction(e.target.value)}
                >
                  {Object.entries(JURISDICTIONS).map(([code, name]) => (
                    <option key={code} value={code}>
                      {name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="fsit-field">
                <label htmlFor="fsit-obs-date">Observed date (optional)</label>
                <input
                  id="fsit-obs-date"
                  type="date"
                  value={obsDate}
                  onChange={(e) => setObsDate(e.target.value)}
                />
              </div>
              <div className="fsit-field fsit-field-wide">
                <label htmlFor="fsit-obs-summary">Brief factual observation (no personal data)</label>
                <textarea
                  id="fsit-obs-summary"
                  rows={3}
                  maxLength={280}
                  value={obsSummary}
                  placeholder="Describe what you observed objectively (do not claim an official violation or enter personal IDs)."
                  onChange={(e) => setObsSummary(e.target.value)}
                />
              </div>
            </div>
            <div>
              <button type="submit" className="fsit-btn fsit-btn-primary">
                Save Local Unverified Observation
              </button>
            </div>
          </form>

          {trackerState.communityObservations.length === 0 ? (
            <div className="fsit-empty">
              <p className="fsit-muted" style={{ margin: 0 }}>
                No community observations recorded locally yet.
              </p>
            </div>
          ) : (
            <div>
              {trackerState.communityObservations.map((obs) => (
                <article key={obs.id} className="fsit-obs-item">
                  <div className="fsit-card-badges" style={{ marginBottom: '0.4rem' }}>
                    <span className="fsit-badge fsit-badge-community">Unverified Observation</span>
                    <span className="fsit-badge fsit-badge-status">NOT an official finding</span>
                    <span className="fsit-badge fsit-badge-status">
                      {JURISDICTIONS[obs.jurisdiction] || obs.jurisdiction}
                    </span>
                  </div>
                  <p style={{ margin: '0 0 0.3rem', fontWeight: 700, fontSize: '0.9rem' }}>
                    {obs.category}
                    {obs.observedDate ? ` · ${obs.observedDate}` : ''}
                  </p>
                  <p style={{ margin: 0, fontSize: '0.88rem' }}>{obs.summary}</p>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {activeTab === 'corrections' && (
        <section
          id="fsit-panel-corrections"
          role="tabpanel"
          aria-labelledby="fsit-tab-corrections"
          className="fsit-panel"
        >
          <h2 style={{ marginTop: 0, fontSize: '1.2rem' }}>Source Correction &amp; Review Status</h2>
          <p className="fsit-muted">
            Public correction flags use fixed categories sent to <code>{apiUrl}</code> without personal data.
            Flags remain unverified until reviewed by an authorized maintainer for the matching jurisdiction.
            Freshness dates are only updated after verifying the live official portal in Git.
          </p>

          <div className="fsit-grid">
            {reviewQueueRows.map(({ rec, rev }) => (
              <article key={rec.id} className="fsit-card">
                <div className="fsit-card-badges">
                  <span className="fsit-badge fsit-badge-official">{JURISDICTIONS[rec.jurisdiction]}</span>
                  <span
                    className={`fsit-badge ${
                      rev.state === 'pending' || rev.state === 'revise'
                        ? 'fsit-badge-review-pending'
                        : rev.state === 'retired'
                          ? 'fsit-badge-review-retired'
                          : 'fsit-badge-status'
                    }`}
                  >
                    {rev.state}
                  </span>
                </div>
                <h3>{rec.title}</h3>
                <dl className="fsit-meta">
                  <dt>Revision</dt>
                  <dd>{rev.revision}</dd>
                  <dt>Open Flag Reason</dt>
                  <dd>{rev.reason || 'None'}</dd>
                  <dt>Last Verified</dt>
                  <dd>{rec.lastVerifiedDate || 'Unknown'}</dd>
                </dl>
              </article>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
